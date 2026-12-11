// The home page scene, drawn by static/js/space.js from what wasm/space
// writes each frame. Passes: sea and sky, boxes (both also mirrored into the
// half-size reflection), bloom down and up, and the final composite.

struct Light { pos: vec4f, col: vec4f }
struct Frame {
  view_proj: mat4x4f,
  cam: vec4f,      // eye, time
  state: vec4f,    // hot, focus, mirror, aspect
  moon: vec4f,
  right: vec4f,    // camera right, tan of half fov x
  up: vec4f,       // camera up, tan of half fov y
  fwd: vec4f,
  lights: array<Light, 8>,
  spare: array<vec4f, 2>,
}
struct Box { p: vec4f, s: vec4f, a: vec4f, e: vec4f }

@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var<storage, read> boxes: array<Box>;
@group(0) @binding(2) var refl: texture_2d<f32>;
@group(0) @binding(3) var samp: sampler;

const PI = 3.14159265;
const MOON = vec3f(0.30, 0.38, 0.58);
const HAZE = vec3f(0.008, 0.010, 0.016);

fn hash2(p: vec2f) -> f32 {
  let q = fract(p * vec2f(123.34, 456.21));
  let r = q + dot(q, q + 45.32);
  return fract(r.x * r.y);
}
fn hash3(p: vec3f) -> f32 { return hash2(p.xy + p.z * 17.13); }

// Height fog plus the glow of every structure's light along the view ray,
// integrated in closed form so the halos cost eight atans per pixel.
fn atmosphere(col: vec3f, ro: vec3f, rd: vec3f, dist: f32) -> vec3f {
  let b = 0.32;
  let a = 0.008;
  let ry = select(rd.y, 1e-4, abs(rd.y) < 1e-4);
  let fog = clamp(a * exp(-ro.y * b) * (1.0 - exp(-dist * ry * b)) / (ry * b), 0.0, 1.0);
  var c = mix(col, HAZE, fog);
  for (var i = 0u; i < 8u; i++) {
    let l = F.lights[i];
    let tc = dot(l.pos.xyz - ro, rd);
    let h = max(length(l.pos.xyz - ro - rd * tc), 0.6);
    let s = (atan((dist - tc) / h) - atan(-tc / h)) / h;
    let near = exp(-max(tc, 0.0) * 0.02);
    c += l.col.rgb * s * 0.010 * near * l.pos.w;
  }
  return c;
}

fn sky(d: vec3f) -> vec3f {
  let h = max(d.y, 0.0);
  var c = mix(HAZE, vec3f(0.001, 0.0015, 0.003), pow(h, 0.3));
  // Stars: one per cell of a direction grid, fading toward the horizon.
  let g = d * 220.0;
  let cell = floor(g);
  let star = hash3(cell);
  if (star > 0.9965) {
    let f = length(fract(g) - 0.5);
    let tw = 0.7 + 0.3 * sin(F.cam.w * (1.0 + star * 3.0) + star * 40.0);
    c += vec3f(0.8, 0.85, 1.0) * smoothstep(0.35, 0.0, f) * smoothstep(0.02, 0.25, h) * (star - 0.9965) * 900.0 * tw;
  }
  return c;
}

struct Full { @builtin(position) pos: vec4f, @location(0) uv: vec2f }

@vertex fn vs_full(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0;
  var o: Full;
  o.pos = vec4f(p, 0.0, 1.0);
  o.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  return o;
}

fn ray(uv: vec2f) -> vec3f {
  let n = vec2f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);
  return normalize(F.fwd.xyz + F.right.xyz * n.x * F.right.w + F.up.xyz * n.y * F.up.w);
}

// Sky as seen in the water: the mirrored pass looks up from below.
@fragment fn fs_sky_mirror(i: Full) -> @location(0) vec4f {
  var d = ray(i.uv);
  d.y = -d.y;
  let eye = vec3f(F.cam.x, -F.cam.y, F.cam.z);
  return vec4f(atmosphere(sky(d), eye, d, 260.0), 1.0);
}

fn waves(p: vec2f, t: f32) -> vec3f {
  var g = vec2f(0.0);
  let dirs = array<vec2f, 5>(vec2f(0.8, 0.6), vec2f(-0.4, 0.9), vec2f(0.95, -0.3), vec2f(-0.7, -0.7), vec2f(0.2, 1.0));
  let freq = array<f32, 5>(0.55, 0.9, 1.7, 2.9, 4.6);
  let amp = array<f32, 5>(0.025, 0.018, 0.012, 0.008, 0.005);
  for (var k = 0; k < 5; k++) {
    let ph = dot(p, dirs[k]) * freq[k] + t * (0.6 + freq[k] * 0.35);
    g += dirs[k] * cos(ph) * freq[k] * amp[k];
  }
  return normalize(vec3f(-g.x, 1.0, -g.y));
}

// Distance in the plane from p to the route segment a..b, which wobbles
// slightly so it reads as drawn on the water.
fn route(p: vec2f, a: vec2f, b: vec2f) -> vec2f {
  let ab = b - a;
  let t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
  let side = normalize(vec2f(-ab.y, ab.x));
  let q = a + ab * t + side * sin(t * PI * 3.0) * 0.6 * sin(t * PI);
  return vec2f(length(p - q), t * length(ab));
}

@fragment fn fs_sea(i: Full) -> @location(0) vec4f {
  let d = ray(i.uv);
  let eye = F.cam.xyz;
  if (d.y >= -1e-4) {
    return vec4f(atmosphere(sky(d), eye, d, 260.0), 1.0);
  }
  let t = -eye.y / d.y;
  let p = eye + d * t;
  let fade = 1.0 / (1.0 + t * 0.035);
  let n = normalize(mix(vec3f(0.0, 1.0, 0.0), waves(p.xz, F.cam.w), fade));
  let size = vec2f(textureDimensions(refl));
  let off = n.xz * vec2f(0.5, 1.2) * fade * 0.03 * smoothstep(4.0, 22.0, t);
  var r = vec3f(0.0);
  // Streak the reflection vertically, as light on rippled water does.
  for (var k = 0; k < 6; k++) {
    let s = f32(k) / 5.0;
    r += textureSampleLevel(refl, samp, i.uv + off + vec2f(0.0, (s - 0.3) * 0.025 * fade), 0.0).rgb;
  }
  r /= 6.0;
  let fr = 0.02 + 0.98 * pow(1.0 - max(dot(n, -d), 0.0), 5.0);
  let k = clamp(fr + 0.14, 0.0, 1.0);
  var c = vec3f(0.003, 0.005, 0.008) * (1.0 - k) + r * k;
  let h = reflect(d, n);
  c += MOON * pow(max(dot(h, F.moon.xyz), 0.0), 600.0) * 0.3;
  // Faint routes between the structures, in tour order.
  var line = 0.0;
  let w = 0.035 + t * 0.0018;
  for (var j = 0u; j < 7u; j++) {
    let a = F.lights[j].pos.xz;
    let b = F.lights[j + 1u].pos.xz;
    let q = route(p.xz, a, b);
    let lit = select(1.0, 2.5, f32(j) == F.state.y || f32(j + 1u) == F.state.y);
    let dash = 0.55 + 0.45 * sin(q.y * 0.9 - F.cam.w * 1.2);
    line += exp(-q.x * q.x / (w * w)) * lit * dash;
  }
  c += vec3f(0.55, 0.65, 0.85) * line * 0.35 * fade;
  return vec4f(atmosphere(c, eye, d, t), 1.0);
}

struct BoxOut {
  @builtin(position) pos: vec4f,
  @location(0) world: vec3f,
  @location(1) n: vec3f,
  @location(2) face: vec2f,       // position on the face, metres
  @location(3) @interpolate(flat) id: u32,
}

@vertex fn vs_box(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> BoxOut {
  let b = boxes[ii];
  let f = vi / 6u;
  let c = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1))[vi % 6u];
  let ns = array<vec3f, 6>(vec3f(1, 0, 0), vec3f(-1, 0, 0), vec3f(0, 1, 0), vec3f(0, -1, 0), vec3f(0, 0, 1), vec3f(0, 0, -1));
  let t1s = array<vec3f, 6>(vec3f(0, 1, 0), vec3f(0, 0, 1), vec3f(0, 0, 1), vec3f(1, 0, 0), vec3f(1, 0, 0), vec3f(0, 1, 0));
  let t2s = array<vec3f, 6>(vec3f(0, 0, 1), vec3f(0, 1, 0), vec3f(1, 0, 0), vec3f(0, 0, 1), vec3f(0, 1, 0), vec3f(1, 0, 0));
  let n = ns[f];
  let local = (n + t1s[f] * c.x + t2s[f] * c.y) * 0.5 * b.s.xyz;
  let cy = cos(b.p.w);
  let sy = sin(b.p.w);
  let rot = vec3f(local.x * cy + local.z * sy, local.y, -local.x * sy + local.z * cy);
  let world = b.p.xyz + rot;
  var o: BoxOut;
  let m = select(1.0, -1.0, F.state.z > 0.5);
  o.pos = F.view_proj * vec4f(world.x, world.y * m, world.z, 1.0);
  if (b.s.w >= 3.0) { o.pos = vec4f(0.0, 0.0, 2.0, 1.0); }
  o.world = world;
  o.n = vec3f(n.x * cy + n.z * sy, n.y, -n.x * sy + n.z * cy);
  o.face = vec2f(dot(local, t1s[f]), dot(local, t2s[f]));
  o.id = ii;
  return o;
}

fn ggx(n: vec3f, v: vec3f, l: vec3f, rough: f32) -> f32 {
  let h = normalize(v + l);
  let a = rough * rough;
  let a2 = a * a;
  let nh = max(dot(n, h), 0.0);
  let dd = nh * nh * (a2 - 1.0) + 1.0;
  return a2 / (PI * dd * dd) * 0.25;
}

@fragment fn fs_box(i: BoxOut) -> @location(0) vec4f {
  let fw = fwidth(i.face) * 0.75 + 0.012;
  if (i.world.y < -0.01) { discard; }
  let b = boxes[i.id];
  let n = normalize(i.n);
  let v = normalize(F.cam.xyz - i.world);
  let owner = u32(b.e.w);
  var c: vec3f;
  if (b.s.w < 0.5) {
    // Dark plated metal: panels with grooves between, each plate a
    // slightly different finish.
    let plate = vec2f(1.7, 1.1);
    let cell = floor(i.face / plate + 0.5);
    let g = abs(fract(i.face / plate + 0.5) - 0.5) * plate;
    let groove = smoothstep(vec2f(0.0), fw, g);
    let ph = hash2(cell + f32(i.id) * 3.1);
    let albedo = b.a.rgb * (0.75 + 0.5 * ph);
    let rough = clamp(b.a.w + (ph - 0.5) * 0.3, 0.2, 0.95);
    let lm = F.moon.xyz;
    let nl = max(dot(n, lm), 0.0);
    c = MOON * (albedo * nl + vec3f(0.04) * ggx(n, v, lm, rough) * nl) * 0.5;
    // Rim from the moon behind, and the sea's dim bounce from below.
    c += MOON * pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.08 * max(dot(-v, lm) + 0.3, 0.0);
    c += vec3f(0.006, 0.008, 0.012) * (0.6 + 0.4 * n.y);
    for (var k = 0u; k < 8u; k++) {
      let l = F.lights[k];
      let lv = l.pos.xyz - i.world;
      let d2 = dot(lv, lv);
      let ld = lv / sqrt(d2);
      let fall = 1.0 / (1.0 + d2 * 0.09);
      let wrap = max(dot(n, ld) * 0.6 + 0.4, 0.0);
      let own = select(0.0, 0.05, k == owner);
      c += l.col.rgb * (albedo * (wrap * fall * 0.12 + own) + vec3f(0.04) * ggx(n, v, ld, rough) * max(dot(n, ld), 0.0) * fall);
    }
    c *= mix(0.55, 1.0, groove.x * groove.y);
  } else if (b.s.w < 1.5) {
    c = b.e.rgb * (0.8 + 0.2 * max(dot(n, v), 0.0));
  } else {
    // An app window: faint panes of content and a brighter edge.
    let q = i.face / b.s.xy;
    let rows = step(0.55, fract(q.y * 9.0)) * step(abs(q.x + 0.05), 0.38) * step(q.y, 0.32);
    let side = step(q.x, -0.2) * step(q.y, 0.38) * 0.6;
    c = b.e.rgb * (0.35 + 0.65 * max(rows, side) + pow(1.0 - abs(dot(n, v)), 3.0));
  }
  return vec4f(atmosphere(c, F.cam.xyz, -v, length(F.cam.xyz - i.world)), 1.0);
}

// Sculta geometry shares the box pass camera, depth buffer and water reflection.
struct ModelOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) tint: vec3f,
  @location(2) @interpolate(flat) kind: u32,
  @location(3) world: vec3f,
}
@vertex fn vs_model(@location(0) p: vec3f, @location(1) uv: vec2f,
    @location(2) material: f32, @location(3) tint: vec3f, @builtin(instance_index) anchor: u32) -> ModelOut {
  var o: ModelOut;
  o.world = boxes[anchor].p.xyz + p;
  let m = select(1.0, -1.0, F.state.z > 0.5);
  o.pos = F.view_proj * vec4f(o.world.x, o.world.y * m, o.world.z, 1.0);
  o.kind = u32(material);
  o.tint = tint;
  o.uv = uv;
  let frame = u32(max(0.0, F.cam.w) * 12.0) % 48u;
  let tile = vec2f(f32(frame % 8u), f32(frame / 8u));
  if (o.kind == 2u) { o.uv += tile * vec2f(160.0, 90.0) / vec2f(2048.0, 1024.0); }
  if (o.kind == 3u) { o.uv += tile * vec2f(88.0, 36.0) / vec2f(2048.0, 1024.0); }
  return o;
}
@fragment fn fs_model(i: ModelOut) -> @location(0) vec4f {
  let texel = textureSampleLevel(refl, samp, i.uv, 0.0);
  if (i.world.y < 0.0 || (i.kind != 0u && texel.a < 0.35)) { discard; }
  let color = select(i.tint * i.tint, texel.rgb * texel.rgb * 1.5, i.kind != 0u);
  let delta = i.world - F.cam.xyz;
  return vec4f(atmosphere(color, F.cam.xyz, normalize(delta), length(delta)), 1.0);
}

//--- post ---
// Post: bloom down and up, then the composite. A module of its own.
struct Full { @builtin(position) pos: vec4f, @location(0) uv: vec2f }

@vertex fn vs_full(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0;
  var o: Full;
  o.pos = vec4f(p, 0.0, 1.0);
  o.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  return o;
}

fn hash2(p: vec2f) -> f32 {
  let q = fract(p * vec2f(123.34, 456.21));
  let r = q + dot(q, q + 45.32);
  return fract(r.x * r.y);
}

struct Post { texel: vec2f, mode: f32, time: f32 }
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var lin: sampler;
@group(0) @binding(2) var<uniform> P: Post;
@group(0) @binding(3) var bloom: texture_2d<f32>;

@fragment fn fs_down(i: Full) -> @location(0) vec4f {
  let t = P.texel;
  var c = textureSampleLevel(src, lin, i.uv + t * vec2f(-1, -1), 0.0).rgb;
  c += textureSampleLevel(src, lin, i.uv + t * vec2f(1, -1), 0.0).rgb;
  c += textureSampleLevel(src, lin, i.uv + t * vec2f(-1, 1), 0.0).rgb;
  c += textureSampleLevel(src, lin, i.uv + t * vec2f(1, 1), 0.0).rgb;
  c *= 0.25;
  if (P.mode > 0.5) {
    // Keep only what is brighter than the scene's whites, with a soft knee.
    let br = max(c.r, max(c.g, c.b));
    let knee = clamp(br - 0.6, 0.0, 1.0);
    let w = max(knee * knee * 0.5, br - 1.1) / max(br, 1e-4);
    c *= clamp(w, 0.0, 1.0);
  }
  return vec4f(c, 1.0);
}

@fragment fn fs_up(i: Full) -> @location(0) vec4f {
  let t = P.texel;
  var c = textureSampleLevel(src, lin, i.uv, 0.0).rgb * 4.0;
  c += (textureSampleLevel(src, lin, i.uv + t * vec2f(-1, 0), 0.0).rgb + textureSampleLevel(src, lin, i.uv + t * vec2f(1, 0), 0.0).rgb
      + textureSampleLevel(src, lin, i.uv + t * vec2f(0, -1), 0.0).rgb + textureSampleLevel(src, lin, i.uv + t * vec2f(0, 1), 0.0).rgb) * 2.0;
  c += textureSampleLevel(src, lin, i.uv + t * vec2f(-1, -1), 0.0).rgb + textureSampleLevel(src, lin, i.uv + t * vec2f(1, -1), 0.0).rgb
     + textureSampleLevel(src, lin, i.uv + t * vec2f(-1, 1), 0.0).rgb + textureSampleLevel(src, lin, i.uv + t * vec2f(1, 1), 0.0).rgb;
  return vec4f(c / 16.0 * P.mode, 1.0);
}

fn agx(c: vec3f) -> vec3f {
  let m = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336,
                  0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  let mi = mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                   -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  let lo = -12.47393;
  let hi = 4.026069;
  var v = clamp(log2(max(m * c, vec3f(1e-10))), vec3f(lo), vec3f(hi));
  v = (v - lo) / (hi - lo);
  let x2 = v * v;
  let x4 = x2 * x2;
  v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
  // Punchier blacks than AgX's default, for a night scene.
  v = pow(max(v, vec3f(0.0)), vec3f(1.5));
  return clamp(mi * v, vec3f(0.0), vec3f(1.0));
}

@fragment fn fs_final(i: Full) -> @location(0) vec4f {
  let d = i.uv - 0.5;
  // A touch of lens fringing toward the corners.
  let ca = d * dot(d, d) * 0.006;
  var c = vec3f(textureSampleLevel(src, lin, i.uv + ca, 0.0).r, textureSampleLevel(src, lin, i.uv, 0.0).g, textureSampleLevel(src, lin, i.uv - ca, 0.0).b);
  c += textureSampleLevel(bloom, lin, i.uv, 0.0).rgb * 0.55;
  c *= 1.0 - dot(d, d) * 0.9;
  var o = agx(c * 0.95);
  let g = hash2(i.uv * 913.0 + fract(P.time * 7.13) * 97.0) - 0.5;
  o += g * 0.022;
  return vec4f(o, 1.0);
}
