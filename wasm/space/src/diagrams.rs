//! Anchors for the Sculta models. Positions are in model-space metres.
use crate::{math::*, Out, MODEL};
type Node = (&'static str, V3, f32);
const IMRE: &[Node] = &[
    ("Python", [-4.7, 2.5, 1.6], 1.42), ("Ruff", [-3.2, 3.8, 0.5], 0.85),
    ("ty", [-1.9, 4.6, -0.35], 0.86), ("Imre", [-0.15, 4.05, 0.15], 1.42),
    ("LLVM", [1.65, 5.5, -1.6], 1.8), ("WebAssembly", [4.55, 6.4, -2.6], 1.06),
    (".NET", [2.6, 2.6, 1.85], 1.06), ("Native code", [4.75, 4.65, -1.1], 0.7),
];
const WEDEO: &[Node] = &[
    ("MP4 · H.264 + AAC", [-4.15, 1.42, 1.6], 0.7), ("FFmpeg", [-0.48, 3.25, -0.6], 1.7),
    ("Decoded frame", [2.95, 3.9, -1.2], 1.9), ("Decoded samples", [2.2, 1.22, 1.75], 0.7),
];

pub(super) fn model(o: &mut Out, imre: bool, t: f32) {
    let (nodes, edges): (&[Node], &[(usize, usize)]) = if imre {
        (IMRE, &[(0,1),(1,2),(2,3),(3,4),(3,6),(4,5),(4,7)])
    } else {
        (WEDEO, &[(0,1),(1,2),(1,3)])
    };
    // The first marker anchors the entire mesh, including its reflection.
    o.push([0.;3], 0., [0.01;3], MODEL, [0.;3], 1., [0.;3]);
    for &(label, p, size) in nodes {
        o.tag(add(p, [0., size * 0.5 + 0.22, 0.12]), label, 0.);
        // These invisible volumes keep the floats selectable around their outlines.
        o.push(p, 0., [size, size, 0.3], MODEL + 1., [0.;3], 1., [0.;3]);
    }
    for (i, &(a,b)) in edges.iter().enumerate() {
        let u = (t * 0.5 + i as f32 * 0.17).fract();
        o.glow(add(mix(nodes[a].1, nodes[b].1, u), [0.,-0.60,-0.13]), 0., [0.085;3], [0.62,0.95,0.8], 1.7);
    }
}
