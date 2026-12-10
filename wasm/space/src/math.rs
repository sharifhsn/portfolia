//! Just enough vector maths for the scene. Matrices are column-major, as
//! WGSL reads them, and clip depth runs 0..1 as in WebGPU.

pub type V3 = [f32; 3];
pub type M4 = [f32; 16];

pub fn add(a: V3, b: V3) -> V3 {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
pub fn sub(a: V3, b: V3) -> V3 {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
pub fn scale(a: V3, k: f32) -> V3 {
    [a[0] * k, a[1] * k, a[2] * k]
}
pub fn dot(a: V3, b: V3) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
pub fn cross(a: V3, b: V3) -> V3 {
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
pub fn len(a: V3) -> f32 {
    dot(a, a).sqrt()
}
pub fn norm(a: V3) -> V3 {
    scale(a, 1.0 / len(a).max(1e-9))
}
pub fn lerp(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}
pub fn mix(a: V3, b: V3, t: f32) -> V3 {
    [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
}
/// Smootherstep easing on 0..1.
pub fn smooth(t: f32) -> f32 {
    t * t * t * (t * (t * 6.0 - 15.0) + 10.0)
}

/// Forward, right and up for a camera at `eye` looking at `target`.
pub fn basis(eye: V3, target: V3) -> (V3, V3, V3) {
    let f = norm(sub(target, eye));
    let r = norm(cross(f, [0.0, 1.0, 0.0]));
    (f, r, cross(r, f))
}

pub fn look_at(eye: V3, target: V3) -> M4 {
    let (f, r, u) = basis(eye, target);
    let z = scale(f, -1.0);
    [
        r[0], u[0], z[0], 0.0, r[1], u[1], z[1], 0.0, r[2], u[2], z[2], 0.0,
        -dot(r, eye), -dot(u, eye), -dot(z, eye), 1.0,
    ]
}

pub fn perspective(fov: f32, aspect: f32, near: f32, far: f32) -> M4 {
    let f = 1.0 / (fov * 0.5).tan();
    let nf = 1.0 / (near - far);
    [
        f / aspect, 0.0, 0.0, 0.0, 0.0, f, 0.0, 0.0, 0.0, 0.0, far * nf, -1.0, 0.0, 0.0, near * far * nf, 0.0,
    ]
}

pub fn mul(a: &M4, b: &M4) -> M4 {
    let mut m = [0.0; 16];
    for c in 0..4 {
        for r in 0..4 {
            m[c * 4 + r] = (0..4).map(|k| a[k * 4 + r] * b[c * 4 + k]).sum();
        }
    }
    m
}

pub fn transform(m: &M4, v: [f32; 4]) -> [f32; 4] {
    let mut o = [0.0; 4];
    for (r, out) in o.iter_mut().enumerate() {
        *out = (0..4).map(|k| m[k * 4 + r] * v[k]).sum();
    }
    o
}
