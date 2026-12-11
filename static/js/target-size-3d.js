// 3D view of the Rust target/ measurements: each cube is a slice of disk.
// Drawn on a 2D canvas with a small orthographic projection (no libraries),
// after the "Inside the link" Compact Wild study. Numbers match the tables.
const MODES = {
  retention: {
    unit: 1,
    unitLabel: "1 cube = 1 GiB",
    proto: "Active retention",
    verb: "with active retention",
    projects: [
      ["Bevy", "6 configs", 100.48, 34.62],
      ["Polars", "3 configs", 26.63, 9.83],
      ["Nushell", "3 configs", 30.13, 11.32],
      ["Ruff", "3 configs", 14.70, 5.64],
      ["uv", "3 configs", 28.55, 11.11],
    ],
  },
  compact: {
    unit: 0.1,
    unitLabel: "1 cube = 0.1 GiB",
    proto: "Compact rustc + Wild",
    verb: "with compact rustc + Wild artifacts",
    projects: [
      ["Bevy", "1 config", 12.514, 2.582],
      ["Polars", "1 config", 8.145, 1.489],
      ["Nushell", "1 config", 5.850, 1.498],
    ],
  },
};
const COLS = 5, ROWS = 4, PER_LAYER = COLS * ROWS, LAYERS = 7;
const EDGE = 0.4, PITCH = 0.48;
const COLOR = { ordinary: "#8f9a84", kept: "#b2d791", gone: "#dda77e", base: "#343f35", metal: "#6c776b" };

const root = document.getElementById("ts-theater");
if (root) init(root);

function init(root) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canvases = [...root.querySelectorAll("canvas")];
  const modeButtons = [...root.querySelectorAll("[data-mode]")];
  const projectBox = root.querySelector(".ts-theater-projects");
  const play = root.querySelector(".ts-theater-play");
  const summary = root.querySelector(".ts-theater-summary");
  const unit = root.querySelector(".ts-theater-unit");
  const outs = { ordinary: root.querySelector("[data-out=ordinary]"), proto: root.querySelector("[data-out=proto]"), protoName: root.querySelector("[data-out=proto-name]") };
  let mode = "retention", index = 0, t = reduced.matches ? 1 : 0, playing = false, last = 0, dirty = true;
  let yaw = 0.42, pitch = 0.46;

  for (const el of root.querySelectorAll("[hidden]")) el.hidden = false;

  function current() { return MODES[mode].projects[index]; }
  function fmt(v) { return (v >= 10 ? v.toFixed(2) : v.toFixed(mode === "compact" ? 3 : 2)) + " GiB"; }

  function buildProjects() {
    projectBox.replaceChildren(...MODES[mode].projects.map(([name], i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = name;
      b.setAttribute("aria-pressed", String(i === index));
      b.addEventListener("click", () => { index = i; restart(); });
      return b;
    }));
  }

  function describe() {
    const [name, configs, before, after] = current();
    const saved = before - after, pct = (saved / before * 100).toFixed(1);
    outs.ordinary.textContent = fmt(before);
    outs.proto.textContent = `${fmt(after)} · −${pct}%`;
    outs.protoName.textContent = MODES[mode].proto;
    unit.textContent = MODES[mode].unitLabel;
    summary.textContent = `${name} (${configs}): ordinary target/ ${fmt(before)}; ${MODES[mode].verb} ${fmt(after)}, so ${fmt(saved)} (${pct}%) reclaimed. Full numbers are in the tables below.`;
    modeButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
    [...projectBox.children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === index)));
  }

  function syncPlay() { play.textContent = playing ? "Ⅱ Pause" : t >= 1 ? "↺ Replay" : "▶ Play"; }

  let raf = 0, inView = !('IntersectionObserver' in window);
  function schedule() {
    if (!raf && inView && !document.hidden && (playing || dirty)) raf = requestAnimationFrame(frame);
  }
  function invalidate() { dirty = true; schedule(); }
  function visibility() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0; last = 0; schedule();
  }

  function restart() {
    describe();
    t = reduced.matches ? 1 : 0;
    playing = !reduced.matches;
    last = 0;
    invalidate();
    syncPlay();
  }

  modeButtons.forEach((b) => b.addEventListener("click", () => {
    if (mode === b.dataset.mode) return;
    mode = b.dataset.mode;
    index = 0;
    buildProjects();
    restart();
  }));
  play.addEventListener("click", () => {
    if (t >= 1) { t = 0; playing = true; } else playing = !playing;
    if (reduced.matches && playing) { t = 1; playing = false; }
    last = 0; invalidate(); syncPlay();
  });
  root.querySelector(".ts-theater-reset").addEventListener("click", () => { yaw = 0.42; pitch = 0.46; invalidate(); });

  for (const c of canvases) {
    let point = null;
    c.addEventListener("pointerdown", (e) => { point = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); });
    c.addEventListener("pointermove", (e) => {
      if (!point) return;
      yaw = Math.max(-0.75, Math.min(0.75, yaw + (e.clientX - point[0]) * 0.007));
      pitch = Math.max(0.2, Math.min(0.9, pitch + (e.clientY - point[1]) * 0.005));
      point = [e.clientX, e.clientY];
      invalidate();
    });
    const up = () => { point = null; };
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
  }

  const shades = new Map();
  function shade(hex, k) {
    let a = shades.get(hex);
    if (!a) { a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); shades.set(hex, a); }
    return `rgb(${a.map((v) => Math.min(255, Math.round(v * k))).join(",")})`;
  }
  const ease = (p) => p * p * (3 - 2 * p);

  function render(c, proto) {
    const ctx = c.getContext("2d"), w = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const scale = Math.min(w / 4.3, h / 6.1), cy = h * 0.83;
    const cs = Math.cos(yaw), sn = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const project = ([x, y, z]) => { const zz = x * sn + z * cs; return [w / 2 + scale * (x * cs - z * sn), cy + scale * (zz * sp - y * cp), zz * cp + y * sp]; };
    const line = (a, b, col, width = 1) => { const p = project(a), q = project(b); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.strokeStyle = col; ctx.lineWidth = width; ctx.stroke(); };

    for (let j = -8; j <= 8; j++) { line([j * 0.4, 0, -3.2], [j * 0.4, 0, 3.2], "#a9bf9612"); line([-3.2, 0, j * 0.4], [3.2, 0, j * 0.4], "#a9bf9612"); }

    const solids = [], ghosts = [];
    function box(x, y, z, a, b, d, color, alpha = 1, tone = 1) {
      const v = [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]
        .map(([i, j, k]) => project([x + i * a / 2, y + j * b, z + k * d / 2]));
      const faces = [[[4, 5, 6, 7], 1], [[3, 2, 6, 7], 0.7], [sn >= 0 ? [1, 2, 6, 5] : [0, 3, 7, 4], 0.5]]
        .map(([idx, light]) => ({ pts: idx.map((i) => v[i]), color: shade(color, light * tone) }));
      solids.push({ key: project([x, y + b / 2, z])[2], faces, alpha });
    }

    // Plinth, as in the atlas scenes.
    box(0, -0.2, 0, COLS * PITCH + 0.5, 0.12, ROWS * PITCH + 0.5, COLOR.base);
    box(0, -0.08, 0, COLS * PITCH + 0.24, 0.08, ROWS * PITCH + 0.24, COLOR.metal);

    const [, , before, after] = current();
    const u = MODES[mode].unit, total = before / u, kept = after / u;
    const n = Math.ceil(total), keptWhole = Math.floor(kept);
    const goneCount = n - keptWhole;
    let topY = 0;
    for (let i = 0; i < n; i++) {
      const layer = Math.floor(i / PER_LAYER), cell = i % PER_LAYER;
      const x = ((cell % COLS) - (COLS - 1) / 2) * PITCH, z = (Math.floor(cell / COLS) - (ROWS - 1) / 2) * PITCH;
      const y = layer * PITCH;
      const full = i < n - 1 ? 1 : total - (n - 1);
      const tone = 0.93 + 0.07 * ((cell + layer) % 2);
      if (!proto) { box(x, y, z, EDGE, EDGE * full, EDGE, COLOR.ordinary, 1, tone); topY = y + EDGE * full; continue; }
      if (i < keptWhole) { box(x, y, z, EDGE, EDGE, EDGE, COLOR.kept, 1, tone); topY = Math.max(topY, y + EDGE); continue; }
      if (i === keptWhole && kept > keptWhole) {
        // The retained remainder stays as a partial cube; its upper part is reclaimed.
        const part = kept - keptWhole;
        box(x, y, z, EDGE, EDGE * part, EDGE, COLOR.kept);
        topY = Math.max(topY, y + EDGE * part);
      }
      const rank = n - 1 - i; // top cubes leave first
      const start = 0.08 + 0.6 * (rank / Math.max(1, goneCount)), p = ease(Math.max(0, Math.min(1, (t - start) / 0.3)));
      const baseY = i === keptWhole ? y + EDGE * (kept - keptWhole) : y;
      const height = i === keptWhole ? EDGE * (Math.min(full, 1) - (kept - keptWhole)) : EDGE * full;
      if (height <= 0.001) continue;
      if (p < 1) box(x, baseY + p * 1.7, z, EDGE, height, EDGE, COLOR.gone, 1 - p);
      if (p > 0) ghosts.push({ x, y: baseY, z, height, alpha: 0.3 * p });
    }

    solids.sort((a, b) => a.key - b.key);
    ctx.lineJoin = "round";
    for (const s of solids) {
      ctx.globalAlpha = s.alpha;
      for (const f of s.faces) {
        ctx.beginPath();
        f.pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
        ctx.fillStyle = f.color;
        ctx.fill();
        ctx.strokeStyle = "#18201890";
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    for (const g of ghosts) {
      const a = EDGE / 2, col = `rgba(221,167,126,${g.alpha})`;
      const c8 = [[-a, 0, -a], [a, 0, -a], [a, 0, a], [-a, 0, a]];
      for (let k = 0; k < 4; k++) {
        const [x1, , z1] = c8[k], [x2, , z2] = c8[(k + 1) % 4];
        line([g.x + x1, g.y + g.height, g.z + z1], [g.x + x2, g.y + g.height, g.z + z2], col);
        line([g.x + x1, g.y, g.z + z1], [g.x + x1, g.y + g.height, g.z + z1], col, 0.6);
      }
    }
    // Height label beside the tower.
    const labelAt = project([COLS * PITCH / 2 + 0.3, Math.max(topY, 0.2), -ROWS * PITCH / 2]);
    ctx.font = `${w < 300 ? 11 : 12}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.fillStyle = proto ? "#c8e7a8" : "#d0d7c6";
    ctx.fillText(fmt(proto ? after : before), Math.min(w - 88, labelAt[0]), Math.max(14, labelAt[1]));
    if (proto && t >= 0.75) {
      const ghostTop = project([-COLS * PITCH / 2 - 0.25, Math.ceil(total / PER_LAYER) * PITCH, -ROWS * PITCH / 2]);
      ctx.globalAlpha = Math.min(1, (t - 0.75) / 0.2);
      ctx.textAlign = "right";
      ctx.fillStyle = "#e6b48c";
      ctx.fillText(`−${fmt(before - after)}`, Math.max(88, ghostTop[0]), Math.max(14, ghostTop[1]));
      ctx.globalAlpha = 1;
    }
  }

  function frame(now) {
    raf = 0;
    if (!inView || document.hidden) return;
    if (playing) {
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      t = Math.min(1, t + dt / 3.4);
      if (t >= 1) { playing = false; syncPlay(); }
      dirty = true;
    }
    last = now;
    if (dirty) { canvases.forEach((c, i) => render(c, i === 1)); dirty = false; }
    schedule();
  }

  new ResizeObserver(invalidate).observe(root.querySelector(".ts-theater-stage"));
  document.addEventListener("visibilitychange", visibility);
  reduced.addEventListener?.("change", () => {
    if (reduced.matches) { playing = false; t = 1; }
    syncPlay(); invalidate();
  });

  buildProjects();
  describe();
  let first = true;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (first && inView) {
        first = false;
        if (!reduced.matches && t === 0) playing = true;
        syncPlay();
      }
      visibility();
    }).observe(root);
  } else { t = 1; }
  syncPlay();
  schedule();
}
