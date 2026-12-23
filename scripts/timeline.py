#!/usr/bin/env python3
"""Resolve a story's cue words against the aligned voiceover, and audit hook + pacing rules.

    python3 scripts/timeline.py <reel-dir>

Reads  <reel>/story.json, <reel>/audio/words_new.json (from the engine's align.py)
Writes <reel>/timeline.json, <reel>/web/timeline.js, <reel>/pacing_report.json, <reel>/pacing_report.md
Exit code 0 even when rules flag (the report says what to fix); 3 if a cue word can't be found.

Cue syntax (story beat "cues": {"name": spec}):
  "word"        first word in this beat's line whose letters match (case/punctuation ignored)
  "word#2"      second match
  "word+0.3"    0.3 s after that word starts (also "-0.2")
  "@1.2"        1.2 s after the beat starts
  "end-0.5"     0.5 s before the beat ends
"""
import json, os, re, sys

RESERVED = {"id", "type", "role", "say", "tr", "cues", "source", "opinion", "notes"}
# pacing rules (skills/wikihow-pacing/SKILL.md). Caps are seconds of screen time per beat role.
CAPS = {"hook": 5.5, "context": 5.0, "item": 6.0, "stat": 5.5, "deal_breaker": 6.5, "payoff": 4.0, "cta": 4.0, "step": 6.5, "myth": 6.5}
RULES = {"words": (120, 145), "wpm": (140, 160), "duration": (45, 60), "tension_by": 1.5, "hook_words_max": 7, "max_visual_gap": 3.0}

norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())


def resolve(spec, words, b0, b1):
    spec = str(spec).strip()
    if spec.startswith("@"): return b0 + float(spec[1:])
    m = re.match(r"^end([+-][\d.]+)?$", spec)
    if m: return b1 + float(m.group(1) or 0)
    m = re.match(r"^(.+?)(?:#(\d+))?([+-][\d.]+)?$", spec)
    word, nth, off = m.group(1), int(m.group(2) or 1), float(m.group(3) or 0)
    target = norm(word); hits = [w for w in words if norm(w["w"]) == target]
    if len(hits) < nth:   # allow prefix match ("sag" for "Sag's")
        hits = [w for w in words if norm(w["w"]).startswith(target)]
    if len(hits) < nth: raise KeyError(spec)
    return hits[nth - 1]["s"] + off


def main(reel):
    story = json.load(open(os.path.join(reel, "story.json")))
    words = json.load(open(os.path.join(reel, "audio", "words_new.json")))
    beats = story["beats"]
    lead, tail = story.get("lead", .08), story.get("tail", 1.5)
    by_line = {}
    for w in words: by_line.setdefault(w["line"], []).append(w)
    vo_start, vo_end = words[0]["s"], words[-1]["e"]
    starts = [0.0 if i == 0 else max(0.0, by_line[i][0]["s"] - lead) for i in range(len(beats))]
    dur = round(vo_end + tail, 3)
    ends = starts[1:] + [dur]
    out, missing = [], []
    for i, b in enumerate(beats):
        lw = by_line.get(i, [])
        at = {}
        for name, spec in (b.get("cues") or {}).items():
            try: at[name] = round(resolve(spec, lw, starts[i], ends[i]), 3)
            except KeyError: missing.append(f"beat {b.get('id', i)}: cue {name}={spec!r} not in line {[w['w'] for w in lw]}")
        p = {k: v for k, v in b.items() if k not in RESERVED}
        events = [{"cue": k, "t": v} for k, v in at.items()]
        for g in p.get("gags", []) or []:
            if g.get("at") in at: events.append({"gag": g["type"], "t": at[g["at"]]})
        out.append({"id": b.get("id", f"b{i}"), "type": b["type"], "role": b.get("role", "item"), "tr": b.get("tr", "cut"),
                    "start": round(starts[i], 3), "end": round(ends[i], 3), "at": at, "p": p, "events": events,
                    "say": b["say"], "words": len(b["say"].split())})
    tl = {"dur": dur, "vo": [vo_start, vo_end], "beats": out}
    json.dump(tl, open(os.path.join(reel, "timeline.json"), "w"), indent=1)
    os.makedirs(os.path.join(reel, "web"), exist_ok=True)
    open(os.path.join(reel, "web", "timeline.js"), "w").write("const TIMELINE=" + json.dumps(tl) + ";")
    report = audit(story, tl, words)
    json.dump(report, open(os.path.join(reel, "pacing_report.json"), "w"), indent=1)
    open(os.path.join(reel, "pacing_report.md"), "w").write(to_md(report))
    print(to_md(report))
    if missing:
        print("MISSING CUES:\n  " + "\n  ".join(missing)); sys.exit(3)


def audit(story, tl, words):
    beats = tl["beats"]; flags = []
    n_words = sum(b["words"] for b in beats)
    vo_dur = tl["vo"][1] - tl["vo"][0]
    wpm = n_words / vo_dur * 60
    lo, hi = RULES["words"]
    if not lo <= n_words <= hi: flags.append(f"spoken words {n_words} outside {lo}-{hi}")
    lo, hi = RULES["wpm"]
    if not lo <= wpm <= hi: flags.append(f"WPM {wpm:.0f} outside {lo}-{hi}")
    lo, hi = RULES["duration"]
    if not lo <= tl["dur"] <= hi: flags.append(f"duration {tl['dur']:.1f}s outside {lo}-{hi}s")
    # hook
    hook = beats[0]; hk = story.get("hook", {})
    tcue = hk.get("tension_cue")
    t_tension = None
    if tcue:
        try: t_tension = resolve(tcue, [w for w in words if w["line"] == 0], 0, hook["end"])
        except KeyError: flags.append(f"hook tension cue {tcue!r} not in the hook line")
    if t_tension is not None and t_tension > RULES["tension_by"]:
        flags.append(f"hook tension lands at {t_tension:.2f}s (> {RULES['tension_by']}s)")
    hook_text = []
    for key in ("title", "title2"):
        lines = hook["p"].get(key) or []
        if isinstance(lines, str): lines = [lines]
        txt = " ".join(l[0] if isinstance(l, list) else l for l in lines)
        if txt:
            hook_text.append(txt)
            if len(txt.split()) > RULES["hook_words_max"]: flags.append(f"on-screen hook {key} has {len(txt.split())} words (> {RULES['hook_words_max']})")
    # beat caps
    rows = []
    for b in beats:
        d = b["end"] - b["start"]; cap = CAPS.get(b["role"])
        bw = b["words"]; bwpm = bw / max(.1, d) * 60
        over = cap is not None and d > cap + .05
        if over: flags.append(f"beat {b['id']} ({b['role']}) {d:.1f}s > cap {cap}s")
        rows.append({"id": b["id"], "role": b["role"], "start": b["start"], "dur": round(d, 2), "cap": cap, "words": bw, "wpm": round(bwpm), "over": over})
    # visual change every 2-3 s
    ev = sorted({round(b["start"], 2) for b in beats} | {round(e["t"], 2) for b in beats for e in b["events"]})
    ev = [e for e in ev if e < tl["dur"]] + [tl["dur"]]
    gaps = [(ev[i], ev[i + 1] - ev[i]) for i in range(len(ev) - 1)]
    worst = max(gaps, key=lambda g: g[1]) if gaps else (0, 0)
    for t0, g in gaps:
        if g > RULES["max_visual_gap"]: flags.append(f"no visual change for {g:.1f}s from {t0:.1f}s")
    # one stat moment
    stats = [b["id"] for b in beats if b["type"] == "poll" or b["role"] == "stat"]
    if len(stats) != 1: flags.append(f"expected exactly one stat/count-up moment, found {len(stats)}: {stats}")
    # payoff before CTA
    roles = [b["role"] for b in beats]
    if roles[-1] != "cta": flags.append("last beat is not the CTA")
    elif "payoff" not in roles or roles.index("payoff") > len(roles) - 2: flags.append("no payoff beat before the CTA")
    # loop
    loop = story.get("loop")
    if loop and tl["dur"] - tl["vo"][1] > 1.05:
        flags.append(f"loop: {tl['dur'] - tl['vo'][1]:.1f}s of tail after the last word (keep <= 1.0 s so the loop feels continuous)")
    if loop and not beats[-1]["say"].rstrip().endswith(tuple(",…:") + ("...",)):
        flags.append("loop: the last line should end open (comma / ellipsis) so it runs into the first line")
    # opinions labelled
    for b in story["beats"]:
        if b.get("opinion") and not (b.get("footnote") or b["type"] in ("verdict", "meter") or STORY_LABEL(story)):
            flags.append(f"beat {b.get('id')} carries an opinion score but no on-screen label")
    # captions in sync: every word has a start after the previous one and a sane length
    bad = [w["w"] for a, w in zip(words, words[1:]) if w["s"] < a["s"]]
    if bad: flags.append(f"captions: {len(bad)} words out of order ({bad[:5]})")
    return {"words": n_words, "vo_seconds": round(vo_dur, 2), "wpm": round(wpm, 1), "duration": tl["dur"],
            "hook_tension_at": None if t_tension is None else round(t_tension, 2), "hook_on_screen": hook_text,
            "max_visual_gap": {"at": worst[0], "seconds": round(worst[1], 2)}, "beats": rows, "flags": flags, "rules": RULES, "caps": CAPS}


def STORY_LABEL(story):
    return any(b["type"] in ("verdict", "meter") for b in story["beats"])


def to_md(r):
    L = [f"# Pacing report", "",
         f"- spoken words: **{r['words']}** (rule {r['rules']['words'][0]}-{r['rules']['words'][1]})",
         f"- voiceover: {r['vo_seconds']} s, **{r['wpm']} WPM** (rule {r['rules']['wpm'][0]}-{r['rules']['wpm'][1]})",
         f"- video: **{r['duration']} s** (rule {r['rules']['duration'][0]}-{r['rules']['duration'][1]})",
         f"- hook tension lands at: **{r['hook_tension_at']} s** (rule <= {r['rules']['tension_by']} s); on-screen hook: {r['hook_on_screen']}",
         f"- longest stretch with no visual change: {r['max_visual_gap']['seconds']} s at {r['max_visual_gap']['at']} s (rule <= {r['rules']['max_visual_gap']} s)", "",
         "| beat | role | start | dur | cap | words | WPM |", "|---|---|---|---|---|---|---|"]
    for b in r["beats"]:
        L.append(f"| {b['id']} | {b['role']} | {b['start']:.2f} | {b['dur']:.2f}{' **OVER**' if b['over'] else ''} | {b['cap']} | {b['words']} | {b['wpm']} |")
    L += ["", "## Flags", ""] + ([f"- {f}" for f in r["flags"]] or ["- none"])
    return "\n".join(L) + "\n"


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")
