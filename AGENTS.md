# Agent instructions (Codex, Claude Code, any coding agent)

This repo turns a wikiHow article URL into a vertical animated explainer reel. Read and follow, in order:
1. `skills/wikihow-reel/SKILL.md`: the end-to-end procedure and the hard rules (traceable claims, no invented stats,
   scores labelled as opinion, credit wikiHow + the expert, PG, no paid APIs).
2. `skills/wikihow-hook-writer/SKILL.md`: 5 hook variants, scored, one recommended.
3. `skills/wikihow-pacing/SKILL.md`: word budget, WPM, beat caps, visual rhythm, stat moment, loop.
4. `docs/story-format.md`: the story JSON you write.
Worked example: `examples/sag-scorpio/` (article.json -> hooks.md -> script.md -> story.json -> caption.txt).

Setup: `scripts/setup.sh all` (or the steps one by one if your shell kills commands at ~120 s). Then `. scripts/env.sh`.
Render: `scripts/reel.sh <story.json> <reel-dir>` or `scripts/render.sh <reel-dir> <step>` step by step.
Never push, post or publish; never call paid APIs. Leave `.vendor/` (installs) and `*.mp4` out of git.
