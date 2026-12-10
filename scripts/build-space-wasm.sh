#!/usr/bin/env bash
# Builds the home page scene (wasm/space) to static/space/space.wasm.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export CARGO_TARGET_DIR="$repo_root/target"

cargo build \
  --manifest-path "$repo_root/wasm/space/Cargo.toml" \
  --lib \
  --target wasm32-unknown-unknown \
  --release \
  --locked

cp "$CARGO_TARGET_DIR/wasm32-unknown-unknown/release/space.wasm" "$repo_root/static/space/space.wasm"
