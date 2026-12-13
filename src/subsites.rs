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
    pub(super) preview_alt: &'static str,
    pub(super) index_description: &'static str,
    pub(super) glyph: &'static str,
}

pub(super) const ALL: &[Subsite] = &[
    Subsite {
        key: "bomain",
        preview_alt: "Heap allocations, a pipeline flush and DRAM banks during execution.",
        name: "Bomain",
        url: "https://bomain.sharifhsn.dev/",
        host: "bomain.sharifhsn.dev",
        summary: "A framework for visualizing software, focusing on memory management.",
        line: "3D primitives for visualizing and debugging software",
        index_description: "3D primitives for visualizing and debugging software.",
        glyph: "cube",
    },
    Subsite {
        key: "imre",
        preview_alt: "The Astral timeline shows Ruff linting a Python file, ty checking its types and uv running it.",
        name: "Imre",
        url: "https://imre.sharifhsn.dev/",
        host: "imre.sharifhsn.dev",
        summary: "An experimental ahead-of-time compiler for typed Python, written in Rust, with LLVM, .NET and WebAssembly backends.",
        line: "Typed Python, compiled ahead of time",
        index_description: "Python compiled ahead of time to native executables, .NET, and WASM.",
        glyph: "chip",
    },
    Subsite {
        key: "cargo",
        preview_alt: "Bevy build artifacts across six configurations occupy 100.48 GiB. Retaining only active artifacts uses 34.62 GiB.",
        name: "Cargo",
        url: "https://cargo.sharifhsn.dev/",
        host: "cargo.sharifhsn.dev",
        summary: "Making Cargo faster: how Buck2 and Bazel reuse work, and what a Rust build keeps on disk.",
        line: "Faster Rust builds",
        index_description: "Research on reducing build artifact bloat in Rust's Cargo package manager.",
        glyph: "crate",
    },
    Subsite {
        key: "wedeo",
        preview_alt: "An MP4 splits into H.264 video and AAC audio, shown as a decoded frame and waveform.",
        name: "Wedeo",
        url: "https://wedeo.sharifhsn.dev/",
        host: "wedeo.sharifhsn.dev",
        summary: "A rewrite of FFmpeg in Rust.",
        line: "FFmpeg in Rust",
        index_description: "An incomplete Rust rewrite of FFmpeg, for converting between audio and video formats.",
        glyph: "play",
    },
    Subsite {
        key: "triage",
        preview_alt: "The uv repository map, pull request 18669 and a replay of the case-sensitive metadata bug in issue 18667.",
        name: "Triage",
        url: "https://triage.sharifhsn.dev/",
        host: "triage.sharifhsn.dev",
        summary: "Maps a repository's code, links each issue to the code it touches, and replays recorded bug repros step by step.",
        line: "Issues linked to the code they touch",
        index_description: "Experimental visualizer for reproducing issues and comparing PRs, using Bomain primitives.",
        glyph: "list",
    },
    Subsite {
        key: "riir",
        preview_alt: "Rust alternatives include Zed for VS Code, Tauri for Electron and Polars for pandas.",
        name: "Rust Rewrite Index",
        url: "https://riir.sharifhsn.dev/",
        host: "riir.sharifhsn.dev",
        summary: "Rust ports, partial rewrites and alternatives to established software.",
        line: "Rust rewrites, indexed",
        index_description: "Rust ports, partial rewrites and alternatives to established software.",
        glyph: "swap",
    },
    Subsite {
        key: "areweguiyet",
        preview_alt: "The Rust GUI toolkit list compares Tauri, Dioxus, Yew, egui and iced.",
        name: "Rust GUI",
        url: "https://areweguiyet.sharifhsn.dev/",
        host: "areweguiyet.sharifhsn.dev",
        summary: "Rust GUI toolkits: releases, downloads, platforms, accessibility and use in Rust rewrites.",
        line: "Rust GUI toolkits compared",
        index_description: "An updated version of areweguiyet.com with more focused visuals.",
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
        name: "Resume",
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

pub(super) struct Update {
    pub site: &'static Subsite,
    pub timestamp: &'static str,
    pub date: String,
    pub image: String,
    pub thumbnail: String,
}

// Keep the Space's fixed plot order independent of publication order.
pub(super) fn feed() -> Vec<Update> {
    let published: std::collections::HashMap<&str, &str> =
        serde_json::from_str(include_str!("../content/project-updates.json")).unwrap();
    let mut entries: Vec<_> = ALL.iter().map(|site| {
        let timestamp = published[site.key];
        Update {
            site,
            timestamp,
            date: super::display_date(timestamp),
            image: super::assets::url(&format!("img/feed/{}.webp", site.key)),
            thumbnail: super::assets::url(&format!("img/feed/{}-small.webp", site.key)),
        }
    }).collect();
    entries.sort_by_key(|entry| std::cmp::Reverse(entry.timestamp));
    entries
}
