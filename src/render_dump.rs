//! Writes every page to disk for local screenshots (`scripts/shoot.sh`).
//!
//! Does nothing unless `DUMP_DIR` is set. Typst isn't needed: the writing
//! pages use four sample posts. Asset paths are made relative so the files
//! open over file://, which is the only scheme headless Chrome loads on Aster.

use super::*;
use std::path::Path;

const SAMPLE_BODY: &str = "<p>Rust builds spend most of their time in <code>rustc</code>. This note measures where.</p>\
<h2>What a build does</h2><p>Cargo turns a graph of crates into compiler invocations. <a href=\"#\">A link</a> and <em>emphasis</em>.</p>\
<pre><code>cargo build --timings\n</code></pre><blockquote><p>A quoted aside.</p></blockquote>\
<h3>Caching</h3><ul><li>Incremental state</li><li>Artifacts</li></ul>\
<table><thead><tr><th>Project</th><th>Time</th></tr></thead><tbody><tr><td>Bevy</td><td>31.97 s</td></tr></tbody></table>";

fn sample_posts() -> Vec<BlogPost> {
    (0..4)
        .map(|i| BlogPost {
            slug: format!("sample-{i}"),
            study_note: false,
            title: format!("Sample article {i}: where Cargo spends time"),
            date: format!("2026-11-0{}", i + 1),
            date_display: format!("{} November 2026", i + 1),
            published_at: None,
            updated_at: None,
            description: "A sample description that stands in for a real article.".into(),
            tags: vec!["rust".into(), "cargo".into()],
            categories: vec!["Rust".into()],
            display_tags: vec!["rust".into(), "cargo".into()],
            tag_keys: "rust cargo".into(),
            search_text: "sample".into(),
            source: "typst".into(),
            source_url: SOURCE_REPOSITORY.into(),
            body_source: String::new(),
            body_html: SAMPLE_BODY.into(),
            images: vec![],
            word_count: 1200,
            sort_key: format!("2026-11-0{}", i + 1),
        })
        .collect()
}

/// `blog/sample-0/index.html` -> `../../`
fn relative_root(path: &str) -> String {
    "../".repeat(path.matches('/').count())
}

#[test]
fn dump_pages_for_screenshots() {
    let Ok(dir) = std::env::var("DUMP_DIR") else {
        return;
    };
    let posts = sample_posts();
    let mut pages: Vec<(String, String)> = Vec::new();
    for (path, page) in [
        ("index.html", "home"),
        ("desk/index.html", "desk"),
        ("experiments/index.html", "experiments"),
        ("resume/index.html", "resume"),
        ("chat/index.html", "chat"),
        ("projects/hornet/index.html", "hornet"),
    ] {
        pages.push((path.into(), render_site(page, &posts).unwrap().0));
    }
    pages.push(("blog/index.html".into(), render_blog_index(&posts).unwrap().0));
    pages.push((
        "blog/sample-0/index.html".into(),
        render_blog_article(&posts, "sample-0").unwrap().0,
    ));
    pages.push(("404.html".into(), render_not_found().unwrap().0));
    for experiment in experiments::all() {
        let slug = &experiment.slug;
        if let Ok(html) = render_experiment(slug) {
            pages.push((format!("experiments/{slug}/index.html"), html.0));
        }
    }
    for (path, html) in pages {
        let root = relative_root(&path);
        let html = html
            .replace("\"/static/", &format!("\"{root}static/"))
            .replace("'/static/", &format!("'{root}static/"));
        let file = Path::new(&dir).join(&path);
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        std::fs::write(file, html).unwrap();
    }
}
