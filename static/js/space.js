// The Space: a night sea with one lit structure per project. wasm/space
// (Rust) owns the scene, camera, animation and picking; this file only
// forwards input, uploads what the wasm wrote and runs the WebGPU passes in
// static/space/scene.wgsl. Without WebGPU the page keeps its folders.

const BOX = 64;          // bytes per box instance
const UNIFORMS = 448;    // bytes per Frame block
const MAX_BOXES = 512;
const HDR = 'rgba16float';
const BLOOM_LEVELS = 5;

async function loadGeometry({models, modelsGzip}) {
  if (modelsGzip && typeof DecompressionStream === 'function') {
    try {
      const response = await fetch(modelsGzip);
      if (!response.ok) throw new Error('Compressed model unavailable');
      const bytes = await response.arrayBuffer();
      // Some hosts apply Content-Encoding and fetch returns the decoded model.
      const header = new Uint8Array(bytes, 0, 2);
      if (header[0] !== 31 || header[1] !== 139) return bytes;
      return await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    } catch { /* Old deployments and clients can still use the raw asset. */ }
  }
  return fetch(models).then(response => response.arrayBuffer());
}

export async function init(doc) {
  const desk = doc.querySelector('.desk');
  const canvas = doc.querySelector('canvas.space');
  const labels = doc.querySelector('.space-labels');
  const poster = doc.querySelector('.space-poster');
  if (!desk || !canvas || !poster) return;
  const wasm = await fetch(canvas.dataset.wasm).then((r) => r.arrayBuffer()).then((b) => WebAssembly.instantiate(b, {}));
  const x = wasm.instance.exports;
  const folders = [...doc.querySelectorAll('.folders .folder')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const tags = folders.map(label);
  const keys = folders.map((f) => f.dataset.key);

  // First paint, and all there is without WebGPU: the FFrames still of the
  // same scene, with each label placed where the wasm puts it on the still.
  desk.dataset.view = 'space';
  desk.classList.add('space-still');
  poster.hidden = false;
  const tall = matchMedia('(max-width: 760px)');
  const onStill = () => {
    const [pw, ph] = tall.matches ? [390, 844] : [1920, 1080];
    x.init(pw, ph, 1);
    x.frame(0);
    const cw = poster.clientWidth, ch = poster.clientHeight;
    const k = Math.max(cw / pw, ch / ph);
    place(-1, -1, (px, py) => [px * k + (cw - pw * k) / 2, py * k + (ch - ph * k) / 2]);
  };
  const stillObserver = new ResizeObserver(onStill);
  stillObserver.observe(poster);
  await poster.querySelector('img').decode().catch(() => {});
  onStill();

  const adapter = navigator.gpu && await navigator.gpu.requestAdapter().catch(() => null);
  // Deep links retain their reviewed FFrames scene on devices without WebGPU.
  const clip = doc.querySelector('.space-review');
  function showReview() {
    const project = location.hash.slice(1);
    if (!clip || !['imre','wedeo'].includes(project)) return;
    clip.poster = clip.dataset[project + 'Png'];
    clip.src = clip.dataset[project + 'Mp4'];
    clip.setAttribute('aria-label', project === 'imre' ? 'Imre compiler targets' : 'Wedeo decoding video and audio');
    clip.hidden = false;
    labels.hidden = true;
    poster.hidden = true;
  }
  if (!adapter) { showReview(); return; }
  const device = await adapter.requestDevice();
  const code = await fetch(canvas.dataset.wgsl).then((r) => r.text());

  const ctx = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'opaque' });
  const [sceneCode, postCode] = code.split('//--- post ---');
  const scene = device.createShaderModule({ code: sceneCode });
  const post = device.createShaderModule({ code: postCode });

  const pipe = (module, fs, target, opts = {}) => device.createRenderPipeline({
    layout: 'auto',
    vertex: { module, entryPoint: opts.vs || 'vs_full', buffers: opts.buffers || [] },
    fragment: { module, entryPoint: fs, targets: [{ format: target, blend: opts.blend }] },
    primitive: { topology: 'triangle-list', cullMode: opts.cull || 'none' },
    depthStencil: opts.depth ? { format: 'depth24plus', depthWriteEnabled: opts.depth === 'write', depthCompare: opts.depth === 'write' ? 'less' : 'always' } : undefined,
    multisample: { count: opts.samples || 1 },
  });
  const add = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };
  const P = {
    sea: pipe(scene, 'fs_sea', HDR, { depth: 'read', samples: 4 }),
    box: pipe(scene, 'fs_box', HDR, { vs: 'vs_box', depth: 'write', samples: 4, cull: 'back' }),
    skyM: pipe(scene, 'fs_sky_mirror', HDR, { depth: 'read' }),
    boxM: pipe(scene, 'fs_box', HDR, { vs: 'vs_box', depth: 'write', cull: 'front' }),
    down: pipe(post, 'fs_down', HDR),
    up: pipe(post, 'fs_up', HDR, { blend: add }),
    final: pipe(post, 'fs_final', format),
  };

  const buf = (size, usage) => device.createBuffer({ size, usage: usage | GPUBufferUsage.COPY_DST });
  const boxes = buf(BOX * MAX_BOXES, GPUBufferUsage.STORAGE);
  const U = [buf(UNIFORMS, GPUBufferUsage.UNIFORM), buf(UNIFORMS, GPUBufferUsage.UNIFORM)];
  const lin = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
  const bind = (p, entries) => device.createBindGroup({
    layout: p.getBindGroupLayout(0),
    entries: entries.map(([binding, r]) => ({
      binding,
      resource: r instanceof GPUTexture ? r.createView() : r instanceof GPUBuffer ? { buffer: r } : r,
    })),
  });
  const boxMain = bind(P.box, [[0, U[0]], [1, boxes]]);
  const boxMirror = bind(P.boxM, [[0, U[1]], [1, boxes]]);
  const [modelData, atlasBlob] = await Promise.all([
    loadGeometry(canvas.dataset),
    fetch(canvas.dataset.atlas).then(r => r.blob()),
  ]);
  const ranges = new Uint32Array(modelData, 0, 4);
  const vertices = buf(modelData.byteLength - 16, GPUBufferUsage.VERTEX);
  device.queue.writeBuffer(vertices, 0, modelData, 16);
  const bitmap = await createImageBitmap(atlasBlob);
  const atlas = device.createTexture({ size: [bitmap.width, bitmap.height], format: 'rgba8unorm',
    usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT });
  device.queue.copyExternalImageToTexture({ source: bitmap }, { texture: atlas }, [bitmap.width, bitmap.height]);
  bitmap.close();
  const buffers = [{ arrayStride: 36, attributes: [
    {shaderLocation: 0, offset: 0, format: 'float32x3'}, {shaderLocation: 1, offset: 12, format: 'float32x2'},
    {shaderLocation: 2, offset: 20, format: 'float32'}, {shaderLocation: 3, offset: 24, format: 'float32x3'},
  ] }];
  const models = [4, 1].map((samples, i) => {
    const pipeline = pipe(scene, 'fs_model', HDR, {vs: 'vs_model', depth: 'write', buffers, samples});
    return {pipeline, group: bind(pipeline, [[0,U[i]], [1,boxes], [2,atlas], [3,lin]])};
  });
  function drawModels(pass, mirror, instances) {
    const {pipeline, group} = models[mirror ? 1 : 0];
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.setVertexBuffer(0, vertices);
    for (let j = 0; j < instances.length; j += BOX / 4) {
      if (instances[j + 7] !== 3) continue;
      const range = instances[j + 15] === 1 ? 0 : 2;
      pass.draw(ranges[range + 1], 1, ranges[range], j / (BOX / 4));
    }
  }
  const skyMirror = bind(P.skyM, [[0, U[1]]]);

  // Render targets, rebuilt on resize. `quality` drops if frames run long.
  let T = null, quality = 1;
  const tex = (w, h, fmt, samples = 1) => device.createTexture({
    size: [Math.max(1, w), Math.max(1, h)], format: fmt, sampleCount: samples,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | (samples === 1 ? GPUTextureUsage.TEXTURE_BINDING : 0),
  });
  const postU = (w, h, mode) => {
    const b = buf(16, GPUBufferUsage.UNIFORM);
    device.queue.writeBuffer(b, 0, new Float32Array([1 / w, 1 / h, mode, 0]));
    return b;
  };
  let lastWidth = -1, lastHeight = -1;
  function build() {
    const cssW = canvas.clientWidth, cssH = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, cssW < 760 ? 2 : 1.5) * quality;
    const w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
    if (cssW !== lastWidth || cssH !== lastHeight) {
      x.resize(cssW, cssH); lastWidth = cssW; lastHeight = cssH;
    }
    if (T && canvas.width === w && canvas.height === h) return;
    canvas.width = w; canvas.height = h;
    for (const t of T ? T.all : []) t.destroy();
    const msaa = tex(w, h, HDR, 4), hdr = tex(w, h, HDR), depth = tex(w, h, 'depth24plus', 4);
    const rw = w >> 1, rh = h >> 1;
    const refl = tex(rw, rh, HDR), reflDepth = tex(rw, rh, 'depth24plus');
    const mips = [];
    for (let i = 0; i < BLOOM_LEVELS; i++) mips.push(tex(w >> (i + 1), h >> (i + 1), HDR));
    const uniforms = [];
    const passU = (width, height, mode) => {
      const buffer = postU(width, height, mode);
      uniforms.push(buffer);
      return buffer;
    };
    const finalU = passU(w, h, 0);
    T = {
      all: [msaa, hdr, depth, refl, reflDepth, ...mips],
      msaa: msaa.createView(), hdr: hdr.createView(), depth: depth.createView(),
      refl: refl.createView(), reflDepth: reflDepth.createView(),
      mips: mips.map((m) => m.createView()),
      sea: bind(P.sea, [[0, U[0]], [2, refl], [3, lin]]),
      down: mips.map((m, i) => {
        const src = i === 0 ? hdr : mips[i - 1];
        return bind(P.down, [[0, src], [1, lin], [2, passU(src.width, src.height, i === 0 ? 1 : 0)]]);
      }),
      up: mips.slice(1).map((m) => bind(P.up, [[0, m], [1, lin], [2, passU(m.width, m.height, 1)]])),
      finalU,
      final: bind(P.final, [[0, hdr], [1, lin], [2, finalU], [3, mips[0]]]),
    };
    T.all.push(...uniforms);
  }

  function draw(t) {
    const n = Math.min(x.frame(t), MAX_BOXES);
    const mem = x.memory.buffer;
    device.queue.writeBuffer(boxes, 0, mem, x.instances(), n * BOX);
    device.queue.writeBuffer(U[0], 0, mem, x.uniforms(), UNIFORMS);
    device.queue.writeBuffer(U[1], 0, mem, x.uniforms() + UNIFORMS, UNIFORMS);
    device.queue.writeBuffer(T.finalU, 12, new Float32Array([t]));
    const instances = new Float32Array(mem, x.instances(), n * BOX / 4);
    const enc = device.createCommandEncoder();
    const color = (view, resolveTarget) => ({ view, resolveTarget, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] });
    const depth = (view) => ({ view, depthLoadOp: 'clear', depthStoreOp: 'discard', depthClearValue: 1 });

    let p = enc.beginRenderPass({ colorAttachments: [color(T.refl)], depthStencilAttachment: depth(T.reflDepth) });
    p.setPipeline(P.skyM); p.setBindGroup(0, skyMirror); p.draw(3);
    p.setPipeline(P.boxM); p.setBindGroup(0, boxMirror); p.draw(36, n);
    drawModels(p, true, instances);
    p.end();

    p = enc.beginRenderPass({ colorAttachments: [color(T.msaa, T.hdr)], depthStencilAttachment: depth(T.depth) });
    p.setPipeline(P.sea); p.setBindGroup(0, T.sea); p.draw(3);
    p.setPipeline(P.box); p.setBindGroup(0, boxMain); p.draw(36, n);
    drawModels(p, false, instances);
    p.end();

    for (let i = 0; i < BLOOM_LEVELS; i++) {
      p = enc.beginRenderPass({ colorAttachments: [color(T.mips[i])] });
      p.setPipeline(P.down); p.setBindGroup(0, T.down[i]); p.draw(3); p.end();
    }
    for (let i = BLOOM_LEVELS - 2; i >= 0; i--) {
      p = enc.beginRenderPass({ colorAttachments: [{ view: T.mips[i], loadOp: 'load', storeOp: 'store' }] });
      p.setPipeline(P.up); p.setBindGroup(0, T.up[i]); p.draw(3); p.end();
    }
    p = enc.beginRenderPass({ colorAttachments: [color(ctx.getCurrentTexture().createView())] });
    p.setPipeline(P.final); p.setBindGroup(0, T.final); p.draw(3); p.end();
    device.queue.submit([enc.finish()]);
    place(x.hot(), x.focused());
    placeParts();
  }

  // Input: hover and drag go to the wasm; a click or tap flies to a
  // structure, and a second one opens it.
  const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let down = null, wheel = 0, wheelAt = 0;
  const show = (i) => {
    const want = i >= 0 ? '#' + keys[i] : '';
    if (location.hash !== want) history.replaceState(null, '', want || location.pathname);
    kick();
  };
  canvas.addEventListener('pointermove', (e) => {
    const [px, py] = at(e);
    x.pointer(px, py, 1);
    if (down) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.moved = true;
      if (down.moved) x.drag(e.clientX - down.last);
      down.last = e.clientX;
    }
    kick();
  });
  canvas.addEventListener('pointerleave', () => { x.pointer(0, 0, 0); kick(); });
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    down = { x: e.clientX, y: e.clientY, last: e.clientX, moved: false };
  });
  canvas.addEventListener('pointerup', (e) => {
    const was = down;
    down = null;
    if (!was || was.moved) return;
    const [px, py] = at(e);
    const act = x.click(px, py);
    if (act >= 100) location.href = folders[act - 100].href;
    else show(act);
    if (e.pointerType !== 'mouse') x.pointer(0, 0, 0);
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    wheel += e.deltaY;
    const now = performance.now();
    if (Math.abs(wheel) > 40 && now - wheelAt > 700) {
      x.step(Math.sign(wheel));
      wheel = 0; wheelAt = now;
      show(x.focused());
    }
  }, { passive: false });
  doc.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, .desk-window') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') x.step(1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') x.step(-1);
    else if (e.key === 'Escape') x.focus(-1);
    else return;
    e.preventDefault();
    show(x.focused());
  });
  folders.forEach((f, i) => f.addEventListener('focus', () => { x.focus(i); show(i); }));

  x.init(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight, motion.matches ? 1 : 0);
  const fromHash = keys.indexOf(location.hash.slice(1));
  if (fromHash >= 0) x.focus(fromHash);

  stillObserver.disconnect();
  desk.classList.remove('space-still');
  canvas.hidden = false;
  let raf = 0, last = 0, slow = 0, time = 0, inView = true, ready = false, resizePending = true;
  function tick(now) {
    raf = 0;
    if (doc.hidden || !inView) return;
    const dt = last ? now - last : 0;
    last = now;
    if (!motion.matches) time += dt / 1000;
    if (dt > 24) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 90 && quality > 0.6) { quality *= 0.8; slow = 0; resizePending = true; }
    if (resizePending) { build(); resizePending = false; }
    draw(time);
    if (!ready) {
      ready = true;
      device.queue.onSubmittedWorkDone().then(() => { poster.hidden = true; });
    }
    if (!motion.matches) kick();
  }
  function kick() {
    if (!raf && !doc.hidden && inView) raf = requestAnimationFrame(tick);
  }
  function visibility() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0; last = 0;
    kick();
  }
  new ResizeObserver(() => { resizePending = true; kick(); }).observe(canvas);
  doc.addEventListener('visibilitychange', visibility);
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    visibility();
  }).observe(canvas);
  motion.addEventListener('change', () => {
    const focus = x.focused();
    x.init(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight, motion.matches ? 1 : 0);
    x.focus(focus);
    visibility();
  });
  kick();

  // Labels: each project's name over its structure; the line shows on hover
  // and focus, and the focused one gets a link to open the site.
  function label(f) {
    const a = doc.createElement('a');
    a.className = `space-label f-${f.dataset.key}`;
    a.href = f.href;
    a.tabIndex = -1;
    for (const [cls, text] of [['space-name', f.dataset.name], ['space-line', f.dataset.line], ['space-open', 'Open']]) {
      const s = doc.createElement('span');
      s.className = cls;
      s.textContent = text;
      a.append(s);
    }
    labels.append(a);
    return a;
  }
  // Part names (codecs, backends) on the focused structure, placed by the
  // wasm, which also hides any that would overlap.
  let parts = null;
  function placeParts() {
    const n = x.part_count();
    if (!parts) {
      const names = new TextDecoder().decode(new Uint8Array(x.memory.buffer, x.part_names(), x.part_names_len())).split('\n');
      parts = names.slice(0, n).map((name) => {
        const s = doc.createElement('span');
        s.className = 'space-part';
        s.textContent = name;
        s.hidden = true;
        labels.append(s);
        return s;
      });
    }
    const P = new Float32Array(x.memory.buffer, x.parts(), n * 4);
    parts.forEach((s, i) => {
      const on = P[i * 4 + 2] > 0.5;
      if (s.hidden !== !on) s.hidden = !on;
      if (!on) return;
      s.style.translate = `${P[i * 4].toFixed(1)}px ${P[i * 4 + 1].toFixed(1)}px`;
      s.dataset.anchor = P[i * 4 + 3] < -0.5 ? 'end' : P[i * 4 + 3] > 0.5 ? 'start' : 'middle';
    });
  }
  function place(hot, focus, map = (px, py) => [px, py]) {
    const L = new Float32Array(x.memory.buffer, x.labels(), tags.length * 4);
    desk.classList.toggle('space-pointing', hot >= 0);
    desk.classList.toggle('space-focused', focus >= 0);
    tags.forEach((a, i) => {
      const [px, py] = map(L[i * 4], L[i * 4 + 1]);
      const y = i === focus ? Math.max(72, py) : py;
      a.style.translate = `${px.toFixed(1)}px ${y.toFixed(1)}px`;
      a.hidden = L[i * 4 + 2] < 0.5;
      a.classList.toggle('is-hot', i === hot);
      a.classList.toggle('is-focus', i === focus);
    });
  }
}

if (typeof document !== 'undefined') init(document).catch((e) => console.error(e));
