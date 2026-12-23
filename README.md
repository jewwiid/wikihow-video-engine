# wikiHow Video Engine

Turn a **wikiHow article URL** into a **45-60 s vertical (1080x1920, 30 fps) animated explainer reel**: flat
stage sets, stick-rig characters, a free local voice, word-synced captions, synthesised music and SFX, plus a contact
sheet, a pacing report, a layout QA report and a ready-to-paste caption. Built for zodiac-compatibility, relationship
and how-to listicles. Agent-ready: an AI coding agent can run the whole thing from the skills in `skills/`.

It packages the pipeline that made the Sag x Scorpio reel (`examples/sag-scorpio/`) and adds the xplainAI house rules
for hooks and pacing, enforced by code (`scripts/timeline.py`) rather than by memory.

```
wikiHow URL -> fetch_wikihow.py -> article.json -> (agent: facts, format, hooks, script, storyboard) -> story.json
  -> build_reel.py -> voice (Kokoro) -> align (Parakeet) -> timeline + pacing audit -> mix -> parallel shot render
  -> join + mux (-14 LUFS) -> contact sheet + layout/caption QA -> <slug>.mp4 + caption.txt
```

## Quickstart (one command, after setup)
```bash
scripts/setup.sh all                     # once: upstream packs, Playwright Chromium, Kokoro + Parakeet models (~1 GB)
scripts/reel.sh examples/sag-scorpio/story.json reels/sag    # -> reels/sag/sag_scorpio_v2.mp4 (+ contact_sheet.jpg)
```
New article:
```bash
python3 scripts/fetch_wikihow.py "https://www.wikihow.com/<Article>" -o work/<slug>/article.json
# write work/<slug>/story.json following skills/wikihow-reel/SKILL.md (an agent does this part)
scripts/reel.sh work/<slug>/story.json reels/<slug>
```

## Requirements
- macOS or Linux (arm64 or x86_64)
- ffmpeg (with libx264), Node 18+, Python 3.10-3.13 (Kokoro's onnx package doesn't support 3.14 yet), git, curl
- ~1.5 GB disk for models + Chromium. No GPU, no accounts, no paid APIs.
- Linux without root: `scripts/setup.sh libs` fetches Chromium's missing shared libraries from Debian into
  `.vendor/libs` (the fix that made the first render work in a sandbox).

## Repo map
| path | what |
|---|---|
| `skills/wikihow-reel/SKILL.md` | end-to-end agent procedure + hard rules |
| `skills/wikihow-hook-writer/SKILL.md` | 5 scored hook variants (adapted from xplainAI hook-writer) |
| `skills/wikihow-pacing/SKILL.md` | word budget, WPM, beat caps, visual rhythm, stat moment, loop (adapted from xplainAI) |
| `scripts/fetch_wikihow.py` | URL -> article.json (standard library only; print-view / Wayback / saved-HTML fallbacks) |
| `scripts/setup.sh` | install, in steps that each finish in < ~100 s (resumable downloads) |
| `scripts/build_reel.py` | story.json -> reel folder (engine + castfig + our templates) |
| `scripts/render.sh` | `voice align timeline mix shots status join sheet qa` (or `all`) |
| `scripts/reel.sh` | build + render everything in one go |
| `scripts/timeline.py` | cue words -> seconds; writes `pacing_report.md` (hook + pacing rules) |
| `scripts/render_frames.js` | Playwright frame renderer: stills / per-beat segments / QA text boxes |
| `scripts/qa_check.py` | safe area (x 100-980, y 220-1500), text overflow, caption order/length |
| `scripts/contact_sheet.sh` | one frame every 4 s from the mp4, safe-area box drawn |
| `scripts/linux_libs.py` | missing Chromium libs -> Debian packages, no root |
| `templates/web/` | `sets.js` (stage sets, props, badge, chips, meter, titles), `beats.js` (beat types), `main.js` (compositor, captions, QA hooks), `index.html` |
| `templates/audio/mix.py` | music + SFX driven by the timeline, voice ducking |
| `docs/story-format.md` | the story JSON schema |
| `tests/smoke.sh` | renders every non-list beat type with fake word timings (no voice models needed) + layout QA |
| `examples/sag-scorpio/` | article.json, hooks.md, script.md (v1 vs v2), story.json (v2), story_v1.json, caption.txt, contact sheets, pacing + QA reports |

## Using it from an agent
- **Claude Code**: open the repo; `CLAUDE.md` -> `AGENTS.md` -> the three skills. Or symlink `skills/*` into
  `~/.claude/skills/` and ask: "make a reel from <wikiHow URL>".
- **Codex / other agents**: `AGENTS.md` is the entry point. Every step is a plain shell command with files in and
  files out, so any agent with a shell can run it.
- **Sandboxes with a per-command time limit** (e.g. 120 s): run `setup.sh` and `render.sh` step by step. `render.sh
  shots` starts detached workers and returns at once; poll `render.sh <reel> status`, then `join`.
- Typical timings on a 2-core arm64 sandbox: voice 35 s, align 10 s, timeline < 1 s, mix 3 s, shots ~3-4 min
  (background), join 5 s, sheet 10 s, QA 30 s.

## Content rules (also in the skill; they are not optional)
- **Always credit wikiHow and the named expert** in the caption ("Source: wikiHow, "<title>", with astrologer
  Angel Eyedealism") and on screen where their words or data appear.
- **Scores are opinion.** wikiHow does not score compatibility. Any x/10, meter or ranking is our editorial read and
  is labelled on screen ("Scores are our opinion, not wikiHow's") and in the caption.
- **Every claim traceable** to the article (each beat lists its article ids); **no invented stats**.
- **Keep it PG**: sex-compatibility sections become "chemistry".
- wikiHow text and images are copyrighted by wikiHow, Inc.: the reel paraphrases short facts with credit and draws
  everything itself; it never reuses wikiHow's illustrations.

## Credits and licences
- **/stick-figure engine** from [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills)
  (MIT, (c) 2026 Artem Novitckii): canvas library, stick rig, Kokoro TTS + Parakeet alignment scripts, render loop.
  Pinned at `e225238`, cloned by `setup.sh`, not vendored. `scripts/render_frames.js` is adapted from its `tools/render.js`.
- **castfig** from [BarakBurger/castfig](https://github.com/BarakBurger/castfig) (MIT, (c) 2026 Barak Kedem): character
  builds, outfits, hair, skin tones. Pinned at `4bd92b7`, cloned by `setup.sh`.
- **Kokoro** voice: model [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0) via
  [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT). Voice used: `af_heart`.
- **Parakeet** word timings: NVIDIA `parakeet-tdt-0.6b-v2` (CC-BY-4.0) via [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (Apache-2.0).
- **Playwright** (Apache-2.0) + Chromium for rendering; **ffmpeg** for encoding.
- **Fonts** (SIL Open Font License 1.1): Lilita One (`templates/fonts/`, licence included), Poppins and Lora (from the engine).
- Hook and pacing rules adapted from the xplainAI skills (hook-writer, plain-english-explainer-narration,
  ai-explainer-video), which credit blacktwist/social-media-skills (MIT) and artemnovitckii/content-skills (MIT).
- This repo's own code has no licence file yet: add one before publishing.
- Music and sound effects are synthesised in `mix.py` (numpy/scipy), no samples.
