#!/usr/bin/env bash
# Turn reveal-video screenshots taken in the owner's built-in browser (tools/browser-video.js) into the
# same work/<game-id>/video/ layout tools/ingest-video.sh writes, for when the video file itself
# can't be downloaded (YouTube's bot check refuses the cloud container).
#
#   tools/ingest-browser-frames.sh <game-id> [--captions transcript.txt] [--source URL] [--aspect 16:9] \
#       <seconds>=<screenshot.jpg> ...
#
# Each screenshot is the full browser window with the frame painted by osGrab(), letterboxed: it is
# cropped to the video's aspect ratio (centered) and saved as frames/t####.jpg, named by second.
# --captions copies osTranscript()'s output to captions.txt. Contact sheets as in ingest-video.sh.
# There is no scenes/ folder (no video to scan for cuts): grab extra frames where the narration
# describes an element or a scoring action.
set -euo pipefail

game="${1:?usage: ingest-browser-frames.sh <game-id> [--captions f] [--source URL] [--aspect W:H] <sec>=<shot.jpg> ...}"
shift
captions=""
source=""
aspect="16:9"
shots=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --captions) captions="$2"; shift 2 ;;
    --source) source="$2"; shift 2 ;;
    --aspect) aspect="$2"; shift 2 ;;
    *=*) shots+=("$1"); shift ;;
    *) echo "Unknown argument: $1 (expected <seconds>=<screenshot.jpg>)" >&2; exit 2 ;;
  esac
done
[[ ${#shots[@]} -gt 0 ]] || { echo "No <seconds>=<screenshot.jpg> pairs given" >&2; exit 2; }
command -v ffmpeg >/dev/null || { echo "ingest-browser-frames.sh needs ffmpeg" >&2; exit 2; }
aw="${aspect%:*}"
ah="${aspect#*:}"

out="work/${game}/video"
mkdir -p "$out/frames" "$out/sheets"
for pair in "${shots[@]}"; do
  sec="${pair%%=*}"
  file="${pair#*=}"
  [[ -f "$file" ]] || { echo "No such file: $file" >&2; exit 2; }
  name=$(printf 't%04d.jpg' "${sec%.*}")
  # Crop the letterbox: full width, height = width * ah / aw, centered (only if the window is taller).
  ffmpeg -v error -y -i "$file" \
    -vf "crop=iw:'min(ih,trunc(iw*${ah}/${aw}/2)*2)':0:'(ih-min(ih,trunc(iw*${ah}/${aw}/2)*2))/2'" \
    -q:v 3 "$out/frames/$name"
done

if command -v montage >/dev/null; then
  rm -f "$out"/sheets/sheet*.jpg
  ls "$out"/frames/t*.jpg | split -l 16 --numeric-suffixes=1 -a 2 - "$out/sheets/list."
  for list in "$out"/sheets/list.*; do
    montage -label "%t" -pointsize 18 $(cat "$list") -tile 4x4 -geometry 480x270+4+4 "${list%/*}/sheet${list##*.}.jpg"
    rm "$list"
  done
fi

if [[ -n "$captions" ]]; then
  cp "$captions" "$out/captions.txt"
  echo "  captions: $out/captions.txt"
fi
[[ -z "$source" ]] || printf 'source: %s\ncaptured: %s via the built-in browser (tools/browser-video.js)\n' \
  "$source" "$(date -u +%Y-%m-%dT%H:%MZ)" > "$out/source.txt"
echo "  frames:   $(ls "$out"/frames | wc -l) -> $out/frames; sheets: $(ls "$out"/sheets | wc -l)"
