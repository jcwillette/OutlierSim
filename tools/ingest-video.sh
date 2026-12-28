#!/usr/bin/env bash
# Extract frames (and captions if available) from a game reveal / animation video.
#
#   tools/ingest-video.sh <video-file-or-URL> <game-id> [interval-seconds=3]
#
# A YouTube URL is tried first on the Internet Archive's mirror (archive.org item youtube-<id>,
# saved there by volunteers: the 2025 game animation was mirrored ~90 min after it went up, 2023's
# and 2024's never were), then once with yt-dlp (pip install yt-dlp). YouTube's bot check refuses
# yt-dlp from the cloud container (2026-11, 2026-12-28), so when both fail this prints the other
# routes: the owner's built-in browser (tools/browser-video.js + tools/ingest-browser-frames.sh)
# or an upload. Never pass cookies or otherwise get round the bot check.
#
# Output (git-ignored): work/<game-id>/video/
#   video.*                 the video (if downloaded)
#   frames/t####.jpg        one frame every N seconds, named by second
#   scenes/s####.jpg        frames at scene changes; scenes/index.tsv maps file -> timestamp
#   sheets/sheet##.jpg      contact sheets of interval frames (16 per sheet, labeled by time)
#   captions.txt            plain-text captions/transcript when available
set -euo pipefail

src="${1:?usage: ingest-video.sh <video-file-or-URL> <game-id> [interval]}"
game="${2:?usage: ingest-video.sh <video-file-or-URL> <game-id> [interval]}"
interval="${3:-3}"
for tool in ffmpeg ffprobe; do
  command -v "$tool" >/dev/null || {
    echo "ingest-video.sh needs $tool (Debian/Ubuntu: apt-get install -y ffmpeg). ImageMagick's montage is optional (contact sheets)." >&2
    exit 2
  }
done
if [[ ! "$src" =~ ^https?:// && ! -f "$src" ]]; then
  echo "No such file: $src" >&2
  exit 2
fi
out="work/${game}/video"
mkdir -p "$out/frames" "$out/scenes" "$out/sheets"

# The Internet Archive's copy of a YouTube video, if anyone saved one: the largest video file and the
# English subtitles (uploaded before auto-generated). Returns 1 when there is none.
archive_copy() {
  local id="$1" meta files
  meta=$(curl -sfL --max-time 30 "https://archive.org/metadata/youtube-${id}") || return 1
  files=$(printf '%s' "$meta" | python3 -I -c '
import json, sys
d = json.load(sys.stdin)
fs = d.get("files") or []
vids = sorted((f for f in fs if f["name"].rsplit(".", 1)[-1] in ("mp4", "webm", "mkv")),
              key=lambda f: -int(f.get("size") or 0))
subs = [f["name"] for f in fs if f["name"].endswith((".en.srt", ".en.vtt"))]
subs += [f["name"] for f in fs if f["name"].endswith(".en.asr.srt")]
if vids: print(vids[0]["name"]); print(subs[0] if subs else "")
') || return 1
  local vname sname
  vname=$(sed -n 1p <<< "$files")
  sname=$(sed -n 2p <<< "$files")
  [[ -n "$vname" ]] || return 1
  echo "Internet Archive copy: https://archive.org/details/youtube-${id} ($vname)"
  curl -sfL --retry 3 -o "$out/video.${vname##*.}" "https://archive.org/download/youtube-${id}/${vname}" || return 1
  if [[ -n "$sname" ]]; then
    curl -sfL -o "$out/video.en.${sname##*.}" "https://archive.org/download/youtube-${id}/${sname}" || true
    [[ "$sname" == *.vtt ]] && ffmpeg -v error -y -i "$out/video.en.vtt" "$out/video.en.srt" || true
  fi
  echo "source: https://archive.org/details/youtube-${id} (mirror of $src)" > "$out/source.txt"
}

if [[ "$src" =~ ^https?:// ]]; then
  ytid=""
  if [[ "$src" =~ (youtube\.com/(watch\?(.*&)?v=|shorts/|embed/|live/)|youtu\.be/)([A-Za-z0-9_-]{11}) ]]; then
    ytid="${BASH_REMATCH[4]}"
  fi
  if [[ -n "$ytid" ]] && archive_copy "$ytid"; then
    :
  elif command -v yt-dlp >/dev/null &&
    yt-dlp -f 'bv*[height<=720]+ba/b[height<=720]/b' --write-auto-subs --write-subs --sub-langs 'en.*' \
      --convert-subs srt -o "$out/video.%(ext)s" "$src"; then
    echo "source: $src" > "$out/source.txt"
  else
    command -v yt-dlp >/dev/null || echo "yt-dlp is not installed (pip install yt-dlp)." >&2
    cat >&2 << EOF
Couldn't download $src: no Internet Archive copy${ytid:+ (archive.org/details/youtube-$ytid)}, and yt-dlp failed.
Don't get round YouTube's bot check (no cookies). Instead:
  - In a session linked to the owner's computer, open the video in the built-in browser and run
    tools/browser-video.js there (frames + narration), then tools/ingest-browser-frames.sh; or
  - ask the owner to upload the video file and run this script on it.
EOF
    exit 3
  fi
  video=$(ls "$out"/video.* | grep -vE '\.(srt|vtt)$' | head -1)
else
  video="$src"
fi

dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$video" | cut -d. -f1)
echo "Video: $video (${dur}s) -> $out"

# Interval frames (named by timestamp in seconds) and scene-change frames (with timestamps from
# showinfo), from one decode of the video: the decode is most of the work, so one pass with a
# split filter instead of two halves the time.
ffmpeg -v info -y -i "$video" \
  -filter_complex "[0:v]split=2[iv][sv];[iv]fps=1/${interval},scale=960:-2[frames];[sv]select='gt(scene,0.35)',showinfo,scale=960:-2[scenes]" \
  -map '[frames]' -q:v 3 "$out/frames/tmp_%05d.jpg" \
  -map '[scenes]' -fps_mode vfr -q:v 3 "$out/scenes/s%04d.jpg" 2> "$out/scenes/ffmpeg.log" ||
  {
    cat "$out/scenes/ffmpeg.log" >&2
    exit 1
  }
i=0
for f in "$out"/frames/tmp_*.jpg; do
  mv "$f" "$out/frames/$(printf 't%04d' $((i * interval))).jpg"
  i=$((i + 1))
done
{ grep -o 'pts_time:[0-9.]*' "$out/scenes/ffmpeg.log" || true; } | cut -d: -f2 |
  awk '{printf "s%04d.jpg\t%.1f\n", NR, $1}' > "$out/scenes/index.tsv"
rm -f "$out/scenes/ffmpeg.log"

# Contact sheets labeled by time for fast skimming, one per core.
if command -v montage >/dev/null; then
  ls "$out"/frames/t*.jpg | split -l 16 --numeric-suffixes=1 -a 2 - "$out/sheets/list."
  ls "$out"/sheets/list.* | xargs -P "$(nproc)" -I{} sh -c \
    'montage -label "%t" -pointsize 18 $(cat "$1") -tile 4x4 -geometry 480x270+4+4 "${1%/*}/sheet${1##*.}.jpg"; rm "$1"' _ {}
fi

# Captions -> plain text.
sub=$(ls "$out"/*.srt 2>/dev/null | head -1 || true)
if [[ -n "$sub" ]]; then
  grep -vE '^[0-9]+$|-->|^\s*$' "$sub" | awk '!seen[$0]++' > "$out/captions.txt"
  echo "  captions: $out/captions.txt"
else
  echo "  captions: none (no subtitle track). The manual is the source of truth; frames show layout and feel."
fi
echo "  frames:   $(ls "$out"/frames | wc -l) every ${interval}s; scenes: $(wc -l < "$out/scenes/index.tsv"); sheets: $(ls "$out"/sheets | wc -l)"
