//! Versioned URLs for files under `static/`.
//!
//! Cloudflare caches scripts and stylesheets at its edge for hours, and a
//! deploy does not purge them. Templates link assets through `url`, which adds
//! a hash of the file's contents, so a changed file gets a new URL and an
//! unchanged one keeps its cache.

use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};

const STATIC_DIR: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/static/");

/// `url("css/site.css")` is `/static/css/site.css?v=<16 hex digits>`.
/// A file that can't be read gets no version.
pub fn url(path: &str) -> String {
    static CACHE: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();
    let cache = CACHE.get_or_init(Default::default);
    let mut cache = cache.lock().unwrap_or_else(|e| e.into_inner());
    cache
        .entry(path.to_owned())
        .or_insert_with(|| match std::fs::read(format!("{STATIC_DIR}{path}")) {
            Ok(bytes) => format!("/static/{path}?v={:016x}", fnv1a(&bytes)),
            Err(_) => format!("/static/{path}"),
        })
        .clone()
}

/// FNV-1a, 64-bit: stable across builds and toolchains, unlike `DefaultHasher`.
fn fnv1a(bytes: &[u8]) -> u64 {
    bytes.iter().fold(0xcbf2_9ce4_8422_2325, |h, &b| (h ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3))
}

#[cfg(test)]
mod tests {
    #[test]
    fn versions_follow_content() {
        let a = super::url("css/site.css");
        assert!(a.starts_with("/static/css/site.css?v="), "{a}");
        assert_eq!(a.len(), "/static/css/site.css?v=".len() + 16);
        assert_eq!(super::url("missing/nothing.css"), "/static/missing/nothing.css");
        assert_ne!(super::fnv1a(b"a"), super::fnv1a(b"b"));
    }
}
