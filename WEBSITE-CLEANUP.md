# Website cleanup

Source: [LLM UI Smells & How to Avoid Them](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb)
(`LLM_UI_SMELLS.md`, read 2026-12-07). Sharif asked on 2026-12-07 to clean up
every page of every site he owns with it.

The rule behind every item: a visual or verbal choice must orient the reader,
show state, or point to the next action. If it only shows that someone could
make it, remove it.

## Checklist

Run each page through every item. "Fix" is what to do when a page fails.

1. **Motivation.** Every animation, gradient, glow, blur, border and shadow
   shows state or hierarchy.
   Red flag: "it looked too plain without it"; parallax, ambient orbs,
   glassmorphism, animated gradient borders.
   Fix: remove it, or replace it with a flat colour or spacing.
2. **Eyebrows.** Monospace, uppercase or numbered labels appear only for real
   terminal output, code, serial numbers or data.
   Red flag: `01 // OVERVIEW`, `FIELD NOTE`, `// SYSTEM STATUS` above a heading.
   Fix: delete the label. The heading carries the section.
3. **Telemetry.** Badges and status pills appear only for non-default,
   changing or critical states, and animate only for in-flight work.
   Red flag: `LIVE`, `ACTIVE`, `SYNCED`, `VERIFIED`, pulsing dots on static
   things.
   Fix: remove the badge. Keep a badge only when it marks an exception.
4. **Leakage.** Copy is about the reader's task, not the stack, the build, the
   prompt or the server's internal state.
   Red flag: "processed client-side", "built with …", "no mocks", database
   field names as labels, a client brief repeated as a tagline.
   Fix: delete it, or say what it means for the reader. Colophons and
   technical write-ups where the stack *is* the subject are fine.
5. **Copy voice.** Plain nouns and verbs.
   Red flag: elevate, supercharge, unleash, streamline, empower, unlock,
   transform, seamless, intuitive, cutting-edge, "it's not just X — it's Y",
   stacked slogans, a hint that repeats its button, a disabled button
   labelled with an instruction.
   Fix: say literally what it does. Label buttons with the action.
6. **Containers.** Whitespace, rules and type scale structure the layout.
   Red flag: cards inside cards, pill "fingernail" tabs on cards, a dozen
   identical bordered cards on an `auto-fit` grid.
   Fix: flatten to lists separated by spacing or rules; make the primary
   content large and secondary details compact.
7. **Iconography.** No emoji in headings, navigation or controls. Icons come
   from one consistent set and each one adds meaning.
   Fix: remove decorative emoji and icons.
8. **Palette.** High-contrast neutrals and one deliberate accent. No unprompted
   indigo/violet (`#6366f1`, `#8b5cf6`), 135° gradients or aurora blobs.
   Fix: flat neutral background, a single accent, solid fills.
9. **"Tasteful AI" trap.** Do not over-correct into cream paper, editorial
   serif plus JetBrains Mono, terracotta/sage accents and decorative `//`.
   Fix: match the design language to the medium and subject of the site.

## How this cleanup is applied

- Copy, markup and CSS change; facts, data, measurements and article
  arguments do not. Article bodies are Sharif's writing: only UI chrome and
  generated labels around them are edited.
- Design-system changes that would restyle a whole site (item 9 in
  particular) are listed for Sharif's decision, not made unilaterally.
- Each site's changes are local commits on a `website-cleanup` branch.
  Nothing is pushed or deployed without Sharif's explicit OK for that site.

## Site inventory

Checked 2026-12-07. "Confirmed" means a live HTTP 200 on the host plus a
deploy record or config on disk naming that host and project. "Inferred"
means the source or ownership was deduced from notes, not a config.

| Site | Host | Source | Deploy method | Status |
| --- | --- | --- | --- | --- |
| Portfolio | sharifhsn.dev, www.sharifhsn.dev | `sites/portfolia` (git, github.com/sharifhsn/portfolia) | GitHub Actions → `wrangler pages deploy`, Pages project `portfolia` | Confirmed |
| Rust Rewrite Index | riir.sharifhsn.dev | `sites/rust-rewrite-index` (no git; `dist/`) | Cloudflare Pages direct upload | Host confirmed; project name inferred |
| Software Map | software-map.pages.dev | `sites/software-map` (no git; `dist/`) | Cloudflare Pages project `software-map` | Confirmed (README) |
| Goose documentation | goose-doc-preview.pages.dev | `sites/goose-doc-preview-20261101` (no git) | Pages direct upload, `deployment.json` | Confirmed |
| Cargo build architecture | cargo-build-architecture.pages.dev | `research/cargo-build-performance-20261107/article` | Pages direct upload | Confirmed (rollout receipt) |
| Congress guide | congress-in-context-2026.pages.dev | `projects/congress-guide-2026` | Pages direct upload | Confirmed (rollout receipt) |
| ASIC guide | asic-cqb.pages.dev | `projects/asic/site` | Pages direct upload | Confirmed (rollout receipt) |
| Five Corners demo | five-corners-synthetic-demo.pages.dev | `research/five-corners-20261105/real-map-v2` | Pages direct upload | Confirmed (rollout receipt) |
| Wedeo | wedeo.sharifhsn.dev | `research/wedeo-planar-20261125/deploy` | Pages direct upload | Confirmed (rollout receipt) |
| Four Mana (Liesa) | four-mana.pages.dev | not found | Pages | Live; source unavailable |
| Lancha Construction | lancha-construction.pages.dev | not found | Pages | Live; client site, source unavailable |
| Maire Kennedy preview | maire-kennedy-independent-preview.pages.dev | not found on disk | Pages, `noindex` | Live; an artist's site, not Sharif's |
| Brandspace | temporary Quick Tunnel (down) | `sites/brandspace-20261031-01a19327` | local server only | Not a public site |
| Compact Wild linker atlas | none found | `sites/compact-wild-linker-atlas` | none found | Not deployed (inferred) |

Deploy receipts and crawler files for the Pages projects are in
`sites/cloudflare-pages-discovery/`.

## Results — 2026-12-07

Every change is a local commit on `website-cleanup`. Nothing was pushed or
deployed. Except for Portfolio, the sites below are not git repositories. Their
history is kept in `sites/website-cleanup-repos/<name>.git`, with the work
tree set to the source directory, and each working tree is checked out at its
**baseline** commit. To apply a cleanup after review:
`git --git-dir=sites/website-cleanup-repos/<name>.git checkout website-cleanup`.

| Site | Baseline → cleanup | Main changes | Checks |
| --- | --- | --- | --- |
| Portfolio | `f41b28d` → `253985d` (worktree `sites/portfolia-cleanup`) | Eyebrows and kickers removed; tinted chips and green "live" dot gone; project, experiment, writeup and demo cards flattened into lists separated by rules; shadows and hover lift removed; home and experiments copy made plainer; Projects promo callout replaced by a sentence | Templates compile. 20/25 Rust tests pass; the 5 failures need the Typst CLI, which is not installed. Frontend tests: 3/6 pass; the 3 Hornet tests need a Hornet WASM build that is not in this checkout. Pages rendered and screenshotted locally |
| Rust Rewrite Index | `1152c7e` → `8f5d2d7` | One leaked process line on 167 project pages | `build.py` + `verify.py` pass (scratch build) |
| Software Map | `9475115` → `3b4d270` | Atlas panel eyebrows, mono uppercase headings, nested trail cards, redundant copy | `atlas-verify.py`, `index-tree.mjs`, `verify.py`, `browser.cjs` pass |
| Goose docs | `20ae76f` → `6e1dc12` | Landing copy ("real package", generator line), tutorial banner | Tag, link, sitemap, inline-type and required-path checks pass |
| Cargo article | `673dd27` → `452c416` | Kicker, `01`–`08` section labels, `FIG.` labels, mono contents numbers | Markdown fidelity passes; the release guard flags `/index.html` as intentionally changed |
| Congress guide | `9ff47dd` → `031473c` | Slogan hero, `01 / EXPLORE` labels, dot and pill, avatar initials, repeated empty-state copy | Rendered race counts match the baseline |
| ASIC guide | `9fcaf4a` → `1aad863` | `field notes 001`, numbered labels, slogan headings replaced with section names | Interactive demos pass; edited in `dist/` because there is no generator |
| Five Corners | `471f35e` → `ef34811` | Mono header and pill, slogan heading, `01`–`04` labels, process line in footer | `prepare-current-release.py` and aerial checks pass |
| Wedeo | `aa1947b` → `6c17aba` | "100% client-side … WebAssembly" leakage, persistent "wasm ready" pill and "clean" badge, stack-named headings | `prepare-release.py` PREPARED (3 changed paths); the decoder runs in a headless browser |

Not changed: Four Mana and Lancha Construction (source unavailable), the Maire
Kennedy preview (an artist's site, not Sharif's), Brandspace and the Compact
Wild linker atlas (not public). The uncommitted Dec 5 homepage redesign in
`sites/portfolia` was left untouched. It has its own smells, such as the
`FIELD NOTE` tag, for whoever owns it.

### Browser used for rendered checks

Google Chrome 158 is installed at `/home/lain/.local/opt/google-chrome/google-chrome`,
which is not on PATH. The first pass missed it. Portfolio, Congress and ASIC
were rendered in Playwright's bundled Chromium; Five Corners and Wedeo in
Firefox. Rust Rewrite Index and Software Map were also first rendered in
Playwright Chromium. Both were then re-rendered in Chrome (scratch cleanup
builds: 1712 RIIR pages, the new sentence on 167; Software Map `dist/` with
the four changed assets) and look correct at desktop and phone width. The
remaining sites still need a Chrome pass before release.

### For Sharif to decide

- **Item 9 site-wide:** Portfolio, the Cargo article, Congress, ASIC, and
  Software Map's Connections pages all use cream paper with an editorial
  serif. Changing that restyles each site.
- **ASIC facts:** `dist/` still says 6 × 4 tiles. An undeployed correction
  for the 8 × 4 organizer update is in
  `projects/asic/evidence/rule-correction-20261126/`.
- **Wedeo:** port the changes to `codec/web` before any release built from the
  repo. The `app.js` cache key changes to `cleanup-20261207`.
