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
