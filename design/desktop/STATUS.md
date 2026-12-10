# Desktop front page + interactive résumé: status

Read this first if you're picking up the work (Claude or Codex).

## Task

Make sharifhsn.dev a desktop that acts as the sitemap for every public subdomain. Make the résumé interactive: it still reads and prints as the plain list, and each line opens visuals of that work. The brief is Sharif's, Dec 9, relayed by the Lain Coordinator.

## State (2026-12-09, evening)

- **Phase 1, design note: done.** `NOTE.md`, in the vault at `obsidian://open?vault=Lain&file=Reports/desktop/NOTE.md`.
- **Sharif's picks** (via the Coordinator):
  - A (Folders) is the default.
  - B (the world map as Desk) is a toggle, remembered per visitor.
  - The Résumé item opens C/D, the interactive résumé.
  - Add an Open Source section with placeholders. He writes the lines.
  - Film plates may go public as rough first versions, without the letter, the narration or any mention of OpenAI.
- **Phase 2, first slice: built on this branch.** `/` is the desktop and `/resume/` is the interactive résumé. See the DESIGN.md section "Home page desktop and interactive résumé" for how it works and how to iterate.
- **Tests:**
  - Rust tests: all pass except the 5 that need Typst, which isn't installed on Aster. CI installs it.
  - `node --test scripts/frontend.test.mjs`: the new desk and résumé tests pass. The 3 Hornet tests need the prepared WASM (`just hornet-wasm`).
  - `scripts/check-desk.py` passes.
- **Next:**
  - Hand the branch to the Websites session; it merges to main and deploys sharifhsn.dev.
  - Check live.
  - Later: FFrames stills of each site for the folder window, Sculta GLB sprites for the Desk view, better plates for El Mashta and HFT (they have none yet).

## Full-viewport desk (Dec 9, site feedback #59)

- Branch `desk-space`, worktree `~/lain/sites/portfolia-space`: `/` is now the whole-window desk (menu bar, folders or world, documents, dock); Writing and Experiments open list windows instead of sections under the desk. Phones get a launcher. Not pushed or merged; the Websites session lands it.

## Where things are

- Branch `desktop-front`, worktree `~/lain/sites/portfolia-desktop`, rebased onto `origin/main` at bb1b872 (the live front page). Local `main` is behind `origin/main`, so always branch from and rebase onto `origin/main`.
- The Websites session (local_ce6ab95a) owns this repo, the site pet (`static/site-pet/`), `feedback-worker/`, and the deploys of sharifhsn.dev, cargo and wedeo. Every template loads the pet with `<script src="/static/site-pet/site-pet.js?v=2" ... defer>`. Keep that tag in any new home or résumé template. sharifhsn.dev deploys what CI built from `origin/main`. **Tell the Websites session before anything lands on main; it runs the deploy.**
- The uncommitted `home.html`/`site.html`/`home.css`/`home.js` in `~/lain/sites/portfolia` (`pages-site-directory`) date from Dec 5. Nobody owns them and they were never deployed. Leave them alone and don't build on them.
- Mock sources: `mocks/gen.py` writes SVGs (`python3 -I mocks/gen.py mocks/svg`). `<photo src=…>` lines are film assets.
- Stills renderer: `stills/`, a small FFrames 1.4.4 crate. All renders go through FFrames, by Sharif's rule. Build:
  `cd stills && CARGO_BUILD_BUILD_DIR=$PWD/target/build FFMPEG_BINARIES_CACHE=$HOME/lain/projects/softmap/tools/bomain/shorts/target/ffmpeg-cache ~/.local/bin/cargo build --release`
  Render: `FILM=~/.local/state/lain-career/openai-hiring-20261125/direct-film/assets stills/target/release/desktop-stills mocks/svg frame 0f 1f 2f 3f -o png`
  The rendered frames are copied to `stills/concept-{a,b,c,d}.png`.
- Film assets and data: `~/.local/state/lain-career/openai-hiring-20261125/direct-film/`. `film/resume-data.js` maps résumé chapters to plates, and `film/work-data.js` holds the data behind them. Reuse the assets and data, not the narration.
- Résumé source: `content/resume-current.md`. PDF: `static/resume/sharif-haason.pdf`.

## Rules that apply

- Read `~/lain/host/LLM-UI-SMELLS.md` before any UI work. Copy is plain labels; state is shown visually.
- The Websites session deploys sharifhsn.dev from `origin/main`. Hand it the branch, and after the deploy check the live page. Pushes need Sharif's yes.
- 3D objects come from the Bomain session's Sculta GLBs, rendered to sprites with FFrames. The page never draws 3D itself.
- Commit locally as you go.

## Next steps once Sharif picks

1. `/resume`: render `resume-current.md` as the sheet. Add a dot per line with visuals and the pane (D), and a print stylesheet that hides the pane.
2. `/`: the chosen desktop, with the plain link list as the phone and no-JS layout. Build the item list from the `deploy-site list` public entries.
3. Tell the Websites session, which merges and deploys. Then check the live page.
