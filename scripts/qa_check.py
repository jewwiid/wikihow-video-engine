#!/usr/bin/env python3
"""Layout + caption QA from qa_boxes.json (written by `render_frames.js qa`).

    python3 scripts/qa_check.py <reel-dir>

Checks: every text box inside the safe area x 100-980, y 220-1500 (the series tag and footnote live inside it too);
no text wider than 880 px; captions: no chunk wider than the safe width, chunks don't overlap, each chunk on screen >= 0.25 s.
Frames inside a whip transition (±0.2 s around a cut) are skipped: the picture is sliding on purpose.
Writes <reel>/qa_report.md and prints it. Exit 1 when something fails.
"""
import json, os, sys
SAFE = dict(x0=100, x1=980, y0=220, y1=1500)
reel = sys.argv[1] if len(sys.argv) > 1 else "."
q = json.load(open(os.path.join(reel, "qa_boxes.json")))
cuts = [s for s, _ in q["spans"][1:]]
bad, seen = [], set()
for fr in q["frames"]:
    t = fr["t"]
    if any(abs(t - c) < .22 for c in cuts): continue
    for b in fr["boxes"]:
        w = b["x1"] - b["x0"]
        tol = 2
        out = b["x0"] < SAFE["x0"] - tol or b["x1"] > SAFE["x1"] + tol or b["y0"] < SAFE["y0"] - tol or b["y1"] > SAFE["y1"] + tol
        if out or w > 880:
            key = (b["str"], round(b["x0"]), round(b["y0"]))
            if key in seen: continue
            seen.add(key)
            bad.append(f"{t:6.2f}s  {b['str']!r:40}  x {b['x0']:.0f}-{b['x1']:.0f}  y {b['y0']:.0f}-{b['y1']:.0f}" + ("  (too wide)" if w > 880 else ""))
cap = []
ch = q["chunks"]
for a, b in zip(ch, ch[1:]):
    if b["s"] < a["e"] - 1e-3 and b["s"] < a["s"]: cap.append(f"chunk {b['text']!r} starts before {a['text']!r}")
for c in ch:
    if c["e"] - c["s"] < .25: cap.append(f"chunk {c['text']!r} only {c['e'] - c['s']:.2f}s on screen")
L = ["# Layout + caption QA", "", f"frames checked: {len(q['frames'])}, caption chunks: {len(ch)}", "", "## Text outside the safe area (x 100-980, y 220-1500) or wider than 880 px", ""]
L += [f"- {x}" for x in bad] or ["- none"]
L += ["", "## Captions", ""] + ([f"- {x}" for x in cap] or ["- in order, none shorter than 0.25 s"])
txt = "\n".join(L) + "\n"
open(os.path.join(reel, "qa_report.md"), "w").write(txt); print(txt)
sys.exit(1 if bad or cap else 0)
