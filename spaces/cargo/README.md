# Cargo space — cargo.sharifhsn.dev

The "Making Cargo faster" space. It is a standalone static page served by the
Cloudflare Pages project `cargo-build-architecture` (custom domain
`cargo.sharifhsn.dev`), separate from the Axum site in this repository.

## What is in it

- **Reel** — the Cargo chapter of Sharif's application film ("What does Cargo
  keep?", `cargo-storage` in the film's `project-plates.js` / `research.js`),
  redrawn as a dark canvas animation in three scenes: evict old
  configurations, keep compact artifacts, which cost matters. It pauses on
  request, stops drawing off-screen, and shows the final frame of each scene
  without motion under `prefers-reduced-motion`.
- **Part one: Essay** — the published "Making Cargo faster" article (Nov 8,
  2026), whose source is
  `research/cargo-build-performance-20261107/article` (D2 diagrams, sources).
  `build.py` lifts its `<main>` and contents list verbatim; the dark theme
  inverts the D2 diagrams with a CSS filter.
- **Part two: Field notes** — "What Cargo keeps", from
  `TARGET-SIZE.md` on `sharifhsn/rust@codex/target-size-research`
  (Oct 4, 2026), the source the film cites.

## Build

```sh
python3 build.py [path/to/article/dist]
```

The default source path is the research article's `dist/`. Output goes to
`dist/`, along with the current deployment's public companions (`article.md`,
`llms.txt`, `robots.txt`, `sitemap.xml`, the verification key), repointed at
`https://cargo.sharifhsn.dev`, plus `_headers`, a dark `404.html` and `og/`
(the link-preview card, loop and touch icon that `shell.html` and `404.html`
name in their Open Graph and Twitter tags).

## Deploy

Not deployed. With Sharif's OK, upload `dist/` to the existing Pages project,
for example `npx wrangler@4 pages deploy dist --project-name cargo-build-architecture`.
