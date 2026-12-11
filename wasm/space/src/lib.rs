//! The home page scene: a black sea at night with one lit structure per
//! project. This crate owns everything but the GPU: where each structure
//! stands, how it is built from boxes and animated, the camera and its
//! flights, picking, and where the labels go. `static/js/space.js` uploads
//! what it writes and draws it with `static/space/scene.wgsl`; the native
//! build feeds the same frame to the FFrames still.
//!
//! Units are metres, y is up and the water is the plane y = 0.

mod diagrams;
mod math;
use math::*;

#[cfg(target_arch = "wasm32")]
mod wasm;

/// Floats per box instance: position and yaw, size and material, albedo and
/// roughness, emission and owning project.
pub const INSTANCE: usize = 16;
/// Floats per uniform block (`Frame` in scene.wgsl).
pub const UNIFORMS: usize = 112;
/// Floats per label: screen x and y in CSS pixels, visibility, distance.
pub const LABEL: usize = 4;
/// Floats per part tag: screen x and y in CSS pixels, visibility, and
/// anchor (-1 text ends at the point, 0 centred on it, 1 starts there).
pub const PART: usize = 4;
pub const PROJECTS: usize = 7;

/// Materials, matching `mat` in scene.wgsl.
pub const PANEL: f32 = 0.0;
pub const GLOW: f32 = 1.0;
pub const SCREEN: f32 = 2.0;
pub const MODEL: f32 = 3.0;

struct Site {
    /// Placement on a wide screen and on a tall one.
    wide: V3,
    tall: V3,
    /// Height of the structure, for framing and the label.
    height: f32,
    /// Footprint radius, for framing.
    radius: f32,
    color: V3,
}

/// Placement follows the order of `src/subsites.rs`: bomain, imre, cargo,
/// wedeo, triage, riir, areweguiyet.
const SITES: [Site; PROJECTS] = [
    Site { wide: [-19.0, 0.0, -3.0], tall: [-4.5, 0.0, 8.0], height: 9.6, radius: 2.4, color: [0.30, 0.85, 1.00] },
    Site { wide: [8.0, 0.0, -19.0], tall: [4.5, 0.0, 2.0], height: 8.0, radius: 3.9, color: [1.00, 0.42, 0.25] },
    Site { wide: [-4.0, 0.0, -4.0], tall: [-4.5, 0.0, -5.0], height: 5.4, radius: 3.0, color: [0.35, 1.00, 0.55] },
    Site { wide: [-11.0, 0.0, 1.0], tall: [4.5, 0.0, -12.0], height: 5.6, radius: 3.7, color: [0.70, 0.38, 1.00] },
    Site { wide: [13.5, 0.0, -10.0], tall: [-4.5, 0.0, -19.0], height: 7.2, radius: 2.0, color: [0.85, 0.92, 1.00] },
    Site { wide: [1.0, 0.0, -26.0], tall: [4.5, 0.0, -27.0], height: 8.2, radius: 2.4, color: [1.00, 0.50, 0.16] },
    Site { wide: [18.0, 0.0, -4.0], tall: [-4.5, 0.0, -35.0], height: 4.4, radius: 2.4, color: [0.55, 0.50, 1.00] },
];

/// Where a camera stands and looks.
#[derive(Clone, Copy)]
struct Pose {
    eye: V3,
    target: V3,
}

pub struct Scene {
    width: f32,
    height: f32,
    still: bool,
    time: f32,
    eye: V3,
    target: V3,
    /// Orbit angle the user dragged in, radians, and its velocity.
    orbit: f32,
    spin: f32,
    /// Pointer in normalized device coordinates, smoothed for parallax.
    pointer: [f32; 2],
    look: [f32; 2],
    pointer_in: bool,
    pub hot: i32,
    pub focus: i32,
    /// For the still tool: draw only this structure, framed from the front.
    solo: i32,
    /// Flight progress 0..1 of the current camera move, for the arc.
    flight: f32,
    from: Pose,
    started: bool,
    /// Where each structure stands for the current screen shape.
    at: [V3; PROJECTS],
    /// How far each structure has sunk, 0..1: one standing between the
    /// camera and the focused structure sinks into the sea to clear the view.
    sink: [f32; PROJECTS],
    pub instances: Vec<f32>,
    pub uniforms: [f32; UNIFORMS * 2],
    pub labels: [f32; LABEL * PROJECTS],
    /// Named parts of every structure, in the order `build` tags them;
    /// `parts` holds `PART` floats for each, visible only on the focused
    /// structure, and `part_names` their names, one per line.
    tags: Vec<Tag>,
    pub parts: Vec<f32>,
    pub part_names: String,
    view_proj: M4,
    fov: f32,
}

impl Scene {
    pub fn new(width: f32, height: f32, still: bool) -> Scene {
        let mut s = Scene {
            width,
            height,
            still,
            time: 0.0,
            eye: [0.0; 3],
            target: [0.0; 3],
            orbit: 0.0,
            spin: 0.0,
            pointer: [0.0; 2],
            look: [0.0; 2],
            pointer_in: false,
            hot: -1,
            focus: -1,
            solo: -1,
            flight: 1.0,
            from: Pose { eye: [0.0; 3], target: [0.0; 3] },
            started: false,
            at: [[0.0; 3]; PROJECTS],
            sink: [0.0; PROJECTS],
            instances: Vec::with_capacity(INSTANCE * 320),
            uniforms: [0.0; UNIFORMS * 2],
            labels: [0.0; LABEL * PROJECTS],
            tags: Vec::new(),
            parts: Vec::new(),
            part_names: String::new(),
            view_proj: [0.0; 16],
            fov: 0.7,
        };
        s.place();
        let p = s.goal();
        s.eye = p.eye;
        s.target = p.target;
        s.from = p;
        s
    }

    pub fn resize(&mut self, width: f32, height: f32) {
        self.width = width.max(1.0);
        self.height = height.max(1.0);
        self.place();
    }

    fn tall(&self) -> bool {
        self.aspect() < 0.9
    }

    fn place(&mut self) {
        let tall = self.tall();
        for (i, s) in SITES.iter().enumerate() {
            self.at[i] = if tall { s.tall } else { s.wide };
        }
    }

    fn aspect(&self) -> f32 {
        self.width / self.height
    }

    /// Vertical field of view: wider on a tall phone screen.
    fn fov_for(aspect: f32) -> f32 {
        if aspect < 0.9 { 0.95 } else { 0.62 }
    }

    /// The overview: every structure in frame, the camera low over the
    /// water on a wide screen and higher on a tall one, so that depth turns
    /// into height.
    fn overview(&self) -> Pose {
        let aspect = self.aspect();
        let tall = (1.2 - aspect).clamp(0.0, 0.8) / 0.8;
        let elevation = lerp(0.13, 0.98, tall);
        let target = [0.0, lerp(3.0, 2.0, tall), lerp(-9.0, -18.0, tall)];
        let fov = Self::fov_for(aspect);
        let dir = [0.0, elevation.sin(), elevation.cos()];
        let ty = (fov * 0.5).tan();
        let tx = ty * aspect;
        // Smallest distance along `dir` that keeps every structure's
        // corners inside the frame with a margin.
        let mut dist = 10.0f32;
        for _ in 0..40 {
            let eye = add(target, scale(dir, dist));
            let (f, r, u) = basis(eye, target);
            let mut need = 0.0f32;
            for (s, at) in SITES.iter().zip(self.at) {
                for &(dx, dy, dz) in &[(-1.0, 0.0, 0.0), (1.0, 0.0, 0.0), (0.0, 0.0, 1.0), (0.0, 1.0, 0.0)] {
                    let p = add(at, [dx * s.radius, dy * (s.height + 1.6), dz * s.radius]);
                    let v = sub(p, eye);
                    let z = dot(v, f);
                    if z < 0.5 {
                        need = need.max(4.0);
                        continue;
                    }
                    let x = dot(v, r).abs() / (z * tx * 0.9);
                    let y = dot(v, u).abs() / (z * ty * 0.86);
                    need = need.max(x).max(y);
                }
            }
            if (need - 1.0).abs() < 0.01 {
                break;
            }
            dist *= need.powf(0.7);
        }
        Pose { eye: add(target, scale(dir, dist)), target }
    }

    /// Close up on one structure, a little to its right and above.
    fn close(&self, i: usize) -> Pose {
        let s = &SITES[i];
        let tall = self.tall();
        let back = s.height.max(s.radius * 1.7) * if tall { 2.6 } else { 1.65 } + 4.0;
        let at = self.at[i];
        let target = add(at, [0.0, s.height * 0.5, 0.0]);
        let eye = add(at, [back * 0.28, s.height * 0.55 + 1.6, back]);
        Pose { eye, target }
    }

    /// Draw only structure `i`, filling the frame from the front; the still
    /// tool's close-ups use it.
    pub fn solo(&mut self, i: i32) {
        self.solo = if (0..PROJECTS as i32).contains(&i) { i } else { -1 };
        self.set_focus(self.solo);
    }

    fn front(&self, i: usize) -> Pose {
        let s = &SITES[i];
        let ty = (Self::fov_for(self.aspect()) * 0.5).tan();
        let tx = ty * self.aspect();
        let d = (s.height * 0.56 / ty).max(s.radius * 1.1 / tx) + s.radius * 0.5;
        let target = add(self.at[i], [0.0, s.height * 0.5, 0.0]);
        Pose { eye: add(target, [d * 0.16, d * 0.1, d]), target }
    }

    fn goal(&self) -> Pose {
        if self.solo >= 0 {
            return self.front(self.solo as usize);
        }
        let p = if self.focus >= 0 { self.close(self.focus as usize) } else { self.overview() };
        // The dragged orbit turns the camera around its target.
        let (sin, cos) = (self.orbit.sin(), self.orbit.cos());
        let v = sub(p.eye, p.target);
        let eye = add(p.target, [v[0] * cos + v[2] * sin, v[1], -v[0] * sin + v[2] * cos]);
        Pose { eye, target: p.target }
    }

    /// Whether structure `i` stands between the camera's goal and the
    /// focused structure, or just behind the focused one where its parts
    /// would tangle with the focused structure's.
    fn blocks(&self, i: usize, goal: Pose) -> bool {
        if self.focus < 0 || i as i32 == self.focus {
            return false;
        }
        let s = &SITES[i];
        let c = add(self.at[i], [0.0, s.height * 0.5, 0.0]);
        let d = sub(goal.target, goal.eye);
        let t = (dot(sub(c, goal.eye), d) / dot(d, d)).clamp(0.0, 2.2);
        let gap = len(sub(c, add(goal.eye, scale(d, t))));
        (t < 0.97 || t > 1.15) && gap < s.radius.max(s.height * 0.5) + 1.5
    }

    pub fn set_focus(&mut self, i: i32) {
        let i = if (0..PROJECTS as i32).contains(&i) { i } else { -1 };
        if i == self.focus {
            return;
        }
        self.focus = i;
        self.from = Pose { eye: self.eye, target: self.target };
        self.flight = 0.0;
        self.orbit = 0.0;
        self.spin = 0.0;
    }

    /// Next or previous project; from the overview, the first or last.
    pub fn step(&mut self, by: i32) {
        let n = PROJECTS as i32;
        let next = if self.focus < 0 {
            if by > 0 { 0 } else { n - 1 }
        } else {
            (self.focus + by).rem_euclid(n)
        };
        self.set_focus(next);
    }

    pub fn pointer(&mut self, x: f32, y: f32, inside: bool) {
        self.pointer = [x / self.width * 2.0 - 1.0, 1.0 - y / self.height * 2.0];
        self.pointer_in = inside;
    }

    /// A drag of `dx` CSS pixels turns the camera around its target.
    pub fn drag(&mut self, dx: f32) {
        let turn = -dx / self.width.min(900.0) * 1.6;
        self.orbit += turn;
        self.spin = turn * 60.0;
    }

    /// A click or tap at CSS pixel (x, y): -1 leaves for the overview,
    /// 0..7 flies to that project, 100 + k opens project k.
    pub fn click(&mut self, x: f32, y: f32) -> i32 {
        self.pointer(x, y, true);
        let hit = self.pick(self.pointer);
        if hit < 0 {
            if self.focus >= 0 {
                self.set_focus(-1);
            }
            return -1;
        }
        if hit == self.focus {
            return 100 + hit;
        }
        self.set_focus(hit);
        hit
    }

    /// The project under a point in normalized device coordinates, or -1.
    fn pick(&self, ndc: [f32; 2]) -> i32 {
        let (f, r, u) = basis(self.eye, self.target);
        let ty = (self.fov * 0.5).tan();
        let tx = ty * self.aspect();
        let dir = norm(add(f, add(scale(r, ndc[0] * tx), scale(u, ndc[1] * ty))));
        let mut best = (f32::MAX, -1);
        for b in self.instances.chunks_exact(INSTANCE) {
            if let Some(t) = ray_box(self.eye, dir, b) {
                if t < best.0 {
                    best = (t, b[15] as i32);
                }
            }
        }
        // Also catch a pointer near a structure's light, so that thin
        // structures are easy to hit.
        if best.1 < 0 {
            for (i, s) in SITES.iter().enumerate() {
                let c = add(self.at[i], [0.0, s.height * 0.5, 0.0]);
                let v = sub(c, self.eye);
                let t = dot(v, dir);
                let d = len(sub(v, scale(dir, t)));
                if t > 0.0 && d < s.radius.max(s.height * 0.5) * 0.8 && t < best.0 {
                    best = (t, i as i32);
                }
            }
        }
        best.1
    }

    /// Advance to time `t` seconds and write instances, uniforms and labels.
    pub fn frame(&mut self, t: f32) {
        let dt = if self.started { (t - self.time).clamp(0.0, 0.1) } else { 0.016 };
        self.started = true;
        self.time = t;
        let anim = if self.still { 0.0 } else { t };

        // Inertia on the dragged orbit; in the overview it drifts back.
        if !self.still {
            self.orbit += self.spin * dt;
            self.spin *= (-dt * 5.0).exp();
            if self.focus < 0 {
                self.orbit *= (-dt * 0.35).exp();
            }
            self.orbit = self.orbit.clamp(-1.1, 1.1);
        }

        // Flight: ease from where the camera was to the goal, arcing up.
        let goal = self.goal();
        let k = 1.0 - (-dt * 4.5).exp();
        let (eye, target) = if self.still {
            (goal.eye, goal.target)
        } else if self.flight < 1.0 {
            self.flight = (self.flight + dt / 1.6).min(1.0);
            let e = smooth(self.flight);
            let lift = (e * core::f32::consts::PI).sin() * len(sub(goal.eye, self.from.eye)) * 0.18;
            (
                add(mix(self.from.eye, goal.eye, e), [0.0, lift, 0.0]),
                mix(self.from.target, goal.target, e),
            )
        } else {
            (mix(self.eye, goal.eye, k), mix(self.target, goal.target, k))
        };
        self.eye = eye;
        self.target = target;

        // Parallax: the view leans gently toward the pointer.
        let aim = if self.pointer_in && !self.still { self.pointer } else { [0.0, 0.0] };
        let kl = 1.0 - (-dt * 2.0).exp();
        self.look = [lerp(self.look[0], aim[0], kl), lerp(self.look[1], aim[1], kl)];
        let (_, r, u) = basis(self.eye, self.target);
        let sway = [(anim * 0.13).sin() * 0.25, (anim * 0.11).sin() * 0.12];
        let lean = len(sub(self.target, self.eye)) * 0.035;
        let view_target = add(
            self.target,
            add(scale(r, (self.look[0] + sway[0]) * lean), scale(u, (self.look[1] + sway[1]) * lean)),
        );
        let view_eye = add(self.eye, scale(u, sway[1] * 0.3));

        self.fov = Self::fov_for(self.aspect());
        let proj = perspective(self.fov, self.aspect(), 0.1, 600.0);
        self.view_proj = mul(&proj, &look_at(view_eye, view_target));

        if !self.still && self.pointer_in {
            self.hot = self.pick(self.pointer);
        } else if self.still {
            self.hot = -1;
        }

        let ks = if self.still { 1.0 } else { 1.0 - (-dt * 3.0).exp() };
        for i in 0..PROJECTS {
            let want = if self.blocks(i, goal) { 1.0 } else { 0.0 };
            self.sink[i] = lerp(self.sink[i], want, ks);
        }

        self.instances.clear();
        self.tags.clear();
        for i in 0..PROJECTS {
            if self.solo >= 0 && i as i32 != self.solo {
                continue;
            }
            let lit = if i as i32 == self.hot || i as i32 == self.focus { 1.0 } else { 0.0 };
            let sunk = smooth(self.sink[i]) * (SITES[i].height + 1.0);
            let at = sub(self.at[i], [0.0, sunk, 0.0]);
            build(&mut self.instances, &mut self.tags, i, at, anim, lit);
        }

        self.write_uniforms(view_eye, view_target, anim);
        self.write_labels();
        self.write_parts();
    }

    /// Screen positions of the focused structure's tags. Tags that would
    /// overlap one already shown are hidden, so a small screen keeps fewer.
    fn write_parts(&mut self) {
        // The tags only change when the still tool draws one structure alone.
        if self.part_names.is_empty() || self.part_names.split('\n').count() != self.tags.len() {
            self.part_names = self.tags.iter().map(|t| t.name).collect::<Vec<_>>().join("\n");
        }
        self.parts.clear();
        let mut shown: Vec<[f32; 4]> = Vec::new();
        for t in &self.tags {
            let c = transform(&self.view_proj, [t.at[0], t.at[1], t.at[2], 1.0]);
            let (x, y) = ((c[0] / c[3] * 0.5 + 0.5) * self.width, (0.5 - c[1] / c[3] * 0.5) * self.height);
            let w = t.name.chars().count() as f32 * 6.4 + 6.0;
            let x0 = x - w * (1.0 - t.anchor) * 0.5;
            let rect = [x0, y - 6.0, x0 + w, y + 6.0];
            let on = t.owner as i32 == self.focus
                && c[3] > 0.1
                && rect[0] > 0.0
                && rect[2] < self.width
                && rect[1] > 0.0
                && rect[3] < self.height
                && !shown.iter().any(|r| r[0] < rect[2] && rect[0] < r[2] && r[1] < rect[3] && rect[1] < r[3]);
            if on {
                shown.push(rect);
            }
            self.parts.extend_from_slice(&[x, y, if on { 1.0 } else { 0.0 }, t.anchor]);
        }
    }

    fn write_uniforms(&mut self, eye: V3, target: V3, t: f32) {
        let (aspect, hot, focus, fov, view_proj, at) = (self.aspect(), self.hot, self.focus, self.fov, self.view_proj, self.at);
        for (block, mirror) in [(0usize, false), (1, true)] {
            let u = &mut self.uniforms[block * UNIFORMS..(block + 1) * UNIFORMS];
            u[..16].copy_from_slice(&view_proj);
            let cam = if mirror { [eye[0], -eye[1], eye[2]] } else { eye };
            u[16..20].copy_from_slice(&[cam[0], cam[1], cam[2], t]);
            u[20..24].copy_from_slice(&[
                hot as f32,
                focus as f32,
                if mirror { 1.0 } else { 0.0 },
                aspect,
            ]);
            // Moonlight from behind the structures, so they read as rims.
            let moon = norm([-0.35, 0.42, -1.0]);
            u[24..28].copy_from_slice(&[moon[0], moon[1], moon[2], 0.0]);
            // Inverse of the camera basis for the sky: right, up, forward,
            // each with the tangent of the half field of view.
            let (f, r, up) = basis(eye, target);
            let ty = (fov * 0.5).tan();
            u[28..32].copy_from_slice(&[r[0], r[1], r[2], ty * aspect]);
            u[32..36].copy_from_slice(&[up[0], up[1], up[2], ty]);
            u[36..40].copy_from_slice(&[f[0], f[1], f[2], 0.0]);
            for (i, s) in SITES.iter().enumerate() {
                let lit = if i as i32 == hot || i as i32 == focus { 1.7 } else { 1.0 };
                let breathe = 1.0 + 0.06 * (t * 0.7 + i as f32 * 1.3).sin();
                let p = add(at[i], [0.0, s.height * 0.45, 0.0]);
                let o = 40 + i * 8;
                u[o..o + 4].copy_from_slice(&[p[0], p[1], p[2], s.radius]);
                let k = 2.4 * lit * breathe;
                u[o + 4..o + 8].copy_from_slice(&[s.color[0] * k, s.color[1] * k, s.color[2] * k, s.height]);
            }
            // 104..112: spare.
        }
    }

    fn write_labels(&mut self) {
        for (i, s) in SITES.iter().enumerate() {
            let p = add(self.at[i], [0.0, s.height + 1.0, 0.0]);
            let c = transform(&self.view_proj, [p[0], p[1], p[2], 1.0]);
            let o = i * LABEL;
            if c[3] <= 0.1 {
                self.labels[o + 2] = 0.0;
                continue;
            }
            let x = (c[0] / c[3] * 0.5 + 0.5) * self.width;
            let y = (0.5 - c[1] / c[3] * 0.5) * self.height;
            let inside = x > -40.0 && x < self.width + 40.0 && y > -40.0 && y < self.height + 40.0;
            self.labels[o] = x;
            self.labels[o + 1] = y;
            self.labels[o + 2] = if inside { 1.0 } else { 0.0 };
            self.labels[o + 3] = c[3];
        }
    }
}

/// Ray against one yawed box instance; distance along the ray if it hits.
fn ray_box(o: V3, d: V3, b: &[f32]) -> Option<f32> {
    let (sin, cos) = (b[3].sin(), b[3].cos());
    let rel = sub(o, [b[0], b[1], b[2]]);
    let lo = [rel[0] * cos - rel[2] * sin, rel[1], rel[0] * sin + rel[2] * cos];
    let ld = [d[0] * cos - d[2] * sin, d[1], d[0] * sin + d[2] * cos];
    let mut t0 = 0.0f32;
    let mut t1 = f32::MAX;
    for a in 0..3 {
        let h = b[4 + a] * 0.5 + 0.15;
        if ld[a].abs() < 1e-6 {
            if lo[a].abs() > h {
                return None;
            }
            continue;
        }
        let (mut a0, mut a1) = ((-h - lo[a]) / ld[a], (h - lo[a]) / ld[a]);
        if a0 > a1 {
            core::mem::swap(&mut a0, &mut a1);
        }
        t0 = t0.max(a0);
        t1 = t1.min(a1);
        if t0 > t1 {
            return None;
        }
    }
    Some(t0)
}

/// Deterministic hash in 0..1 for per-box variation.
fn hash(n: u32) -> f32 {
    let mut x = n.wrapping_mul(0x9E37_79B9) ^ 0x85EB_CA6B;
    x ^= x >> 15;
    x = x.wrapping_mul(0x2C1B_3C6D);
    x ^= x >> 12;
    (x & 0xFFFF) as f32 / 65535.0
}

const DARK: V3 = [0.035, 0.038, 0.045];

/// A named part of a structure, in world space.
struct Tag {
    at: V3,
    name: &'static str,
    anchor: f32,
    owner: usize,
}

/// Where a structure's boxes and tags go while it is built.
struct Out<'a> {
    v: &'a mut Vec<f32>,
    tags: &'a mut Vec<Tag>,
    owner: f32,
    at: V3,
}

impl Out<'_> {
    /// Name the part at `p`; `anchor` as in `PART`.
    fn tag(&mut self, p: V3, name: &'static str, anchor: f32) {
        self.tags.push(Tag { at: add(self.at, p), name, anchor, owner: self.owner as usize });
    }
    #[allow(clippy::too_many_arguments)]
    fn push(&mut self, p: V3, yaw: f32, size: V3, mat: f32, albedo: V3, rough: f32, glow: V3) {
        let p = add(self.at, p);
        self.v.extend_from_slice(&[
            p[0], p[1], p[2], yaw, size[0], size[1], size[2], mat, albedo[0], albedo[1], albedo[2], rough,
            glow[0], glow[1], glow[2], self.owner,
        ]);
    }
    fn panel(&mut self, p: V3, yaw: f32, size: V3) {
        self.push(p, yaw, size, PANEL, DARK, 0.55, [0.0; 3]);
    }
    fn glow(&mut self, p: V3, yaw: f32, size: V3, c: V3, k: f32) {
        self.push(p, yaw, size, GLOW, [0.0; 3], 1.0, scale(c, k));
    }
}

/// Build project `i`'s structure at time `t`; `lit` is 1 while it is
/// hovered or focused.
fn build(v: &mut Vec<f32>, tags: &mut Vec<Tag>, i: usize, at: V3, t: f32, lit: f32) {
    let s = &SITES[i];
    let c = s.color;
    let k = 1.0 + lit * 0.8;
    let mut o = Out { v, tags, owner: i as f32, at };
    match i {
        // Bomain: a stack of byte cubes, one lit at a time.
        0 => {
            let lit_cube = (t / 2.2) as u32 % 11;
            let mut n = 0u32;
            for level in 0..7 {
                let y = 0.7 + level as f32 * 1.3;
                let count = 1 + (hash(level * 7 + 1) * 2.4) as u32;
                for j in 0..count {
                    let id = level * 7 + j;
                    let a = hash(id * 3 + 2) * 6.28;
                    let r = if count == 1 { 0.2 } else { 0.55 + hash(id * 5) * 0.4 };
                    let sz = 1.05 + hash(id * 11) * 0.45;
                    let p = [a.cos() * r, y, a.sin() * r];
                    let yaw = hash(id * 13) * 0.5;
                    if hash(id * 17) > 0.62 || n == lit_cube {
                        let boost = if n == lit_cube { 2.2 } else { 1.0 };
                        o.push(p, yaw, [sz; 3], GLOW, [0.0; 3], 1.0, scale(c, 2.6 * k * boost));
                    } else {
                        o.panel(p, yaw, [sz; 3]);
                    }
                    n += 1;
                }
            }
        }
        // Imre: Python's grid carried through the compiler into one grid
        // per backend.
        1 => diagrams::model(&mut o, true, t),
        // Cargo: stacked containers with a green beacon.
        2 => {
            for layer in 0..3 {
                let cols = 3 - layer / 2;
                for col in 0..cols {
                    let id = (layer * 5 + col) as u32;
                    let x = (col as f32 - (cols as f32 - 1.0) * 0.5) * 1.45 + (hash(id) - 0.5) * 0.3;
                    let z = (hash(id * 7) - 0.5) * 0.8;
                    o.panel([x, 0.65 + layer as f32 * 1.32, z], (hash(id * 3) - 0.5) * 0.12, [1.35, 1.28, 3.2]);
                }
            }
            o.panel([0.0, 4.6, 0.0], 0.0, [0.08, 1.8, 0.08]);
            let blink = 0.55 + 0.45 * ((t * 1.4).sin() * 0.5 + 0.5);
            o.glow([0.0, 5.55, 0.0], 0.0, [0.24; 3], c, 7.0 * k * blink);
        }
        // Wedeo: containers, FFmpeg's decoders and outputs, with packets
        // and frames moving between them.
        3 => diagrams::model(&mut o, false, t),
        // Triage: a code panel floating over a buoy, tied to it.
        4 => {
            let bob = (t * 0.6).sin() * 0.15;
            o.panel([0.0, 0.35, 0.0], 0.0, [0.7, 0.7, 0.7]);
            o.glow([0.0, 0.9, 0.0], 0.0, [0.22, 0.3, 0.22], [0.9, 0.95, 1.0], 5.0 * k);
            let base = 1.05;
            let bottom = 3.2 + bob;
            o.glow([0.0, (base + bottom) * 0.5, 0.0], 0.0, [0.035, bottom - base, 0.035], [0.9, 0.95, 1.0], 1.8 * k);
            o.panel([0.0, bottom + 2.2, 0.0], 0.0, [2.8, 4.4, 0.25]);
            for line in 0..5 {
                let w = [1.8, 1.2, 2.0, 1.5, 0.9][line];
                let y = bottom + 3.6 - line as f32 * 0.55;
                let lc = if line == 2 { [0.35, 1.0, 0.55] } else { [0.85, 0.9, 1.0] };
                let lk = if line == 2 { 3.2 } else { 0.9 };
                o.glow([-1.0 + w * 0.5, y, 0.14], 0.0, [w, 0.09, 0.02], lc, lk * k);
            }
        }
        // Rust Rewrite Index: an archive of slabs, lit between.
        5 => {
            for n in 0..11 {
                let y = 0.4 + n as f32 * 0.72;
                let id = n as u32;
                let shift = [(hash(id) - 0.5) * 0.35, 0.0, (hash(id * 3) - 0.5) * 0.35];
                o.panel(add(shift, [0.0, y, 0.0]), 0.0, [3.4, 0.54, 3.4]);
                if n < 10 {
                    let band = 0.75 + 0.25 * ((t * 0.9 - n as f32 * 0.6).sin() * 0.5 + 0.5);
                    o.glow([0.0, y + 0.36, 0.0], 0.0, [3.0, 0.16, 3.0], c, 3.0 * k * band);
                }
            }
        }
        // Rust GUI: two hovering app windows.
        _ => {
            for (j, (x, yaw)) in [(-0.9f32, 0.18f32), (1.0, -0.14)].iter().enumerate() {
                let y = 2.4 + (t * 0.5 + j as f32 * 1.7).sin() * 0.12;
                o.push([*x, y, 0.0], *yaw, [1.5, 3.4, 0.06], SCREEN, [0.0; 3], 1.0, scale(c, 0.55 * k));
                let fc = scale(c, 3.2 * k);
                let (sy, cy) = (yaw.sin(), yaw.cos());
                for (dx, dy, w, h) in [(0.0, 1.72, 1.6, 0.08), (0.0, -1.72, 1.6, 0.08), (-0.78, 0.0, 0.08, 3.5), (0.78, 0.0, 0.08, 3.5), (0.0, 1.45, 1.5, 0.04)] {
                    let p = [*x + dx * cy, y + dy, -dx * sy];
                    o.push(p, *yaw, [w, h, 0.08], GLOW, [0.0; 3], 1.0, fc);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn overview_frames_every_structure() {
        for (w, h) in [(1920.0, 1080.0), (1280.0, 800.0), (390.0, 844.0)] {
            let mut s = Scene::new(w, h, true);
            s.frame(0.0);
            for i in 0..PROJECTS {
                let l = &s.labels[i * LABEL..];
                assert!(l[2] > 0.0, "label {i} off screen at {w}x{h}");
                assert!(l[0] > 0.0 && l[0] < w && l[1] > 0.0 && l[1] < h, "label {i} at {:?} for {w}x{h}", &l[..2]);
            }
            for owner in 0..PROJECTS {
                assert!(s.instances.chunks_exact(INSTANCE).any(|b| b[15] as usize == owner));
            }
        }
    }

    #[test]
    fn boxes_fit_the_page_buffer() {
        // static/js/space.js uploads at most MAX_BOXES = 512.
        for (w, h) in [(1920.0, 1080.0), (390.0, 844.0)] {
            let mut s = Scene::new(w, h, false);
            for f in 0..400 {
                s.frame(f as f32 * 0.05);
                assert!(s.instances.len() / INSTANCE <= 512, "{} boxes", s.instances.len() / INSTANCE);
            }
        }
    }

    #[test]
    fn parts_show_only_on_the_focused_structure() {
        let mut s = Scene::new(1920.0, 1080.0, true);
        s.frame(0.0);
        let names: Vec<String> = s.part_names.split('\n').map(String::from).collect();
        assert_eq!(names.len() * PART, s.parts.len());
        assert!(s.parts.chunks_exact(PART).all(|p| p[2] == 0.0));
        for (i, want) in [(3, ["FFmpeg", "MP4 · H.264 + AAC", "Decoded frame", "Decoded samples"].as_slice()), (1, ["Python", "Ruff", "ty", "LLVM", ".NET", "WebAssembly"].as_slice())] {
            s.set_focus(i);
            s.frame(0.0);
            for name in want {
                let k = names.iter().position(|n| n == name).unwrap();
                let p = &s.parts[k * PART..];
                assert_eq!(p[2], 1.0, "{name} hidden");
                assert!(p[0] > 0.0 && p[0] < 1920.0 && p[1] > 0.0 && p[1] < 1080.0, "{name} at {:?}", &p[..2]);
            }
        }
    }

    #[test]
    fn click_flies_then_opens() {
        let mut s = Scene::new(1920.0, 1080.0, true);
        s.frame(0.0);
        let (x, y) = (s.labels[4 * LABEL], s.labels[4 * LABEL + 1] + 60.0);
        assert_eq!(s.click(x, y), 4);
        s.frame(0.0);
        let (x, y) = (s.width * 0.5, s.height * 0.5);
        assert_eq!(s.click(x, y), 104);
        assert_eq!(s.click(5.0, s.height - 5.0), -1);
        assert_eq!(s.focus, -1);
    }
}
