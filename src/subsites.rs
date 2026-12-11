//! Standalone sites on the home page desktop: one folder per public
//! sharifhsn.dev subdomain, so the desktop is also the sitemap. The order is
//! the order of the folders and of the plots in the Space.
//!
//! `glyph` names the symbol drawn on the folder (`static/img/desktop.svg`),
//! and the folder's colour is set per `key` in `static/css/desk.css`.
//!
//! Each `key` also has a structure in the Space (`SITES` and `build` in
//! `wasm/space/src/lib.rs`, in this order); a new site needs one there.
//!
//! New public site in `deploy-site list` → add it here.

pub(super) struct Subsite {
    pub(super) key: &'static str,
    pub(super) name: &'static str,
    pub(super) url: &'static str,
    pub(super) host: &'static str,
    pub(super) summary: &'static str,
    /// One short line, shown beside the structure in the Space.
    pub(super) line: &'static str,
    pub(super) glyph: &'static str,
}

pub(super) const ALL: &[Subsite] = &[
    Subsite {
        key: "bomain",
        name: "Bomain",
        url: "https://bomain.sharifhsn.dev/",
        host: "bomain.sharifhsn.dev",
        summary: "A framework for visualizing software, focusing on memory management.",
        line: "3D primitives for visualizing and debugging software",
        glyph: "cube",
    },
    Subsite {
        key: "softmap",
        name: "SoftMap",
        url: "https://softmap.sharifhsn.dev/",
        host: "softmap.sharifhsn.dev",
        summary: "A visual map of a program and its parts.",
        line: "A map of a program",
        glyph: "map",
    },
    Subsite {
        key: "imre",
        name: "Imre",
        url: "https://imre.sharifhsn.dev/",
        host: "imre.sharifhsn.dev",
        summary: "An experimental ahead-of-time compiler for typed Python, written in Rust, with LLVM, .NET and WebAssembly backends.",
        line: "Typed Python, compiled ahead of time",
        glyph: "chip",
    },
    Subsite {
        key: "cargo",
        name: "Cargo",
        url: "https://cargo.sharifhsn.dev/",
        host: "cargo.sharifhsn.dev",
        summary: "Making Cargo faster: how Buck2 and Bazel reuse work, and what a Rust build keeps on disk.",
        line: "Faster Rust builds",
        glyph: "crate",
    },
    Subsite {
        key: "wedeo",
        name: "Wedeo",
        url: "https://wedeo.sharifhsn.dev/",
        host: "wedeo.sharifhsn.dev",
        summary: "A rewrite of FFmpeg in Rust.",
        line: "FFmpeg in Rust",
        glyph: "play",
    },
    Subsite {
        key: "triage",
        name: "Triage",
        url: "https://triage.sharifhsn.dev/",
        host: "triage.sharifhsn.dev",
        summary: "Maps a repository's code, links each issue to the code it touches, and replays recorded bug repros step by step.",
        line: "Issues linked to the code they touch",
        glyph: "list",
    },
    Subsite {
        key: "riir",
        name: "Rust Rewrite Index",
        url: "https://riir.sharifhsn.dev/",
        host: "riir.sharifhsn.dev",
        summary: "Rust ports, partial rewrites and alternatives to established software.",
        line: "Rust rewrites, indexed",
        glyph: "swap",
    },
    Subsite {
        key: "areweguiyet",
        name: "Rust GUI",
        url: "https://areweguiyet.sharifhsn.dev/",
        host: "areweguiyet.sharifhsn.dev",
        summary: "Rust GUI toolkits: releases, downloads, platforms, accessibility and use in Rust rewrites.",
        line: "Rust GUI toolkits compared",
        glyph: "window",
    },
];

/// Pages of this site that sit on the desktop as documents.
pub(super) struct Document {
    /// Writing and Experiments open a window listing their latest entries.
    pub(super) key: &'static str,
    pub(super) name: &'static str,
    pub(super) url: &'static str,
    pub(super) glyph: &'static str,
}

pub(super) const DOCUMENTS: &[Document] = &[
    Document {
        key: "resume",
        name: "Résumé",
        url: "/resume/",
        glyph: "doc",
    },
    Document {
        key: "writing",
        name: "Writing",
        url: "/blog/",
        glyph: "lines",
    },
    Document {
        key: "experiments",
        name: "Experiments",
        url: "/experiments/",
        glyph: "flask",
    },
];
