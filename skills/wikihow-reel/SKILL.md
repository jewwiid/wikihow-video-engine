---
name: wikihow-reel
description: >-
  Turn a wikiHow article URL into a 45-60 s vertical (1080x1920) animated explainer reel with stick-rig characters,
  a free local voice (Kokoro), word-synced captions, synthesised music/SFX, a contact sheet and a ready caption.
  End-to-end agent procedure: fetch -> facts -> format -> script (hook + pacing rules) -> storyboard -> render -> QA -> caption.
---
# wikiHow Reel

Repo layout this skill drives (paths relative to the repo root):
`scripts/fetch_wikihow.py` -> `article.json`; you write `story.json` (docs/story-format.md); `scripts/build_reel.py`
makes the reel folder; `scripts/render.sh <reel> <step>` renders; `scripts/contact_sheet.sh` and `render.sh qa` check it.
Load **wikihow-hook-writer** and **wikihow-pacing** alongside this skill: they own the hook and the pacing numbers.

## Hard rules (never break these)
1. **Every claim traceable to the article.** Each beat lists the article ids it rests on in `"source"` (`s4.1`,
   `s6.1.b2`, `qa1`). If you can't point at one, cut the claim.
2. **No invented stats.** Numbers only from the article (polls, the expert, the steps), with their population on screen.
3. **Invented scores are labelled.** wikiHow does not score compatibility; any x/10, meter or ranking is our editorial
   read and the video says so on screen ("Scores are our opinion, not wikiHow's") and in the caption.
4. **Credit wikiHow and the named expert** on screen (footnote on the stat beat and/or the expert's beat) and in
   `caption.txt` ("Source: wikiHow, with astrologer <Name>").
5. **PG.** Sex-compatibility sections become "chemistry"; no explicit lines, gestures or props.
6. **No paid APIs.** Kokoro (local) for the voice, Parakeet (local) for word timings, everything else synthesised.

## 0. Setup (once per machine)
`scripts/setup.sh all`, or step by step in a sandbox with a per-command time limit:
`check, clone, npm, chromium, libs, venv, kokoro, parakeet, verify` (each step < ~100 s; download steps resume if
killed, just rerun). Then `. scripts/env.sh` in every shell that renders.

## 1. Fetch the article
```
python3 scripts/fetch_wikihow.py "<wikihow url>" -o work/<slug>/article.json
```
Plain HTTP GET with a browser User-Agent, parsed with the standard library: title, intro, section headings, each
step's **bold sentence** + body + bullets, **reader polls** (sample, percent, finding), **Expert Q&A** (question,
answer, who), tips/warnings, **author / expert names + credential**, published / **updated** dates, reference count.
If blocked or empty it tries wikiHow's **print view** (`?printable=1`, returns HTTP 404 with the full article: fine),
then the Wayback Machine. Still nothing? Save the page with a browser (or a browser agent) and run
`--html saved.html`. Never write the script from memory of the topic.

## 2. Extract facts
Make a fact list (keep it in NOTES or the story's `notes`): one line per usable fact with its id. Mark:
- the **tension** (opposites, the "biggest problems" section, the expert's sharpest line) -> hook + deal-breaker;
- the **one number** (a reader poll is ideal) -> the stat beat;
- the **resolution** ("can make it work if...", the final step) -> the payoff;
- the **expert** and their credential -> on-screen credit.

## 3. Pick the format
| Article shape | Format | Beat types (templates/web/beats.js) |
|---|---|---|
| "Are X and Y compatible" with Love / Sex / Emotional / Intellectual / Communication sections | **Ranked list** (one score per category, verdict) | `hook_stage`, `split`, `score` x 3-5, `deal_breaker`, `poll`, `verdict`, `cta` |
| One overall "how compatible" question | **Compatibility meter** | `hook_stage`, `meter`, `score` x 2-3, `verdict`, `cta` |
| "Signs / myths / things people get wrong" | **Myth vs fact** | `hook_stage`, `myth_fact` x 3-4, `poll`?, `verdict` or fact payoff, `cta` |
| Numbered how-to | **Steps** | `hook_stage`, `step` x 3-6, `poll`?, payoff step, `cta` |
Pick 3-5 middle beats: what fits 120-145 spoken words. Leave the rest of the article out; that is fine.

## 4. Write the script (hook + pacing rules)
- Hook: follow **wikihow-hook-writer**: 5 variants, scored table, recommended one; save as `hooks.md`.
- Body: follow **wikihow-pacing**: 120-145 words, one idea per beat, label-first category lines ("Chemistry. ..."),
  deal-breaker as the honest catch, number first in the stat line, payoff right before the CTA, open last line for
  the loop. Write numbers as words in `say` and map them back for captions with `caption_swaps`.
- Keep a `script.md` with each line, its beat id and its source ids.

## 5. Storyboard -> story.json
Write the story file (schema: docs/story-format.md; worked example: examples/sag-scorpio/story.json). For each beat:
type, role, `say`, the set, chips (2-4 CAPS words each) and gags keyed to **cue words** that are actually in the
line (a chip pops on the word it names; a gag starts on its verb). Aim for a cue every 1.5-2.5 s. Cast A is the
"bold" partner, B the "cool" one; give each an emblem / prop (castfig options: build, skin, hair, outfit, cols ...).

## 6. Render
```
. scripts/env.sh
python3 scripts/build_reel.py work/<slug>/story.json reels/<slug>
scripts/render.sh reels/<slug> voice       # Kokoro, ~35 s for 10 lines
scripts/render.sh reels/<slug> align       # Parakeet word timings, ~10 s
scripts/render.sh reels/<slug> timeline    # cues -> times + pacing_report.md   <- fix flags here, before pictures
node scripts/render_frames.js stills 1,5,9 (from the reel folder)   # cheap preview frames, seconds each
scripts/render.sh reels/<slug> mix         # music + SFX + ducked voice
scripts/render.sh reels/<slug> shots       # background workers; poll:
scripts/render.sh reels/<slug> status      # until N/N
scripts/render.sh reels/<slug> join        # concat + mux, -14 LUFS
```
On a machine without command limits: `scripts/reel.sh <story.json> <reel-dir>` does it all.
Changing a line means re-running voice -> align -> timeline -> mix -> shots (shots skips beats already rendered;
`FRESH=1` re-renders all, which you need after a voice change because every beat's timing moves).

## 7. QA (never skip)
- `scripts/render.sh <reel> sheet` -> `contact_sheet.jpg`, one frame **every 4 s** with the safe-area box drawn.
  Open it and look: characters readable, nothing cut off, chips not covering faces, the score label visible.
- `scripts/render.sh <reel> qa` -> `qa_report.md`: every text box inside the **safe area x 100-980, y 220-1500**, no
  text wider than 880 px (overflow), captions in order and on screen >= 0.25 s (captions are built from the word
  timings, so they are in sync by construction; if alignment matched few words, `align` prints it: re-voice).
- `pacing_report.md` clean (or the exceptions written in NOTES).
- Loudness: `ffmpeg -i <mp4> -af ebur128 -f null -` -> about -14 LUFS.
- Re-read every on-screen number and name against `article.json`.

## 8. caption.txt
```
<hook line, reworded for text, with an emoji or two>

<one line per beat: "Chemistry 7/10: spontaneous meets intense">
<the stat with its population: "69% of 855 Scorpio readers in a wikiHow poll put loyalty first.">
Verdict: <score>, <condition>. (Scores are our opinion, not wikiHow's.)

<CTA: "Tag your Sag or Scorpio">

Source: wikiHow, "<article title>", with <credential> <Expert Name> (updated <date>)
<5-10 hashtags>
```

## Hand-off
Report: the mp4 path, contact sheet path, caption.txt, pacing numbers (words, WPM, duration, hook tension time) and
anything the QA flagged. Nothing is posted by this skill.
