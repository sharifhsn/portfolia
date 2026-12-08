#!/usr/bin/env bash
# Render the site and screenshot pages in one step.
#
#   scripts/shoot.sh [-o OUT] [-w "1440 390"] [-t SECONDS] [-n] [page ...]
#
# page: a path under the site, e.g. index, blog, blog/sample-0, experiments,
#       experiments/ldsc, resume, chat, 404. Default: every rendered page.
# -o    output directory (default: $TMPDIR/portfolia-shots)
# -w    widths in px (default "1440 390")
# -t    freeze CSS animations at this many seconds in (default: no freeze;
#       headless virtual time does not advance CSS animations)
# -n    skip the cargo render step and reuse the last dump
#
# Pages render to file:// because headless Chrome on Aster cannot load
# http(s), even localhost. Writing pages use sample posts (no Typst needed).
set -euo pipefail

repo=$(cd "$(dirname "$0")/.." && pwd)
out="${TMPDIR:-/tmp}/portfolia-shots"
widths="1440 390"
freeze=""
render=1
while getopts "o:w:t:n" opt; do
  case $opt in
    o) out=$OPTARG ;;
    w) widths=$OPTARG ;;
    t) freeze=$OPTARG ;;
    n) render=0 ;;
    *) sed -n 2,14p "$0"; exit 2 ;;
  esac
done
shift $((OPTIND - 1))

chrome="${CHROME:-$HOME/.local/opt/google-chrome/chrome}"
cargo="${CARGO:-/home/lain/.local/bin/cargo}"
dump="$out/site"
mkdir -p "$out"

if [[ $render == 1 ]]; then
  rm -rf "$dump"; mkdir -p "$dump"
  ln -s "$repo/static" "$dump/static"
  if ! (cd "$repo" && DUMP_DIR="$dump" CARGO_UNSTABLE_OHM_PROC_MACRO_TRUST=audited "$cargo" test -q -j2 --bin portfolia dump_pages_for_screenshots >"$out/render.log" 2>&1); then
    tail -30 "$out/render.log"; exit 1
  fi
fi

if [[ $# -eq 0 ]]; then
  mapfile -t pages < <(cd "$dump" && find . -name '*.html' -not -path './static/*' | sed 's|^\./||; s|/index\.html$||; s|^index\.html$|index|; s|\.html$||' | sort)
else
  pages=("$@")
fi

file_for() {
  case $1 in
    index | "") echo "$dump/index.html" ;;
    404) echo "$dump/404.html" ;;
    *) echo "$dump/${1%/}/index.html" ;;
  esac
}

profile="$out/.chrome"
for page in "${pages[@]}"; do
  src=$(file_for "$page")
  [[ -f $src ]] || { echo "no such page: $page ($src)" >&2; continue; }
  if [[ -n $freeze ]]; then
    shot_src="${src%.html}.frozen.html"
    sed "s|</head>|<style>*,*::before,*::after{animation-play-state:paused!important;animation-delay:-${freeze}s!important}</style></head>|" "$src" >"$shot_src"
  else
    shot_src=$src
  fi
  name=$(echo "$page" | tr / -)
  for w in $widths; do
    h=$(( w < 800 ? 3600 : 2400 ))
    "$chrome" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
      --user-data-dir="$profile" --window-size="$w,$h" --virtual-time-budget=3000 \
      --screenshot="$out/$name-$w.png" "file://$shot_src" >/dev/null 2>&1 || echo "chrome failed: $page @ $w" >&2
    echo "$out/$name-$w.png"
  done
done
