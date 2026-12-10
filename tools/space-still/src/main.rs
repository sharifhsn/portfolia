//! `space-still wide|tall [fframes args]`: the home page Space as a still.
//!
//! Runs the same scene as the page (`wasm/space`, built natively), takes its
//! overview frame and draws every box face as SVG: sky and sea, the boxes
//! mirrored and streaked in the water, the boxes themselves, their glow and
//! the halo of each structure's light. `frame 0 -o DIR` writes the PNG.
//! `wide` is 1920 x 1080; `tall` is a 390 x 844 phone screen at 2x.

use std::fmt::Write;
use std::process::ExitCode;

use fframes::{AudioMap, Color, Duration, FFramesContext, Frame, RenderOptions, Svgr, Video};
use space::{INSTANCE, Scene};

struct Still<const W: usize, const H: usize> {
    svg: String,
}

impl<const W: usize, const H: usize> Video for Still<W, H> {
    const FPS: usize = 30;
    const WIDTH: usize = W;
    const HEIGHT: usize = H;
    const BACKGROUND_COLOR: Color = Color::BLACK;

    fn duration(&self) -> Duration<'_> {
        Duration::Frames(1)
    }

    fn audio(&self) -> AudioMap<'_> {
        AudioMap::none()
    }

    fn render_frame<'a>(&'a self, _frame: Frame, _ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        Svgr::from(self.svg.clone())
    }
}

type V3 = [f32; 3];

const HAZE: V3 = [0.008, 0.010, 0.016];
const MOON: V3 = [0.30, 0.38, 0.58];

/// Linear HDR to an sRGB hex colour, with a soft shoulder like the page's.
fn hex(c: V3) -> String {
    let mut s = String::from("#");
    for v in c {
        let v = (v * 0.95).max(0.0);
        let t = v / (1.0 + v);
        let g = if t <= 0.003_130_8 { t * 12.92 } else { 1.055 * t.powf(1.0 / 2.4) - 0.055 };
        let _ = write!(s, "{:02x}", (g.clamp(0.0, 1.0) * 255.0).round() as u8);
    }
    s
}

struct Light {
    pos: V3,
    col: V3,
}

struct View<'a> {
    vp: &'a [f32],
    eye: V3,
    w: f32,
    h: f32,
    lights: Vec<Light>,
}

impl View<'_> {
    /// Screen position in CSS pixels and clip w, or None behind the camera.
    fn project(&self, p: V3) -> Option<(f32, f32, f32)> {
        let m = self.vp;
        let c = |r: usize| m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r];
        let w = c(3);
        (w > 0.2).then(|| ((c(0) / w * 0.5 + 0.5) * self.w, (0.5 - c(1) / w * 0.5) * self.h, w))
    }

    /// A plated face's colour: moonlight, the structures' lights, then fog.
    fn shade(&self, p: V3, n: V3, albedo: V3) -> V3 {
        let moon = norm([-0.35, 0.42, -1.0]);
        let nl = dot(n, moon).max(0.0) * 0.5;
        let mut c = [0.0; 3];
        for k in 0..3 {
            c[k] = MOON[k] * albedo[k] * nl + [0.006, 0.008, 0.012][k] * (0.6 + 0.4 * n[1]);
        }
        for l in &self.lights {
            let v = sub(l.pos, p);
            let d2 = dot(v, v);
            let wrap = (dot(n, scale(v, 1.0 / d2.sqrt())) * 0.6 + 0.4).max(0.0);
            let f = wrap / (1.0 + d2 * 0.09) * 0.12;
            for k in 0..3 {
                c[k] += l.col[k] * albedo[k] * f;
            }
        }
        self.fog(c, p)
    }

    fn fog(&self, c: V3, p: V3) -> V3 {
        let d = (dot(sub(p, self.eye), sub(p, self.eye))).sqrt();
        let f = (1.0 - (-d * 0.004).exp()).clamp(0.0, 1.0);
        [0, 1, 2].map(|k| c[k] + (HAZE[k] - c[k]) * f)
    }
}

fn sub(a: V3, b: V3) -> V3 {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn scale(a: V3, k: f32) -> V3 {
    [a[0] * k, a[1] * k, a[2] * k]
}
fn dot(a: V3, b: V3) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
fn norm(a: V3) -> V3 {
    scale(a, 1.0 / dot(a, a).sqrt())
}

/// One visible face, ready to sort and draw.
struct Face {
    depth: f32,
    points: String,
    fill: String,
    glow: bool,
}

/// The six faces of each box, culled and shaded; `mirror` flips them under
/// the water.
fn faces(view: &View, instances: &[f32], mirror: bool) -> Vec<Face> {
    let mut out = Vec::new();
    for b in instances.chunks_exact(INSTANCE) {
        let (sin, cos) = (b[3].sin(), b[3].cos());
        let rot = |l: V3| [l[0] * cos + l[2] * sin, l[1], -l[0] * sin + l[2] * cos];
        let half = [b[4] * 0.5, b[5] * 0.5, b[6] * 0.5];
        let axes: [(V3, V3, V3); 6] = [
            ([1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]),
            ([-1.0, 0.0, 0.0], [0.0, 0.0, 1.0], [0.0, 1.0, 0.0]),
            ([0.0, 1.0, 0.0], [0.0, 0.0, 1.0], [1.0, 0.0, 0.0]),
            ([0.0, -1.0, 0.0], [1.0, 0.0, 0.0], [0.0, 0.0, 1.0]),
            ([0.0, 0.0, 1.0], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0]),
            ([0.0, 0.0, -1.0], [0.0, 1.0, 0.0], [1.0, 0.0, 0.0]),
        ];
        let flip = |p: V3| if mirror { [p[0], -p[1], p[2]] } else { p };
        'face: for (n, t1, t2) in axes {
            let world_n = rot(n);
            let local = |u: f32, v: f32| {
                [0, 1, 2].map(|k| (n[k] + t1[k] * u + t2[k] * v) * half[k])
            };
            let centre = [b[0], b[1], b[2]];
            let at = |l: V3| {
                let r = rot(l);
                [centre[0] + r[0], centre[1] + r[1], centre[2] + r[2]]
            };
            // A thin lit strip's broad faces sit inside the block it rings;
            // painter's order can't hide them, so they are left out.
            let thick = (0..3).map(|k| n[k].abs() * b[4 + k]).sum::<f32>();
            let area = (0..3).map(|k| t1[k].abs() * b[4 + k]).sum::<f32>() * (0..3).map(|k| t2[k].abs() * b[4 + k]).sum::<f32>();
            if b[7] > 0.5 && b[7] < 1.5 && thick < 0.2 && area > 1.0 {
                continue;
            }
            let mid = at(local(0.0, 0.0));
            if mid[1] < -0.01 {
                continue;
            }
            if dot(flip(world_n), sub(flip(mid), view.eye)) >= 0.0 {
                continue;
            }
            let mut points = String::new();
            let mut depth = 0.0;
            for (u, v) in [(-1.0, -1.0), (1.0, -1.0), (1.0, 1.0), (-1.0, 1.0)] {
                let Some((x, y, w)) = view.project(flip(at(local(u, v)))) else { continue 'face };
                let _ = write!(points, "{x:.1},{y:.1} ");
                depth += w;
            }
            let glow = b[7] > 0.5;
            let colour = if glow {
                let k = if b[7] > 1.5 { 0.9 } else { 1.0 };
                view.fog(scale([b[12], b[13], b[14]], k), mid)
            } else {
                view.shade(mid, world_n, [b[8], b[9], b[10]])
            };
            let colour = if mirror { scale(colour, 0.55) } else { colour };
            out.push(Face { depth: depth / 4.0, points, fill: hex(colour), glow });
        }
    }
    out.sort_by(|a, b| b.depth.total_cmp(&a.depth));
    out
}

fn svg(w: f32, h: f32, scale_px: f32) -> String {
    let mut scene = Scene::new(w, h, true);
    scene.frame(0.0);
    let u = &scene.uniforms;
    let lights = (0..8)
        .map(|i| {
            let o = 40 + i * 8;
            Light { pos: [u[o], u[o + 1], u[o + 2]], col: [u[o + 4], u[o + 5], u[o + 6]] }
        })
        .collect();
    let view = View { vp: &u[..16], eye: [u[16], u[17], u[18]], w, h, lights };
    let fwd = [u[36], 0.0, u[38]];
    let far = [view.eye[0] + fwd[0] * 4000.0, 0.0, view.eye[2] + fwd[2] * 4000.0];
    let horizon = view.project(far).map_or(h * 0.4, |p| p.1);

    let mut s = String::new();
    let _ = write!(
        s,
        r##"<svg xmlns="http://www.w3.org/2000/svg" width="{pw}" height="{ph}" viewBox="0 0 {w} {h}">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020305"/><stop offset="1" stop-color="{haze}"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{haze}" stop-opacity="0.55"/><stop offset="1" stop-color="#020304" stop-opacity="0.8"/></linearGradient>
<filter id="streak" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2 5"/></filter>
<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
<filter id="wide" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="22"/></filter>
</defs>
<rect width="{w}" height="{h}" fill="url(#sky)"/>
"##,
        pw = w * scale_px,
        ph = h * scale_px,
        haze = hex(scale(HAZE, 1.3)),
    );
    // Stars above the horizon.
    let mut seed = 0x2545_f491_u32;
    let mut rnd = || {
        seed ^= seed << 13;
        seed ^= seed >> 17;
        seed ^= seed << 5;
        seed as f32 / u32::MAX as f32
    };
    for _ in 0..(w * h / 9000.0) as usize {
        let (x, y, a) = (rnd() * w, rnd() * horizon * 0.95, rnd());
        let _ = write!(s, r##"<circle cx="{x:.1}" cy="{y:.1}" r="{:.2}" fill="#dfe6ff" opacity="{:.2}"/>"##, 0.4 + a * 0.5, 0.15 + a * 0.5 * (y / horizon).min(1.0).mul_add(-0.6, 1.0));
    }
    // The sea, with the mirrored scene under a dark film.
    let _ = write!(s, r##"<rect y="{horizon:.1}" width="{w}" height="{}" fill="#020305"/>"##, h - horizon);
    let reflected = faces(&view, &scene.instances, true);
    s.push_str(r#"<g filter="url(#streak)">"#);
    for f in &reflected {
        let _ = write!(s, r#"<polygon points="{}" fill="{}"/>"#, f.points, f.fill);
    }
    s.push_str("</g>");
    let _ = write!(s, r#"<rect y="{horizon:.1}" width="{w}" height="{}" fill="url(#sea)"/>"#, h - horizon);
    // Halos round each structure's light, and their reflections.
    for l in &view.lights {
        for (y, k) in [(l.pos[1], 1.0), (-l.pos[1], 0.5)] {
            if let Some((x, sy, cw)) = view.project([l.pos[0], y, l.pos[2]]) {
                let r = 900.0 / cw;
                let _ = write!(
                    s,
                    r#"<circle cx="{x:.1}" cy="{sy:.1}" r="{r:.1}" fill="{}" opacity="{:.2}" filter="url(#wide)"/>"#,
                    hex(scale(l.col, 0.25)),
                    0.35 * k
                );
            }
        }
    }
    let real = faces(&view, &scene.instances, false);
    for f in &real {
        let _ = write!(s, r#"<polygon points="{}" fill="{}" stroke="{}" stroke-width="0.4"/>"#, f.points, f.fill, f.fill);
    }
    s.push_str(r#"<g filter="url(#glow)" opacity="0.9">"#);
    for f in real.iter().filter(|f| f.glow) {
        let _ = write!(s, r#"<polygon points="{}" fill="{}"/>"#, f.points, f.fill);
    }
    s.push_str("</g></svg>");
    s
}

fn main() -> ExitCode {
    let mut args: Vec<String> = std::env::args().collect();
    let shape = if args.len() > 1 { args.remove(1) } else { String::new() };
    let cli = <fframes::cli::Cli as clap::Parser>::parse_from(args);
    let options = RenderOptions::default();
    match shape.as_str() {
        "wide" => {
            let video = Still::<1920, 1080> { svg: svg(1920.0, 1080.0, 1.0) };
            fframes::cli::new(&video, options).args(cli).run()
        }
        "tall" => {
            let video = Still::<780, 1688> { svg: svg(390.0, 844.0, 2.0) };
            fframes::cli::new(&video, options).args(cli).run()
        }
        _ => {
            eprintln!("usage: space-still wide|tall frame 0 -o DIR");
            ExitCode::FAILURE
        }
    }
}
