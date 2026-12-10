#!/usr/bin/env bash
# Copy the résumé plates from the application film's assets into
# static/img/resume/ as WebP, at most 1280 px wide, plus a 360 px thumbnail
# (NAME-thumb.webp) for the pane's index, and print each plate's size for
# src/resume_visuals.rs.
#
#   scripts/resume-plates.sh [FILM_ASSETS]
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
film=${1:-$HOME/.local/state/lain-career/openai-hiring-20261125/direct-film/assets}
out="$repo/static/img/resume"
mkdir -p "$out"
# name  source (relative to the film's assets/)
while read -r name src; do
  [[ -z $name || $name == \#* ]] && continue
  ffmpeg -v error -y -i "$film/$src" -vf "scale='min(1280,iw)':-2" -c:v libwebp -quality 80 "$out/$name.webp"
  ffmpeg -v error -y -i "$film/$src" -vf "scale='min(360,iw)':-2" -c:v libwebp -quality 72 "$out/$name-thumb.webp"
  dims=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$out/$name.webp")
  printf '%-18s %-10s %6s\n' "$name" "$dims" "$(du -k "$out/$name.webp" | cut -f1)K"
done <<'LIST'
omnibus-model     resume/omnibus/model.png
omnibus-rebalance resume/omnibus/rebalance.png
omnibus-orders    resume/omnibus/orders.png
omnibus-match     resume/omnibus/match.png
omnibus-submit    resume/omnibus/submit.png
sdny-rules        resume/work/sdny-rules-page.jpg
sdny-rules-focus  resume/work/sdny-rules-focus.jpg
sdny-judge        resume/work/sdny-judge-focus.jpg
aws-bucket        resume/work/aws-bucket.png
aws-permission    resume/work/aws-permission.png
iwt-tree          resume/work/iwt-tree.jpg
iwt-smile         resume/work/iwt-smile.jpg
nba-notebook      resume/work/nba-notebook.jpg
hexyl-before      hexyl-before.png
hexyl-after       hexyl-after.png
ty-repro          review/github-2893-comment.jpg
LIST
