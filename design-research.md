# Design research for the sharifhsn.dev redesign

Goal from Sharif (relayed December 7, 2026): present information clearly while
being visually interesting. Theme: "3D models will take over the world and
we're all gonna live in a video game someday". The site should feel like a world
you explore, with each project's mascot as a character in it. Keep the dark,
hacker-style base, a placeholder for the new photo, and fast loading.

## Method

The source list comes from Sharif's Aster Article Library (`aster-library` MCP,
queried over `/run/aster-library-mcp.sock` because the MCP client connection timed
out). Ten semantic searches covered explorable explanations, scroll-driven
animation, browser 3D, CSS 3D transforms, game-like personal sites, animated
system diagrams and shader tutorials. I then downloaded the strongest pages and
read their markup, stylesheets and scripts. "Observed" below means seen in the
fetched source on December 7, 2026. Anything else is marked as inference.

## Techniques worth taking

| Technique | Where | What was observed | Use here |
| --- | --- | --- | --- |
| Live 3D scene behind the masthead | [acko.net](https://acko.net/) | The site bundle includes three.js with `CSS3DRenderer`/`CSS3DObject`, an `EffectComposer`, and `scroll`/`mousemove` listeners reading `window.scrollY`. The 3D drawing sits behind ordinary HTML text. | The world diorama is the page's set piece, but the text above and the list below stay ordinary HTML, so the content reads without the 3D. |
| Small perspective transitions on UI | [acko.net](https://acko.net/) stylesheet | Notifications enter with `perspective(800px) translateY(20px) rotateX(30deg) translateZ(-40px)` → `rotateX(0)` and an opacity transition. | Hover and focus lift a world plot towards the camera with a CSS 3D transform. No library needed. |
| Interactive diagrams loaded as isolated frames | [Animate Your Way to Glory](https://acko.net/blog/animate-your-way-to-glory/), [Curvature Beziers](https://acko.net/blog/curvature-beziers/) | Each MathBox diagram is its own `<iframe>` (`/files/animating/mb-1-ease.html`, `/files/bezbox/index.html#!/graph/...`). The article stays light text, and the heavy WebGL lives in each frame. | If a real 3D model (SoftMap's Bevy build, a three.js voxel fox) is ever added, load it in a frame or on demand, never in the critical path. |
| Plain video for system animations | [Animations for System Builders](https://brooker.co.za/blog/2026/10/23/animations.html) | Four `<video controls>` elements, no animation framework. | Motion does not need JavaScript. Pet loops here are two-frame sprites switched by a tiny timer. |
| Looping GIFs that restart on click | [Inspecting C's qsort Through Animation](https://nullprogram.com/blog/2016/09/05/) | A grid of `<img class="resetable">` GIFs, one per libc. Each restarts when clicked. | Each pet loops its own small job, and the whole cast reads as a grid of tiny simulations. |
| Pixel art as explanation | [Pixel-Art Physics](https://www.mattkeeter.com/projects/pixelsim/) | Inline GIF/PNG pixel art (`fly.gif`, `nodes.png`) carries the explanation alongside prose. | Pixel mascots are crisp `shape-rendering: crispEdges` SVG, scaled by whole pixels. |
| Live 3D viewer and comparison slider inside an article | [Real-Time Lighting with Gaussian Splats](https://andrewkchan.dev/posts/lit-splat.html) | Distill template, an `<iframe>` running the splat viewer, and the `dics` before/after image slider. | Precedent for a "step into the world" control: the world is interactive, but optional. |
| Margin notes positioned against the text they annotate | [Concurrent Operation Diagram Generator](https://transactional.blog/blog/2022-dbdiag-ophistory) | `aside-positioning.js` measures each `.aside` and its reference and sets `top` so notes never overlap. It also loads Pyodide to run Python in the page. | The world shows a signpost with the hovered site's details, and the readable list below carries the same facts for everyone. |
| Code you can run on the page | [A Gentle Introduction to Machine Fundamentals](https://marijnhaverbeke.nl/turtle/) | A `<canvas>` plus a CodeMirror console driving a turtle. | Not used now; a possible later "console" easter egg for the hacker look. |
| A game built from first principles, written up | [Let's write a video game from scratch like it's 1987](https://gaultier.github.io/blog/write_a_video_game_from_scratch_like_1987.html) | Long-form article with inline code and screenshots of each build stage. | Tone: the world is made by an engineer, and the sprites show their pixels. |
| Recurring character as narrator | [fasterthanli.me](https://fasterthanli.me/) (Cool Bear) | A recurring mascot comments in the prose. (From earlier review, not re-fetched today.) | The mascots are characters with a job, not decoration: each sits on its project's plot doing that project's work. |

## Decisions for the build

1. **One CSS 3D world, no 3D library.** An isometric diorama made from CSS
   transforms (`perspective`, `rotateX`, `rotateZ`, `transform-style:
   preserve-3d`) costs no download. Each project is a raised plot. The pixel pet
   stands upright on it as a camera-facing sprite, like the billboard sprites in
   early 3D games. three.js would add about 600 KB minified (inferred from
   acko.net's bundle size, 584 KB with three.js inside) for little gain at this size.
2. **The world is an index, not the only way in.** Every plot is a real link
   with a text label for screen readers. The same nine sites follow as a
   readable list with name, summary and host. Phones show a smaller world and
   rely on the list.
3. **Motion is optional.** The world tilts a little as it scrolls into view
   (CSS `animation-timeline: view()`, only where supported), and pets loop
   two frames. `prefers-reduced-motion` stops all of it.
4. **Dark hacker base.** A near-black page, monospace for labels and hosts, a
   green terminal accent, a blinking cursor. Prose stays in a readable sans at
   about 65 characters wide.
5. **Photo placeholder** styled as a game's player card until Sharif sends the
   new photo. The old photo is not reused.

## Open questions for Sharif

- The original cargo fox file. The fox in the mockups is a stand-in.
- What "don't mention my…" referred to, before the copy is final.
- Whether he wants a real 3D model later (the SoftMap Bevy build or a voxel fox),
  loaded on demand in a frame as acko.net does.
