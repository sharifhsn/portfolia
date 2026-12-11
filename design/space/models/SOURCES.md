# Homepage Space models

Imre and Wedeo use the Sculta models here (wrong-nebula/sculta 00e8244).
The GPU draws the extruded geometry in the ordinary and reflected scene passes.
The texture atlas carries the original logo faces, 48 Wedeo-decoded frames and
their waveform. The focus fallback movies are FFrames renders of these models.

To rebuild the runtime assets, export both .sculta files with the Sculta CLI
using `eval --scene --out NAME-world.obj NAME-world.sculta`. Put the OBJ files
and sample.mp4 in a build directory. Run `node decode.mjs PATH/TO/wedeo.wasm BUILD_DIR`,
then `python pack.py BUILD_DIR logos PATH/TO/static/space` (NumPy, Pillow, CairoSVG).
The binary starts with two little-endian (start, count) vertex ranges, followed by
interleaved position, UV, material and RGB tint as 32-bit floats.

## Artwork

- FFmpeg: [full-color FFmpeg mark](https://commons.wikimedia.org/wiki/File:FFmpeg_icon.svg).
- Python: [Python mark](https://github.com/devicons/devicon/blob/master/icons/python/python-original.svg).
- Ruff: [Astral’s bolt](https://github.com/astral-sh/ruff/blob/main/docs/assets/bolt.svg).
- ty: [Astral’s letter mark](https://github.com/astral-sh/ty/blob/main/docs/assets/logo-letter.svg).
- Imre: docs/assets/imre-mark.svg from the local Imre source at 4d65e291c.
- LLVM: [dragon artwork](https://github.com/devicons/devicon/blob/master/icons/llvm/llvm-original.svg).
- .NET: [Microsoft brand repository](https://github.com/dotnet/brand/blob/main/logo/dotnet-logo.svg).
- WebAssembly: [WA mark](https://github.com/devicons/devicon/blob/master/icons/wasm/wasm-original.svg).

The H.264 sample is four seconds of [MDN CC0 flower footage](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4)
at 320 × 180 and 12 fps. Its AAC track uses the chord from Wedeo’s own web
samples, repeated to match. decode.mjs feeds the MP4 to Wedeo and exports
the RGBA frames and WAV. The Wedeo review movie includes that decoded audio.
