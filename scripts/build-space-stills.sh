#!/usr/bin/env bash
# Renders the Space's stills (static/space/still-{wide,tall}.webp) with FFrames
# from the same Rust scene the page runs. Run after changing wasm/space; the
# stills are committed, so CI does not need FFrames.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tool="$repo_root/tools/space-still"
# A private build dir: the ffmpeg build script can't use a shared registry cache.
CARGO_TARGET_DIR="$tool/target" CARGO_BUILD_BUILD_DIR="$tool/target/build" \
  cargo build --release --manifest-path "$tool/Cargo.toml"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
for shape in wide tall; do
  "$tool/target/release/space-still" "$shape" frame 0 -o "$work/$shape" >/dev/null
  ffmpeg -loglevel error -y -i "$work/$shape/0.png" -c:v libwebp -quality 80 "$repo_root/static/space/still-$shape.webp"
done
