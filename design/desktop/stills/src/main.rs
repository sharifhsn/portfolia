//! `desktop-stills DIR [fframes args]`: each `*.svg` in DIR (sorted by name) is one frame, 1600 x 1000.
//! `frame N -o OUT` writes frame N as a PNG.
//!
//! An SVG file is the inside of the frame's `<svg>`. A photo is `<photo src="PATH" .../>`, with PATH under
//! `$FILM` (the application film's `assets/`). It becomes an `<image>` that FFrames' media provider resolves by name.

use std::collections::HashMap;
use std::process::ExitCode;

use fframes::media::ImageData;
use fframes::{AudioMap, Color, DynamicMediaProvider, Duration, FFramesContext, Frame, RenderOptions, Svgr, Video};

#[derive(Debug)]
struct Stills {
    svgs: Vec<String>,
}

impl Video for Stills {
    const FPS: usize = 1;
    const WIDTH: usize = 1600;
    const HEIGHT: usize = 1000;
    const BACKGROUND_COLOR: Color = Color::WHITE;

    fn duration(&self) -> Duration<'_> {
        Duration::Frames(self.svgs.len())
    }

    fn audio(&self) -> AudioMap<'_> {
        AudioMap::none()
    }

    fn render_frame<'a>(&'a self, frame: Frame, _ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        Svgr::from(self.svgs[frame.index.min(self.svgs.len() - 1)].as_str())
    }
}

/// Every `src="..."` of a `<photo>` in `svg`.
fn photo_srcs(svg: &str) -> Vec<String> {
    svg.match_indices("<photo src=\"")
        .filter_map(|(i, m)| {
            let rest = &svg[i + m.len()..];
            rest.find('"').map(|end| rest[..end].to_owned())
        })
        .collect()
}

fn main() -> ExitCode {
    let mut args: Vec<String> = std::env::args().collect();
    if args.len() < 2 {
        eprintln!("usage: desktop-stills DIR [frame N -o OUT | strip ...]");
        return ExitCode::FAILURE;
    }
    let dir = args.remove(1);
    let film = std::path::PathBuf::from(std::env::var("FILM").unwrap_or_default());
    let mut paths: Vec<_> = match std::fs::read_dir(&dir) {
        Ok(rd) => rd
            .filter_map(Result::ok)
            .map(|e| e.path())
            .filter(|p| p.extension().is_some_and(|x| x == "svg"))
            .collect(),
        Err(e) => {
            eprintln!("{dir}: {e}");
            return ExitCode::FAILURE;
        }
    };
    paths.sort();
    let mut svgs = Vec::new();
    let mut images: HashMap<String, ImageData<'static>> = HashMap::new();
    for p in &paths {
        let body = match std::fs::read_to_string(p) {
            Ok(s) => s,
            Err(e) => {
                eprintln!("{}: {e}", p.display());
                return ExitCode::FAILURE;
            }
        };
        for src in photo_srcs(&body) {
            if images.contains_key(&src) {
                continue;
            }
            let bytes: &'static [u8] = match std::fs::read(film.join(&src)) {
                Ok(b) => Box::leak(b.into_boxed_slice()),
                Err(e) => {
                    eprintln!("{src}: {e}");
                    return ExitCode::FAILURE;
                }
            };
            match ImageData::new_from_bytes(&src, bytes) {
                Ok(img) => {
                    images.insert(src, img);
                }
                Err(e) => {
                    eprintln!("{src}: {e:?}");
                    return ExitCode::FAILURE;
                }
            }
        }
        let body = body.replace("<photo src=", "<image href=");
        svgs.push(format!(
            "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"1600\" height=\"1000\" viewBox=\"0 0 1600 1000\">{body}</svg>"
        ));
    }
    if svgs.is_empty() {
        eprintln!("{dir}: no svg files");
        return ExitCode::FAILURE;
    }
    let mut media = DynamicMediaProvider::default();
    for (name, img) in images {
        media = media.with_image(name, img);
    }
    let video = Stills { svgs };
    let cli = <fframes::cli::Cli as clap::Parser>::parse_from(args);
    let options = RenderOptions {
        load_system_fonts: true,
        media: Some(&media),
        ..RenderOptions::default()
    };
    fframes::cli::new(&video, options).args(cli).run()
}
