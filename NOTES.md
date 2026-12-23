# Notes

## Status (2026-12-23)
- Pipeline works end to end in a 2-core arm64 sandbox with a 120 s command limit, run step by step:
  v2 reel rendered (46.5 s, -14.2 LUFS, pacing report clean, layout QA clean).
- Verified here: fetch (2 articles + a 404), setup `check`, `clone` (pinned commits, fresh dir), `npm`, `libs`
  (fresh run fetched libatk/libatspi/libXcomposite/libXdamage into a temp dir and ldd came back clean), `verify`;
  render steps voice / align / timeline / mix / shots / status / join / sheet / qa.
- Not re-run here: setup `chromium`, `venv`, `kokoro`, `parakeet` on a clean machine (this sandbox reused the install
  made for the first reel via `.vendor/env.local`); `reel.sh` / `render.sh all` in one go (needs > 120 s).
  Their logic is the upstream kit/setup.sh's, with the manual workarounds from the first run built in.

## Decisions
- Upstream packs are cloned at pinned commits by setup.sh, not vendored: keeps their licences/authorship clear and
  the repo small. Our renderer (`render_frames.js`) is a copy of the engine's render.js with the Lilita One font wait
  (the one-line engine edit from the first reel) and a QA mode, so the upstream checkout stays unmodified.
- Times live in the voice, not in code: every animation/SFX hangs off a cue word.
- Scores are always labelled opinion; wikiHow gives none.

## Known gaps
- Characters are castfig stick rigs (big round heads, stick limbs), simpler than flat-vector "explainer" people.
- Beat types beyond the ranked list (step, myth_fact, meter) pass `tests/smoke.sh` (fake word timings, stills, layout QA)
  but haven't been used in a full voiced reel yet.
- `fetch_wikihow.py`'s Wayback fallback returned an older page layout with no steps for the test article; the
  print-view fallback and `--html` work.
- Kokoro sometimes reads a label-first line ("Brains.") with a long pause; the beat caps catch it.
