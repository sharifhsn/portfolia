# The Space

The home page draws every project as a small machine on its own tile, in WebGPU (`static/js/space.js`).

- **Concepts:** Nano Banana 3 stills in `concepts/`, made with `agy-image`; the prompts are in `concepts/agy-image.jsonl`. The city (`space-city.jpg`) was the starting point. Sharif then asked for much less: more space, lower density, one shape per project.
- **Parts:** Sculta sources in `parts/`, built to `static/space/*.glb` with Bomain's builder (`projects/softmap/tools/bomain/sculta`):

  ```bash
  ~/lain/projects/softmap/tools/bomain/sculta/target/release/bomain-sculta --root . --parts design/space/parts --out static/space --cache ~/.cache/space-sculta
  ```

  `cube.glb` and `alu.glb` are copied from Bomain's `assets/bomain`.
- **Renderer:** Bomain's (`web/machine3d.html`), cut down to the instanced-parts pass: GGX with key, fill and rim lights, a shadow map, AgX and 4x MSAA. Tints with alpha ≥ 2 are emissive.
- **Scene:** `MACHINES` in `space.js`, one function per project key. `scene()`, `layout()` and `camera()` are pure, so tests and a still renderer can use them.
- **Fallback:** without WebGPU the page keeps the folder grid. Without JS, plain links.
- **Check:** `scripts/shoot.sh -o OUT index resume`, then `scripts/check-desk.py OUT`. It runs WebGPU on SwiftShader.
- **Next:** an FFrames still of the same scene, for the no-WebGPU fallback and the link preview.
