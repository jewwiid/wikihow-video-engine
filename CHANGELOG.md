# Changelog

## 0.1.0 (2026-12-23)
First packaging of the Sag x Scorpio pipeline as a reusable repo.
- `fetch_wikihow.py`: wikiHow URL -> article.json (stdlib only): title, intro, sections, bold steps, bullets, reader
  polls (parsed: sample / percent / finding), Expert Q&A, experts + credentials, dates, tips/warnings. Fallbacks:
  print view, Wayback, `--html`. Tested on the Sag/Scorpio article and on Make-Pancakes.
- Templates generalised from the one-off reel: hard-coded shot times replaced by **cue words** resolved after
  alignment (`timeline.py`), so any re-voice re-times picture and sound. Beat types: hook_stage, split, score (+15 gags),
  deal_breaker, poll (count-up), verdict, cta (loop handoff), plus new step, myth_fact, meter.
- `mix.py`: SFX and music driven by timeline events instead of a hand-typed list of seconds.
- Hook + pacing rules (adapted from xplainAI) written as skills **and** enforced in `timeline.py` (pacing_report.md).
- Layout QA by code: every fillText's screen box is recorded and checked against the safe area (`render.sh qa`).
- Setup split into < 100 s steps, resumable downloads, Python unzip/untar (no unzip/bzip2 needed), `linux_libs.py`
  for Chromium's missing libraries without root.
- Example: v1 (original) and v2 (rules applied) of Sag x Scorpio; v2 rendered and QA'd.
