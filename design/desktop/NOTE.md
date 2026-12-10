# sharifhsn.dev as a desktop: design note

Three ways to make the front page a desktop, and one way to make the résumé interactive. Pick a desktop (A, B or C); the résumé view works with any of them.

Mock stills were drawn as SVG and rendered with FFrames (`design/desktop/stills`). Colours, glyphs and the Wedeo window contents are placeholders.

## What every concept does

- **Sitemap.** One item per public site: Bomain, SoftMap, Imre, Cargo, Wedeo, Triage, RIIR, Rust GUI, abc. The top-level site adds three more: Résumé, Writing and Experiments. When `deploy-site` gains a public site, it gets an icon from the same list.
- **Hover** shows the URL in a small tooltip. **Click** opens the site's window (A), lifts the object (B) or opens the pane (C). A second click, or `Open ↗`, goes to the subdomain.
- **Without JS, on a phone or in a screen reader** it's an ordinary list of links in the same order, which is also the `sitemap.xml` order.
- Library, Workspace, the feedback Worker and the bench page are private or internal, so they're left out.

## A: Folders

![A: folders on a plain desktop](stills/concept-a.png)

A plain desktop with one folder per project and the top-level documents down the right edge. Opening a folder brings up a window with a live preview of the site (an iframe or a FFrames still) and `Open ↗`.

- Reads instantly as a desktop, and it's the cheapest to build and maintain.
- It's also the most generic look of the three and the closest to a template.

## B: Desk

![B: isometric desk](stills/concept-b.png)

An isometric desk in Bomain's look, with one object per project. On the live page the objects are the Bomain session's Sculta GLBs rendered with FFrames, one sprite per state (rest, lifted). The page swaps sprites on hover, so the browser never draws 3D. The résumé is a sheet lying on the desk.

- Ties the front page to the Bomain visuals on X and to the film's isometric office.
- Depends on the Sculta asset pipeline, so until it lands the objects are flat boxes like the mock.
- Small screens need a second layout (a stacked list of the same sprites).

## C: Résumé as the desktop

![C: the résumé is the desktop](stills/concept-c.png)

The résumé sheet sits in the middle of the page, with project icons and film stills in the margins. Each one is tied to its résumé line by a thin line.

- The front page and the résumé are one thing, and the résumé is the map.
- Projects with no résumé line (SoftMap, Triage, RIIR, Rust GUI, abc) have no tie, so they sit loose in the margin.
- A busy first screen.

## The interactive résumé

![D: résumé with one entry open](stills/concept-d.png)

- The sheet stays the plain list. The text comes from `content/resume-current.md`, so the PDF and print output don't change.
- A dot in the right margin marks each line that has visuals. Hover tints the line. Click opens the pane beside the sheet: one large view, its siblings underneath, and the arrow keys step through them.
- `Print` and `PDF` hide the pane and the dots.
- On a phone the pane opens below the line.

What each line opens (the plates come from the application film's assets, without its narration):

| Line | Opens |
| --- | --- |
| Monark Markets | Omnibus plates: model → rebalance → order book → match → submit |
| OurFirm.ai | SDNY rules page → PDF → record; the judge's page and practice files |
| El Mashta | CatVTON: bundled worker → volume launcher |
| Cloudnosys | AWS bucket and permission findings |
| Implied Willow Tree | The tree and the smile, from the capstone |
| Hornet Trading Contest | The live Hornet calculator at `/hornet` |
| NBA Defensive Impact | The notebook, and the substitution timeline from the film |
| Open source (new) | The film's later chapters: LDSC, Rust to .NET, Cargo storage, Typst Office, Wedeo, uv/ty fixes. Imre, Cargo and Wedeo also open their live sites. |

## Decisions for you

1. **Which desktop: A, B or C?** I recommend B, with A's list as the phone and no-JS layout. It matches the Bomain posts.
2. **Should the résumé get an Open Source section?** The film covers LDSC, rustc_codegen_clr, Cargo, Typst Office, Wedeo and uv/ty, and Imre and Feedback MCP are new since. The current résumé doesn't have that section. You'd write the lines; D shows only where they would go.
3. **Can the film's plates go on the public site?** I'd use the plates (Omnibus, SDNY, CatVTON, AWS, willow tree) and leave out the letter, the narration and any mention of OpenAI.

## First slice after you pick

1. The interactive résumé at `/resume`, with print and PDF output unchanged.
2. The chosen desktop at `/`, with the list fallback.
3. Deploy with `deploy-site sharifhsn.dev`, merged through the Websites session.

Branch `desktop-front` in `~/lain/sites/portfolia-desktop`. Status is in `design/desktop/STATUS.md`.
