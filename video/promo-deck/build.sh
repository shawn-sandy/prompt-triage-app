#!/usr/bin/env bash
# Builds deck.pptx and promo-deck.mp4 (with a captions track) from short.json.
# Needs an OnCue engine copy with Playwright, plus ffmpeg and ffprobe.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
export ONCUE_ENGINE="${ONCUE_ENGINE:-$HOME/repos/oncue/oncue-engine}"
cli="$ONCUE_ENGINE/dist/cli.js"

node "$cli" check "$here/short.json"
node "$here/render.mjs" deck --out "$here/deck.pptx"
node "$here/render.mjs" video --out "$here/build/video.mp4"
node "$here/captions.mjs" "$here/words.json" "$here/captions.vtt"
ffmpeg -y -loglevel error -i "$here/build/video.mp4" -i "$here/captions.vtt" \
  -map 0 -map 1 -c copy -c:s mov_text -metadata:s:s:0 language=eng -disposition:s:0 default \
  "$here/promo-deck.mp4"
ffprobe -v error -show_entries format=duration:stream=codec_type,codec_name,width,height -of compact "$here/promo-deck.mp4"
ls -l "$here/deck.pptx" "$here/promo-deck.mp4"
