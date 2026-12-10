//! What each résumé line opens on `/resume/`: plates from the application
//! film (rough first versions, to be iterated on) or a live site.
//!
//! `entry` is the bold name exactly as it appears in
//! `content/resume-current.md`. `link_entries` turns that name into a link to
//! the entry's visuals, so the page works without JavaScript; `resume.js`
//! opens the same visuals in the pane beside the sheet.
//!
//! Plates live in `static/img/resume/` as WebP, made by
//! `scripts/resume-plates.sh`, which also prints the sizes used here.

pub(super) struct Plate {
    pub(super) src: &'static str,
    pub(super) width: u32,
    pub(super) height: u32,
    pub(super) label: &'static str,
}

pub(super) struct Visual {
    pub(super) key: &'static str,
    pub(super) entry: &'static str,
    pub(super) plates: &'static [Plate],
    /// A live page that shows the work: (address shown, URL).
    pub(super) site: Option<(&'static str, &'static str)>,
}

const fn plate(src: &'static str, width: u32, height: u32, label: &'static str) -> Plate {
    Plate { src, width, height, label }
}

pub(super) const ALL: &[Visual] = &[
    Visual {
        key: "monark",
        entry: "Monark Markets",
        plates: &[
            plate("omnibus-model", 1024, 556, "Model"),
            plate("omnibus-rebalance", 1024, 266, "Rebalance"),
            plate("omnibus-orders", 1024, 352, "Order book"),
            plate("omnibus-match", 1024, 390, "Match"),
            plate("omnibus-submit", 1024, 220, "Submit"),
        ],
        site: None,
    },
    Visual {
        key: "ourfirm",
        entry: "OurFirm.ai",
        plates: &[
            plate("sdny-rules", 1080, 740, "Court rules page"),
            plate("sdny-rules-focus", 1080, 740, "Local rules"),
            plate("sdny-judge", 1080, 740, "Judge page"),
        ],
        site: None,
    },
    Visual {
        key: "cloudnosys",
        entry: "Cloudnosys, Inc",
        plates: &[
            plate("aws-bucket", 760, 334, "Bucket check"),
            plate("aws-permission", 800, 582, "Permission check"),
        ],
        site: None,
    },
    Visual {
        key: "ldsc",
        entry: "LD Score Regression in Rust",
        plates: &[],
        site: Some(("github.com/sharifhsn/ldsc", "https://github.com/sharifhsn/ldsc")),
    },
    Visual {
        key: "willow",
        entry: "Implied Willow Tree",
        plates: &[
            plate("iwt-tree", 1280, 782, "Tree"),
            plate("iwt-smile", 1280, 828, "Smile"),
        ],
        site: None,
    },
    Visual {
        key: "hornet",
        entry: "Hornet Trading Contest",
        plates: &[],
        site: Some(("sharifhsn.dev/projects/hornet", "/projects/hornet/")),
    },
    Visual {
        key: "nba",
        entry: "NBA Defensive Impact Analysis",
        plates: &[plate("nba-notebook", 1100, 680, "Notebook")],
        site: None,
    },
    Visual {
        key: "imre",
        entry: "Imre",
        plates: &[],
        site: Some(("imre.sharifhsn.dev", "https://imre.sharifhsn.dev/")),
    },
    Visual {
        key: "cargo",
        entry: "Cargo",
        plates: &[],
        site: Some(("cargo.sharifhsn.dev", "https://cargo.sharifhsn.dev/")),
    },
    Visual {
        key: "wedeo",
        entry: "Wedeo",
        plates: &[],
        site: Some(("wedeo.sharifhsn.dev", "https://wedeo.sharifhsn.dev/")),
    },
    Visual {
        key: "hexyl",
        entry: "sharkdp/hexyl",
        plates: &[
            plate("hexyl-before", 1086, 536, "Before"),
            plate("hexyl-after", 1086, 536, "After"),
        ],
        site: Some(("github.com/sharkdp/hexyl/pull/173", "https://github.com/sharkdp/hexyl/pull/173")),
    },
    Visual {
        key: "ty",
        entry: "ty",
        plates: &[plate("ty-repro", 526, 738, "Reproducer")],
        site: Some((
            "github.com/astral-sh/ty/issues/2893",
            "https://github.com/astral-sh/ty/issues/2893#issuecomment-4447147765",
        )),
    },
];

/// Puts a link to each entry's visuals right after its bold name in the
/// rendered résumé (the dot in the right margin). The name is matched on its
/// text, so a bold name that is itself a link still matches. Only the first
/// match is linked; names that aren't on the résumé are skipped.
pub(super) fn link_entries(html: &str) -> String {
    let mut out = html.to_owned();
    for visual in ALL {
        let mut from = 0;
        while let Some(start) = out[from..].find("<strong>").map(|i| from + i) {
            let Some(end) = out[start..].find("</strong>").map(|i| start + i + "</strong>".len()) else {
                break;
            };
            if text_of(&out[start..end]) == visual.entry {
                let dot = format!(
                    "<a class=\"entry\" href=\"#v-{key}\" data-visual=\"{key}\" aria-label=\"{name}: visuals\"></a>",
                    key = visual.key,
                    name = visual.entry,
                );
                out.insert_str(end, &dot);
                break;
            }
            from = end;
        }
    }
    out
}

/// The text of an HTML fragment with its tags removed.
fn text_of(fragment: &str) -> String {
    let mut text = String::new();
    let mut in_tag = false;
    for c in fragment.chars() {
        match c {
            '<' => in_tag = true,
            '>' => in_tag = false,
            c if !in_tag => text.push(c),
            _ => {}
        }
    }
    text
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_visual_has_a_line_and_its_plates_exist() {
        let html = link_entries(&crate::render_markdown(include_str!("../content/resume-current.md")));
        for visual in ALL {
            assert!(
                html.contains(&format!("data-visual=\"{}\"", visual.key)),
                "no résumé line for {}",
                visual.entry
            );
            assert!(!visual.plates.is_empty() || visual.site.is_some(), "{} opens nothing", visual.key);
            for plate in visual.plates {
                let path = format!("{}/static/img/resume/{}.webp", env!("CARGO_MANIFEST_DIR"), plate.src);
                assert!(std::path::Path::new(&path).is_file(), "missing {path}");
            }
        }
    }
}
