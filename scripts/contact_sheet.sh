#!/usr/bin/env bash
# Contact sheet from a finished video: one frame every N seconds (default 4), timestamp + safe-area box
# (x 100-980, y 220-1500 in 1080x1920) drawn on each, 4 per row.
#   scripts/contact_sheet.sh <video.mp4> [out.jpg] [every-seconds]
set -euo pipefail
IN="$1"; OUT="${2:-contact_sheet.jpg}"; EVERY="${3:-4}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$IN")
N=$(python3 -c "import math;print(int(math.floor($DUR/$EVERY))+1)")
for ((i = 0; i < N; i++)); do
  T=$(python3 -c "print(min($i*$EVERY, $DUR-0.1))")
  LABEL=$(python3 -c "print('%05.1fs' % $T)")
  # safe area box (scaled 0.375 -> 405x720) + timestamp; drawtext needs a font, so fall back to the box only
  VF="scale=405:720,drawbox=x=37:y=82:w=330:h=480:color=lime@0.9:t=2"
  ffmpeg -v error -y -ss "$T" -i "$IN" -frames:v 1 -vf "$VF,drawtext=text='$LABEL':x=8:y=8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6" "$TMP/f_$(printf %03d $i).jpg" 2>/dev/null \
    || ffmpeg -v error -y -ss "$T" -i "$IN" -frames:v 1 -vf "$VF" "$TMP/f_$(printf %03d $i).jpg"
done
ROWS=$(( (N + 3) / 4 ))
ffmpeg -v error -y -framerate 1 -i "$TMP/f_%03d.jpg" -vf "tile=4x$ROWS:padding=4:color=black" -frames:v 1 -q:v 3 "$OUT"
echo "contact sheet: $OUT ($N frames, every ${EVERY}s)"
