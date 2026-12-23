#!/usr/bin/env bash
# One command: story file -> finished reel (mp4 + contact sheet + pacing/QA reports).
#   scripts/reel.sh <story.json> <reel-dir>
# Runs every step in the foreground (several minutes). In a sandbox that kills commands at ~120 s, run the
# steps of scripts/render.sh one by one instead (see skills/wikihow-reel/SKILL.md).
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$HERE/env.sh"
python3 "$HERE/build_reel.py" "$1" "$2"
FRESH=1 bash "$HERE/render.sh" "$2" all
