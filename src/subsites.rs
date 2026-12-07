//! Standalone sites listed in the home page's Sites section.
//!
//! `host` is the address shown to readers. Sites without a sharifhsn.dev
//! subdomain still use their Cloudflare Pages host.

pub(super) struct Subsite {
    pub(super) name: &'static str,
    pub(super) url: &'static str,
    pub(super) host: &'static str,
    pub(super) summary: &'static str,
}

pub(super) const ALL: &[Subsite] = &[
    Subsite {
        name: "Rust Rewrite Index",
        url: "https://riir.sharifhsn.dev/",
        host: "riir.sharifhsn.dev",
        summary: "Rust ports, partial rewrites and alternatives to established software, with the evidence for each one.",
    },
    Subsite {
        name: "Software Map",
        url: "https://software-map.pages.dev/",
        host: "software-map.pages.dev",
        summary: "A zoomable map of computer science that places about 40,000 software projects in the fields they serve.",
    },
    Subsite {
        name: "Wedeo",
        url: "https://wedeo.sharifhsn.dev/",
        host: "wedeo.sharifhsn.dev",
        summary: "Inspect, decode and remux video and audio files in your browser. Files stay on your device.",
    },
    Subsite {
        name: "Juice · Tideway",
        url: "/juice/",
        host: "sharifhsn.dev/juice",
        summary: "Explore a street scene in the browser and replay a recorded Blender session.",
    },
    Subsite {
        name: "Making Cargo faster",
        url: "https://cargo-build-architecture.pages.dev/",
        host: "cargo-build-architecture.pages.dev",
        summary: "How Cargo schedules Rust builds, what Buck2 and Bazel cache, and which changes are worth measuring.",
    },
    Subsite {
        name: "From code to pins",
        url: "https://asic-cqb.pages.dev/",
        host: "asic-cqb.pages.dev",
        summary: "An illustrated introduction to chip design through Jane Street’s protocol emulator challenge.",
    },
    Subsite {
        name: "Goose documentation",
        url: "https://goose-doc-preview.pages.dev/",
        host: "goose-doc-preview.pages.dev",
        summary: "Look up package APIs or work through the Goose tutorial with a Rust version beside each example.",
    },
    Subsite {
        name: "Congress, in context",
        url: "https://congress-in-context-2026.pages.dev/",
        host: "congress-in-context-2026.pages.dev",
        summary: "Historical candidate records and their sources for the 2026 U.S. congressional elections.",
    },
    Subsite {
        name: "Five Corners",
        url: "https://five-corners-synthetic-demo.pages.dev/",
        host: "five-corners-synthetic-demo.pages.dev",
        summary: "Mapped crossings at Jersey City’s Five Corners junction, with illustrative vehicle paths to compare.",
    },
    Subsite {
        name: "Four Mana",
        url: "https://four-mana.pages.dev/",
        host: "four-mana.pages.dev",
        summary: "The odds of casting Liesa or another Angel on curve in Commander.",
    },
    Subsite {
        name: "Lancha Construction",
        url: "https://lancha-construction.pages.dev/",
        host: "lancha-construction.pages.dev",
        summary: "A project record of concrete, road and public works construction in central New Jersey.",
    },
];
