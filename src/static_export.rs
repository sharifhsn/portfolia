use axum::http::StatusCode;
use std::{fs, io, path::Path};

use super::{BlogPost, render_blog_article, render_blog_index, render_site};

pub(super) fn write_site(posts: &[BlogPost], output_dir: &Path) -> io::Result<()> {
    if output_dir.exists() {
        fs::remove_dir_all(output_dir)?;
    }
    fs::create_dir_all(output_dir)?;

    let home = render_site("home", posts).map_err(render_status_error)?;
    write_route(output_dir, "", &home.0)?;

    let desk = render_site("desk", posts).map_err(render_status_error)?;
    write_route(output_dir, "desk", &desk.0)?;

    let blog = render_blog_index(posts).map_err(render_status_error)?;
    write_route(output_dir, "blog", &blog.0)?;
    let experiments = render_site("experiments", posts).map_err(render_status_error)?;
    write_route(output_dir, "experiments", &experiments.0)?;
    for experiment in super::experiments::all() {
        let html = super::render_experiment(&experiment.slug).map_err(render_status_error)?;
        write_route(
            output_dir,
            &format!("experiments/{}", experiment.slug),
            &html.0,
        )?;
    }
    let hornet = render_site("hornet", posts).map_err(render_status_error)?;
    write_route(output_dir, "projects/hornet", &hornet.0)?;
    let resume = render_site("resume", posts).map_err(render_status_error)?;
    write_route(output_dir, "resume", &resume.0)?;
    let chat = render_site("chat", posts).map_err(render_status_error)?;
    write_route(output_dir, "chat", &chat.0)?;

    let article_text_dir = output_dir.join("ai/articles");
    fs::create_dir_all(&article_text_dir)?;
    for post in posts {
        fs::write(
            article_text_dir.join(format!("{}.txt", post.slug)),
            super::llms_article_txt(post),
        )?;
        let html = render_blog_article(posts, &post.slug).map_err(render_status_error)?;
        write_route(output_dir, &format!("blog/{}", post.slug), &html.0)?;
    }

    fs::write(output_dir.join("robots.txt"), super::robots_txt_content())?;
    fs::write(output_dir.join("sitemap.xml"), super::sitemap_xml(posts))?;
    let indexnow_key = include_str!("../context/indexnow-key.txt").trim();
    fs::write(output_dir.join(format!("{indexnow_key}.txt")), indexnow_key)?;
    fs::write(output_dir.join("llms.txt"), super::llms_txt(posts))?;
    fs::write(
        output_dir.join("llms-full.txt"),
        super::llms_full_txt(posts),
    )?;
    fs::write(
        output_dir.join("llms-linked.txt"),
        super::llms_linked_txt(posts),
    )?;
    fs::write(output_dir.join("feed.xml"), super::feed_xml(posts))?;
    fs::write(
        output_dir.join("feed.json"),
        serde_json::to_string(&super::feed_json(posts)).expect("JSON feed should serialize"),
    )?;
    let api_posts_dir = output_dir.join("api/posts");
    fs::create_dir_all(&api_posts_dir)?;
    fs::write(
        output_dir.join("api/posts.json"),
        serde_json::to_string(&super::api_posts_json(posts)).expect("post index should serialize"),
    )?;
    let projects = super::load_projects();
    fs::write(
        output_dir.join("api/projects.json"),
        serde_json::to_string(&super::api_projects_json(&projects))
            .expect("project index should serialize"),
    )?;
    fs::write(
        output_dir.join("api/profile.json"),
        serde_json::to_string(&super::api_profile_json()).expect("profile data should serialize"),
    )?;
    fs::write(
        output_dir.join("api/openapi.json"),
        serde_json::to_string(&super::openapi_json()).expect("OpenAPI data should serialize"),
    )?;
    let well_known_dir = output_dir.join(".well-known");
    fs::create_dir_all(&well_known_dir)?;
    fs::write(
        well_known_dir.join("agent.json"),
        serde_json::to_string(&super::agent_manifest_json())
            .expect("agent manifest should serialize"),
    )?;
    fs::write(
        well_known_dir.join("security.txt"),
        super::security_txt_content(),
    )?;
    let appspecific_dir = well_known_dir.join("appspecific");
    fs::create_dir_all(&appspecific_dir)?;
    fs::write(
        appspecific_dir.join("com.tesla.3p.public-key.pem"),
        include_str!("../context/com.tesla.3p.public-key.pem"),
    )?;
    fs::write(
        output_dir.join("manifest.webmanifest"),
        serde_json::to_string(&super::web_manifest_json()).expect("web manifest should serialize"),
    )?;
    for post in posts {
        fs::write(
            api_posts_dir.join(format!("{}.json", post.slug)),
            serde_json::to_string(&super::api_post_json(post)).expect("post data should serialize"),
        )?;
    }

    copy_directory(
        Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("static")
            .as_path(),
        output_dir.join("static").as_path(),
    )?;

    copy_directory(
        Path::new(env!("CARGO_MANIFEST_DIR")).join("juice").as_path(),
        output_dir.join("juice").as_path(),
    )?;

    // Link-preview card, loop and touch icon, served at /og/ (see templates/link_preview.html).
    copy_directory(
        Path::new(env!("CARGO_MANIFEST_DIR")).join("og").as_path(),
        output_dir.join("og").as_path(),
    )?;

    let not_found = super::render_not_found().map_err(render_status_error)?;
    fs::write(output_dir.join("404.html"), not_found.0)?;
    fs::write(
        output_dir.join("_redirects"),
        include_str!("../context/experiment-redirects.txt"),
    )?;
    // Only / permits the desktop Annotate interaction stylesheets and the two
    // cursor states (element selection and text selection). Hashes cover the
    // evaluated browser-page-preload.js styles: Aster 26.1103.60933, both
    // shared cursor states, and Mac 26.1209.22210 (different marker transition).
    // Cloudflare applies exact routes before wildcard rules and combines CSPs.
    // Constrain non-root paths with a second policy so the exception is root-only.
    // Recheck in a shadow-root manual popover if the desktop client changes.
    fs::write(
        output_dir.join("_headers"),
        r#"/*
  X-Content-Type-Options: nosniff
  Content-Language: en-US
  Vary: Accept-Encoding
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(self), geolocation=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=()
  Strict-Transport-Security: max-age=31536000
  Content-Security-Policy: default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; img-src 'self' data:; font-src 'self'; style-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' https://feedback.sharifhsn.dev; form-action 'self'; manifest-src 'self'; upgrade-insecure-requests; style-src-elem 'self' 'sha256-62lPaUtpvg47KrxPOXYc0Ki8fkE6PNsbY5I9DpyEwZ4=' 'sha256-OUoShR0c3lqWNHEaHdorwfYnp/0EJHI/7QhTEUtan9w=' 'sha256-6ddE/BE/E7OfXOyznfBSKxo7Dfm3OMuxy0O5a2y6TqI=' 'sha256-ZzewhgBFITQeUHvM5w6+OEK1cxiNvPd1ERZK8Kga1C8='
  X-Frame-Options: DENY
  X-Permitted-Cross-Domain-Policies: none
  Cross-Origin-Opener-Policy: same-origin

/:section
  Content-Security-Policy: style-src-elem 'self'

/:section/*
  Content-Security-Policy: style-src-elem 'self'

/juice/*
  ! Content-Security-Policy
  Content-Security-Policy: default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; img-src 'self' data:; font-src 'self'; style-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' https://feedback.sharifhsn.dev; media-src 'self' blob:; form-action 'self'; manifest-src 'self'; upgrade-insecure-requests

/juice/
  Link: <https://sharifhsn.dev/juice/>; rel="canonical"

/static/css/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/static/*
  Cache-Control: public, max-age=86400, must-revalidate

/static/site-pet/*
  ! Cache-Control
  Cache-Control: public, max-age=600, must-revalidate

/ai/articles/*
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=300, must-revalidate
  Access-Control-Allow-Origin: *
  X-Robots-Tag: noindex

/api/*
  Cache-Control: public, max-age=300, must-revalidate
  Access-Control-Allow-Origin: *
  X-Robots-Tag: noindex

/feed.json
  Content-Type: application/feed+json; charset=utf-8

/manifest.webmanifest
  Cache-Control: public, max-age=86400, must-revalidate
  Content-Type: application/manifest+json; charset=utf-8

/.well-known/*
  Cache-Control: public, max-age=300, must-revalidate
  Access-Control-Allow-Origin: *
  X-Robots-Tag: noindex

/.well-known/security.txt
  Content-Type: text/plain; charset=utf-8

/feed.*
  Cache-Control: public, max-age=300, must-revalidate
  Access-Control-Allow-Origin: *
  X-Robots-Tag: noindex

/llms*.txt
  Cache-Control: public, max-age=300, must-revalidate
  Access-Control-Allow-Origin: *
  X-Robots-Tag: noindex
"#,
    )?;

    Ok(())
}

fn render_status_error(status: StatusCode) -> io::Error {
    io::Error::other(format!("could not render a site page: {status}"))
}

fn write_route(output_dir: &Path, route: &str, html: &str) -> io::Result<()> {
    let mut route_dir = output_dir.to_path_buf();
    for segment in route.split('/').filter(|segment| !segment.is_empty()) {
        if segment == "." || segment == ".." {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "route contains an invalid path segment",
            ));
        }
        route_dir.push(segment);
    }
    fs::create_dir_all(&route_dir)?;
    fs::write(route_dir.join("index.html"), html)
}

fn copy_directory(source: &Path, destination: &Path) -> io::Result<()> {
    fs::create_dir_all(destination)?;
    for entry in fs::read_dir(source)? {
        let entry = entry?;
        let destination_path = destination.join(entry.file_name());
        let file_type = entry.file_type()?;
        if file_type.is_dir() {
            copy_directory(&entry.path(), &destination_path)?;
        } else if file_type.is_file() {
            fs::copy(entry.path(), destination_path)?;
        } else {
            return Err(io::Error::other(format!(
                "unsupported static asset type at {}",
                entry.path().display()
            )));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::write_site;
    use std::{fs, time::SystemTime};

    #[test]
    fn export_contains_root_all_articles_and_pages_asset_files() {
        let posts = super::super::load_blog_posts().expect("blog content should load");
        let classifications: toml::Value =
            toml::from_str(include_str!("../content/study-notes.toml")).unwrap();
        let study_slugs = classifications["slugs"].as_array().unwrap();
        assert_eq!(
            posts.iter().filter(|post| post.study_note).count(),
            study_slugs.len(),
            "archive classification must contain unique, existing slugs"
        );
        let nonce = SystemTime::now()
            .duration_since(SystemTime::UNIX_EPOCH)
            .expect("clock should be after the epoch")
            .as_nanos();
        let output = std::env::temp_dir().join(format!("portfolia-pages-test-{nonce}"));

        write_site(&posts, &output).expect("static site should export");

        let home = fs::read_to_string(output.join("index.html")).expect("root page exists");
        assert!(home.contains("Sharif Haason"));
        let desk = fs::read_to_string(output.join("desk/index.html")).unwrap();
        assert!(home.contains("Recent Projects"));
        assert!(!home.contains("Selected work"));
        assert_eq!(desk.matches("<article>").count(), 3);
        for post in posts.iter().filter(|post| !post.study_note).take(3) {
            assert!(desk.contains(&format!("href=\"/blog/{}/\"", post.slug)));
        }
        assert!(desk.contains("href=\"/projects/hornet/\""));
        assert!(!home.contains("/v/6") && !home.contains("/designs"));
        assert!(output.join("blog/index.html").is_file());
        assert!(!output.join("projects/index.html").exists());
        assert!(output.join("experiments/index.html").is_file());
        for experiment in super::super::experiments::all() {
            let html = fs::read_to_string(
                output.join(format!("experiments/{}/index.html", experiment.slug)),
            )
            .expect("experiment page must export");
            let escaped_name = askama::filters::escape(&experiment.name, askama::filters::Html)
                .expect("HTML escaping is infallible")
                .to_string();
            assert!(html.contains(&escaped_name));
            assert!(html.contains(&format!(
                "https://sharifhsn.dev/experiments/{}/",
                experiment.slug
            )));
            if let Some(study) = super::super::experiments::study(&experiment.slug) {
                for scene in study.scenes {
                    if let Some(image) = scene.image {
                        assert!(html.contains(&image.src));
                        assert!(output.join(image.src.trim_start_matches('/')).is_file());
                    }
                }
                if let Some(audio) = study.audio {
                    assert!(html.contains(audio));
                    assert!(output.join(audio.trim_start_matches('/')).is_file());
                }
            }
        }
        assert!(output.join("resume/index.html").is_file());
        assert!(output.join("chat/index.html").is_file());
        assert!(output.join("robots.txt").is_file());
        assert!(output.join("sitemap.xml").is_file());
        let indexnow_key = include_str!("../context/indexnow-key.txt").trim();
        assert_eq!(
            fs::read_to_string(output.join(format!("{indexnow_key}.txt"))).unwrap(),
            indexnow_key
        );
        assert!(output.join("llms.txt").is_file());
        assert!(output.join("llms-full.txt").is_file());
        assert!(output.join("llms-linked.txt").is_file());
        assert!(output.join("ai/articles/circuits.txt").is_file());
        assert!(output.join("feed.xml").is_file());
        assert!(output.join("feed.json").is_file());
        assert!(output.join("api/posts.json").is_file());
        assert!(output.join("api/posts/circuits.json").is_file());
        assert!(output.join("api/projects.json").is_file());
        assert!(output.join("api/profile.json").is_file());
        assert!(output.join("api/openapi.json").is_file());
        assert!(output.join(".well-known/agent.json").is_file());
        assert!(output.join(".well-known/security.txt").is_file());
        assert!(
            output
                .join(".well-known/appspecific/com.tesla.3p.public-key.pem")
                .is_file()
        );
        assert!(output.join("manifest.webmanifest").is_file());
        assert!(output.join("404.html").is_file());
        assert!(output.join("_headers").is_file());
        let headers = fs::read_to_string(output.join("_headers")).expect("headers exist");
        assert!(headers.contains("Content-Security-Policy:"));
        assert!(headers.contains("Content-Language: en-US"));
        assert!(headers.contains("Strict-Transport-Security:"));
        let redirects = fs::read_to_string(output.join("_redirects")).unwrap();
        assert!(redirects.contains("/projects/ /experiments/ 301"));
        assert!(redirects.contains("/experiments/fractal-study/ /experiments/ 302"));
        assert!(redirects.contains("/experiments/browser-model/ /chat/ 302"));
        assert!(!redirects.contains("/v/") && !redirects.contains("/designs"));
        for experiment in super::super::experiments::all() {
            assert!(!redirects.contains(&format!("/experiments/{} ", experiment.slug)));
            assert!(!redirects.contains(&format!("/experiments/{}/ ", experiment.slug)));
        }
        let not_found = fs::read_to_string(output.join("404.html")).unwrap();
        assert!(not_found.contains("Main navigation"));
        assert!(not_found.contains("Page not found"));
        assert!(output.join("static/css/site.css").is_file());
        assert!(output.join("static/img/apple-touch-icon.png").is_file());
        assert!(output.join("static/img/icon-192.png").is_file());
        assert!(output.join("static/img/icon-512.png").is_file());
        for name in ["card.png", "card.mp4", "icon-180.png", "icon-32.png"] {
            assert!(
                output.join("og").join(name).is_file(),
                "og/{name} must export"
            );
        }
        for page in [
            "index.html",
            "blog/index.html",
            "resume/index.html",
            "404.html",
        ] {
            let html = fs::read_to_string(output.join(page)).unwrap();
            assert_eq!(html.matches("property=\"og:image\"").count(), 1, "{page}");
            assert_eq!(html.matches("property=\"og:video\"").count(), 1, "{page}");
            assert!(
                html.contains("content=\"https://sharifhsn.dev/og/card.png\""),
                "{page}"
            );
            assert!(
                html.contains("<meta name=\"twitter:card\" content=\"summary_large_image\">"),
                "{page}"
            );
            assert!(!html.contains("profile.jpg\">"), "{page}");
        }

        let blog_index =
            fs::read_to_string(output.join("blog/index.html")).expect("blog index exists");
        assert!(!blog_index.contains("/v/6") && !blog_index.contains("/designs"));
        assert!(blog_index.contains(&format!(
            "Showing {} pieces.",
            posts.iter().filter(|post| !post.study_note).count()
        )));
        assert!(blog_index.contains("Study archive"));
        assert!(blog_index.contains("data-study-note=\"true\""));
        for post in &posts {
            assert!(
                output
                    .join("blog")
                    .join(&post.slug)
                    .join("index.html")
                    .is_file(),
                "missing exported article {}",
                post.slug
            );
            assert!(
                output
                    .join("api/posts")
                    .join(format!("{}.json", post.slug))
                    .is_file(),
                "missing exported article data {}",
                post.slug
            );
        }

        fs::remove_dir_all(output).expect("temporary export should be removed");
    }
}
