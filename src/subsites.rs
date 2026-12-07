//! Standalone sites that live on their own host, listed on the home page.
//!
//! Hosts are the current public addresses. Sites without a sharifhsn.dev
//! subdomain still use their Cloudflare Pages host.

pub(super) struct Subsite {
    pub(super) name: &'static str,
    pub(super) host: &'static str,
    pub(super) summary: &'static str,
}

impl Subsite {
    pub(super) fn url(&self) -> String {
        format!("https://{}/", self.host)
    }
}

pub(super) const ALL: &[Subsite] = &[
    Subsite {
        name: "Rust Rewrite Index",
        host: "riir.sharifhsn.dev",
        summary: "Rust ports, partial rewrites and alternatives to established software, with the evidence for each one.",
    },
    Subsite {
        name: "Software Map",
        host: "software-map.pages.dev",
        summary: "A zoomable map of computer science that places about 40,000 software projects in the fields they serve.",
    },
    Subsite {
        name: "Wedeo",
        host: "wedeo.sharifhsn.dev",
        summary: "Inspect, decode and remux video and audio files in your browser. Files stay on your device.",
    },
    Subsite {
        name: "Making Cargo faster",
        host: "cargo-build-architecture.pages.dev",
        summary: "How Cargo, Buck2 and Bazel organize Rust builds, where caching saves work, and a design for a faster Cargo.",
    },
    Subsite {
        name: "From code to pins",
        host: "asic-cqb.pages.dev",
        summary: "An interactive introduction to programmable protocol hardware, written for software engineers.",
    },
    Subsite {
        name: "Goose documentation",
        host: "goose-doc-preview.pages.dev",
        summary: "Package references for the Goose systems language, and its tutorial with a Rust version beside each example.",
    },
    Subsite {
        name: "Congress, in context",
        host: "congress-in-context-2026.pages.dev",
        summary: "District maps and sourced candidate records for the 2026 U.S. congressional elections. A limited research preview, not results.",
    },
    Subsite {
        name: "Five Corners crossings",
        host: "five-corners-synthetic-demo.pages.dev",
        summary: "Mapped pedestrian crossings at Five Corners in Jersey City over 2020 aerial imagery. No live signal data.",
    },
    Subsite {
        name: "Four Mana",
        host: "four-mana.pages.dev",
        summary: "A hypergeometric mana-base calculator for Commander decks.",
    },
];
