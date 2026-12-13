mod experiments;
mod assets;
mod static_export;
mod resume_visuals;
mod subsites;
#[cfg(test)]
mod render_dump;

use askama::Template;
use axum::{
    Router,
    extract::{Path, State},
    http::{StatusCode, header},
    response::{Html, IntoResponse, Response},
    routing::get,
};
use serde::Deserialize;
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    path::Path as FilePath,
    process::Command,
    sync::Arc,
};
use toml::Value as TomlValue;
use tower_http::services::ServeDir;

const SITE_ORIGIN: &str = "https://sharifhsn.dev";
const SITE_NAME: &str = "Sharif Haason";
const PROFILE_IMAGE_PATH: &str = "/static/img/profile.jpg";
const SOURCE_REPOSITORY: &str = "https://github.com/sharifhsn/portfolia";
const MIN_VISIBLE_TAG_COUNT: usize = 5;
const REQUESTED_VISIBLE_TAGS: &[&str] = &[
    "Computational Methods",
    "Fixed Income",
    "Credit",
    "Probability Theory",
    "FX",
    "Stochastic Calculus",
    "Risk Management",
];

#[derive(Template)]
#[template(path = "site.html")]
struct Site<'a> {
    page: &'a str,
    title: &'a str,
    description: &'a str,
    canonical_url: &'a str,
    structured_data: &'a str,
    projects: &'a [Project],
    experiments: &'a [experiments::Experiment],
    subsites: &'a [subsites::Subsite],
    documents: &'a [subsites::Document],
    visuals: &'a [resume_visuals::Visual],
    selected_experiment: Option<&'a experiments::Experiment>,
    experiment_study: Option<experiments::Study>,
    ldsc_engine: Option<experiments::ldsc::Engine>,
    recent_posts: Vec<&'a BlogPost>,
    resume_html: &'a str,
    pdf_available: bool,
    docx_available: bool,
    photo_available: bool,
}

#[derive(Clone)]
struct BlogPost {
    slug: String,
    study_note: bool,
    title: String,
    date: String,
    date_display: String,
    published_at: Option<String>,
    updated_at: Option<String>,
    description: String,
    tags: Vec<String>,
    categories: Vec<String>,
    display_tags: Vec<String>,
    tag_keys: String,
    search_text: String,
    source: String,
    source_url: String,
    body_source: String,
    body_html: String,
    images: Vec<ArticleImage>,
    word_count: usize,
    sort_key: String,
}

impl BlogPost {
    fn reading_minutes(&self) -> usize {
        self.word_count.div_ceil(200).max(1)
    }
}

fn display_date(value: &str) -> String {
    let date: String = value.chars().take(10).collect();
    let parts: Vec<_> = date.split('-').collect();
    if let [year, month, day] = parts.as_slice()
        && let (Ok(month), Ok(day)) = (month.parse::<usize>(), day.parse::<u8>())
        && (1..=12).contains(&month)
        && (1..=31).contains(&day)
    {
        let months = [
            "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
        ];
        return format!("{} {day}, {year}", months[month - 1]);
    }
    date
}

#[derive(Template)]
#[template(path = "not_found.html")]
struct NotFound;

fn render_not_found() -> Result<Html<String>, StatusCode> {
    NotFound
        .render()
        .map(Html)
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

async fn not_found() -> Response {
    match render_not_found() {
        Ok(page) => (StatusCode::NOT_FOUND, page).into_response(),
        Err(status) => status.into_response(),
    }
}

#[derive(Clone)]
struct ArticleImage {
    url: String,
}

#[derive(Clone)]
struct Breadcrumb {
    name: String,
    item: String,
}

#[derive(Clone)]
struct BlogTag {
    name: String,
    count: usize,
    writing_count: usize,
}

struct BlogTagGroup {
    name: String,
    tags: Vec<BlogTag>,
}

#[derive(Clone, Deserialize)]
struct Project {
    slug: String,
    name: String,
    kind: String,
    dates: String,
    technologies: String,
    summary: String,
    details: Vec<String>,
}

#[derive(Deserialize)]
struct ProjectDocument {
    projects: Vec<Project>,
}

#[derive(Template)]
#[template(path = "blog.html")]
struct BlogIndex<'a> {
    posts: &'a [BlogPost],
    total: usize,
    writing_total: usize,
    study_total: usize,
    tag_groups: &'a [BlogTagGroup],
    canonical_url: &'a str,
    structured_data: &'a str,
}

#[derive(Template)]
#[template(path = "article.html")]
struct BlogArticle<'a> {
    post: &'a BlogPost,
    canonical_url: &'a str,
    structured_data: &'a str,
    related: Vec<&'a BlogPost>,
    previous: Option<&'a BlogPost>,
    next: Option<&'a BlogPost>,
}

fn site_url(path: &str) -> String {
    format!("{SITE_ORIGIN}{}", canonical_path(path))
}

fn asset_url(path: &str) -> String {
    format!("{SITE_ORIGIN}{path}")
}

fn canonical_path(path: &str) -> String {
    if path == "/"
        || path.ends_with('/')
        || path.rsplit('/').next().is_some_and(|part| {
            [".json", ".xml", ".txt", ".pdf", ".docx", ".webmanifest"]
                .iter()
                .any(|suffix| part.ends_with(suffix))
        })
    {
        path.to_owned()
    } else {
        format!("{path}/")
    }
}

fn site_path(page: &str) -> &'static str {
    match page {
        "home" => "/",
        "desk" => "/desk/",
        "blog" => "/blog/",
        "projects" => "/projects/",
        "experiments" => "/experiments/",
        "hornet" => "/projects/hornet/",
        "resume" => "/resume/",
        "chat" => "/chat/",
        _ => "/",
    }
}

fn page_title(page: &str) -> &'static str {
    match page {
        "desk" => "Desktop | Sharif Haason",
        "blog" => "Writing | Sharif Haason",
        "projects" => "Projects | Sharif Haason",
        "experiments" => "Experiments & Builds | Sharif Haason",
        "hornet" => "Hornet FX desk | Sharif Haason",
        "resume" => "Resume | Sharif Haason",
        "chat" => "Chat | Sharif Haason",
        _ => SITE_NAME,
    }
}

fn page_description(page: &str) -> &'static str {
    match page {
        "blog" => {
            "Notes and articles by Sharif Haason on Rust, compiler systems, quantitative finance, options pricing, risk management, and applied mathematics."
        }
        "projects" => "Selected software, research, and practical tools by Sharif Haason.",
        "experiments" => {
            "Compilers, developer tools, Rust rewrites and other experiments by Sharif Haason."
        }
        "hornet" => {
            "An interactive USD/MXN options pricing and risk demo adapted from the Hornet Trading Contest."
        }
        "resume" => {
            "The professional resume of Sharif Haason, a product engineer at Monark Markets."
        }
        "chat" => "Chat with a 30-million-parameter language model in the browser.",
        _ => {
            "Sharif Haason is a software engineer writing about Rust, compiler systems, mathematical research, and practical tools."
        }
    }
}

fn breadcrumbs_for_page(page: &str) -> Vec<Breadcrumb> {
    let paths: &[(&str, &str)] = match page {
        "blog" => &[("Home", "/"), ("Writing", "/blog/")],
        "projects" => &[("Home", "/"), ("Projects", "/projects/")],
        "experiments" => &[("Home", "/"), ("Experiments", "/experiments/")],
        "hornet" => &[("Home", "/"), ("Hornet FX desk", "/projects/hornet/")],
        "resume" => &[("Home", "/"), ("Resume", "/resume/")],
        "chat" => &[("Home", "/"), ("Chat", "/chat/")],
        _ => &[],
    };
    make_breadcrumbs(paths)
}

fn breadcrumbs_for_article(title: &str, canonical_url: &str) -> Vec<Breadcrumb> {
    vec![
        Breadcrumb {
            name: "Home".to_owned(),
            item: site_url("/"),
        },
        Breadcrumb {
            name: "Writing".to_owned(),
            item: site_url("/blog/"),
        },
        Breadcrumb {
            name: title.to_owned(),
            item: canonical_url.to_owned(),
        },
    ]
}

fn make_breadcrumbs(paths: &[(&str, &str)]) -> Vec<Breadcrumb> {
    paths
        .iter()
        .map(|(name, path)| Breadcrumb {
            name: (*name).to_owned(),
            item: site_url(path),
        })
        .collect()
}

fn breadcrumb_json_ld(canonical_url: &str, breadcrumbs: &[Breadcrumb]) -> serde_json::Value {
    serde_json::json!({
        "@type": "BreadcrumbList",
        "@id": format!("{canonical_url}#breadcrumb"),
        "itemListElement": breadcrumbs.iter().enumerate().map(|(index, breadcrumb)| {
            serde_json::json!({
                "@type": "ListItem",
                "position": index + 1,
                "name": breadcrumb.name,
                "item": breadcrumb.item
            })
        }).collect::<Vec<_>>()
    })
}

fn has_explicit_timezone(datetime: &str) -> bool {
    let Some((_, time)) = datetime.split_once('T') else {
        return false;
    };
    let valid_clock = |clock: &str| {
        let bytes = clock.as_bytes();
        bytes.len() >= 8
            && bytes[2] == b':'
            && bytes[5] == b':'
            && bytes[..8]
                .iter()
                .enumerate()
                .all(|(index, byte)| matches!(index, 2 | 5) || byte.is_ascii_digit())
    };
    if let Some(clock) = time.strip_suffix('Z') {
        return valid_clock(clock);
    }

    let Some(offset_start) = time.rfind(['+', '-']) else {
        return false;
    };
    let offset = &time[offset_start..];
    let bytes = offset.as_bytes();
    offset.len() == 6
        && bytes[3] == b':'
        && bytes[1..3].iter().all(u8::is_ascii_digit)
        && bytes[4..].iter().all(u8::is_ascii_digit)
        && valid_clock(&time[..offset_start])
}

fn safe_json(value: &serde_json::Value) -> String {
    serde_json::to_string(value)
        .expect("structured data should serialize")
        .replace('<', "\\u003c")
        .replace('>', "\\u003e")
        .replace('&', "\\u0026")
}

fn person_json_ld() -> serde_json::Value {
    serde_json::json!({
        "@type": "Person",
        "@id": format!("{SITE_ORIGIN}/#person"),
        "name": SITE_NAME,
        "url": SITE_ORIGIN,
        "image": asset_url(PROFILE_IMAGE_PATH),
        "description": page_description("home"),
        "jobTitle": "Product Engineer",
        "worksFor": {"@type": "Organization", "name": "Monark Markets"},
        "sameAs": [
            "https://www.linkedin.com/in/sharif-haason/",
            "https://github.com/sharifhsn/",
            "https://x.com/sharifhsn",
            "https://www.reddit.com/user/sharifhsn"
        ],
        "knowsAbout": [
            "Rust", "compiler systems", "mathematical research",
            "quantitative finance", "practical software tools"
        ]
    })
}

fn page_json_ld(
    canonical_url: &str,
    page: &str,
    breadcrumbs: &[Breadcrumb],
    title: &str,
    description: &str,
) -> String {
    let page_type = if page == "home" {
        "ProfilePage"
    } else {
        "WebPage"
    };
    let mut webpage = serde_json::json!({
        "@type": page_type,
        "@id": format!("{canonical_url}#webpage"),
        "url": canonical_url,
        "name": title,
        "description": description,
        "isPartOf": {"@id": format!("{SITE_ORIGIN}/#website")},
        "about": {"@id": format!("{SITE_ORIGIN}/#person")},
        "inLanguage": "en-US"
    });
    if page == "home" {
        webpage["mainEntity"] = serde_json::json!({"@id": format!("{SITE_ORIGIN}/#person")});
        webpage["primaryImageOfPage"] = serde_json::json!({
            "@type": "ImageObject",
            "url": asset_url(PROFILE_IMAGE_PATH)
        });
    }
    if !breadcrumbs.is_empty() {
        webpage["breadcrumb"] = serde_json::json!({
            "@id": format!("{canonical_url}#breadcrumb")
        });
    }

    let mut graph = vec![
        person_json_ld(),
        serde_json::json!({
            "@type": "WebSite",
            "@id": format!("{SITE_ORIGIN}/#website"),
            "url": SITE_ORIGIN,
            "name": SITE_NAME,
            "publisher": {"@id": format!("{SITE_ORIGIN}/#person")}
        }),
        webpage,
    ];
    if !breadcrumbs.is_empty() {
        graph.push(breadcrumb_json_ld(canonical_url, breadcrumbs));
    }

    safe_json(&serde_json::json!({
        "@context": "https://schema.org",
        "@graph": graph
    }))
}

fn projects_json_ld(
    canonical_url: &str,
    projects: &[Project],
    breadcrumbs: &[Breadcrumb],
) -> String {
    let items = projects
        .iter()
        .enumerate()
        .map(|(index, project)| {
            serde_json::json!({
                "@type": "ListItem",
                "position": index + 1,
                "url": format!("{canonical_url}#project-{}", project.slug),
                "item": {
                    "@type": "CreativeWork",
                    "@id": format!("{canonical_url}#project-{}", project.slug),
                    "name": project.name,
                    "description": project.summary,
                    "keywords": project.technologies,
                    "author": {"@id": format!("{SITE_ORIGIN}/#person")}
                }
            })
        })
        .collect::<Vec<_>>();
    safe_json(&serde_json::json!({
        "@context": "https://schema.org",
        "@graph": [
            person_json_ld(),
            {
                "@type": "WebSite",
                "@id": format!("{SITE_ORIGIN}/#website"),
                "url": SITE_ORIGIN,
                "name": SITE_NAME,
                "publisher": {"@id": format!("{SITE_ORIGIN}/#person")}
            },
            {
                "@type": "CollectionPage",
                "@id": format!("{canonical_url}#webpage"),
                "url": canonical_url,
                "name": page_title("projects"),
                "description": page_description("projects"),
                "isPartOf": {"@id": format!("{SITE_ORIGIN}/#website")},
                "about": {"@id": format!("{SITE_ORIGIN}/#person")},
                "breadcrumb": {"@id": format!("{canonical_url}#breadcrumb")},
                "mainEntity": {
                    "@type": "ItemList",
                    "numberOfItems": projects.len(),
                    "itemListElement": items
                },
                "inLanguage": "en-US"
            },
            breadcrumb_json_ld(canonical_url, breadcrumbs)
        ]
    }))
}

fn article_json_ld(post: &BlogPost, canonical_url: &str, breadcrumbs: &[Breadcrumb]) -> String {
    let sections = if post.categories.is_empty() {
        &post.tags
    } else {
        &post.categories
    };
    let mut article = serde_json::json!({
        "@type": "BlogPosting",
        "@id": format!("{canonical_url}#article"),
        "url": canonical_url,
        "headline": post.title,
        "description": post.description,
        "author": {"@id": format!("{SITE_ORIGIN}/#person")},
        "publisher": {"@id": format!("{SITE_ORIGIN}/#person")},
        "mainEntityOfPage": {"@id": format!("{canonical_url}#webpage")},
        "articleSection": sections,
        "genre": post.categories,
        "keywords": post.tags,
        "isPartOf": {"@id": format!("{SITE_ORIGIN}/#website")},
        "inLanguage": "en-US",
        "isAccessibleForFree": true
    });
    if let Some(published_at) = post
        .published_at
        .as_deref()
        .filter(|date| has_explicit_timezone(date))
    {
        article["datePublished"] = serde_json::Value::String(published_at.to_owned());
    }
    if let Some(updated_at) = post
        .updated_at
        .as_deref()
        .filter(|date| has_explicit_timezone(date))
    {
        article["dateModified"] = serde_json::Value::String(updated_at.to_owned());
    }
    if !post.source_url.is_empty() {
        article["citation"] = serde_json::Value::String(post.source_url.clone());
    }
    if !post.images.is_empty() {
        article["image"] = serde_json::Value::Array(
            post.images
                .iter()
                .map(|image| serde_json::Value::String(image.url.clone()))
                .collect(),
        );
    }
    let webpage = serde_json::json!({
        "@type": "WebPage",
        "@id": format!("{canonical_url}#webpage"),
        "url": canonical_url,
        "name": format!("{} | {SITE_NAME}", post.title),
        "description": post.description,
        "isPartOf": {"@id": format!("{SITE_ORIGIN}/#website")},
        "breadcrumb": {"@id": format!("{canonical_url}#breadcrumb")},
        "inLanguage": "en-US"
    });
    safe_json(&serde_json::json!({
        "@context": "https://schema.org",
        "@graph": [person_json_ld(), {
            "@type": "WebSite",
            "@id": format!("{SITE_ORIGIN}/#website"),
            "url": SITE_ORIGIN,
            "name": SITE_NAME,
            "publisher": {"@id": format!("{SITE_ORIGIN}/#person")}
        }, webpage, article, breadcrumb_json_ld(canonical_url, breadcrumbs)]
    }))
}

fn clean_inline_text(source: &str) -> String {
    source
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .replace('|', "\\|")
}

fn description_has_typst_markup(source: &str) -> bool {
    source.lines().any(|line| {
        let line = line.trim_start();
        let heading_end = line
            .chars()
            .take_while(|character| *character == '=')
            .count();
        (heading_end > 0
            && line
                .as_bytes()
                .get(heading_end)
                .is_some_and(u8::is_ascii_whitespace))
            || line.contains(" <")
            || line.contains("#strong[")
            || line.contains("#emph[")
            || line.contains("#smallcaps[")
    })
}

fn html_text(source: &str) -> String {
    let mut plain = String::with_capacity(source.len());
    let mut in_tag = false;
    for character in source.chars() {
        match character {
            '<' => in_tag = true,
            '>' if in_tag => {
                in_tag = false;
                plain.push(' ');
            }
            _ if !in_tag => plain.push(character),
            _ => {}
        }
    }
    decode_html_entities(&plain)
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn decode_html_entities(source: &str) -> String {
    let mut output = String::with_capacity(source.len());
    let mut characters = source.chars().peekable();
    while let Some(character) = characters.next() {
        if character != '&' {
            output.push(character);
            continue;
        }
        let mut entity = String::new();
        let mut terminated = false;
        while let Some(next) = characters.peek().copied() {
            if next == ';' {
                characters.next();
                terminated = true;
                break;
            }
            if entity.len() >= 12 || next.is_whitespace() || next == '&' {
                break;
            }
            entity.push(next);
            characters.next();
        }
        let decoded = if terminated {
            match entity.as_str() {
                "amp" => Some('&'),
                "lt" => Some('<'),
                "gt" => Some('>'),
                "quot" => Some('"'),
                "apos" | "#39" => Some('\''),
                "nbsp" => Some(' '),
                value if value.starts_with("#x") || value.starts_with("#X") => {
                    u32::from_str_radix(&value[2..], 16)
                        .ok()
                        .and_then(char::from_u32)
                }
                value if value.starts_with('#') => {
                    value[1..].parse::<u32>().ok().and_then(char::from_u32)
                }
                _ => None,
            }
        } else {
            None
        };
        if let Some(decoded) = decoded {
            output.push(decoded);
        } else {
            output.push('&');
            output.push_str(&entity);
            if terminated {
                output.push(';');
            }
        }
    }
    output
}

fn summarize_typst_html(source: &str, title: &str) -> String {
    let mut paragraphs = Vec::new();
    let mut remainder = source;
    while let Some(start) = remainder.find("<p") {
        let Some(content_start) = remainder[start..].find('>') else {
            break;
        };
        let content_start = start + content_start + 1;
        let Some(content_end) = remainder[content_start..].find("</p>") else {
            break;
        };
        let paragraph = html_text(&remainder[content_start..content_start + content_end]);
        let letters = paragraph
            .chars()
            .filter(|character| character.is_alphabetic())
            .count();
        if letters >= 20 {
            paragraphs.push(paragraph);
        }
        remainder = &remainder[content_start + content_end + 4..];
    }
    let description = paragraphs.into_iter().take(3).collect::<Vec<_>>().join(" ");
    truncate_description(if description.trim().is_empty() {
        title
    } else {
        &description
    })
}

fn truncate_description(source: &str) -> String {
    const DESCRIPTION_LIMIT: usize = 180;
    let source = source.split_whitespace().collect::<Vec<_>>().join(" ");
    let characters = source.chars().collect::<Vec<_>>();
    if characters.len() <= DESCRIPTION_LIMIT {
        return source;
    }
    let cutoff = characters[..DESCRIPTION_LIMIT - 1]
        .iter()
        .rposition(|character| character.is_whitespace())
        .unwrap_or(DESCRIPTION_LIMIT - 1);
    let mut truncated = characters[..cutoff]
        .iter()
        .collect::<String>()
        .trim_end()
        .to_owned();
    truncated.push('…');
    truncated
}

fn article_images(source: &str) -> Vec<ArticleImage> {
    let mut images = Vec::new();
    let mut remainder = source;
    while let Some(image_call) = remainder.find("image(\"") {
        let path_start = image_call + "image(\"".len();
        let Some(path_end) = remainder[path_start..].find('"') else {
            break;
        };
        let path = &remainder[path_start..path_start + path_end];
        remainder = &remainder[path_start + path_end + 1..];
        let Some(static_path) = path.split_once("static/").map(|(_, path)| path) else {
            continue;
        };
        if !static_path.starts_with("img/") || static_path.contains("..") {
            continue;
        }
        let path_on_disk = FilePath::new(env!("CARGO_MANIFEST_DIR"))
            .join("static")
            .join(static_path);
        if !path_on_disk.is_file() {
            continue;
        }
        let image = ArticleImage {
            url: asset_url(&format!("/static/{static_path}")),
        };
        if !images
            .iter()
            .any(|existing: &ArticleImage| existing.url == image.url)
        {
            images.push(image);
        }
    }
    images
}

fn xml_escape(source: &str) -> String {
    source
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

fn text_response(content_type: &'static str, body: String) -> Response {
    ([(header::CONTENT_TYPE, content_type)], body).into_response()
}

fn json_response(value: &serde_json::Value) -> Response {
    let body = serde_json::to_string(value).expect("JSON endpoint should serialize");
    text_response("application/json; charset=utf-8", body)
}

fn robots_txt_content() -> String {
    format!(
        "# Public portfolio; crawlers may access the site.\nUser-agent: *\nAllow: /\nSitemap: {SITE_ORIGIN}/sitemap.xml\n"
    )
}

fn sitemap_xml(posts: &[BlogPost]) -> String {
    let mut xml = String::from(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n",
    );
    for path in [
        "/",
        "/blog",
        "/experiments",
        "/projects/hornet",
        "/resume",
        "/chat",
        "/juice",
    ] {
        xml.push_str("  <url><loc>");
        xml.push_str(&xml_escape(&site_url(path)));
        xml.push_str("</loc>");
        xml.push_str("</url>\n");
    }
    for experiment in experiments::all() {
        xml.push_str("  <url><loc>");
        xml.push_str(&xml_escape(&site_url(&format!(
            "/experiments/{}",
            experiment.slug
        ))));
        xml.push_str("</loc></url>\n");
    }
    for post in posts {
        xml.push_str("  <url><loc>");
        xml.push_str(&xml_escape(&site_url(&format!("/blog/{}", post.slug))));
        xml.push_str("</loc>");
        if let Some(updated_at) = &post.updated_at {
            xml.push_str("<lastmod>");
            xml.push_str(&xml_escape(updated_at));
            xml.push_str("</lastmod>");
        }
        xml.push_str("</url>\n");
    }
    xml.push_str("</urlset>\n");
    xml
}

fn llms_txt(posts: &[BlogPost]) -> String {
    let mut text = String::from(
        "# Sharif Haason\n\n> Software engineer writing about Rust, compiler systems, mathematical research, quantitative finance, and practical tools. This is the canonical public site; each article carries its date, topics, and source attribution.\n\n## Start here\n\n",
    );
    text.push_str("For focused questions, use the structured writing index to select articles. For one article's rendered HTML and MathML, use https://sharifhsn.dev/ai/articles/{slug}.txt with its index slug. The article data URL also includes the original Typst source. The complete corpora are much larger.\n\n");
    for (label, path, description) in [
        ("Home", "/", page_description("home")),
        ("Writing index", "/blog", page_description("blog")),
        (
            "Experiments",
            "/experiments",
            page_description("experiments"),
        ),
        (
            "Hornet FX desk",
            "/projects/hornet",
            page_description("hornet"),
        ),
        ("Resume", "/resume", page_description("resume")),
        ("Chat", "/chat", page_description("chat")),
        (
            "Juice · Tideway",
            "/juice",
            "Explore a street scene in the browser and replay a recorded Blender session.",
        ),
        (
            "RSS feed",
            "/feed.xml",
            "Atom feed for the writing archive.",
        ),
        (
            "JSON feed",
            "/feed.json",
            "JSON Feed 1.1 representation of the writing archive.",
        ),
        (
            "Structured writing index",
            "/api/posts.json",
            "JSON metadata for every article, with stable article-data URLs.",
        ),
        (
            "Structured projects",
            "/api/projects.json",
            "JSON metadata for selected software and quantitative research projects.",
        ),
        (
            "Structured profile",
            "/api/profile.json",
            "Public profile, social links, resume downloads, and discovery URLs.",
        ),
        (
            "Agent manifest",
            "/.well-known/agent.json",
            "Read-only discovery manifest for machine clients.",
        ),
        (
            "Web app manifest",
            "/manifest.webmanifest",
            "Browser-installable site metadata and icon information.",
        ),
        (
            "Security contact",
            "/.well-known/security.txt",
            "Machine-readable vulnerability reporting policy.",
        ),
        (
            "OpenAPI description",
            "/api/openapi.json",
            "OpenAPI 3.1 description of the structured read endpoints.",
        ),
        (
            "Full writing corpus",
            "/llms-full.txt",
            "The complete public writing corpus with rendered article content and metadata.",
        ),
        (
            "Linked-image writing corpus",
            "/llms-linked.txt",
            "Complete writing corpus with known embedded figures linked to their public files.",
        ),
        (
            "Sitemap",
            "/sitemap.xml",
            "Machine-readable list of canonical pages.",
        ),
    ] {
        text.push_str(&format!(
            "- [{}]({}): {}\n",
            label,
            site_url(path),
            description
        ));
    }
    text.push_str(&format!("- [Sites directory]({SITE_ORIGIN}/#sites): Public websites and tools hosted on Cloudflare Pages.\n"));
    text.push_str("\n## JSON Feed extension\n\nIn each JSON Feed item, `_portfolia.date` is the archive calendar date. `_portfolia.publication_timestamp_known` is true only when the source provides a publication timestamp with an explicit time zone. When false, `date_published` uses the archive date at midnight UTC as an ordering placeholder, not a verified publication time.\n");
    text.push_str("\n## Writing\n\n");
    for post in posts {
        let description = if post.description.is_empty() {
            "Article with date and topic metadata on its page."
        } else {
            &post.description
        };
        let published = post.published_at.as_deref().unwrap_or(&post.date);
        let source = if post.source.is_empty() {
            "unspecified"
        } else {
            &post.source
        };
        let tags = if post.tags.is_empty() {
            String::new()
        } else {
            format!(" Topics: {}.", post.tags.join(", "))
        };
        text.push_str(&format!(
            "- [{}]({}): {} Date: {}. Source: {}.{}\n",
            clean_inline_text(&post.title),
            site_url(&format!("/blog/{}", post.slug)),
            clean_inline_text(description),
            clean_inline_text(published),
            clean_inline_text(source),
            tags
        ));
    }
    text
}

fn llms_article_block(post: &BlogPost) -> String {
    let published = post
        .published_at
        .as_deref()
        .filter(|date| has_explicit_timezone(date))
        .unwrap_or("Not specified");
    let categories = if post.categories.is_empty() {
        "None".to_owned()
    } else {
        clean_inline_text(&post.categories.join(", "))
    };
    let source_url = if post.source_url.is_empty() {
        "None".to_owned()
    } else {
        post.source_url.clone()
    };
    let content = &post.body_html;
    format!(
        "## {}\n\n- URL: {}\n- Structured data: {}\n- Description: {}\n- Date: {}\n- Exact published timestamp: {}\n- Topics: {}\n- Categories: {}\n- Source: {}\n- Source URL: {}\n- Content source format: {}\n\n{}\n\n",
        clean_inline_text(&post.title),
        site_url(&format!("/blog/{}", post.slug)),
        site_url(&format!("/api/posts/{}.json", post.slug)),
        clean_inline_text(&post.description),
        clean_inline_text(&post.date),
        clean_inline_text(published),
        if post.tags.is_empty() {
            "None".to_owned()
        } else {
            clean_inline_text(&post.tags.join(", "))
        },
        categories,
        clean_inline_text(&post.source),
        source_url,
        "typst",
        content
    )
}

fn llms_full_txt(posts: &[BlogPost]) -> String {
    let mut text = String::from(
        "# Sharif Haason — full writing corpus\n\nThis is the complete public writing archive. Articles are included as rendered HTML fragments so their MathML remains intact. The canonical page for each article and its structured JSON representation are included in the metadata block.\n\n",
    );
    for post in posts {
        text.push_str(&llms_article_block(post));
    }
    text
}

fn encode_base64(bytes: &[u8]) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut encoded = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let first = chunk[0];
        let second = chunk.get(1).copied().unwrap_or(0);
        let third = chunk.get(2).copied().unwrap_or(0);
        encoded.push(ALPHABET[(first >> 2) as usize] as char);
        encoded.push(ALPHABET[(((first & 3) << 4) | (second >> 4)) as usize] as char);
        encoded.push(if chunk.len() > 1 {
            ALPHABET[(((second & 15) << 2) | (third >> 6)) as usize] as char
        } else {
            '='
        });
        encoded.push(if chunk.len() > 2 {
            ALPHABET[(third & 63) as usize] as char
        } else {
            '='
        });
    }
    encoded
}

fn link_known_figures(mut body: String) -> String {
    if !body.contains("src=\"data:image/png;base64,") {
        return body;
    }
    for (bytes, path) in [
        (
            &include_bytes!("../static/img/advanced-derivatives-week-04-bond-price-yield.png")[..],
            "/static/img/advanced-derivatives-week-04-bond-price-yield.png",
        ),
        (
            &include_bytes!("../static/img/advanced-derivatives-week-04-rate-adjustment.png")[..],
            "/static/img/advanced-derivatives-week-04-rate-adjustment.png",
        ),
        (
            &include_bytes!("../static/img/advanced-derivatives-week-06-hull-white-tree.png")[..],
            "/static/img/advanced-derivatives-week-06-hull-white-tree.png",
        ),
        (
            &include_bytes!("../static/img/advanced-derivatives-week-06-tree-construction.png")[..],
            "/static/img/advanced-derivatives-week-06-tree-construction.png",
        ),
    ] {
        let embedded = format!("src=\"data:image/png;base64,{}\"", encode_base64(bytes));
        let linked = format!("src=\"{}\"", asset_url(path));
        body = body.replace(&embedded, &linked);
    }
    body
}

fn llms_linked_txt(posts: &[BlogPost]) -> String {
    let body = link_known_figures(llms_full_txt(posts));
    format!(
        "Known embedded figures are linked to identical public PNG files in this variant. Other figures may remain embedded. For the self-contained corpus, see https://sharifhsn.dev/llms-full.txt.\n\n{body}"
    )
}

fn llms_article_txt(post: &BlogPost) -> String {
    let body = link_known_figures(llms_article_block(post));
    format!(
        "This is one article as rendered HTML and MathML. Known embedded figures link to identical public PNG files; other figures may remain embedded. The structured data URL below contains the original Typst source.\n\n{body}"
    )
}

fn post_summary_json(post: &BlogPost) -> serde_json::Value {
    let mut value = serde_json::json!({
        "slug": post.slug,
        "url": site_url(&format!("/blog/{}", post.slug)),
        "dataUrl": site_url(&format!("/api/posts/{}.json", post.slug)),
        "title": post.title,
        "description": post.description,
        "date": post.date,
        "datePublished": post.published_at.as_deref().unwrap_or(&post.date),
        "tags": post.tags,
        "categories": post.categories,
        "source": post.source,
        "contentSourceFormat": "typst",
        "sourceUrl": if post.source_url.is_empty() { serde_json::Value::Null } else { serde_json::Value::String(post.source_url.clone()) },
        "wordCount": post.word_count,
    });
    if let Some(published_at) = &post.published_at {
        value["publishedAt"] = serde_json::Value::String(published_at.clone());
    }
    if let Some(updated_at) = &post.updated_at {
        value["updatedAt"] = serde_json::Value::String(updated_at.clone());
        value["dateModified"] = serde_json::Value::String(updated_at.clone());
    }
    value
}

fn post_json(post: &BlogPost) -> serde_json::Value {
    let mut value = post_summary_json(post);
    value["contentHtml"] = serde_json::Value::String(post.body_html.clone());
    value["contentTypst"] = serde_json::Value::String(post.body_source.clone());
    value
}

fn api_posts_json(posts: &[BlogPost]) -> serde_json::Value {
    serde_json::json!({
        "version": "1",
        "site": SITE_ORIGIN,
        "indexUrl": site_url("/api/posts.json"),
        "count": posts.len(),
        "items": posts.iter().map(post_summary_json).collect::<Vec<_>>()
    })
}

fn project_json(project: &Project, canonical_url: &str) -> serde_json::Value {
    serde_json::json!({
        "slug": project.slug,
        "url": canonical_url,
        "name": project.name,
        "kind": project.kind,
        "dates": project.dates,
        "technologies": project.technologies,
        "summary": project.summary,
        "details": project.details
    })
}

fn api_projects_json(projects: &[Project]) -> serde_json::Value {
    let canonical_url = site_url("/resume");
    serde_json::json!({
        "version": "1",
        "site": SITE_ORIGIN,
        "pageUrl": canonical_url,
        "count": projects.len(),
        "items": projects.iter().map(|project| project_json(project, &canonical_url)).collect::<Vec<_>>()
    })
}

fn api_profile_json() -> serde_json::Value {
    serde_json::json!({
        "version": "1",
        "site": SITE_ORIGIN,
        "canonicalUrl": site_url("/"),
        "language": "en-US",
        "sourceRepository": SOURCE_REPOSITORY,
        "imageUrl": asset_url(PROFILE_IMAGE_PATH),
        "agentManifestUrl": site_url("/.well-known/agent.json"),
        "openApiUrl": site_url("/api/openapi.json"),
        "profileUrl": site_url("/"),
        "person": person_json_ld(),
        "pages": [
            {"name": "Home", "url": site_url("/")},
            {"name": "Spaces", "url": format!("{SITE_ORIGIN}/#sites")},
            {"name": "Writing", "url": site_url("/blog")},
            {"name": "Experiments", "url": site_url("/experiments")},
            {"name": "Hornet FX desk", "url": site_url("/projects/hornet")},
            {"name": "Resume", "url": site_url("/resume")},
            {"name": "Chat", "url": site_url("/chat")},
            {"name": "Juice · Tideway", "url": site_url("/juice")}
        ],
        "resume": {
            "htmlUrl": site_url("/resume"),
            "pdfUrl": site_url("/static/resume/sharif-haason.pdf"),
            "docxUrl": site_url("/static/resume/sharif-haason.docx")
        },
        "writingIndexUrl": site_url("/api/posts.json"),
        "projectsIndexUrl": site_url("/api/projects.json")
    })
}

fn agent_manifest_json() -> serde_json::Value {
    serde_json::json!({
        "version": "1",
        "name": "Sharif Haason public portfolio",
        "description": page_description("home"),
        "site": site_url("/"),
        "canonicalHost": SITE_ORIGIN,
        "language": "en-US",
        "sourceRepository": SOURCE_REPOSITORY,
        "access": "public-read-only",
        "authentication": "none",
        "mutations": false,
        "representations": ["text/html", "text/plain", "text/markdown", "application/json", "application/atom+xml", "application/feed+json"],
        "citationGuidance": "Prefer canonical HTML URLs for citations; structured article endpoints provide metadata, rendered HTML, and Typst source.",
        "discovery": [
            {"rel": "llms", "url": site_url("/llms.txt"), "description": "Concise site map and article descriptions."},
            {"rel": "llms-full", "url": site_url("/llms-full.txt"), "description": "Complete public writing corpus with rendered HTML and MathML."},
            {"rel": "llms-linked", "url": site_url("/llms-linked.txt"), "description": "Complete writing corpus with known figures linked to identical public PNG files."},
            {"rel": "openapi", "url": site_url("/api/openapi.json"), "description": "OpenAPI 3.1 description of structured read endpoints."},
            {"rel": "posts", "url": site_url("/api/posts.json"), "description": "Stable article metadata index."},
            {"rel": "projects", "url": site_url("/api/projects.json"), "description": "Structured project summaries."},
            {"rel": "profile", "url": site_url("/api/profile.json"), "description": "Public profile and resume links."},
            {"rel": "sites", "url": format!("{SITE_ORIGIN}/#sites"), "description": "Public websites and tools hosted on Cloudflare Pages."},
            {"rel": "sitemap", "url": site_url("/sitemap.xml"), "description": "Canonical URL inventory."},
            {"rel": "feed", "url": site_url("/feed.json"), "description": "JSON Feed 1.1 article feed."},
            {"rel": "manifest", "url": asset_url("/manifest.webmanifest"), "description": "Web application metadata and icon information."},
            {"rel": "security", "url": site_url("/.well-known/security.txt"), "description": "Vulnerability reporting policy."}
        ]
    })
}

fn web_manifest_json() -> serde_json::Value {
    serde_json::json!({
        "name": "Sharif Haason",
        "short_name": "Sharif Haason",
        "description": page_description("home"),
        "lang": "en-US",
        "dir": "ltr",
        "start_url": "/",
        "scope": "/",
        "display": "browser",
        "theme_color": "#faf8f5",
        "background_color": "#faf8f5",
        "icons": [
            {
                "src": "/static/img/icon-192.png",
                "sizes": "192x192",
                "type": "image/png",
                "purpose": "any maskable"
            },
            {
                "src": "/static/img/icon-512.png",
                "sizes": "512x512",
                "type": "image/png",
                "purpose": "any maskable"
            }
        ]
    })
}

fn security_txt_content() -> String {
    format!(
        "Contact: {SOURCE_REPOSITORY}/security\nPolicy: {SOURCE_REPOSITORY}/blob/main/SECURITY.md\nExpires: 2027-09-18T00:00:00Z\nPreferred-Languages: en\nCanonical: {SITE_ORIGIN}/.well-known/security.txt\n"
    )
}

fn openapi_json() -> serde_json::Value {
    serde_json::json!({
        "openapi": "3.1.0",
        "info": {
            "title": "Sharif Haason public portfolio",
            "version": "1",
            "description": "Read-only machine-readable access to Sharif Haason's public writing, projects, and profile. HTML pages remain the canonical human presentation."
        },
        "servers": [{"url": SITE_ORIGIN}],
        "paths": {
            "/api/posts.json": {
                "get": {
                    "operationId": "listPosts",
                    "summary": "List all writing",
                    "responses": {"200": {"description": "Article metadata index", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/PostIndex"}}}}}
                }
            },
            "/api/posts/{slug}.json": {
                "get": {
                    "operationId": "getPost",
                    "summary": "Get one article and its full public content",
                    "parameters": [{"name": "slug", "in": "path", "required": true, "schema": {"type": "string"}}],
                    "responses": {
                        "200": {"description": "Article data", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Post"}}}},
                        "404": {"description": "Unknown article slug"}
                    }
                }
            },
            "/api/projects.json": {
                "get": {
                    "operationId": "listProjects",
                    "summary": "List selected projects",
                    "responses": {"200": {"description": "Project index", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/ProjectIndex"}}}}}
                }
            },
            "/api/profile.json": {
                "get": {
                    "operationId": "getProfile",
                    "summary": "Get the public profile and discovery links",
                    "responses": {"200": {"description": "Public profile", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Profile"}}}}}
                }
            },
            "/feed.json": {
                "get": {
                    "operationId": "getJsonFeed",
                    "summary": "Get the JSON Feed 1.1 writing feed",
                    "responses": {"200": {"description": "JSON Feed 1.1", "content": {"application/feed+json": {"schema": {"type": "object"}}}}}
                }
            },
            "/feed.xml": {
                "get": {
                    "operationId": "getAtomFeed",
                    "summary": "Get the Atom writing feed",
                    "responses": {"200": {"description": "Atom feed", "content": {"application/atom+xml": {"schema": {"type": "string"}}}}}
                }
            },
            "/llms.txt": {
                "get": {
                    "operationId": "getLlmGuide",
                    "summary": "Get the concise LLM discovery guide",
                    "responses": {"200": {"description": "Plain-text discovery guide", "content": {"text/plain": {"schema": {"type": "string"}}}}}
                }
            },
            "/ai/articles/{slug}.txt": {
                "get": {
                    "operationId": "getArticleText",
                    "summary": "Get one article with rendered HTML, MathML and linked figures",
                    "parameters": [{"name": "slug", "in": "path", "required": true, "schema": {"type": "string"}}],
                    "responses": {"200": {"description": "Plain-text article with metadata", "content": {"text/plain": {"schema": {"type": "string"}}}}, "404": {"description": "Unknown article slug"}}
                }
            },
            "/llms-linked.txt": {
                "get": {
                    "operationId": "getLinkedCorpus",
                    "summary": "Get the writing corpus with known figures linked",
                    "responses": {"200": {"description": "Plain-text corpus with linked public figures", "content": {"text/plain": {"schema": {"type": "string"}}}}}
                }
            },
            "/llms-full.txt": {
                "get": {
                    "operationId": "getFullCorpus",
                    "summary": "Get the complete public writing corpus",
                    "responses": {"200": {"description": "Plain-text corpus with rendered article content", "content": {"text/plain": {"schema": {"type": "string"}}}}}
                }
            }
        },
        "components": {
            "schemas": {
                "Profile": {
                    "type": "object",
                    "required": ["version", "site", "canonicalUrl", "language", "sourceRepository", "imageUrl", "agentManifestUrl", "openApiUrl", "profileUrl", "person", "pages", "resume", "writingIndexUrl", "projectsIndexUrl"],
                    "properties": {
                        "version": {"type": "string"},
                        "site": {"type": "string", "format": "uri"},
                        "canonicalUrl": {"type": "string", "format": "uri"},
                        "language": {"type": "string"},
                        "sourceRepository": {"type": "string", "format": "uri"},
                        "imageUrl": {"type": "string", "format": "uri"},
                        "agentManifestUrl": {"type": "string", "format": "uri"},
                        "openApiUrl": {"type": "string", "format": "uri"},
                        "profileUrl": {"type": "string", "format": "uri"},
                        "person": {"type": "object", "description": "Public Schema.org Person object.", "required": ["@type", "@id", "name", "url"], "properties": {"@type": {"type": "string", "const": "Person"}, "@id": {"type": "string", "format": "uri"}, "name": {"type": "string"}, "url": {"type": "string", "format": "uri"}, "image": {"type": "string", "format": "uri"}, "description": {"type": "string"}, "jobTitle": {"type": "string"}, "worksFor": {"type": "object", "properties": {"@type": {"type": "string"}, "name": {"type": "string"}}}, "sameAs": {"type": "array", "items": {"type": "string", "format": "uri"}}, "knowsAbout": {"type": "array", "items": {"type": "string"}}}},
                        "pages": {"type": "array", "items": {"type": "object", "required": ["name", "url"], "properties": {"name": {"type": "string"}, "url": {"type": "string", "format": "uri"}}}},
                        "resume": {"type": "object", "required": ["htmlUrl", "pdfUrl", "docxUrl"], "properties": {"htmlUrl": {"type": "string", "format": "uri"}, "pdfUrl": {"type": "string", "format": "uri"}, "docxUrl": {"type": "string", "format": "uri"}}},
                        "writingIndexUrl": {"type": "string", "format": "uri"},
                        "projectsIndexUrl": {"type": "string", "format": "uri"}
                    }
                },
                "PostSummary": {
                    "type": "object",
                    "required": ["slug", "url", "dataUrl", "title", "description", "date", "datePublished", "tags", "categories", "source", "contentSourceFormat", "wordCount"],
                    "properties": {
                        "slug": {"type": "string"},
                        "url": {"type": "string", "format": "uri"},
                        "dataUrl": {"type": "string", "format": "uri"},
                        "title": {"type": "string"},
                        "description": {"type": "string"},
                        "date": {"type": "string", "format": "date", "description": "Public archive calendar date used for display and ordering; it may not be the publication date."},
                        "datePublished": {"type": "string", "description": "Source publication value when available; otherwise the archive date. A date-only fallback is not a confirmed publication timestamp."},
                        "publishedAt": {"type": "string", "description": "Source-provided publication value, omitted when unavailable. An explicit time zone is needed for an exact timestamp."},
                        "dateModified": {"type": "string", "description": "Source-provided update value, omitted when unavailable."},
                        "updatedAt": {"type": "string", "description": "Source-provided update value, omitted when unavailable."},
                        "tags": {"type": "array", "items": {"type": "string"}},
                        "categories": {"type": "array", "items": {"type": "string"}},
                        "source": {"type": "string"},
                        "contentSourceFormat": {"type": "string", "const": "typst"},
                        "sourceUrl": {"type": ["string", "null"], "format": "uri"},
                        "wordCount": {"type": "integer", "minimum": 0}
                    }
                },
                "Post": {
                    "allOf": [
                        {"$ref": "#/components/schemas/PostSummary"},
                        {
                            "type": "object",
                            "required": ["contentHtml", "contentTypst"],
                            "properties": {
                                "contentTypst": {"type": "string", "description": "Authored Typst body when contentSourceFormat is typst."},
                                "contentHtml": {"type": "string", "description": "Sanitized rendered article-body HTML fragment."}
                            }
                        }
                    ]
                },
                "PostIndex": {
                    "type": "object",
                    "required": ["version", "site", "indexUrl", "count", "items"],
                    "properties": {
                        "version": {"type": "string"},
                        "site": {"type": "string", "format": "uri"},
                        "indexUrl": {"type": "string", "format": "uri"},
                        "count": {"type": "integer", "minimum": 0},
                        "items": {"type": "array", "items": {"$ref": "#/components/schemas/PostSummary"}}
                    }
                },
                "Project": {
                    "type": "object",
                    "required": ["slug", "url", "name", "kind", "dates", "technologies", "summary", "details"],
                    "properties": {
                        "slug": {"type": "string"},
                        "url": {"type": "string", "format": "uri"},
                        "name": {"type": "string"},
                        "kind": {"type": "string"},
                        "dates": {"type": "string"},
                        "technologies": {"type": "string"},
                        "summary": {"type": "string"},
                        "details": {"type": "array", "items": {"type": "string"}}
                    }
                },
                "ProjectIndex": {
                    "type": "object",
                    "required": ["version", "site", "pageUrl", "count", "items"],
                    "properties": {
                        "version": {"type": "string"},
                        "site": {"type": "string", "format": "uri"},
                        "pageUrl": {"type": "string", "format": "uri"},
                        "count": {"type": "integer", "minimum": 0},
                        "items": {"type": "array", "items": {"$ref": "#/components/schemas/Project"}}
                    }
                }
            }
        }
    })
}

fn api_post_json(post: &BlogPost) -> serde_json::Value {
    let mut value = post_json(post);
    value["version"] = serde_json::Value::String("1".to_owned());
    value["site"] = serde_json::Value::String(SITE_ORIGIN.to_owned());
    value
}

const FEED_DATE_NOTICE: &str =
    "Some entries use archive dates; exact publication times may be unknown.";

const FEED_ENTRY_DATE_NOTICE: &str = "Archive date; exact publication time is not recorded.";

fn feed_summary(post: &BlogPost) -> String {
    if post
        .published_at
        .as_deref()
        .is_some_and(has_explicit_timezone)
    {
        post.description.clone()
    } else if post.description.is_empty() {
        FEED_ENTRY_DATE_NOTICE.to_owned()
    } else {
        format!("{} {}", post.description, FEED_ENTRY_DATE_NOTICE)
    }
}

fn feed_json(posts: &[BlogPost]) -> serde_json::Value {
    serde_json::json!({
        "version": "https://jsonfeed.org/version/1.1",
        "_portfolia": {"about": site_url("/llms.txt")},
        "title": "Sharif Haason — Writing",
        "home_page_url": site_url("/blog"),
        "feed_url": site_url("/feed.json"),
        "description": format!("{} {}", page_description("blog"), FEED_DATE_NOTICE),
        "authors": [{"name": SITE_NAME, "url": SITE_ORIGIN}],
        "items": posts.iter().map(|post| {
            let mut item = serde_json::json!({
                "id": site_url(&format!("/blog/{}", post.slug)),
                "url": site_url(&format!("/blog/{}", post.slug)),
                "title": post.title,
                "summary": feed_summary(post),
                "content_html": post.body_html,
                "date_published": atom_timestamp(post.published_at.as_deref().unwrap_or(&post.date)),
                "author": {"name": SITE_NAME, "url": SITE_ORIGIN},
                "tags": post.tags,
                "_portfolia": {
                    "date": post.date,
                    "publication_timestamp_known": post
                        .published_at
                        .as_deref()
                        .is_some_and(has_explicit_timezone),
                    "categories": post.categories,
                    "source": post.source,
                    "source_url": if post.source_url.is_empty() { serde_json::Value::Null } else { serde_json::Value::String(post.source_url.clone()) }
                }
            });
            if let Some(updated_at) = &post.updated_at {
                item["date_modified"] = serde_json::Value::String(atom_timestamp(updated_at));
            }
            if !post.source_url.is_empty() {
                item["external_url"] = serde_json::Value::String(post.source_url.clone());
            }
            item
        }).collect::<Vec<_>>()
    })
}

fn feed_xml(posts: &[BlogPost]) -> String {
    let mut xml = String::from(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<feed xmlns=\"http://www.w3.org/2005/Atom\">\n",
    );
    xml.push_str(&format!(
        "  <title>{}</title>\n  <link href=\"{}\" rel=\"alternate\"/>\n  <link href=\"{}\" rel=\"self\"/>\n  <id>{}</id>\n",
        xml_escape("Sharif Haason — Writing"),
        xml_escape(&site_url("/blog")),
        xml_escape(&site_url("/feed.xml")),
        xml_escape(&site_url("/blog"))
    ));
    xml.push_str(&format!(
        "  <subtitle>{}</subtitle>\n",
        xml_escape(FEED_DATE_NOTICE)
    ));
    xml.push_str(&format!(
        "  <author><name>{}</name><uri>{}</uri></author>\n",
        xml_escape(SITE_NAME),
        xml_escape(SITE_ORIGIN)
    ));
    if let Some(post) = posts.first() {
        xml.push_str(&format!(
            "  <updated>{}</updated>\n",
            xml_escape(&atom_timestamp(
                post.published_at.as_deref().unwrap_or(&post.date),
            ))
        ));
    }
    for post in posts {
        let url = site_url(&format!("/blog/{}", post.slug));
        let published = atom_timestamp(post.published_at.as_deref().unwrap_or(&post.date));
        let updated = post
            .updated_at
            .as_deref()
            .map(atom_timestamp)
            .unwrap_or_else(|| published.clone());
        xml.push_str(&format!(
            "  <entry><title>{}</title><link href=\"{}\"/><id>{}</id><published>{}</published><updated>{}</updated><author><name>{}</name><uri>{}</uri></author><summary>{}</summary>",
            xml_escape(&post.title),
            xml_escape(&url),
            xml_escape(&url),
            xml_escape(&published),
            xml_escape(&updated),
            xml_escape(SITE_NAME),
            xml_escape(SITE_ORIGIN),
            xml_escape(&feed_summary(post))
        ));
        for tag in &post.tags {
            xml.push_str(&format!("<category term=\"{}\"/>", xml_escape(tag)));
        }
        if !post.source_url.is_empty() {
            xml.push_str(&format!(
                "<link href=\"{}\" rel=\"via\"/>",
                xml_escape(&post.source_url)
            ));
        }
        xml.push_str("</entry>\n");
    }
    xml.push_str("</feed>\n");
    xml
}

fn atom_timestamp(date: &str) -> String {
    if date.len() == 10 {
        format!("{}T00:00:00Z", date)
    } else {
        date.to_owned()
    }
}

fn toml_string(value: &TomlValue) -> Option<String> {
    value
        .as_str()
        .map(str::to_owned)
        .or_else(|| value.as_datetime().map(ToString::to_string))
}

fn toml_strings(value: Option<&TomlValue>) -> Vec<String> {
    value
        .and_then(TomlValue::as_array)
        .into_iter()
        .flatten()
        .filter_map(TomlValue::as_str)
        .map(str::to_owned)
        .collect()
}

fn toml_optional_string(metadata: &TomlValue, key: &str) -> Option<String> {
    metadata
        .get(key)
        .and_then(toml_string)
        .filter(|value| !value.trim().is_empty())
}

fn render_markdown(source: &str) -> String {
    let (protected, formulas) = protect_math(source);
    let mut html = ammonia::clean(&markdown::to_html(&protected));
    for (placeholder, formula) in formulas {
        html = html.replace(&placeholder, &escape_html_text(&formula));
    }
    html
}

fn render_typst(path: &FilePath) -> Result<String, StatusCode> {
    let output = Command::new("typst")
        .args([
            "compile",
            "--format",
            "html",
            "--features",
            "html",
            "--jobs",
            "1",
            "--root",
            env!("CARGO_MANIFEST_DIR"),
        ])
        .arg(path)
        .arg("-")
        .output()
        .map_err(|error| {
            eprintln!("Could not run Typst for {}: {error}", path.display());
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    let diagnostics = String::from_utf8_lossy(&output.stderr);
    if !output.status.success() {
        eprintln!("Typst failed for {}:\n{diagnostics}", path.display());
        return Err(StatusCode::INTERNAL_SERVER_ERROR);
    }
    if !diagnostics.trim().is_empty() {
        eprintln!("Typst diagnostics for {}:\n{diagnostics}", path.display());
    }

    let document = String::from_utf8(output.stdout).map_err(|error| {
        eprintln!(
            "Typst emitted invalid UTF-8 for {}: {error}",
            path.display()
        );
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    let body = html_body_fragment(&document).ok_or_else(|| {
        eprintln!("Typst output for {} did not contain a body", path.display());
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    Ok(sanitize_typst_html(body))
}

fn html_body_fragment(document: &str) -> Option<&str> {
    let body_tag = document.find("<body")?;
    let body_start = body_tag + document[body_tag..].find('>')? + 1;
    let body_end = body_start + document[body_start..].find("</body>")?;
    (body_start <= body_end).then_some(&document[body_start..body_end])
}

fn is_safe_typst_image_data_url(value: &str) -> bool {
    let Some((media_type, payload)) = value.split_once(',') else {
        return false;
    };
    matches!(
        media_type,
        "data:image/png;base64"
            | "data:image/jpeg;base64"
            | "data:image/gif;base64"
            | "data:image/webp;base64"
    ) && !payload.is_empty()
        && payload
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'+' | b'/' | b'='))
}

fn sanitize_typst_html(source: &str) -> String {
    const MATHML_TAGS: &[&str] = &[
        "math",
        "mi",
        "mn",
        "mo",
        "mrow",
        "ms",
        "mtext",
        "mspace",
        "msup",
        "msub",
        "msubsup",
        "msqrt",
        "mroot",
        "mfrac",
        "mstyle",
        "merror",
        "mpadded",
        "mphantom",
        "mfenced",
        "menclose",
        "mover",
        "munder",
        "munderover",
        "mmultiscripts",
        "mprescripts",
        "mtable",
        "mtr",
        "mtd",
        "maligngroup",
        "malignmark",
        "none",
    ];
    let mut sanitizer = ammonia::Builder::default();
    sanitizer.add_tags(MATHML_TAGS);
    for heading in ["h1", "h2", "h3", "h4", "h5", "h6"] {
        sanitizer.add_tag_attributes(heading, &["id"]);
    }
    sanitizer.add_allowed_classes("p", &["article-deck"]);
    sanitizer.add_tag_attributes("img", &["alt", "height", "src", "width"]);
    sanitizer.add_url_schemes(&["data"]);
    sanitizer.attribute_filter(|element, attribute, value| {
        if value.trim_start().to_ascii_lowercase().starts_with("data:")
            && !(element == "img" && attribute == "src" && is_safe_typst_image_data_url(value))
        {
            None
        } else {
            Some(value.into())
        }
    });
    sanitizer.add_tag_attributes("math", &["display"]);
    sanitizer.add_tag_attributes(
        "mo",
        &[
            "accent",
            "fence",
            "form",
            "largeop",
            "lspace",
            "movablelimits",
            "rspace",
            "separator",
            "stretchy",
            "symmetric",
        ],
    );
    sanitizer.add_tag_attributes("mspace", &["depth", "height", "width"]);
    sanitizer.add_tag_attributes(
        "mfrac",
        &["bevelled", "denomalign", "linethickness", "numalign"],
    );
    sanitizer.add_tag_attributes(
        "mstyle",
        &[
            "displaystyle",
            "mathbackground",
            "mathcolor",
            "mathsize",
            "mathvariant",
            "scriptlevel",
        ],
    );
    sanitizer.add_tag_attributes("mi", &["mathvariant"]);
    sanitizer.add_tag_attributes("mn", &["mathvariant"]);
    sanitizer.add_tag_attributes("mtext", &["mathvariant"]);
    sanitizer.add_tag_attributes("ms", &["mathvariant"]);
    sanitizer.add_tag_attributes("mtable", &["columnalign", "rowalign"]);
    sanitizer.add_tag_attributes("mtd", &["columnalign", "rowalign"]);
    sanitizer.add_tag_attributes("mover", &["accent"]);
    sanitizer.add_tag_attributes("munder", &["accentunder"]);
    sanitizer.add_tag_attributes("munderover", &["accent", "accentunder"]);
    sanitizer.add_allowed_classes(
        "mtable",
        &[
            "right-align",
            "left-align",
            "aligned",
            "cases",
            "multiline-equation",
        ],
    );
    sanitizer.add_allowed_classes(
        "mtd",
        &[
            "right-align",
            "left-align",
            "flushed",
            "left-flush",
            "right-flush",
        ],
    );
    sanitizer.add_allowed_classes("mover", &["dotted"]);
    sanitizer.clean(source).to_string()
}

fn protect_math(source: &str) -> (String, Vec<(String, String)>) {
    let bytes = source.as_bytes();
    let mut cursor = 0;
    let mut output = String::with_capacity(source.len());
    let mut formulas = Vec::new();
    let mut code_fence: Option<u8> = None;

    while cursor < source.len() {
        if cursor == 0 || bytes[cursor - 1] == b'\n' {
            let line_end = source[cursor..]
                .find('\n')
                .map(|offset| cursor + offset + 1)
                .unwrap_or(source.len());
            let content_end = if line_end > cursor && bytes[line_end - 1] == b'\n' {
                line_end - 1
            } else {
                line_end
            };
            let line = source[cursor..content_end].trim_start_matches(' ');
            let line_bytes = line.as_bytes();
            let fence = if line_bytes.starts_with(&[b'\x60'; 3]) {
                Some(b'\x60')
            } else if line.starts_with("~~~") {
                Some(b'~')
            } else {
                None
            };

            if let Some(active_fence) = code_fence {
                output.push_str(&source[cursor..line_end]);
                if fence == Some(active_fence) {
                    code_fence = None;
                }
                cursor = line_end;
                continue;
            }
            if let Some(fence) = fence {
                code_fence = Some(fence);
                output.push_str(&source[cursor..line_end]);
                cursor = line_end;
                continue;
            }
        }

        if bytes[cursor] == b'\x60' {
            let mut run_end = cursor;
            while run_end < source.len() && bytes[run_end] == b'\x60' {
                run_end += 1;
            }
            let ticks = &source[cursor..run_end];
            if let Some(offset) = source[run_end..].find(ticks) {
                let end = run_end + offset + ticks.len();
                output.push_str(&source[cursor..end]);
                cursor = end;
                continue;
            }
        }

        if source[cursor..].starts_with("$$") {
            let content_start = cursor + 2;
            if let Some(offset) = source[content_start..].find("$$") {
                let content_end = content_start + offset;
                let end = content_end + 2;
                let formula = format!(
                    "{}{}{}",
                    "$$",
                    normalize_tex_math(&source[content_start..content_end]),
                    "$$"
                );
                let placeholder = format!("PORTFOLIAMATH{}END", formulas.len());
                output.push_str(&placeholder);
                formulas.push((placeholder, formula));
                cursor = end;
                continue;
            }
        }

        if bytes[cursor] == b'\\' {
            let mut delimiter_end = cursor;
            while delimiter_end < source.len() && bytes[delimiter_end] == b'\\' {
                delimiter_end += 1;
            }
            if delimiter_end < source.len()
                && (bytes[delimiter_end] == b'(' || bytes[delimiter_end] == b'[')
            {
                let opener = bytes[delimiter_end];
                let closer = if opener == b'(' { b')' } else { b']' };
                if let Some((close_start, end)) =
                    find_inline_math_close(source, delimiter_end + 1, closer)
                {
                    let open_char = opener as char;
                    let close_char = closer as char;
                    let content = normalize_tex_math(&source[delimiter_end + 1..close_start]);
                    let formula = format!("\\{open_char}{content}\\{close_char}");
                    let placeholder = format!("PORTFOLIAMATH{}END", formulas.len());
                    output.push_str(&placeholder);
                    formulas.push((placeholder, formula));
                    cursor = end;
                    continue;
                }
            }
        }

        let character = source[cursor..]
            .chars()
            .next()
            .expect("valid UTF-8 boundary");
        output.push(character);
        cursor += character.len_utf8();
    }

    (output, formulas)
}

fn find_inline_math_close(source: &str, mut cursor: usize, closer: u8) -> Option<(usize, usize)> {
    let bytes = source.as_bytes();
    while cursor < bytes.len() {
        if bytes[cursor] == b'\\' {
            let close_start = cursor;
            while cursor < bytes.len() && bytes[cursor] == b'\\' {
                cursor += 1;
            }
            if cursor < bytes.len() && bytes[cursor] == closer {
                return Some((close_start, cursor + 1));
            }
            continue;
        }
        let character = source[cursor..].chars().next()?;
        cursor += character.len_utf8();
    }
    None
}

fn normalize_tex_math(source: &str) -> String {
    let mut normalized = String::with_capacity(source.len());
    let mut characters = source.chars().peekable();
    while let Some(character) = characters.next() {
        if character == '\\' {
            let mut run: usize = 1;
            while characters.peek() == Some(&'\\') {
                characters.next();
                run += 1;
            }
            normalized.push_str(&"\\".repeat(run.div_ceil(2)));
        } else {
            normalized.push(character);
        }
    }

    let mut unescaped = String::with_capacity(normalized.len());
    let mut characters = normalized.chars().peekable();
    while let Some(character) = characters.next() {
        if character == '\\'
            && characters
                .peek()
                .is_some_and(|next| "=+-<>[]()*_&.".contains(*next))
        {
            unescaped.push(characters.next().unwrap());
        } else {
            unescaped.push(character);
        }
    }
    unescaped
}

fn escape_html_text(source: &str) -> String {
    source
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

fn load_blog_posts() -> Result<Vec<BlogPost>, StatusCode> {
    let blog_dir = FilePath::new(env!("CARGO_MANIFEST_DIR")).join("content/blog");
    let pattern = format!("{}/*.typ", blog_dir.display());
    let mut entries = glob::glob(&pattern)
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    entries.sort();
    let mut posts = Vec::new();
    let study_notes: TomlValue = toml::from_str(include_str!("../content/study-notes.toml"))
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let study_slugs: BTreeSet<String> =
        toml_strings(study_notes.get("slugs")).into_iter().collect();

    for path in entries {
        let source = fs::read_to_string(&path).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        let comment = source
            .strip_prefix("/*")
            .ok_or(StatusCode::INTERNAL_SERVER_ERROR)?;
        let (front_matter, source_body) = comment
            .split_once("*/")
            .ok_or(StatusCode::INTERNAL_SERVER_ERROR)?;
        let metadata: TomlValue =
            toml::from_str(front_matter).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        let title = metadata
            .get("title")
            .and_then(toml_string)
            .ok_or(StatusCode::INTERNAL_SERVER_ERROR)?;
        let date = metadata
            .get("date")
            .and_then(toml_string)
            .ok_or(StatusCode::INTERNAL_SERVER_ERROR)?;
        let published_at = toml_optional_string(&metadata, "published_at");
        let updated_at = toml_optional_string(&metadata, "updated_at");
        let taxonomies = metadata.get("taxonomies");
        let categories = toml_strings(
            taxonomies
                .and_then(|table| table.get("categories"))
                .or_else(|| metadata.get("categories")),
        );
        let mut tags = toml_strings(
            taxonomies
                .and_then(|table| table.get("tags"))
                .or_else(|| metadata.get("tags")),
        );
        for category in &categories {
            if !tags.contains(category) {
                tags.push(category.clone());
            }
        }
        let source_name = metadata
            .get("source")
            .and_then(TomlValue::as_str)
            .unwrap_or("Archive")
            .to_owned();
        let source_url = metadata
            .get("source_url")
            .and_then(TomlValue::as_str)
            .unwrap_or_default()
            .to_owned();
        let metadata_description = metadata
            .get("description")
            .and_then(TomlValue::as_str)
            .unwrap_or_default()
            .to_owned();
        let slug = path
            .file_stem()
            .and_then(|name| name.to_str())
            .ok_or(StatusCode::INTERNAL_SERVER_ERROR)?
            .to_owned();
        let body = source_body.replace("<!-- more -->", "").trim().to_owned();
        let body_html = render_typst(&path)?;
        let description = if metadata_description.trim().is_empty()
            || description_has_typst_markup(&metadata_description)
        {
            summarize_typst_html(&body_html, &title)
        } else {
            metadata_description
        };
        let images = article_images(&body);
        let word_count = html_text(&body_html).split_whitespace().count();
        let sort_key = published_at.clone().unwrap_or_else(|| date.clone());
        let date_display = display_date(&date);
        let tag_keys = tags.join("|");
        let search_text = format!("{} {} {}", title, description, tags.join(" "));
        posts.push(BlogPost {
            study_note: study_slugs.contains(&slug),
            slug,
            title,
            date,
            date_display,
            published_at,
            updated_at,
            description,
            tags,
            categories,
            display_tags: Vec::new(),
            tag_keys,
            search_text,
            source: source_name,
            source_url,
            body_source: body,
            body_html,
            images,
            word_count,
            sort_key,
        });
    }

    posts.sort_by(|left, right| {
        right
            .sort_key
            .cmp(&left.sort_key)
            .then_with(|| left.title.cmp(&right.title))
    });

    let counts = tag_counts(&posts);
    let writing_counts = tag_counts(posts.iter().filter(|post| !post.study_note));
    for post in &mut posts {
        post.display_tags = post
            .tags
            .iter()
            .filter(|tag| {
                counts.get(*tag).is_some_and(|count| {
                    tag_is_visible(tag, *count, *writing_counts.get(*tag).unwrap_or(&0))
                })
            })
            .cloned()
            .collect();
    }

    Ok(posts)
}

fn load_projects() -> Vec<Project> {
    toml::from_str::<ProjectDocument>(include_str!("../content/projects.toml"))
        .expect("project content should load")
        .projects
}

fn tag_is_visible(name: &str, count: usize, writing_count: usize) -> bool {
    writing_count >= 3 || count >= MIN_VISIBLE_TAG_COUNT || REQUESTED_VISIBLE_TAGS.contains(&name)
}

fn tag_counts<'a>(posts: impl IntoIterator<Item = &'a BlogPost>) -> BTreeMap<String, usize> {
    let mut counts = BTreeMap::<String, usize>::new();
    for post in posts {
        let mut seen = BTreeSet::new();
        for tag in &post.tags {
            if seen.insert(tag) {
                *counts.entry(tag.clone()).or_default() += 1;
            }
        }
    }
    counts
}

fn tag_group_name(name: &str) -> &'static str {
    match name {
        "Computational Methods"
        | "Fixed Income"
        | "Credit"
        | "Credit Risk"
        | "Probability Theory"
        | "FX"
        | "Stochastic Calculus"
        | "Risk Management"
        | "Financial Markets"
        | "Monetary Policy" => "Quantitative Finance",
        "Internet Technology"
        | "Principles of Programming Languages"
        | "Operating Systems Design"
        | "Rust"
        | "AI"
        | "Programming Languages" => "Computer Science",
        "Tariffs & Trade" | "Trade Policy" | "Fiscal Policy" | "Public Policy" | "Housing" => {
            "Economics and Policy"
        }
        "Physics" => "Other",
        _ => "Other frequent topics",
    }
}

fn tag_group_order(name: &str) -> u8 {
    match name {
        "Quantitative Finance" => 0,
        "Computer Science" => 1,
        "Economics and Policy" => 2,
        "Other" => 3,
        _ => 4,
    }
}

fn popular_tag_groups(posts: &[BlogPost]) -> Vec<BlogTagGroup> {
    let mut grouped_tags = BTreeMap::<String, Vec<BlogTag>>::new();
    let writing_counts = tag_counts(posts.iter().filter(|post| !post.study_note));
    for (name, count) in tag_counts(posts) {
        if !tag_is_visible(&name, count, *writing_counts.get(&name).unwrap_or(&0)) {
            continue;
        }
        grouped_tags
            .entry(tag_group_name(&name).to_owned())
            .or_default()
            .push(BlogTag {
                writing_count: *writing_counts.get(&name).unwrap_or(&0),
                name,
                count,
            });
    }

    let mut groups: Vec<BlogTagGroup> = grouped_tags
        .into_iter()
        .map(|(name, mut tags)| {
            tags.sort_by(|left, right| left.name.cmp(&right.name));
            BlogTagGroup { name, tags }
        })
        .collect();
    groups.sort_by_key(|group| tag_group_order(&group.name));
    groups
}

fn render_blog_index(posts: &[BlogPost]) -> Result<Html<String>, StatusCode> {
    let tag_groups = popular_tag_groups(posts);
    let canonical_url = site_url("/blog");
    let breadcrumbs = breadcrumbs_for_page("blog");
    let entries = posts
        .iter()
        .enumerate()
        .map(|(index, post)| {
            serde_json::json!({
                "@type": "ListItem",
                "position": index + 1,
                "url": site_url(&format!("/blog/{}", post.slug)),
                "item": {
                    "@type": "BlogPosting",
                    "headline": post.title,
                    "url": site_url(&format!("/blog/{}", post.slug))
                }
            })
        })
        .collect::<Vec<_>>();
    let structured_data = safe_json(&serde_json::json!({
        "@context": "https://schema.org",
        "@graph": [
            person_json_ld(),
            {
                "@type": "WebSite",
                "@id": format!("{SITE_ORIGIN}/#website"),
                "url": SITE_ORIGIN,
                "name": SITE_NAME,
                "publisher": {"@id": format!("{SITE_ORIGIN}/#person")}
            },
            {
                "@type": "CollectionPage",
                "@id": format!("{canonical_url}#webpage"),
                "url": canonical_url,
                "name": page_title("blog"),
                "description": page_description("blog"),
                "isPartOf": {"@id": format!("{SITE_ORIGIN}/#website")},
                "about": {"@id": format!("{SITE_ORIGIN}/#person")},
                "breadcrumb": {"@id": format!("{canonical_url}#breadcrumb")},
                "mainEntity": {
                    "@type": "ItemList",
                    "numberOfItems": posts.len(),
                    "itemListElement": entries
                },
                "inLanguage": "en-US"
            },
            breadcrumb_json_ld(&canonical_url, &breadcrumbs)
        ]
    }));

    BlogIndex {
        posts,
        total: posts.len(),
        writing_total: posts.iter().filter(|post| !post.study_note).count(),
        study_total: posts.iter().filter(|post| post.study_note).count(),
        tag_groups: &tag_groups,
        canonical_url: &canonical_url,
        structured_data: &structured_data,
    }
    .render()
    .map(Html)
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

fn related_posts(posts: &[BlogPost], current_index: usize) -> Vec<&BlogPost> {
    let current = &posts[current_index];
    let mut candidates = posts
        .iter()
        .enumerate()
        .filter(|(index, post)| *index != current_index && post.study_note == current.study_note)
        .filter_map(|(index, post)| {
            let shared_tags = post
                .tags
                .iter()
                .filter(|tag| current.tags.contains(tag))
                .count();
            let shared_categories = post
                .categories
                .iter()
                .filter(|category| current.categories.contains(category))
                .count();
            let score = shared_tags + shared_categories * 2;
            (score > 0).then_some((score, index.abs_diff(current_index), index, post))
        })
        .collect::<Vec<_>>();
    candidates.sort_by(|left, right| {
        right
            .0
            .cmp(&left.0)
            .then_with(|| left.1.cmp(&right.1))
            .then_with(|| left.2.cmp(&right.2))
    });
    candidates
        .into_iter()
        .take(3)
        .map(|(_, _, _, post)| post)
        .collect()
}

fn render_blog_article(posts: &[BlogPost], slug: &str) -> Result<Html<String>, StatusCode> {
    let position = posts
        .iter()
        .position(|post| post.slug == slug)
        .ok_or(StatusCode::NOT_FOUND)?;
    let post = &posts[position];
    let canonical_url = site_url(&format!("/blog/{}", post.slug));
    let breadcrumbs = breadcrumbs_for_article(&post.title, &canonical_url);
    let structured_data = article_json_ld(post, &canonical_url, &breadcrumbs);
    BlogArticle {
        post,
        canonical_url: &canonical_url,
        structured_data: &structured_data,
        related: related_posts(posts, position),
        previous: posts[position + 1..]
            .iter()
            .find(|candidate| candidate.study_note == post.study_note),
        next: posts[..position]
            .iter()
            .rev()
            .find(|candidate| candidate.study_note == post.study_note),
    }
    .render()
    .map(Html)
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

fn render_site(page: &str, posts: &[BlogPost]) -> Result<Html<String>, StatusCode> {
    render_site_with_experiment(page, posts, None)
}

fn render_experiment(slug: &str) -> Result<Html<String>, StatusCode> {
    let experiment = experiments::all()
        .iter()
        .find(|experiment| experiment.slug == slug)
        .ok_or(StatusCode::NOT_FOUND)?;
    render_site_with_experiment("experiment", &[], Some(experiment))
}

fn render_site_with_experiment(
    page: &str,
    posts: &[BlogPost],
    selected_experiment: Option<&experiments::Experiment>,
) -> Result<Html<String>, StatusCode> {
    if ![
        "home",
        "desk",
        "projects",
        "hornet",
        "resume",
        "chat",
        "experiments",
        "experiment",
    ]
    .contains(&page)
    {
        return Err(StatusCode::NOT_FOUND);
    }
    // Only the résumé page shows the résumé; skip the Markdown pass elsewhere.
    let resume_html = if page == "resume" {
        resume_visuals::link_entries(&render_markdown(include_str!("../content/resume-current.md")))
    } else {
        String::new()
    };
    let projects = load_projects();
    let title = selected_experiment.map_or_else(
        || page_title(page).to_owned(),
        |experiment| format!("{} | Experiments | Sharif Haason", experiment.name),
    );
    let description =
        selected_experiment.map_or(page_description(page), |experiment| &experiment.summary);
    let canonical_url = selected_experiment.map_or_else(
        || site_url(site_path(page)),
        |experiment| site_url(&format!("/experiments/{}", experiment.slug)),
    );
    let breadcrumbs = selected_experiment.map_or_else(
        || breadcrumbs_for_page(page),
        |experiment| {
            make_breadcrumbs(&[
                ("Home", "/"),
                ("Experiments", "/experiments/"),
                (
                    &experiment.name,
                    &format!("/experiments/{}", experiment.slug),
                ),
            ])
        },
    );
    let structured_data = if page == "projects" {
        projects_json_ld(&canonical_url, &projects, &breadcrumbs)
    } else {
        page_json_ld(&canonical_url, page, &breadcrumbs, &title, description)
    };
    Site {
        page,
        title: &title,
        description,
        canonical_url: &canonical_url,
        structured_data: &structured_data,
        projects: &projects,
        experiments: experiments::all(),
        subsites: subsites::ALL,
        documents: subsites::DOCUMENTS,
        visuals: resume_visuals::ALL,
        selected_experiment,
        experiment_study: selected_experiment
            .and_then(|experiment| experiments::study(&experiment.slug)),
        ldsc_engine: (page == "resume" || selected_experiment.is_some_and(|e| e.slug == "ldsc"))
            .then(experiments::ldsc::build),
        recent_posts: posts
            .iter()
            .filter(|post| !post.study_note)
            .take(3)
            .collect(),
        resume_html: &resume_html,
        pdf_available: FilePath::new("static/resume/sharif-haason.pdf").is_file(),
        docx_available: FilePath::new("static/resume/sharif-haason.docx").is_file(),
        photo_available: FilePath::new("static/img/profile.jpg").is_file(),
    }
    .render()
    .map(Html)
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

async fn desk(State(posts): State<Arc<Vec<BlogPost>>>) -> Result<Html<String>, StatusCode> {
    render_site("desk", posts.as_slice())
}

async fn home(State(posts): State<Arc<Vec<BlogPost>>>) -> Result<Html<String>, StatusCode> {
    render_site("home", posts.as_slice())
}

async fn projects() -> axum::response::Redirect {
    axum::response::Redirect::permanent("/experiments/")
}

async fn experiments_index() -> Result<Html<String>, StatusCode> {
    render_site("experiments", &[])
}

async fn experiment_detail(Path(slug): Path<String>) -> Response {
    match render_experiment(&slug) {
        Ok(page) => page.into_response(),
        Err(StatusCode::NOT_FOUND) => not_found().await,
        Err(status) => status.into_response(),
    }
}

async fn hornet() -> Result<Html<String>, StatusCode> {
    render_site("hornet", &[])
}

async fn resume() -> Result<Html<String>, StatusCode> {
    render_site("resume", &[])
}

async fn chat() -> Result<Html<String>, StatusCode> {
    render_site("chat", &[])
}

async fn blog_index(State(posts): State<Arc<Vec<BlogPost>>>) -> Result<Html<String>, StatusCode> {
    render_blog_index(posts.as_slice())
}

async fn blog_article(
    State(posts): State<Arc<Vec<BlogPost>>>,
    Path(slug): Path<String>,
) -> Response {
    match render_blog_article(posts.as_slice(), &slug) {
        Ok(page) => page.into_response(),
        Err(StatusCode::NOT_FOUND) => not_found().await,
        Err(status) => status.into_response(),
    }
}

async fn robots() -> Response {
    text_response("text/plain; charset=utf-8", robots_txt_content())
}

async fn sitemap(State(posts): State<Arc<Vec<BlogPost>>>) -> Response {
    text_response(
        "application/xml; charset=utf-8",
        sitemap_xml(posts.as_slice()),
    )
}

async fn llms(State(posts): State<Arc<Vec<BlogPost>>>) -> Response {
    text_response("text/plain; charset=utf-8", llms_txt(posts.as_slice()))
}

async fn llms_full(State(posts): State<Arc<Vec<BlogPost>>>) -> Response {
    text_response("text/plain; charset=utf-8", llms_full_txt(posts.as_slice()))
}

async fn llms_linked(State(posts): State<Arc<Vec<BlogPost>>>) -> Response {
    text_response(
        "text/plain; charset=utf-8",
        llms_linked_txt(posts.as_slice()),
    )
}

async fn feed(State(posts): State<Arc<Vec<BlogPost>>>) -> Response {
    text_response(
        "application/atom+xml; charset=utf-8",
        feed_xml(posts.as_slice()),
    )
}

async fn feed_json_endpoint(State(posts): State<Arc<Vec<BlogPost>>>) -> Response {
    let body =
        serde_json::to_string(&feed_json(posts.as_slice())).expect("JSON feed should serialize");
    text_response("application/feed+json; charset=utf-8", body)
}

async fn api_posts(State(posts): State<Arc<Vec<BlogPost>>>) -> Response {
    json_response(&api_posts_json(posts.as_slice()))
}

async fn api_projects() -> Response {
    let projects = load_projects();
    json_response(&api_projects_json(&projects))
}

async fn api_profile() -> Response {
    json_response(&api_profile_json())
}

async fn agent_manifest() -> Response {
    json_response(&agent_manifest_json())
}

async fn web_manifest() -> Response {
    let body = serde_json::to_string(&web_manifest_json()).expect("web manifest should serialize");
    text_response("application/manifest+json; charset=utf-8", body)
}

async fn security_txt() -> Response {
    text_response("text/plain; charset=utf-8", security_txt_content())
}

async fn openapi() -> Response {
    json_response(&openapi_json())
}

async fn article_text(
    State(posts): State<Arc<Vec<BlogPost>>>,
    Path(path): Path<String>,
) -> Result<Response, StatusCode> {
    let slug = path.strip_suffix(".txt").ok_or(StatusCode::NOT_FOUND)?;
    let post = posts
        .iter()
        .find(|post| post.slug == slug)
        .ok_or(StatusCode::NOT_FOUND)?;
    let mut response = text_response("text/plain; charset=utf-8", llms_article_txt(post));
    response
        .headers_mut()
        .insert("x-robots-tag", header::HeaderValue::from_static("noindex"));
    response.headers_mut().insert(
        header::ACCESS_CONTROL_ALLOW_ORIGIN,
        header::HeaderValue::from_static("*"),
    );
    Ok(response)
}

async fn api_post(
    State(posts): State<Arc<Vec<BlogPost>>>,
    Path(path): Path<String>,
) -> Result<Response, StatusCode> {
    let slug = path.strip_suffix(".json").unwrap_or(&path);
    let post = posts
        .iter()
        .find(|post| post.slug == slug)
        .ok_or(StatusCode::NOT_FOUND)?;
    Ok(json_response(&api_post_json(post)))
}

#[tokio::main]
async fn main() {
    let mut args = std::env::args().skip(1);
    match args.next().as_deref() {
        Some("--export-static") => {
            if let Some(argument) = args.next() {
                panic!("Unexpected argument after --export-static: {argument}");
            }
            let posts = load_blog_posts().expect("Could not load blog content");
            static_export::write_site(posts.as_slice(), FilePath::new("dist"))
                .expect("Could not export static site");
            println!(
                "Exported {} blog articles and site pages to dist/",
                posts.len()
            );
            return;
        }
        Some(argument) => panic!("Unknown argument: {argument}"),
        None => {}
    }

    let posts = Arc::new(load_blog_posts().expect("Could not load blog content"));
    let app = Router::new()
        .route("/", get(home))
        .route("/desk", get(desk))
        .route("/desk/", get(desk))
        .route("/blog", get(blog_index))
        .route("/blog/", get(blog_index))
        .route("/blog/{slug}", get(blog_article))
        .route("/blog/{slug}/", get(blog_article))
        .route("/projects", get(projects))
        .route("/projects/", get(projects))
        .route("/experiments", get(experiments_index))
        .route("/experiments/", get(experiments_index))
        .route("/experiments/{slug}", get(experiment_detail))
        .route("/experiments/{slug}/", get(experiment_detail))
        .route("/projects/hornet", get(hornet))
        .route("/projects/hornet/", get(hornet))
        .route("/resume", get(resume))
        .route("/resume/", get(resume))
        .route("/chat", get(chat))
        .route("/chat/", get(chat))
        .route("/robots.txt", get(robots))
        .route("/sitemap.xml", get(sitemap))
        .route("/llms.txt", get(llms))
        .route("/llms-full.txt", get(llms_full))
        .route("/llms-linked.txt", get(llms_linked))
        .route("/feed.xml", get(feed))
        .route("/feed.json", get(feed_json_endpoint))
        .route("/manifest.webmanifest", get(web_manifest))
        .route("/ai/articles/{path}", get(article_text))
        .route("/api/posts.json", get(api_posts))
        .route("/api/posts/{*path}", get(api_post))
        .route("/api/projects.json", get(api_projects))
        .route("/api/profile.json", get(api_profile))
        .route("/api/openapi.json", get(openapi))
        .route("/.well-known/agent.json", get(agent_manifest))
        .route("/.well-known/security.txt", get(security_txt))
        .fallback(not_found)
        .nest_service("/static", ServeDir::new("static"))
        .nest_service("/og", ServeDir::new("og"))
        .with_state(posts);
    let address = std::env::var("PORTFOLIA_BIND").unwrap_or_else(|_| "127.0.0.1:8095".into());
    let listener = tokio::net::TcpListener::bind(&address)
        .await
        .expect("Could not bind preview address");
    println!("Portfolia: http://{address}/");
    axum::serve(listener, app)
        .await
        .expect("Could not serve application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64_encoding_handles_partial_chunks() {
        assert_eq!(encode_base64(b""), "");
        assert_eq!(encode_base64(b"f"), "Zg==");
        assert_eq!(encode_base64(b"fo"), "Zm8=");
        assert_eq!(encode_base64(b"foo"), "Zm9v");
        assert_eq!(encode_base64(&[0xfb, 0xff, 0xff]), "+///");
    }

    #[test]
    fn markdown_preserves_math_syntax_without_parsing_math_in_code() {
        let display_math = r"$$x\_i + \\frac{1}{2}$$";
        let inline_code_content = r"\(code_i\)";
        let tick = char::from(0x60);
        let inline_code = format!("{tick}{inline_code_content}{tick}");
        let fence = char::from(0x60).to_string().repeat(3);
        let fenced_code = format!("{fence}text\n$$code_j$$\n{fence}");
        let source = format!(
            "Inline \\(x_i < x_j\\).\n\n{display_math}\n\n{inline_code}\n\n{fenced_code}\n"
        );

        let html = render_markdown(&source);

        assert!(html.contains("Inline \\(x_i &lt; x_j\\)"));
        assert!(html.contains("$$x_i + \\frac{1}{2}$$"));
        assert!(html.contains(&format!("<code>{inline_code_content}</code>")));
        assert!(html.contains("$$code_j$$"));
        assert!(!html.contains("<em>"));
    }

    #[test]
    fn readable_dates_preserve_the_published_calendar_day() {
        assert_eq!(display_date("2026-10-02"), "Oct 2, 2026");
        assert_eq!(display_date("2024-09-23T23:59:00-04:00"), "Sep 23, 2024");
        assert_eq!(display_date("2026-13-02"), "2026-13-02");
        assert_eq!(display_date("unknown"), "unknown");
    }

    #[test]
    fn typst_heading_links_survive_sanitization_without_executable_attributes() {
        let html = sanitize_typst_html(
            "<h3 id=\"combinatorial-formula\" onclick=\"alert(1)\">Formula</h3><a href=\"#combinatorial-formula\">Jump</a><a href=\"javascript:alert(1)\">Unsafe</a>",
        );
        assert!(html.contains("id=\"combinatorial-formula\""));
        assert!(html.contains("href=\"#combinatorial-formula\""));
        assert!(!html.contains("onclick"));
        assert!(!html.contains("javascript:"));
    }

    #[test]
    fn canonical_urls_are_stable() {
        assert_eq!(site_url("/"), "https://sharifhsn.dev/");
        assert_eq!(site_url("/blog"), "https://sharifhsn.dev/blog/");
        assert_eq!(
            site_url("/blog/circuits"),
            "https://sharifhsn.dev/blog/circuits/"
        );
        assert_eq!(
            site_url("/api/posts/circuits.json"),
            "https://sharifhsn.dev/api/posts/circuits.json"
        );
        assert_eq!(
            site_url("/manifest.webmanifest"),
            "https://sharifhsn.dev/manifest.webmanifest"
        );
    }

    #[test]
    fn canonical_pages_render_with_metadata_and_real_assets() {
        for page in ["home", "projects", "resume"] {
            let Html(html) = render_site(page, &[]).unwrap();
            assert!(html.contains("Sharif Haason"), "page {page}");
            assert!(html.contains("https://schema.org"));
            if page == "home" {
                assert!(html.contains("\"mainEntity\""));
            }
            assert!(html.contains("<link rel=\"canonical\""));
            assert!(!html.contains("/v/6"));
            assert!(!html.contains("/designs"));
            assert!(html.contains("/blog"));
            assert!(html.contains("/experiments"));
            assert!(!html.contains("href=\"/projects/\""));
            assert!(html.contains("/resume"));
            if page == "resume" {
                assert!(html.contains("Monark Markets"));
                assert!(html.contains("/static/resume/sharif-haason.pdf"));
                assert!(html.contains("/static/resume/sharif-haason.docx"));
            }
        }
        let Html(projects) = render_site("projects", &[]).unwrap();
        assert!(projects.contains("Implied Willow Tree for Derivatives"));
        assert!(projects.contains("application/ld+json"));
        assert!(projects.contains("project-nba-reddit-ai-chatbot"));
        assert_eq!(render_site("blog", &[]).unwrap_err(), StatusCode::NOT_FOUND);
        assert_eq!(
            render_site("missing", &[]).unwrap_err(),
            StatusCode::NOT_FOUND
        );
    }

    #[test]
    fn home_links_every_subsite_on_its_own_host() {
        let Html(home) = render_site("home", &[]).unwrap();
        assert!(!home.contains("<canvas") && !home.contains("js/space.js"));
        assert!(home.contains("href=\"/desk/\""));
        let entries = subsites::feed();
        assert_eq!(home.matches("class=\"project-post\"").count(), entries.len());
        assert!(entries.windows(2).all(|pair| pair[0].timestamp >= pair[1].timestamp));
        for entry in entries {
            assert!(entry.image.contains("?v="));
            assert!(entry.thumbnail.contains("?v="));
            assert!(home.contains(&entry.thumbnail));
            assert!(home.contains(&entry.image));
        }
        for site in subsites::ALL {
            assert!(home.contains(&format!("href=\"{}\"", site.url)));
        }
    }

    #[test]
    fn experiment_pages_preserve_status_metadata_and_unknown_routes() {
        let Html(index) = render_site("experiments", &[]).unwrap();
        assert!(index.contains(&format!("All ({})", experiments::all().len())));
        assert_eq!(
            index.matches("class=\"experiment-row\"").count(),
            experiments::all().len()
        );
        let Html(tylax) = render_experiment("tylax").unwrap();
        assert!(tylax.contains("<th scope=\"col\">Result</th>"));
        assert!(tylax.contains("id=\"demo\""));
        assert!(tylax.contains("Typst &#38; Office | Experiments | Sharif Haason"));
        assert!(tylax.contains("id=\"typst-workbench\""));
        assert!(tylax.contains("brief.docx"));
        assert!(tylax.contains("deck.pptx"));
        assert!(!tylax.contains("id=\"engine\""));
        let Html(ldsc) = render_experiment("ldsc").unwrap();
        assert!(ldsc.contains("id=\"engine\""));
        assert!(ldsc.contains("id=\"demo\""));
        assert!(ldsc.contains("<strong>18.1×</strong>"));
        assert!(ldsc.contains("<strong>20.32%</strong>"));
        assert_eq!(ldsc.matches("class=\"ldsc-runtime-row\"").count(), 3);
        assert!(ldsc.contains("/static/experiments/fixtures/ldsc/results.json"));
        // Production CSP permits external stylesheets and SVG geometry, but no style attributes.
        assert!(!ldsc.contains("style=\""));
        assert_eq!(ldsc.matches("viewBox=\"0 0 100 1\"").count(), 4);
        for slug in [
            "tessera",
            "system-health",
            "ldsc",
            "rowla",
            "tylax",
            "github-triage",
            "rust-target-size",
            "rustlyn",
            "rust-dotnet",
            "wedeo",
            "bevy-switch",
            "ttfx",
            "hornet",
        ] {
            let Html(page) = render_experiment(slug).unwrap();
            assert!(index.contains(&format!("/experiments/{slug}/")));
            assert!(
                !page.contains("style=\""),
                "CSP forbids inline style on {slug}"
            );
        }
        let Html(target_size) = render_experiment("rust-target-size").unwrap();
        assert!(target_size.contains("id=\"target-size-writeup\""));
        assert!(target_size.contains("100.48 GiB"));
        assert!(target_size.contains("81.7%"));
        let Html(rowla) = render_experiment("rowla").unwrap();
        assert!(rowla.contains("/static/experiments/rowla/taskbar.png"));
        assert!(rowla.contains("Ghostty"));
        for slug in [
            "browser-model",
            "fractal-study",
            "home-inventory",
            "discord-audio",
            "docs-cli",
            "paper-reader",
            "rust-swift",
            "numerical-ports",
            "cugen-layout",
            "leonida",
            "volt",
            "oboromi",
            "guphub",
            "raygeo",
            "booksharp",
            "polymm",
            "dailyreddit",
            "plume",
            "factshort",
        ] {
            assert!(!index.contains(&format!("/experiments/{slug}/")));
            assert_eq!(render_experiment(slug).unwrap_err(), StatusCode::NOT_FOUND);
        }
        assert_eq!(
            render_experiment("missing").unwrap_err(),
            StatusCode::NOT_FOUND
        );
    }

    #[test]
    fn machine_readable_endpoints_cover_the_canonical_site() {
        let posts = load_blog_posts().unwrap();
        assert!(posts.iter().all(|post| !post.description.trim().is_empty()));
        let sitemap = sitemap_xml(&posts);
        assert_eq!(
            sitemap.matches("<url>").count(),
            posts.len() + 8 + experiments::all().len()
        );
        assert!(sitemap.contains("https://sharifhsn.dev/blog/circuits/"));
        assert!(sitemap.contains("https://sharifhsn.dev/experiments/rustlyn/"));
        assert!(sitemap.contains("https://sharifhsn.dev/juice/"));
        assert!(!sitemap.contains("https://sharifhsn.dev/experiments/fractal-study/"));

        let llms = llms_txt(&posts);
        assert!(llms.starts_with("# Sharif Haason"));
        assert!(llms.contains("use the structured writing index to select articles"));
        assert!(llms.contains("https://sharifhsn.dev/ai/articles/{slug}.txt"));
        assert!(llms.contains("[Sites directory](https://sharifhsn.dev/#sites)"));
        assert!(llms.contains("_portfolia.publication_timestamp_known"));
        assert!(llms.contains("[Experiments](https://sharifhsn.dev/experiments/):"));
        assert!(llms.contains("[Juice · Tideway](https://sharifhsn.dev/juice/):"));
        assert!(llms.contains("[Writing index](https://sharifhsn.dev/blog/):"));
        assert!(llms.contains("[Structured writing index](https://sharifhsn.dev/api/posts.json):"));
        assert!(llms.contains("[Structured projects](https://sharifhsn.dev/api/projects.json):"));
        assert!(llms.contains("[Structured profile](https://sharifhsn.dev/api/profile.json):"));
        assert!(llms.contains("[Agent manifest](https://sharifhsn.dev/.well-known/agent.json):"));
        assert!(llms.contains("[OpenAPI description](https://sharifhsn.dev/api/openapi.json):"));
        assert!(llms.contains("[Full writing corpus](https://sharifhsn.dev/llms-full.txt):"));
        assert!(
            llms.contains("[Linked-image writing corpus](https://sharifhsn.dev/llms-linked.txt):")
        );
        assert!(llms.contains("[Circuits](https://sharifhsn.dev/blog/circuits/):"));

        let full = llms_full_txt(&posts);
        assert!(full.starts_with("# Sharif Haason — full writing corpus"));
        assert!(full.contains("## Circuits"));
        assert!(full.contains("https://sharifhsn.dev/api/posts/circuits.json"));
        assert!(full.contains("Ohm’s Law"));
        let first_article = llms_article_txt(&posts[0]);
        assert!(first_article.contains(&format!("/api/posts/{}.json", posts[0].slug)));
        assert!(
            first_article.contains(&posts[0].body_html)
                || first_article.contains("https://sharifhsn.dev/static/img/")
        );

        let linked = llms_linked_txt(&posts);
        assert!(linked.contains("https://sharifhsn.dev/llms-full.txt"));
        assert!(linked.contains(
            "https://sharifhsn.dev/static/img/advanced-derivatives-week-06-tree-construction.png"
        ));

        for post in &posts {
            let timestamp = post
                .published_at
                .as_deref()
                .filter(|date| has_explicit_timezone(date))
                .unwrap_or("Not specified");
            assert!(full.contains(&format!(
                "- Date: {}\n- Exact published timestamp: {}\n",
                clean_inline_text(&post.date),
                clean_inline_text(timestamp)
            )));
        }

        let feed = feed_xml(&posts);
        assert!(feed.contains("<feed xmlns=\"http://www.w3.org/2005/Atom\">"));
        assert!(feed.contains(FEED_DATE_NOTICE));
        for post in &posts {
            let summary = feed_summary(post);
            assert!(summary.starts_with(&post.description));
            assert_eq!(
                summary.contains(FEED_ENTRY_DATE_NOTICE),
                !post
                    .published_at
                    .as_deref()
                    .is_some_and(has_explicit_timezone)
            );
        }
        assert_eq!(feed.matches("<entry>").count(), posts.len());
        assert!(feed.contains(&format!(
            "<updated>{}</updated>",
            atom_timestamp(posts[0].published_at.as_deref().unwrap_or(&posts[0].date))
        )));
        assert!(robots_txt_content().contains("Allow: /"));

        let feed_json = feed_json(&posts);
        assert_eq!(feed_json["version"], "https://jsonfeed.org/version/1.1");
        assert_eq!(
            feed_json["_portfolia"]["about"],
            "https://sharifhsn.dev/llms.txt"
        );
        assert!(
            feed_json["description"]
                .as_str()
                .unwrap()
                .contains(FEED_DATE_NOTICE)
        );
        assert_eq!(feed_json["items"].as_array().unwrap().len(), posts.len());
        for (item, post) in feed_json["items"].as_array().unwrap().iter().zip(&posts) {
            assert_eq!(
                item["_portfolia"]["publication_timestamp_known"],
                post.published_at
                    .as_deref()
                    .is_some_and(has_explicit_timezone)
            );
        }

        let index_json = api_posts_json(&posts);
        assert_eq!(index_json["version"], "1");
        assert_eq!(index_json["count"], posts.len());
        assert_eq!(index_json["items"].as_array().unwrap().len(), posts.len());
        let urls = index_json["items"]
            .as_array()
            .unwrap()
            .iter()
            .map(|item| item["url"].as_str().unwrap())
            .collect::<BTreeSet<_>>();
        assert_eq!(urls.len(), posts.len());
        for post in &posts {
            let url = site_url(&format!("/blog/{}", post.slug));
            assert!(llms.contains(&format!("({url}):")));
            assert!(full.contains(&format!("- URL: {url}")));
            assert!(feed.contains(&format!("<id>{url}</id>")));
        }
        assert!(!full.contains("Academics calendar"));

        let circuits = posts.iter().find(|post| post.slug == "circuits").unwrap();
        let article_json = api_post_json(circuits);
        assert_eq!(article_json["slug"], "circuits");
        assert!(
            article_json["contentTypst"]
                .as_str()
                .unwrap()
                .contains("Ohm's Law")
        );
        assert!(
            article_json["contentHtml"]
                .as_str()
                .unwrap()
                .contains("Electromotive Force")
        );

        let projects = load_projects();
        assert_eq!(projects.len(), 5);
        assert!(
            projects
                .iter()
                .any(|project| project.slug == "nba-reddit-ai-chatbot")
        );
        let projects_json = api_projects_json(&projects);
        assert_eq!(projects_json["count"], projects.len());
        assert!(
            projects_json["items"][0]["url"]
                .as_str()
                .unwrap()
                .starts_with("https://sharifhsn.dev/resume")
        );
        let profile_json = api_profile_json();
        assert_eq!(profile_json["person"]["name"], SITE_NAME);
        assert_eq!(profile_json["language"], "en-US");
        for url in [
            "https://sharifhsn.dev/experiments/",
            "https://sharifhsn.dev/juice/",
            "https://sharifhsn.dev/#sites",
        ] {
            assert!(
                profile_json["pages"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .any(|page| page["url"] == url)
            );
        }
        assert_eq!(profile_json["sourceRepository"], SOURCE_REPOSITORY);
        assert_eq!(
            profile_json["resume"]["pdfUrl"],
            "https://sharifhsn.dev/static/resume/sharif-haason.pdf"
        );
        let manifest = agent_manifest_json();
        assert_eq!(manifest["access"], "public-read-only");
        assert_eq!(manifest["mutations"], false);
        assert_eq!(manifest["canonicalHost"], SITE_ORIGIN);
        assert!(
            manifest["discovery"]
                .as_array()
                .unwrap()
                .iter()
                .any(|item| {
                    item["rel"] == "sites" && item["url"] == "https://sharifhsn.dev/#sites"
                })
        );
        assert!(
            manifest["citationGuidance"]
                .as_str()
                .unwrap()
                .contains("Typst source")
        );
        assert!(
            manifest["discovery"]
                .as_array()
                .unwrap()
                .iter()
                .any(|item| {
                    item["rel"] == "llms-full"
                        && item["description"].as_str().unwrap().contains("MathML")
                })
        );
        assert!(
            manifest["discovery"]
                .as_array()
                .unwrap()
                .iter()
                .any(|item| {
                    item["rel"] == "manifest"
                        && item["url"] == "https://sharifhsn.dev/manifest.webmanifest"
                })
        );
        assert!(
            manifest["discovery"]
                .as_array()
                .unwrap()
                .iter()
                .any(|item| {
                    item["rel"] == "openapi"
                        && item["url"] == "https://sharifhsn.dev/api/openapi.json"
                })
        );
        let openapi = openapi_json();
        assert_eq!(openapi["openapi"], "3.1.0");
        assert!(openapi["paths"]["/api/posts/{slug}.json"].is_object());
        assert!(openapi["components"]["schemas"]["Post"].is_object());
        assert_eq!(
            openapi["paths"]["/api/profile.json"]["get"]["responses"]["200"]["content"]["application/json"]
                ["schema"]["$ref"],
            "#/components/schemas/Profile"
        );
        assert!(openapi["components"]["schemas"]["Profile"]["properties"]["resume"].is_object());
        let date_properties = &openapi["components"]["schemas"]["PostSummary"]["properties"];
        assert!(date_properties["publishedAt"]["description"].is_string());
        assert!(date_properties["updatedAt"]["description"].is_string());
        assert!(
            date_properties["datePublished"]["description"]
                .as_str()
                .unwrap()
                .contains("fallback")
        );

        let web_manifest = web_manifest_json();
        assert_eq!(web_manifest["start_url"], "/");
        assert_eq!(web_manifest["icons"].as_array().unwrap().len(), 2);
        assert_eq!(web_manifest["icons"][0]["sizes"], "192x192");
        assert_eq!(web_manifest["icons"][1]["sizes"], "512x512");
        assert!(
            security_txt_content()
                .contains("Canonical: https://sharifhsn.dev/.well-known/security.txt")
        );
    }

    #[test]
    fn typst_posts_load_with_metadata_and_clean_descriptions() {
        let posts = load_blog_posts().unwrap();
        assert_eq!(posts.len(), 153);
        assert_eq!(
            posts
                .iter()
                .filter(|post| post.source == "LinkedIn")
                .count(),
            35
        );
        assert_eq!(
            posts.iter().filter(|post| post.source == "Archive").count(),
            47
        );
        assert_eq!(
            posts
                .iter()
                .filter(|post| post.tags.contains(&"Computational Methods".to_owned()))
                .count(),
            15
        );
        assert_eq!(
            posts
                .iter()
                .filter(|post| post.tags.contains(&"Fixed Income".to_owned()))
                .count(),
            8
        );
        assert_eq!(
            posts
                .iter()
                .filter(|post| post.tags.contains(&"Credit".to_owned()))
                .count(),
            6
        );
        assert_eq!(
            posts
                .iter()
                .filter(|post| post.source == "FE-540 | Probability Theory")
                .count(),
            9
        );
        assert_eq!(
            posts
                .iter()
                .filter(|post| post.source == "FE-610 | Stochastic Calculus")
                .count(),
            13
        );
        assert_eq!(
            posts
                .iter()
                .filter(|post| post.source == "FE-535 | Risk Management")
                .count(),
            13
        );
        assert_eq!(
            posts
                .iter()
                .filter(|post| post.source == "FE-635 | Risk Engineering")
                .count(),
            8
        );
        assert!(
            posts
                .iter()
                .filter(|post| post.source == "FE-540 | Probability Theory")
                .all(|post| post.tags.contains(&"Probability Theory".to_owned()))
        );
        assert!(
            posts
                .iter()
                .filter(|post| post.source == "FE-610 | Stochastic Calculus")
                .all(|post| post.tags.contains(&"Stochastic Calculus".to_owned()))
        );
        assert!(
            posts
                .iter()
                .filter(|post| post.source == "FE-535 | Risk Management")
                .all(|post| post.tags.contains(&"Risk Management".to_owned()))
        );
        assert!(
            posts
                .iter()
                .filter(|post| post.source == "FE-635 | Risk Engineering")
                .all(|post| post.tags.contains(&"FX".to_owned()))
        );
        assert!(
            posts
                .iter()
                .filter(|post| post.source == "Computational Methods in Quantitative Finance")
                .all(|post| {
                    !post.tags.iter().any(|tag| {
                        [
                            "Probability Theory",
                            "Stochastic Calculus",
                            "Risk Management",
                        ]
                        .contains(&tag.as_str())
                    })
                })
        );
        assert!(
            posts
                .iter()
                .filter(|post| post.source == "Advanced Derivatives")
                .all(|post| {
                    !post
                        .tags
                        .iter()
                        .any(|tag| ["FX", "Risk Management"].contains(&tag.as_str()))
                })
        );
        assert!(
            posts
                .iter()
                .any(|post| post.slug == "computational-methods-week-14")
        );
        assert!(
            !posts
                .iter()
                .any(|post| post.slug == "computational-methods-week-08")
        );
        assert!(
            posts
                .iter()
                .any(|post| post.slug == "advanced-derivatives-week-12")
        );
        assert!(
            !posts
                .iter()
                .any(|post| post.slug == "advanced-derivatives-week-14")
        );
        assert!(posts.iter().all(|post| {
            !post.slug.contains("fe621")
                && !post.slug.contains("fe680")
                && !post.title.contains("FE-621")
                && !post.title.contains("FE-680")
                && !post
                    .tags
                    .iter()
                    .any(|label| label.contains("FE-621") || label.contains("FE-680"))
                && !post.body_html.contains("FE-621")
                && !post.body_html.contains("FE-680")
        }));

        let circuits = posts.iter().find(|post| post.slug == "circuits").unwrap();
        assert_eq!(circuits.title, "Circuits");
        assert_eq!(circuits.tags, ["Physics"]);
        assert!(circuits.body_html.contains("Ohm’s Law"));
        assert!(!circuits.body_html.contains("<!-- more -->"));

        let python = posts
            .iter()
            .find(|post| post.slug == "python-crash-course")
            .unwrap();
        assert!(python.body_html.contains("<pre><code>"));
        assert!(html_text(&python.body_html).contains("2 # 2"));

        let linkedin = posts
            .iter()
            .find(|post| post.title == "Why Federal Reserve Independence Matters")
            .unwrap();
        assert!(
            linkedin
                .source_url
                .starts_with("https://www.linkedin.com/feed/update/")
        );
        assert!(
            linkedin
                .body_html
                .contains("href=\"https://lnkd.in/gBQviQzy\"")
        );

        let housing = posts
            .iter()
            .find(|post| post.slug == "linkedin-2024-10-08-minneapolis-housing-and-zoning")
            .unwrap();
        assert_eq!(housing.date, "2024-10-08");
        assert!(housing.body_html.contains("Minneapolis 2040 Plan"));
        assert!(
            housing
                .source_url
                .starts_with("https://www.linkedin.com/posts/")
        );
        let rust_post = posts
            .iter()
            .find(|post| post.slug == "linkedin-2024-09-23-rust-mir-to-dotnet")
            .unwrap();
        assert!(rust_post.tags.contains(&"Rust".to_owned()));

        let fe621 = posts
            .iter()
            .find(|post| post.slug == "computational-methods-week-02")
            .unwrap();
        assert!(fe621.tags.contains(&"Computational Methods".to_owned()));
        assert!(fe621.study_note);
        assert!(
            posts
                .iter()
                .find(|post| post.slug == "circuits")
                .unwrap()
                .study_note
        );
        assert!(
            !posts
                .iter()
                .find(|post| post.slug == "making-a-website")
                .unwrap()
                .study_note
        );
        assert!(!rust_post.study_note);

        let fe680 = posts
            .iter()
            .find(|post| post.slug == "advanced-derivatives-week-01")
            .unwrap();
        assert!(fe680.tags.contains(&"Fixed Income".to_owned()));
        assert!(!fe680.tags.contains(&"Advanced Derivatives".to_owned()));
        assert!(fe680.body_html.contains("DV01"));
        assert!(!posts.iter().any(|post| {
            post.slug == "ytm-and-the-yield-curve" || post.slug == "duration-and-dv01"
        }));
    }

    #[test]
    fn only_frequent_tags_are_shown_in_subject_groups() {
        let posts = load_blog_posts().unwrap();
        let groups = popular_tag_groups(&posts);
        assert_eq!(
            groups
                .iter()
                .map(|group| group.name.as_str())
                .collect::<Vec<_>>(),
            [
                "Quantitative Finance",
                "Computer Science",
                "Economics and Policy",
                "Other"
            ]
        );

        let visible_tags: Vec<&BlogTag> = groups.iter().flat_map(|group| &group.tags).collect();
        assert!(visible_tags.iter().all(|tag| {
            tag.writing_count >= 3
                || tag.count >= MIN_VISIBLE_TAG_COUNT
                || REQUESTED_VISIBLE_TAGS.contains(&tag.name.as_str())
        }));
        assert_eq!(
            visible_tags
                .iter()
                .find(|tag| tag.name == "Rust")
                .unwrap()
                .count,
            8
        );
        assert!(
            visible_tags
                .iter()
                .any(|tag| tag.name == "AI" && tag.writing_count == 4)
        );
        assert!(posts.iter().all(|post| {
            post.display_tags
                .iter()
                .all(|tag| visible_tags.iter().any(|visible| visible.name == *tag))
        }));
    }

    #[test]
    fn blog_listing_and_article_render_all_content_links() {
        let posts = load_blog_posts().unwrap();
        let Html(index) = render_blog_index(&posts).unwrap();
        assert!(!index.contains("110 pieces, newest first"));
        assert!(index.contains("/blog/circuits"));
        assert!(index.contains("Default Fields in Rust Structs"));
        assert!(index.contains("Minneapolis Housing and Zoning"));
        assert!(index.contains("Bond Pricing, Duration, and DV01"));
        assert!(!index.contains("Advanced Derivatives: Week 1"));
        assert!(index.contains("Computational Methods"));
        assert!(!index.contains("Computational Methods in Quantitative Finance"));
        assert!(index.contains("data-tag-filter"));
        assert!(index.contains("id=\"writing-search\""));
        assert!(index.contains("data-search=\""));
        assert!(index.contains("class=\"post-description p-summary\""));
        assert!(index.contains("href=\"/api/posts.json\""));
        assert!(index.contains("type=\"radio\""));
        assert!(index.contains("name=\"writing-topic\""));
        assert!(!index.contains("<select"));
        assert!(index.contains("<h3>Quantitative Finance</h3>"));
        assert!(index.contains("<h3>Computer Science</h3>"));
        assert!(index.contains("<h3>Other</h3>"));
        assert!(index.contains("data-tag-select=\"Rust\""));
        assert!(index.contains("value=\"AI\""));
        assert!(index.contains("data-tag-select=\"AI\""));
        assert!(!index.contains("Course notes"));
        assert!(!index.contains("FE-621") && !index.contains("FE-680"));
        let methods_filter = index.find("value=\"Computational Methods\"").unwrap();
        let fixed_income_filter = index.find("value=\"Fixed Income\"").unwrap();
        assert!(
            methods_filter < fixed_income_filter,
            "tags inside a subject group should be alphabetized"
        );

        assert_eq!(posts.iter().filter(|post| !post.study_note).count(), 36);
        assert_eq!(posts.iter().filter(|post| post.study_note).count(), 117);
        for (position, post) in posts.iter().enumerate() {
            assert!(
                related_posts(&posts, position)
                    .iter()
                    .all(|related| related.study_note == post.study_note)
            );
            let Html(rendered) = render_blog_article(&posts, &post.slug).unwrap();
            let navigation = rendered
                .split("aria-label=\"Article navigation\"")
                .nth(1)
                .unwrap()
                .split("</nav>")
                .next()
                .unwrap();
            for href in navigation.split("href=\"/blog/").skip(1) {
                let slug = href.split('/').next().unwrap();
                let linked = posts
                    .iter()
                    .find(|candidate| candidate.slug == slug)
                    .unwrap();
                assert_eq!(
                    linked.study_note, post.study_note,
                    "navigation from {} to {} crossed collections",
                    post.slug, slug
                );
            }
        }

        let Html(article) = render_blog_article(&posts, "circuits").unwrap();
        assert!(article.contains("Electromotive Force"));
        assert!(article.contains("/static/css/typst-math.css"));
        assert!(!article.contains("/static/js/auto-render.min.js"));
        assert!(article.contains("https://sharifhsn.dev/blog/circuits/"));
        assert!(!article.contains("Article 1 of"));
        assert!(article.contains("/api/posts/circuits.json"));
        assert!(article.contains("application/ld+json"));
        assert!(article.contains("BreadcrumbList"));

        let Html(course_article) =
            render_blog_article(&posts, "computational-methods-week-02").unwrap();
        assert!(course_article.contains("Black–Scholes"));
        assert!(course_article.contains("Computational Methods"));
        assert!(!course_article.contains("FE-621") && !course_article.contains("FE-680"));
        assert_eq!(
            render_blog_article(&posts, "missing-slug").unwrap_err(),
            StatusCode::NOT_FOUND
        );
    }
}
