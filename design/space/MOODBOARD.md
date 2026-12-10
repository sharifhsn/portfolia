# Space 2 moodboard: 3D scenes you fly through

Reference for rebuilding sharifhsn.dev as a sci-fi 3D scene where each project is a place you fly to.
Stills: `refs/NAME.jpg`, 1920×1080, captured 2026-12-10 in headless Chrome on SwiftShader (CPU), 10–40 s after load.
CPU rendering is slow, so several stills show the intro or "start" state rather than the full scene.
Skipped: activetheory.net (redirects to /unsupported on this renderer), unseen.co and jesse-zhou.com (stuck behind their Enter/Start gate after a retry), brice-deguigne.com (no response).

## Sites

**1. NASA Eyes on the Solar System**: https://eyes.nasa.gov/apps/solar-system/ (`nasa-eyes.jpg`)
- The navigation model to copy: every body is a letterspaced caps label pinned to its 3D position. Click a label or search, and the camera flies there with eased, log-distance zoom. Each place has its own URL hash.
- Orbit paths are 1 px hairlines tinted per body on a black starfield. They read as a map without any panels.
- Thin chrome at the screen edges (time scrubber, round icon stack) keeps the centre clear for the scene.

**2. Bruno Simon (2025, WebGPU/TSL)**: https://bruno-simon.com (`bruno-simon.jpg`)
- The start button is in the world: a bloomed white ring on the floor that fills as the page loads, then becomes the spawn pad.
- An infinite floor grid of small emissive crosses, with faint major lines, on a violet-to-rust gradient fog. It gives scale and speed cues for nearly no cost.
- Projects are physical areas you drive to. Navigation is movement, not menus.

**3. igloo.inc (Awwwards SOTY)**: https://www.igloo.inc (`igloo.jpg`)
- The geometry is drawn as glowing edge lines, with one hot emissive cap that bloom spreads into the haze. Small numerals sit on the vertices like HUD readouts.
- Scroll drives a spline camera that falls into and through the structure. Each section is a separate frozen block along the path.
- Pale volumetric fog with a slight vignette. A high bloom threshold means only the emissive cap glows.

**4. Messenger by abeto**: https://messenger.abeto.co (`messenger.jpg`)
- The whole world is a tiny planet floating in a flat-colour void with drifting debris. You understand the full map at a glance, then dive in.
- Toon shading with ink outlines keeps it light enough to run well on phones.

**5. Henry Heffernan**: https://henryheffernan.com (`henry-heffernan.jpg`)
- A lone desk in a soft grey cyclorama. Clicking zooms the camera into the CRT, where a live interactive OS (an HTML iframe placed in 3D) is the content.
- A one-line monospace prompt ("Click anywhere to begin _") is the only UI.

**6. three.js WebGPU galaxy (TSL)**: https://threejs.org/examples/webgpu_tsl_galaxy.html (`threejs-webgpu-galaxy.jpg`)
- A spiral particle field coloured from a warm core (#ffa575) to a violet rim (#311599) with additive blending. Ready-made backdrop and "home" object.
- Particle position and colour are computed on the GPU in TSL, so one codebase runs on WebGPU and falls back to WebGL2.

**7. Oryzo (Lusion)**: https://oryzo.ai (`oryzo.jpg`)
- Strong depth of field and film grain on the hero object, with CAD-style dashed outlines and dimension handles drawn on top of the 3D model. A good sci-fi "scan" overlay for an object you have arrived at.
- Top-down orthographic-looking camera that tilts into perspective on scroll.

**8. Lusion**: https://lusion.co (`lusion.jpg`)
- Physics-packed objects in contrasting materials (gloss, matte foam, clearcoat) that scatter away from the cursor. The scene sits in a rounded card inside the page.
- Dark studio backdrop with one key light. The gloss highlights do all the work.

**9. Dogstudio**: https://dogstudio.co (`dogstudio.jpg`)
- An iridescent model lit by slowly moving coloured gradient lights (blue, teal, magenta) in dark haze. Damped cursor parallax tilts the model.
- Thin red diagonal hairlines cross the scene as compositional accents.

**10. David Heckhoff**: https://david-hckh.com (`david-heckhoff.jpg`)
- An isometric clay diorama with baked AO. Scrolling moves the camera across the room, and the projects show up on the in-scene monitors.
- The nav stays a small DOM pill. A contrast case: cosy rather than sci-fi, but very clear.

## Moves to take (ranked)

1. **Click-a-label-to-fly (NASA Eyes):** DOM labels pinned to 3D positions, eased fly-to with log-distance zoom, a URL hash per project, and search that jumps to a place.
2. **Emissive edges on dark fog + high-threshold bloom (igloo, Bruno):** model the places as edge lines with one hot emissive part each. Set the bloom threshold so only emissives glow.
3. **Content on the object (Henry Heffernan):** when you arrive, the project's live page or demo appears on a panel or screen inside the scene, not in a modal.
4. **Scroll spline as the guided tour (igloo):** scroll moves the camera along a CatmullRom spline through every place in order. Free flight and label clicks branch off it.
5. **Arrival focus: DOF + grain + scan overlay (Oryzo):** on arrival, rack focus onto the object, add light film grain, and draw dashed CAD outlines with small numerals.
6. **GPU particle galaxy as the home view (three.js TSL):** a warm core fading to a violet rim, with projects orbiting it. One TSL codebase covers WebGPU and WebGL2.
7. **Whole map at a glance (Messenger):** open on a pulled-back view of the whole system floating in the void, then dive in. Visitors learn the layout before they fly.
8. **Damped cursor orbit/parallax (Dogstudio, Lusion):** small, eased camera tilt toward the cursor, with slow coloured gradient lights moving across iridescent materials.

## Phone notes

Not captured here (desktop viewport only). From what these sites are known to do on phones:
- Messenger works on phones because of toon shading, low-poly geometry, tap-to-walk and a small world.
- NASA Eyes keeps the same label-tap-to-fly model, with pinch to zoom and the side panel collapsed into a bottom sheet.
- Bruno Simon adds an on-screen touch joystick and lowers resolution and effects.
- Lusion and David Heckhoff keep the scene but cut object count and pixel ratio, with scroll still driving the camera.
- Takeaway: keep tap-label-to-fly as the main input on phones, and cap the pixel ratio at 1.5–2. Replace bloom and DOF with baked glow sprites when there is no WebGPU.
