// The home page's Space: every project as a small working machine on one glass
// slab, rendered in WebGPU from Sculta parts (static/space/*.glb, sources in
// design/space/parts). The renderer is Bomain's (projects/softmap
// web/machine3d.html): instanced parts, GGX with key, fill and rim lights, a
// key-light shadow map, AgX tone mapping and 4x MSAA.
//
// `scene(t, layout, lift)` is pure, so scripts/space-poster.mjs can dump the
// same instances for the FFrames still. Without WebGPU the page keeps the
// folder grid; desk.js still opens the windows.

// ---- Scene ----------------------------------------------------------------

export const KEYS = ['bomain', 'softmap', 'imre', 'cargo', 'wedeo', 'triage', 'riir', 'areweguiyet'];

// Linear-ish RGB for each project's colour (desk.css --c), and shared tints.
const C = {
  bomain: [0.18, 0.54, 0.47], softmap: [0.24, 0.45, 0.70], imre: [0.75, 0.38, 0.18], cargo: [0.63, 0.49, 0.12],
  wedeo: [0.54, 0.30, 0.63], triage: [0.18, 0.48, 0.31], riir: [0.69, 0.26, 0.26], areweguiyet: [0.34, 0.41, 0.49],
};
const GREEN = [0.42, 1.0, 0.24];
const glow = (c, k = 1.6) => [c[0] * k, c[1] * k, c[2] * k, 3];          // emissive, opaque
const halo = (c, a = 0.18, k = 1.2) => [c[0] * k, c[1] * k, c[2] * k, 2 + a]; // emissive, translucent
const solid = (c, k = 1) => [c[0] * k, c[1] * k, c[2] * k, 1];
const glass = (c, a = 0.3) => [c[0], c[1], c[2], a];

/** Where the plots sit: 4 x 2 on a wide screen, 2 x 4 on a tall one. */
export function layout(aspect) {
  const tall = aspect < 0.9, cols = tall ? 2 : 4, rows = tall ? 4 : 2, pitch = 14;
  const plots = KEYS.map((key, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    return { key, x: (c - (cols - 1) / 2) * pitch, y: ((rows - 1) / 2 - r) * pitch };
  });
  return { tall, cols, rows, pitch, w: (cols - 1) * pitch + 8, d: (rows - 1) * pitch + 8, plots };
}

const TOP = 0.35; // plot top

// One instance: a part placed by the centre of its base, sized in world units.
// The renderer turns `dims` into a scale from the part's own bounds.
const P = (out, model, x, y, z, dx, dy, dz, tint) => out.push({ model, base: [x, y, z], dims: [dx, dy, dz], tint });


// Each project's machine, in plot-local coordinates (origin at the plot centre, z up from the plot top).
// One clear silhouette each, in the project's colour against graphite; at most one slow motion.
const MACHINES = {
  bomain(t, P) {
    // Memory as byte cubes, one of them lit.
    const lit = Math.floor(t / 3) % 8;
    for (let i = 0; i < 8; i++) P('cube', (i % 2 - 0.5) * 1.5, (Math.floor(i / 2) % 2 - 0.5) * 1.5, Math.floor(i / 4) * 1.45, 1.35, 1.35, 1.35, i === lit ? glow(GREEN, 0.8) : solid([0.78, 0.82, 0.8]));
  },
  softmap(t, P) {
    // Three modules, joined.
    const n = [[-1.8, 1.2, 1.2], [1.8, 1.2, 2.0], [0, -1.6, 1.5]];
    P('rodx', 0, 1.2, 0.1, 3.6, 0.1, 0.1, solid(C.softmap, 1.3));
    P('rody', 0, -0.2, 0.1, 0.1, 2.8, 0.1, solid(C.softmap, 1.3));
    for (const [x, y, h] of n) P('block', x, y, 0, 1.5, 1.5, h, solid(C.softmap, 1.1));
  },
  imre(t, P) {
    // One compiler, four backends.
    P('block', 0, 1.3, 0, 3.6, 1.6, 1.4, solid([0.24, 0.26, 0.28]));
    [[0.45, 0.6, 1.0], [0.6, 0.42, 0.95], [0.95, 0.5, 0.3], [0.92, 0.78, 0.28]].forEach((c, i) => P('block', -2.4 + i * 1.6, -1.6, 0, 1.0, 1.0, 0.8, solid(c)));
  },
  cargo(t, P) {
    // Crates, the last one built.
    for (const [x, z] of [[-0.8, 0], [0.8, 0]]) P('crate', x, 0, z, 1.5, 1.5, 1.5, solid([0.66, 0.52, 0.28]));
    P('crate', 0, 0, 1.55, 1.5, 1.5, 1.5, solid(GREEN, 0.75));
  },
  wedeo(t, P) {
    // A waveform.
    for (let i = 0; i < 7; i++) {
      const h = 0.5 + 2.2 * Math.abs(Math.sin(i * 0.95 + 0.5)) * (0.9 + 0.1 * Math.sin(t * 1.1 + i));
      P('block', (i - 3) * 0.75, 0, 0, 0.45, 0.45, h, solid(C.wedeo, 1.5));
    }
  },
  triage(t, P) {
    // An issue tied to a line of code.
    P('block', 0, -1.2, 0, 4.4, 2.6, 0.18, solid([0.18, 0.2, 0.22]));
    [[3.4, -0.6], [2.2, -1.2], [3.0, -1.8]].forEach(([w, y], i) => P('panel', -1.8 + w / 2, y, 0.18, w, 0.18, 0.03, i === 1 ? solid(C.triage, 1.8) : solid([0.38, 0.4, 0.42])));
    const z = 2.4 + 0.1 * Math.sin(t * 0.7);
    P('panel', 0.4, 1.8, z, 2.6, 1.6, 0.1, solid([0.84, 0.88, 0.86]));
    P('rodz', 0.4, -1.2, 0.21, 0.06, 0.06, z - 0.21, solid(C.triage, 1.6));
  },
  riir(t, P) {
    // Books, some rewritten in Rust.
    for (let i = 0; i < 8; i++) P('panel', (i - 3.5) * 0.6, 0, 0, 0.42, 1.4, 1.8 + 0.5 * Math.abs(Math.sin(i * 2.3)), [1, 4, 6].includes(i) ? solid([0.78, 0.33, 0.14]) : solid([0.44, 0.46, 0.49]));
  },
  areweguiyet(t, P) {
    // Two app windows.
    for (let i = 0; i < 2; i++) {
      const x = -0.6 + i * 1.2, y = 0.8 - i * 1.6, z = 0.3 + i * 0.3;
      P('panel', x, y, z, 4.0, 0.08, 2.5, glass([0.62, 0.7, 0.82], 0.32));
      P('panel', x, y, z + 2.2, 4.0, 0.1, 0.3, solid(C.areweguiyet, 1.5));
    }
  },
};

/**
 * Every instance at time t. `lift` maps a project key to 0..1 (hover/focus).
 * Returns { insts, labels }: insts as { model, base, dims, tint }, labels as { key, at } (world points).
 */
export function scene(t, lay, lift = {}) {
  const insts = [], labels = [];
  for (const plot of lay.plots) {
    const k = lift[plot.key] ?? 0, up = k * 0.4, c = C[plot.key];
    P(insts, 'plot', plot.x, plot.y, up - 0.25, 7.6, 7.6, TOP, solid([0.016, 0.018, 0.02]));
    if (k > 0.01) {   // hover: the plot's rim in its colour
      const e = halo(c, k * 0.9, 1.6), z = up + TOP - 0.28;
      P(insts, 'rodx', plot.x, plot.y - 3.82, z, 7.0, 0.06, 0.06, e);
      P(insts, 'rodx', plot.x, plot.y + 3.82, z, 7.0, 0.06, 0.06, e);
      P(insts, 'rody', plot.x - 3.82, plot.y, z, 0.06, 7.0, 0.06, e);
      P(insts, 'rody', plot.x + 3.82, plot.y, z, 0.06, 7.0, 0.06, e);
    }
    const local = (model, x, y, z, dx, dy, dz, tint) => P(insts, model, plot.x + x, plot.y + y, up + TOP - 0.25 + z, dx, dy, dz, tint);
    MACHINES[plot.key](t, local);
    labels.push({ key: plot.key, at: [plot.x, plot.y - 4.3, up] });
  }
  return { insts, labels };
}

/** The camera for a viewport: a perspective view from the front-left, framed to the slab. */
export function camera(lay, aspect, yaw = 0, pitch = 0) {
  const fov = (lay.tall ? 22 : 18) * Math.PI / 180;
  const az = yaw * Math.PI / 180, el = ((lay.tall ? 60 : 52) + pitch) * Math.PI / 180;
  const dir = [Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el), Math.sin(el)];
  const target = [0, 0.4, 0.6];
  const corners = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const z of [0, 3.5]) corners.push([sx * lay.w / 2, sy * lay.d / 2, z]);
  let dist = 60;
  for (let k = 0; k < 4; k++) {
    const eye = target.map((v, i) => v + dir[i] * dist);
    const vp = M4.mul(M4.persp(fov, aspect, 1, 400), M4.look(eye, target, [0, 0, 1]));
    let ext = 0;
    for (const p of corners) {
      const q = project(vp, p);
      ext = Math.max(ext, Math.abs(q[0]) / 0.78, Math.abs(q[1]) / (lay.tall ? 0.76 : 0.72));
    }
    dist *= ext;
  }
  const eye = target.map((v, i) => v + dir[i] * dist);
  const vp = M4.mul(M4.persp(fov, aspect, 1, 400), M4.look(eye, target, [0, 0, 1]));
  const key = [-0.45, -0.75, 1.15], kl = Math.hypot(...key), kn = key.map((v) => v / kl);
  const span = Math.max(lay.w, lay.d) * 0.62 + 4;
  const lvp = M4.mul(M4.ortho(-span, span, -span, span, 1, 200), M4.look(kn.map((v) => v * 80), [0, 0, 0], [0, 0, 1]));
  return { vp, lvp, eye, key: kn, bg: [0.039, 0.047, 0.059] };
}

/** World point to clip-space x, y (-1..1) and depth. */
export function project(vp, p) {
  const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12];
  const y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
  const z = vp[2] * p[0] + vp[6] * p[1] + vp[10] * p[2] + vp[14];
  const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
  return [x / w, y / w, z / w];
}

// Column-major 4x4 matrices, WebGPU clip space (depth 0..1).
export const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, f / (n - f), -1, 0, 0, n * f / (n - f), 0]); },
  ortho(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, 1 / (n - f), 0, (l + r) / (l - r), (t + b) / (b - t), n / (n - f), 1]); },
  look(eye, tg, up) {
    const sub = (a, b) => a.map((v, i) => v - b[i]), nrm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = nrm(sub(eye, tg)), x = nrm(cross(up, z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
  },
};

// ---- Parts ----------------------------------------------------------------

// A Sculta GLB as one triangle list: position, normal, base colour, metallic, roughness (11 floats per vertex).
// glTF is y-up; the world is z-up with y running away from the viewer: (x, y, z) -> (x, -z, y).
// Reads quantised GLBs (KHR_mesh_quantization), node trees, transforms and EXT_mesh_gpu_instancing.
export function readGlb(buffer) {
  const h = new DataView(buffer), len = h.getUint32(12, true), bin = 28 + len;
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, len)));
  const KIND = { 5120: ['getInt8', 1, 127], 5121: ['getUint8', 1, 255], 5122: ['getInt16', 2, 32767], 5123: ['getUint16', 2, 65535], 5125: ['getUint32', 4], 5126: ['getFloat32', 4] };
  const acc = (i) => { const a = gltf.accessors[i], b = gltf.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const [get, size, max] = KIND[a.componentType], stride = b.byteStride || n * size, at = bin + (b.byteOffset || 0) + (a.byteOffset || 0);
    const out = new Float32Array(a.count * n);
    for (let e = 0; e < a.count; e++) for (let c = 0; c < n; c++) {
      const v = h[get](at + e * stride + c * size, true); out[e * n + c] = a.normalized ? Math.max(v / max, -1) : v; }
    return out; };
  const local = (n) => { if (n.matrix) return n.matrix;
    const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [a, b, c] = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b,
      2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, t[0], t[1], t[2], 1]; };
  const mul = (a, b) => { const o = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const verts = [], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  const stack = gltf.scenes[gltf.scene ?? 0].nodes.map((id) => [id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]]);
  while (stack.length) {
    const [id, parent] = stack.pop(), n = gltf.nodes[id], m = mul(parent, local(n));
    for (const c of n.children || []) stack.push([c, m]);
    if (n.mesh === undefined) continue;
    const inst = n.extensions?.EXT_mesh_gpu_instancing?.attributes, places = [m];
    if (inst) {
      const [T, R, S] = ['TRANSLATION', 'ROTATION', 'SCALE'].map((k) => inst[k] === undefined ? null : acc(inst[k]));
      places.length = 0;
      for (let i = 0; i < gltf.accessors[inst.TRANSLATION ?? inst.ROTATION ?? inst.SCALE].count; i++)
        places.push(mul(m, local({ translation: T && T.slice(i * 3, i * 3 + 3), rotation: R && R.slice(i * 4, i * 4 + 4), scale: S && S.slice(i * 3, i * 3 + 3) })));
    }
    for (const m of places) {
      const ca = cross([m[4], m[5], m[6]], [m[8], m[9], m[10]]), cb = cross([m[8], m[9], m[10]], [m[0], m[1], m[2]]), cc = cross([m[0], m[1], m[2]], [m[4], m[5], m[6]]);
      for (const p of gltf.meshes[n.mesh].primitives) {
        const pos = acc(p.attributes.POSITION), norm = acc(p.attributes.NORMAL);
        const mat = gltf.materials?.[p.material] || {}, pbr = mat.pbrMetallicRoughness || {}, base = pbr.baseColorFactor || [1, 1, 1, 1];
        const col = base.slice(0, 3), metal = pbr.metallicFactor ?? 1, rough = pbr.roughnessFactor ?? 1;
        const order = p.indices === undefined ? Array.from({ length: pos.length / 3 }, (_, i) => i) : acc(p.indices);
        for (const v of order) { const k = v * 3, [x, y, z] = [pos[k], pos[k + 1], pos[k + 2]], [a, b, c] = [norm[k], norm[k + 1], norm[k + 2]];
          const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14];
          const N = [0, 1, 2].map((i) => ca[i] * a + cb[i] * b + cc[i] * c), l = Math.hypot(...N) || 1;
          const w = [X, -Z, Y];
          for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], w[i]); hi[i] = Math.max(hi[i], w[i]); }
          verts.push(...w, N[0] / l, -N[2] / l, N[1] / l, ...col, metal, rough); }
      }
    }
  }
  return { data: new Float32Array(verts), lo, size: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]] };
}

/** A placed instance ({ model, base, dims, tint }) as the renderer's { at, s }: the part's bounds fitted to dims. */
export function place(o, models) {
  const m = models[o.model], s = o.dims.map((d, i) => d / (m.size[i] || 1));
  const at = [o.base[0] - (m.lo[0] + m.size[0] / 2) * s[0], o.base[1] - (m.lo[1] + m.size[1] / 2) * s[1], o.base[2] - m.lo[2] * s[2]];
  return { model: o.model, at, s, tint: o.tint };
}

/** Alpha as drawn: tint.a >= 2 marks an emissive part, with alpha tint.a - 2 (3 = opaque). */
const alphaOf = (a) => (a >= 2 ? Math.min(a - 2, 1) : a);

// ---- Renderer -------------------------------------------------------------

const SHADE = /* wgsl */`
  struct U { vp: mat4x4f, lvp: mat4x4f, eye: vec4f, key: vec4f };
  @group(0) @binding(0) var<uniform> u: U;
  @group(0) @binding(1) var shadowMap: texture_depth_2d;
  @group(0) @binding(2) var shadowSamp: sampler_comparison;
  struct VI { @location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f, @location(3) mr: vec2f,
              @location(4) at: vec3f, @location(5) s: vec3f, @location(6) tint: vec4f };
  struct VO { @builtin(position) pos: vec4f, @location(0) w: vec3f, @location(1) n: vec3f, @location(2) c: vec4f, @location(3) mr: vec2f };
  @vertex fn vs(i: VI) -> VO {
    var o: VO; let w = i.p * i.s + i.at;
    o.pos = u.vp * vec4f(w, 1); o.w = w; o.n = normalize(i.n / i.s); o.c = vec4f(i.c * i.tint.rgb, i.tint.a); o.mr = i.mr; return o;
  }
  @vertex fn vsShadow(i: VI) -> @builtin(position) vec4f { return u.lvp * vec4f(i.p * i.s + i.at, 1); }
  const PI = 3.14159265;
  fn ggx(N: vec3f, V: vec3f, L: vec3f, base: vec3f, metal: f32, rough: f32) -> vec3f {
    let H = normalize(V + L); let a = rough * rough; let a2 = a * a;
    let nl = max(dot(N, L), 0.0); let nv = max(dot(N, V), 1e-3); let nh = max(dot(N, H), 0.0); let vh = max(dot(V, H), 0.0);
    let d = a2 / (PI * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
    let k = (rough + 1.0) * (rough + 1.0) / 8.0;
    let g = (nv / (nv * (1.0 - k) + k)) * (nl / (nl * (1.0 - k) + k));
    let f0 = mix(vec3f(0.04), base, metal); let f = f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
    let spec = d * g * f / (4.0 * nv * max(nl, 1e-3) + 1e-4);
    let diff = (1.0 - f) * (1.0 - metal) * base / PI;
    return (diff + spec) * nl;
  }
  // AgX base (Troy Sobotka's AgX, Benjamin Wrensch's polynomial fit). Output is display-encoded.
  fn agx(c: vec3f) -> vec3f {
    let m = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336,
                    0.0792237451477643, 0.0791661274605434, 0.879142973793104);
    let mi = mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                     -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
    let lo = -12.47393; let hi = 4.026069;
    var v = clamp(log2(max(m * c, vec3f(1e-10))), vec3f(lo), vec3f(hi)); v = (v - lo) / (hi - lo);
    let x2 = v * v; let x4 = x2 * x2;
    v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
    return clamp(mi * v, vec3f(0), vec3f(1));
  }
  fn shadow(w: vec3f, n: vec3f) -> f32 {
    let q = u.lvp * vec4f(w + n * 0.04, 1); let uv = vec2f(q.x * 0.5 + 0.5, 0.5 - q.y * 0.5);
    let px = 1.0 / f32(textureDimensions(shadowMap).x); var s = 0.0;
    for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
      s += textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(f32(x), f32(y)) * px, q.z - 0.002); } }
    let inside = all(uv > vec2f(0)) && all(uv < vec2f(1)) && q.z < 1.0;
    return select(1.0, s / 9.0, inside);
  }
  fn light(w: vec3f, nIn: vec3f, base: vec3f, metal: f32, rough: f32) -> vec3f {
    let V = normalize(u.eye.xyz - w); var N = normalize(nIn); if (dot(N, V) < 0.0) { N = -N; }
    let key = normalize(u.key.xyz); let fill = normalize(vec3f(0.8, -0.35, 0.45)); let rim = normalize(vec3f(0.15, 0.9, 0.6));
    var c = ggx(N, V, key, base, metal, rough) * vec3f(1.0, 0.97, 0.93) * 2.2 * shadow(w, N);
    c += ggx(N, V, fill, base, metal, rough) * vec3f(0.70, 0.85, 1.0) * 0.8;
    c += ggx(N, V, rim, base, metal, rough) * vec3f(0.9, 0.95, 1.0) * 0.8;
    let sky = mix(vec3f(0.10, 0.11, 0.11), vec3f(0.30, 0.36, 0.38), N.z * 0.5 + 0.5);
    let R = reflect(-V, N); let env = mix(vec3f(0.04, 0.06, 0.05), vec3f(0.45, 0.6, 0.5), smoothstep(-0.2, 0.7, R.z));
    let f0 = mix(vec3f(0.04), base, metal);
    let fr = f0 + (max(vec3f(1.0 - rough), f0) - f0) * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    c += base * (1.0 - metal) * sky * 0.5 + env * fr * mix(0.35, 1.0, metal) * (1.0 - rough * 0.6);
    return c;
  }
  @fragment fn fs(i: VO) -> @location(0) vec4f {
    if (i.c.a >= 1.5) {   // emissive: the tint is the light it gives off
      let a = min(i.c.a - 2.0, 1.0);
      return vec4f(agx(i.c.rgb * 2.2), a);
    }
    let c = light(i.w, i.n, i.c.rgb, i.mr.x, i.mr.y);
    return vec4f(agx(c * 1.1), i.c.a);
  }`;

async function makeRenderer(canvas, models) {
  const adapter = await navigator.gpu.requestAdapter();
  const device = await adapter.requestDevice();
  device.lost.then((i) => { if (i.reason !== 'destroyed') console.error('webgpu device lost: ' + i.message); });
  const ctx = canvas.getContext('webgpu'), format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'opaque' });
  const mod = device.createShaderModule({ code: SHADE });
  const vbuf = new Map();
  for (const [k, m] of Object.entries(models)) {
    const b = device.createBuffer({ size: m.data.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(b, 0, m.data); vbuf.set(k, b);
  }
  const MAXI = 4096, IST = 10, SAMPLES = 4, SH = 2048;
  const ibuf = device.createBuffer({ size: MAXI * IST * 4, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
  const ubuf = device.createBuffer({ size: 160, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const subuf = device.createBuffer({ size: 160, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const shadowTex = device.createTexture({ size: [SH, SH], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
  const vlayout = [
    { arrayStride: 44, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' },
      { shaderLocation: 2, offset: 24, format: 'float32x3' }, { shaderLocation: 3, offset: 36, format: 'float32x2' }] },
    { arrayStride: IST * 4, stepMode: 'instance', attributes: [{ shaderLocation: 4, offset: 0, format: 'float32x3' },
      { shaderLocation: 5, offset: 12, format: 'float32x3' }, { shaderLocation: 6, offset: 24, format: 'float32x4' }] },
  ];
  const bgl = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: {} },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
    { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'comparison' } }] });
  const sbgl = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: {} }] });
  const layout = device.createPipelineLayout({ bindGroupLayouts: [bgl] });
  const blend = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
  const pipe = (opts) => device.createRenderPipeline({ layout, vertex: { module: mod, entryPoint: 'vs', buffers: vlayout },
    fragment: { module: mod, entryPoint: 'fs', targets: [{ format, blend: opts.blend ? blend : undefined }] },
    primitive: { topology: 'triangle-list', cullMode: opts.cull || 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: opts.write, depthCompare: 'less-equal' }, multisample: { count: SAMPLES } });
  const opaque = pipe({ write: true }), glassBack = pipe({ write: false, blend: true, cull: 'front' }), glassFront = pipe({ write: false, blend: true, cull: 'back' });
  const shadowPipe = device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [sbgl] }),
    vertex: { module: mod, entryPoint: 'vsShadow', buffers: vlayout }, primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 3, depthBiasSlopeScale: 2.5 } });
  const bind = device.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: { buffer: ubuf } }, { binding: 1, resource: shadowTex.createView() },
    { binding: 2, resource: device.createSampler({ compare: 'less', magFilter: 'linear', minFilter: 'linear' }) }] });
  const sbind = device.createBindGroup({ layout: sbgl, entries: [{ binding: 0, resource: { buffer: subuf } }] });
  let color = null, depth = null;

  return { device, draw(placed, cam) {
    const W = canvas.width, H = canvas.height;
    if (!color || color.width !== W || color.height !== H) {
      color?.destroy(); depth?.destroy();
      color = device.createTexture({ size: [W, H], format, sampleCount: SAMPLES, usage: GPUTextureUsage.RENDER_ATTACHMENT });
      depth = device.createTexture({ size: [W, H], format: 'depth24plus', sampleCount: SAMPLES, usage: GPUTextureUsage.RENDER_ATTACHMENT });
    }
    const u = new Float32Array(40); u.set(cam.vp, 0); u.set(cam.lvp, 16); u.set([...cam.eye, 1], 32); u.set([...cam.key, 0], 36);
    device.queue.writeBuffer(ubuf, 0, u);
    const su = new Float32Array(40); su.set(cam.lvp, 0); device.queue.writeBuffer(subuf, 0, su);
    const dist = (o) => Math.hypot(o.at[0] - cam.eye[0], o.at[1] - cam.eye[1], o.at[2] - cam.eye[2]);
    const solid = placed.filter((o) => alphaOf(o.tint[3]) >= 0.999).sort((a, b) => (a.model < b.model ? -1 : a.model > b.model ? 1 : 0));
    const glass = placed.filter((o) => { const a = alphaOf(o.tint[3]); return a < 0.999 && a > 0.004; }).sort((a, b) => dist(b) - dist(a));
    const all = [...solid, ...glass].slice(0, MAXI), data = new Float32Array(all.length * IST);
    all.forEach((o, i) => data.set([...o.at, ...o.s, ...o.tint], i * IST));
    device.queue.writeBuffer(ibuf, 0, data);
    const runs = [];
    all.forEach((o, i) => { const r = runs[runs.length - 1]; if (r && r[0] === o.model && i !== solid.length) r[2]++; else runs.push([o.model, i, 1]); });
    const enc = device.createCommandEncoder();
    const sp = enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: shadowTex.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } });
    sp.setPipeline(shadowPipe); sp.setBindGroup(0, sbind); sp.setVertexBuffer(1, ibuf);
    for (const [m, first, n] of runs) { if (first >= solid.length || all[first].tint[3] >= 1.5) continue;
      sp.setVertexBuffer(0, vbuf.get(m)); sp.draw(models[m].data.length / 11, n, 0, first); }
    sp.end();
    const bg = cam.bg;
    const p = enc.beginRenderPass({ colorAttachments: [{ view: color.createView(), resolveTarget: ctx.getCurrentTexture().createView(),
        clearValue: { r: bg[0], g: bg[1], b: bg[2], a: 1 }, loadOp: 'clear', storeOp: 'discard' }],
      depthStencilAttachment: { view: depth.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' } });
    p.setBindGroup(0, bind); p.setVertexBuffer(1, ibuf);
    for (const [m, first, n] of runs) {
      p.setVertexBuffer(0, vbuf.get(m));
      const count = models[m].data.length / 11;
      if (first < solid.length) { p.setPipeline(opaque); p.draw(count, n, 0, first); }
      else for (let i = first; i < first + n; i++) { p.setPipeline(glassBack); p.draw(count, 1, 0, i); p.setPipeline(glassFront); p.draw(count, 1, 0, i); }
    }
    p.end();
    device.queue.submit([enc.finish()]);
  } };
}

// ---- Page -----------------------------------------------------------------

/** Which plot a screen point (clip space) is over: intersect the view ray with the plot tops. */
function pick(cam, lay, cx, cy, lift) {
  const inv = invert(cam.vp);
  const a = unproject(inv, cx, cy, 0), b = unproject(inv, cx, cy, 1);
  let best = null;
  for (const plot of lay.plots) {
    const z = TOP - 0.25 + (lift[plot.key] ?? 0) * 0.4, t = (z - a[2]) / (b[2] - a[2]);
    if (!(t > 0)) continue;
    const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
    if (Math.abs(x - plot.x) < 4.2 && Math.abs(y - plot.y) < 4.2 && (!best || t < best.t)) best = { key: plot.key, t };
  }
  return best?.key ?? null;
}
function unproject(inv, x, y, z) {
  const v = [x, y, z, 1], o = [0, 0, 0, 0];
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[r] += inv[k * 4 + r] * v[k];
  return [o[0] / o[3], o[1] / o[3], o[2] / o[3]];
}
function invert(m) {
  const inv = new Float32Array(16), a = m;
  inv[0] = a[5] * a[10] * a[15] - a[5] * a[11] * a[14] - a[9] * a[6] * a[15] + a[9] * a[7] * a[14] + a[13] * a[6] * a[11] - a[13] * a[7] * a[10];
  inv[4] = -a[4] * a[10] * a[15] + a[4] * a[11] * a[14] + a[8] * a[6] * a[15] - a[8] * a[7] * a[14] - a[12] * a[6] * a[11] + a[12] * a[7] * a[10];
  inv[8] = a[4] * a[9] * a[15] - a[4] * a[11] * a[13] - a[8] * a[5] * a[15] + a[8] * a[7] * a[13] + a[12] * a[5] * a[11] - a[12] * a[7] * a[9];
  inv[12] = -a[4] * a[9] * a[14] + a[4] * a[10] * a[13] + a[8] * a[5] * a[14] - a[8] * a[6] * a[13] - a[12] * a[5] * a[10] + a[12] * a[6] * a[9];
  inv[1] = -a[1] * a[10] * a[15] + a[1] * a[11] * a[14] + a[9] * a[2] * a[15] - a[9] * a[3] * a[14] - a[13] * a[2] * a[11] + a[13] * a[3] * a[10];
  inv[5] = a[0] * a[10] * a[15] - a[0] * a[11] * a[14] - a[8] * a[2] * a[15] + a[8] * a[3] * a[14] + a[12] * a[2] * a[11] - a[12] * a[3] * a[10];
  inv[9] = -a[0] * a[9] * a[15] + a[0] * a[11] * a[13] + a[8] * a[1] * a[15] - a[8] * a[3] * a[13] - a[12] * a[1] * a[11] + a[12] * a[3] * a[9];
  inv[13] = a[0] * a[9] * a[14] - a[0] * a[10] * a[13] - a[8] * a[1] * a[14] + a[8] * a[2] * a[13] + a[12] * a[1] * a[10] - a[12] * a[2] * a[9];
  inv[2] = a[1] * a[6] * a[15] - a[1] * a[7] * a[14] - a[5] * a[2] * a[15] + a[5] * a[3] * a[14] + a[13] * a[2] * a[7] - a[13] * a[3] * a[6];
  inv[6] = -a[0] * a[6] * a[15] + a[0] * a[7] * a[14] + a[4] * a[2] * a[15] - a[4] * a[3] * a[14] - a[12] * a[2] * a[7] + a[12] * a[3] * a[6];
  inv[10] = a[0] * a[5] * a[15] - a[0] * a[7] * a[13] - a[4] * a[1] * a[15] + a[4] * a[3] * a[13] + a[12] * a[1] * a[7] - a[12] * a[3] * a[5];
  inv[14] = -a[0] * a[5] * a[14] + a[0] * a[6] * a[13] + a[4] * a[1] * a[14] - a[4] * a[2] * a[13] - a[12] * a[1] * a[6] + a[12] * a[2] * a[5];
  inv[3] = -a[1] * a[6] * a[11] + a[1] * a[7] * a[10] + a[5] * a[2] * a[11] - a[5] * a[3] * a[10] - a[9] * a[2] * a[7] + a[9] * a[3] * a[6];
  inv[7] = a[0] * a[6] * a[11] - a[0] * a[7] * a[10] - a[4] * a[2] * a[11] + a[4] * a[3] * a[10] + a[8] * a[2] * a[7] - a[8] * a[3] * a[6];
  inv[11] = -a[0] * a[5] * a[11] + a[0] * a[7] * a[9] + a[4] * a[1] * a[11] - a[4] * a[3] * a[9] - a[8] * a[1] * a[7] + a[8] * a[3] * a[5];
  inv[15] = a[0] * a[5] * a[10] - a[0] * a[6] * a[9] - a[4] * a[1] * a[10] + a[4] * a[2] * a[9] + a[8] * a[1] * a[6] - a[8] * a[2] * a[5];
  const det = a[0] * inv[0] + a[1] * inv[4] + a[2] * inv[8] + a[3] * inv[12];
  for (let i = 0; i < 16; i++) inv[i] /= det;
  return inv;
}

export async function init(doc = document) {
  const desk = doc.querySelector('.desk'), canvas = doc.querySelector('canvas.space');
  if (!desk || !canvas || !navigator.gpu) return false;
  const adapter = await navigator.gpu.requestAdapter().catch(() => null);
  if (!adapter) return false;
  const parts = Object.fromEntries(Object.entries(canvas.dataset).filter(([k]) => k.startsWith('glb')).map(([k, url]) => [k.slice(3).toLowerCase(), url]));
  let models;
  try {
    models = Object.fromEntries(await Promise.all(Object.entries(parts).map(async ([name, url]) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      return [name, readGlb(await res.arrayBuffer())];
    })));
  } catch (e) { console.warn('space: parts did not load, keeping the folders', e); return false; }
  const r = await makeRenderer(canvas, models).catch((e) => { console.warn('space: no renderer', e); return null; });
  if (!r) return false;

  const folders = new Map([...desk.querySelectorAll('.folder')].map((a) => [a.className.match(/f-([\w-]+)/)?.[1], a]));
  const labels = doc.querySelector('.space-labels');
  const tags = new Map();
  for (const key of KEYS) {
    const a = folders.get(key);
    if (!a) continue;
    const tag = doc.createElement('span');
    tag.className = `space-label f-${key}`;
    tag.textContent = a.dataset.name;
    labels.append(tag);
    tags.set(key, tag);
  }
  const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const lift = Object.fromEntries(KEYS.map((k) => [k, 0]));
  let hover = null, focus = null, pointer = [0, 0], lay = null, cam = null, w = 0, h = 0;
  const t0 = performance.now();

  const resize = () => {
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr));
    lay = layout(w / Math.max(h, 1));
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  let last = performance.now();
  const frame = (now) => {
    const t = still ? 6 : (now - t0) / 1000, dt = Math.min((now - last) / 1000, 0.1); last = now;
    for (const k of KEYS) { const goal = k === hover || k === focus ? 1 : 0; lift[k] += (goal - lift[k]) * Math.min(1, dt * 9); }
    const yaw = still ? 0 : 1.5 * Math.sin(t * 0.08) + pointer[0] * 1.5, pitch = still ? 0 : pointer[1] * -1;
    cam = camera(lay, w / Math.max(h, 1), yaw, pitch);
    const { insts, labels: at } = scene(t, lay, lift);
    r.draw(insts.map((o) => place(o, models)), cam);
    for (const { key, at: p } of at) {
      const tag = tags.get(key); if (!tag) continue;
      const q = project(cam.vp, p);
      tag.style.translate = `${((q[0] + 1) / 2 * w).toFixed(1)}px ${((1 - q[1]) / 2 * h).toFixed(1)}px`;
      tag.classList.toggle('is-hot', key === hover || key === focus);
    }
    if (!still || needs) { needs = false; requestAnimationFrame(frame); }
  };
  let needs = true;
  const kick = () => { if (still && !needs) { needs = true; requestAnimationFrame(frame); } };

  const clip = (e) => { const b = canvas.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2]; };
  canvas.addEventListener('pointermove', (e) => {
    const [x, y] = clip(e); pointer = [x, y];
    hover = cam && pick(cam, lay, x, y, lift);
    canvas.style.cursor = hover ? 'pointer' : '';
    kick();
  });
  canvas.addEventListener('pointerleave', () => { hover = null; canvas.style.cursor = ''; kick(); });
  canvas.addEventListener('click', (e) => {
    const [x, y] = clip(e), key = cam && pick(cam, lay, x, y, lift);
    if (key) folders.get(key)?.click();
    else doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));   // empty slab: close the window
  });
  for (const [key, a] of folders) {
    a.addEventListener('focus', () => { focus = key; kick(); });
    a.addEventListener('blur', () => { if (focus === key) focus = null; kick(); });
  }
  desk.dataset.view = 'space';
  canvas.hidden = false;
  requestAnimationFrame(frame);
  return true;
}

if (typeof document !== 'undefined') init();
