#!/usr/bin/env bash
# Smoke test for beat types without voice models: fake word timings (0.33 s/word), timeline, a few stills, QA.
#   tests/smoke.sh [story.json] [out-dir]
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"; . "$HERE/scripts/env.sh"
STORY="${1:-$HERE/tests/smoke_story.json}"; OUT="${2:-/tmp/whv_smoke}"
python3 "$HERE/scripts/build_reel.py" "$STORY" "$OUT"
python3 - "$OUT" <<'PY'
import json, sys, os
reel = sys.argv[1]; lines = json.load(open(os.path.join(reel, "script.json"))); t = 0.0; W = []
for li, L in enumerate(lines):
    for w in L.split(): W.append({"w": w, "s": round(t, 3), "e": round(t + .3, 3), "line": li}); t += .33
    t += .3
json.dump(W, open(os.path.join(reel, "audio", "words_new.json"), "w"))
open(os.path.join(reel, "web", "words.js"), "w").write("const WORDS=" + json.dumps(W) + ";")
PY
python3 "$HERE/scripts/timeline.py" "$OUT" | tail -12 || true
cd "$OUT" && node "$HERE/scripts/render_frames.js" stills "$(python3 -c "import json;tl=json.load(open('timeline.json'));print(','.join(str(round(b['end']-.4,2)) for b in tl['beats']))")"
node "$HERE/scripts/render_frames.js" qa 0.5 >/dev/null && python3 "$HERE/scripts/qa_check.py" "$OUT" || true
ls "$OUT/stills"
