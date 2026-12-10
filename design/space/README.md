# The Space

The home page is one night scene: a black sea with a lit structure per project. A visitor can fly to any structure and open its site.

- **Concepts:** Nano Banana 3 stills in `concepts/`, made with `agy-image`; the prompts are in `concepts/agy-image.jsonl`. The build follows `archipelago.jpg`. `concepts-v1/` holds the earlier tile design that Sharif rejected.
- **References:** `MOODBOARD.md` and `refs/` hold ten WebGL and WebGPU sites. The page takes five ideas from them: clicking a label flies to it, the scene is dark with only the glowing parts lit, bloom picks up only those parts, it opens on the whole map, and the view leans with the cursor.
- **Scene (Rust):** `wasm/space` places, builds and animates every structure from boxes. It runs the camera, flights, picking and label positions. Built to `static/space/space.wasm` by `scripts/build-space-wasm.sh`; CI runs the same script.
  - Wide screens get an arc of structures.
  - Tall screens get two columns receding into the sea, seen from higher up.
  - A structure that stands between the camera and the focused one sinks into the water.
- **Drawing (WebGPU):** `static/js/space.js` forwards input and uploads the buffers that the wasm writes. `static/space/scene.wgsl` holds the passes:
  - the sea and sky, with the reflection at half size streaked by the waves
  - the boxes, as plated metal, glow, or app windows
  - height fog, with each light's glow integrated along the view ray in closed form
  - bloom
  - AgX, lens fringe, vignette and grain
- **Still (FFrames):** `tools/space-still` runs the same scene natively and draws its faces as SVG, which FFrames renders. `scripts/build-space-stills.sh` writes `static/space/still-{wide,tall}.webp`. The page shows the still on first paint. Without WebGPU the still stays, with each label a link placed by the wasm. Without JavaScript, the folders are plain links.
- **Input:**
  - Hover lights a structure and shows its line.
  - A click or tap flies to a structure; on a focused one it opens the site.
  - Drag orbits the camera.
  - Wheel and arrow keys step between projects.
  - Escape, or a click on the water, returns to the overview.
  - The URL hash names the focused project.
- **Checks:** `node --test scripts/frontend.test.mjs` exercises the built wasm. `scripts/shoot.sh -o OUT index resume`, then `scripts/check-desk.py OUT`, drives the real page on SwiftShader WebGPU, and also checks it without WebGPU.
