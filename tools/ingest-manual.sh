#!/usr/bin/env bash
# Turn a game manual PDF into things Claude can search and look at.
#
#   tools/ingest-manual.sh <manual.pdf> <game-id>            # full ingest
#   tools/ingest-manual.sh <manual.pdf> <game-id> --page 34  # render one page at high resolution
#
# Output (git-ignored): work/<game-id>/manual/
#   manual.txt            full text, layout preserved
#   pages/p###.txt        text per page (cite pages from these)
#   index.md              which pages mention each topic (scoring, timing, field, endgame, RP, fouls...)
#   headings.txt          numbered section headings with page numbers
#   rules.md              every rule (G/H/R/S/E/T + number) with its page and first line
#   meta.txt              SHA-256, title and dates of the PDF (record them in SOURCES.md)
#   thumbs/p###.png       every page at low resolution
#   sheets/sheet##.png    contact sheets of thumbnails (12 pages each) to spot drawings fast
#   hi/p###.png           pages rendered at high resolution (pages with figures + --page requests)
set -euo pipefail

pdf="${1:?usage: ingest-manual.sh <manual.pdf> <game-id> [--page N]}"
game="${2:?usage: ingest-manual.sh <manual.pdf> <game-id> [--page N]}"
[[ -f "$pdf" ]] || { echo "No such file: $pdf" >&2; exit 2; }
for tool in pdfinfo pdftotext pdftoppm sha256sum; do
  command -v "$tool" >/dev/null || {
    echo "ingest-manual.sh needs $tool (Debian/Ubuntu: apt-get install -y poppler-utils). ImageMagick's montage is optional (contact sheets)." >&2
    exit 2
  }
done
out="work/${game}/manual"
mkdir -p "$out/pages" "$out/thumbs" "$out/sheets" "$out/hi"

if [[ "${3:-}" == "--page" ]]; then
  n="${4:?page number}"
  f=$(printf "p%03d" "$n")
  pdftoppm -r 150 -png -f "$n" -l "$n" -singlefile "$pdf" "$out/hi/$f"
  echo "$out/hi/$f.png"
  exit 0
fi

pages=$(pdfinfo "$pdf" | awk '/^Pages:/ {print $2}')
echo "Manual: $pdf ($pages pages) -> $out"

# One extraction, split into pages at the form feeds pdftotext puts between them (the same text
# as one call per page, in a hundredth of the time).
pdftotext -layout "$pdf" "$out/manual.txt"
awk -v dir="$out/pages" 'BEGIN { RS = "\f"; ORS = "" } { f = sprintf("%s/p%03d.txt", dir, NR); printf "%s\f", $0 > f; close(f) }' "$out/manual.txt"

# Section headings like "6.4.2 SPEAKER" or "7 Game Rules" with their page.
grep -HE '^\s{0,4}[0-9]+(\.[0-9]+){0,3}\s+[A-Z][A-Za-z0-9 ,&/()-]{2,60}$' "$out"/pages/p*.txt |
  sed -E 's#^.*/(p[0-9]+)\.txt: *#\1  #' > "$out/headings.txt" || true

# Rule index: each rule number (G207, R104, H309...) with its page and the start of its text, so
# the protected-zone, pinning and contact rules can be found and quoted fast.
{
  echo "# Rule index: $game"
  echo
  echo "Each rule's first line and page. Quote the full text from pages/p###.txt: the exact wording"
  echo "decides the model (\"any part of\", \"regardless of who initiates\", pin release distance)."
  echo
  grep -HE '^\s{0,6}[GHRSET][0-9]{3}\b' "$out"/pages/p*.txt |
    sed -E 's#^.*/(p[0-9]+)\.txt:#\1\t#' |
    LC_ALL=C awk -F '\t' '{ l = $2; sub(/^[ \t]+/, "", l); gsub(/[ \t][ \t]+/, " ", l); print "- " $1 ": " substr(l, 1, 160) }' || true
} > "$out/rules.md"

# Provenance: the exact file this build used (FIRST replaces the file behind the manual URL with
# each revision).
{
  echo "file: $pdf"
  echo "sha256: $(sha256sum "$pdf" | awk '{print $1}')"
  pdfinfo "$pdf" | grep -E '^(Title|CreationDate|ModDate|Pages):' || true
} > "$out/meta.txt"

# Topic index: pages ranked by keyword hits.
topic() {
  local name="$1" re="$2"
  echo "## $name"
  echo
  echo '`'"$re"'`'
  echo
  # One grep over every page: "path:count" lines, the pages with hits, most first.
  grep -ciE "$re" "$out"/pages/p*.txt | sed -E 's#^.*/(p[0-9]+)\.txt:([0-9]+)$#\2 \1#' | awk '$1 > 0' |
    sort -rn | head -12 | awk '{printf "- %s (%s hits)\n", $2, $1}' || true
  echo
}
{
  echo "# Manual topic index: $game"
  echo
  echo "Pages ranked by keyword hits. Read the top pages for each topic before extracting values."
  echo
  topic "Match timing" 'AUTO|TELEOP|seconds|match period|endgame|end game'
  topic "Scoring / point values" 'points?\b|point value|scored|scoring'
  topic "Ranking points & bonuses" 'ranking point|\bRP\b|bonus|coopertition'
  topic "Field dimensions & layout" 'dimension|\bin\.|\bft\b|field|carpet|perimeter'
  topic "Game pieces" 'game piece|diameter|weight|lb\.|staged|pre-?load'
  topic "Human player" 'human player|station|chute|feeder|inbound'
  topic "Endgame / climbing / parking" 'climb|hang|park|stage|cage|barge|chain|bar\b|tower'
  topic "Fouls & penalties" 'foul|tech foul|major|minor|penalt|yellow card'
  topic "Robot rules (size, height, extension)" 'frame perimeter|height|extension|bumper|weight'
  topic "Zones & areas" 'zone|area|line\b'
} > "$out/index.md"

# Low-res thumbnails of every page + contact sheets.
pdftoppm -r 30 -png "$pdf" "$out/thumbs/p"
# pdftoppm pads page numbers depending on page count; normalize to p###.png
for f in "$out"/thumbs/p-*.png; do
  n=$(basename "$f" .png | sed 's/^p-0*//')
  mv "$f" "$out/thumbs/$(printf 'p%03d' "$n").png"
done
if command -v montage >/dev/null; then
  ls "$out"/thumbs/p*.png | split -l 12 - "$out/sheets/list."
  k=0
  for l in "$out"/sheets/list.*; do
    k=$((k + 1))
    montage -label '%t' -pointsize 14 $(cat "$l") -tile 4x3 -geometry +6+6 "$out/sheets/$(printf 'sheet%02d' "$k").png"
    rm "$l"
  done
fi

# High-res render of figure pages: pages with figure captions (vector drawings) or real raster images.
# Images repeated on many pages (headers, logos) are ignored.
{
  grep -lE '(Figure|Table) [0-9]+[-.][0-9]+' "$out"/pages/p*.txt | sed -E 's#.*/p0*([0-9]+)\.txt#\1#'
  if command -v pdfimages >/dev/null; then
    pdfimages -list "$pdf" | awk 'NR > 2 && $4 > 300 && $5 > 200 {print $1, $4 "x" $5}' > "$out/.imgs"
    awk '{print $2}' "$out/.imgs" | sort | uniq -c | awk '$1 > 10 {print $2}' > "$out/.common"
    grep -vwFf "$out/.common" "$out/.imgs" | awk '{print $1}' || true
    rm -f "$out/.imgs" "$out/.common"
  fi
} | sort -un | while read -r n; do
  f=$(printf "p%03d" "$n")
  [[ -f "$out/hi/$f.png" ]] || echo "$n $f"
done | xargs -P "$(nproc 2>/dev/null || echo 4)" -L 1 sh -c 'pdftoppm -r 110 -png -f "$2" -l "$2" -singlefile "$0" "$1/$3"' "$pdf" "$out/hi"

echo "Done."
echo "  text:     $out/manual.txt  (per page: $out/pages/)"
echo "  index:    $out/index.md   headings: $out/headings.txt   rules: $out/rules.md"
echo "  meta:     $out/meta.txt (SHA-256 for SOURCES.md)"
echo "  sheets:   $(ls "$out"/sheets | wc -l) contact sheets in $out/sheets/"
echo "  figures:  $(ls "$out"/hi | wc -l) high-res pages in $out/hi/"
