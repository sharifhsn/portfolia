# Desktop front page + interactive résumé: status

Read this first if you're picking up the work (Claude or Codex).

## Task

Make sharifhsn.dev a desktop that acts as the sitemap for every public subdomain. Make the résumé interactive: it still reads and prints as the plain list, and each line opens visuals of that work. The brief is Sharif's, Dec 9, relayed by the Lain Coordinator.

## State (2026-12-09)

- **Phase 1, design note: done.** See `NOTE.md`, which has concepts A, B, C and the résumé view D. It's registered in the vault (`obsidian://open?vault=Lain&file=Reports/desktop/NOTE.md`). **We're waiting on Sharif to pick A, B or C** and to answer the other two questions in the note.
- **Phase 2, first slice: not started.** Nothing in `templates/`, `src/` or `static/` has changed on this branch yet.

## Where things are

- Branch `desktop-front`, worktree `~/lain/sites/portfolia-desktop`, cut from `main` at f41b28d.
- The Websites session owns this repo and the site pet. Ask it before editing `templates/home.html`, `templates/site.html` or the pet, and give it the branch to merge. On Dec 9 it had uncommitted front-page work on `pages-site-directory` (`templates/home.html`, `static/css/home.css`, `static/js/home.js`). Rebase onto that if it lands first.
- Mock sources: `mocks/gen.py` writes SVGs (`python3 -I mocks/gen.py mocks/svg`). `<photo src=…>` lines are film assets.
- Stills renderer: `stills/`, a small FFrames 1.4.4 crate. All renders go through FFrames, by Sharif's rule. Build:
  `cd stills && CARGO_BUILD_BUILD_DIR=$PWD/target/build FFMPEG_BINARIES_CACHE=$HOME/lain/projects/softmap/tools/bomain/shorts/target/ffmpeg-cache ~/.local/bin/cargo build --release`
  Render: `FILM=~/.local/state/lain-career/openai-hiring-20261125/direct-film/assets stills/target/release/desktop-stills mocks/svg frame 0f 1f 2f 3f -o png`
  The rendered frames are copied to `stills/concept-{a,b,c,d}.png`.
- Film assets and data: `~/.local/state/lain-career/openai-hiring-20261125/direct-film/`. `film/resume-data.js` maps résumé chapters to plates, and `film/work-data.js` holds the data behind them. Reuse the assets and data, not the narration.
- Résumé source: `content/resume-current.md`. PDF: `static/resume/sharif-haason.pdf`.

## Rules that apply

- Read `~/lain/host/LLM-UI-SMELLS.md` before any UI work. Copy is plain labels; state is shown visually.
- Deploy with `deploy-site sharifhsn.dev` (`--dry-run` first), then check the live page. Deploys are pre-approved. Other pushes need Sharif's yes.
- 3D objects come from the Bomain session's Sculta GLBs, rendered to sprites with FFrames. The page never draws 3D itself.
- Commit locally as you go.

## Next steps once Sharif picks

1. `/resume`: render `resume-current.md` as the sheet. Add a dot per line with visuals and the pane (D), and a print stylesheet that hides the pane.
2. `/`: the chosen desktop, with the plain link list as the phone and no-JS layout. Build the item list from the `deploy-site list` public entries.
3. Hand the branch to the Websites session to merge, then deploy.
