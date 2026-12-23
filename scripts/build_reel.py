#!/usr/bin/env python3
"""Make (or refresh) a reel folder from a story file.

    python3 scripts/build_reel.py <story.json> <reel-dir>

Writes <reel>/story.json, script.json (one voiceover line per beat), captions.json, mix.py and web/
(upstream engine + castfig files, our templates, story.js). Safe to rerun: it never touches audio/ or seg/.
Needs ENGINE and CASTFIG (source scripts/env.sh first).
"""
import json, os, shutil, sys
ROOT = os.path.dirname(os.path.dirname(os.path.realpath(__file__)))
story_p, reel = sys.argv[1], sys.argv[2]
ENGINE, CASTFIG = os.environ.get("ENGINE"), os.environ.get("CASTFIG")
if not (ENGINE and os.path.isdir(ENGINE) and CASTFIG and os.path.isdir(CASTFIG)):
    sys.exit("ENGINE / CASTFIG not set or missing: run  . scripts/env.sh  (and scripts/setup.sh once)")
story = json.load(open(story_p))
for i, b in enumerate(story["beats"]):
    assert b.get("type") and b.get("say"), f"beat {i} needs a type and a say line"
os.makedirs(os.path.join(reel, "web", "fonts"), exist_ok=True); os.makedirs(os.path.join(reel, "audio"), exist_ok=True)
json.dump(story, open(os.path.join(reel, "story.json"), "w"), indent=1, ensure_ascii=False)
json.dump([b["say"] for b in story["beats"]], open(os.path.join(reel, "script.json"), "w"), indent=1, ensure_ascii=False)
json.dump({}, open(os.path.join(reel, "captions.json"), "w"))  # display swaps live in story.caption_swaps (main.js)
tw = os.path.join(ENGINE, "template", "web")
for f in ("lib.js", "chars.js", "env.js"): shutil.copy(os.path.join(tw, f), os.path.join(reel, "web", f))
for f in os.listdir(os.path.join(tw, "fonts")): shutil.copy(os.path.join(tw, "fonts", f), os.path.join(reel, "web", "fonts", f))
shutil.copy(os.path.join(CASTFIG, "cast.js"), os.path.join(reel, "web", "cast.js"))
for f in ("sets.js", "beats.js", "main.js", "index.html"): shutil.copy(os.path.join(ROOT, "templates", "web", f), os.path.join(reel, "web", f))
for f in os.listdir(os.path.join(ROOT, "templates", "fonts")): shutil.copy(os.path.join(ROOT, "templates", "fonts", f), os.path.join(reel, "web", "fonts", f))
shutil.copy(os.path.join(ROOT, "templates", "audio", "mix.py"), os.path.join(reel, "mix.py"))
open(os.path.join(reel, "web", "story.js"), "w").write("const STORY=" + json.dumps(story, ensure_ascii=False) + ";")
for f, stub in (("words.js", "const WORDS=[];"), ("timeline.js", "const TIMELINE={dur:1,beats:[]};")):
    p = os.path.join(reel, "web", f)
    if not os.path.exists(p): open(p, "w").write(stub)
print(f"reel folder ready: {reel} ({len(story['beats'])} beats, {sum(len(b['say'].split()) for b in story['beats'])} spoken words)")
