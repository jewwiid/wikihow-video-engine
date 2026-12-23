---
name: wikihow-hook-writer
description: >-
  Write and score the opening (spoken line + on-screen text) of a vertical explainer reel made from a
  wikiHow article: zodiac compatibility, relationship advice, how-to listicles. Five variants, a scored
  table, one recommendation. Adapted from the xplainAI hook-writer (four-killer audit, no invented stats).
---
# wikiHow Hook Writer

The hook is the first spoken sentence plus the on-screen title of beat 1 (`hook_stage` in the story file).
It decides whether anyone sees beat 2, so it gets its own pass before the rest of the script is final.

## Inputs
- `article.json` from `scripts/fetch_wikihow.py` (title, bold step sentences, bullets, reader polls, expert Q&A).
- The format you picked (ranked list / compatibility meter / myth vs fact / steps) and the payoff (the verdict, the
  last step, the fact that beats the myth). A hook must promise the payoff the video actually delivers.

## Hard rules (a variant that breaks one is dropped, not scored)
1. **Traceable.** Every claim in the hook comes from the article: a bold step sentence, a bullet, the expert's
   answer, or a poll. Paraphrase is fine; a stronger claim than the source is not ("attract each other" is in the
   article; "keep falling for each other" and "soulmates" are not).
2. **No invented stats.** A number in the hook must be a number in the article, with its population available on the
   same frame or the next one ("69% of 855 Scorpio readers in a wikiHow poll", never "69% of Scorpios").
3. **Debate, not rage-bait.** Tension between signs / partners / choices is the point; contempt for a sign, a gender or
   a group is not. Both sides get a fair hearing somewhere in the video.
4. **Scores are opinion.** If the hook quotes a score ("7/10"), the score beat must carry an on-screen opinion label.
5. **PG.** wikiHow's sex-compatibility sections become "chemistry"; nothing explicit on screen or in the voice.
6. **No clickbait the video doesn't pay off** in its own runtime (the payoff lands before the CTA).

## The format's rules (what the scoring checks)
- **Tension or contradiction lands by 1.5 s** of spoken audio: "shouldn't work", "everyone gets this wrong",
  "the one thing that ends it". Measure it: `timeline.py` reports when the story's `hook.tension_cue` word starts.
- **Name the viewer in the first three words.** For zodiac content the sign names *are* the "this is you" signal:
  "Sag and Scorpio..." beats "Fire and water..." because a Sag stops for "Sag". For how-tos, name the situation
  ("Your sourdough won't rise?").
- **On-screen hook text <= 7 words**, split over two lines (white line + yellow line), readable in 1.5 s.
  The spoken hook can be longer than the screen text; they should not be identical word for word.
- **One open loop.** A question ("So why do they attract?"), a gap ("the one thing that ends it") or a contradiction,
  answered by the payoff beat. Never two.
- **Loop-friendly when possible:** if the last line can run straight into the first ("...Because on paper," ->
  "Sag and Scorpio shouldn't work."), write the hook so it can be the end of that sentence.

## Pattern library for wikiHow topics
| Pattern | Zodiac / relationship example | How-to example |
|---|---|---|
| Contradiction | "Sag and Scorpio shouldn't work. So why do they attract?" | "You're told to rinse rice. Not for this." |
| Bold claim (from the expert) | "The second a Scorpio gets controlling, Sag is gone." | "Your plant isn't thirsty. It's drowning." |
| Ranked promise | "Sag and Scorpio, rated in four rounds." | "Five ways to fix a squeaky door, ranked." |
| Poll stat | "855 Scorpios were asked what matters most." | "Most readers get step one wrong." (only if a poll says so) |
| POV / you | "POV: you're a Sag who fell for a Scorpio." | "POV: the cake sank again." |
| Myth vs fact | "Everyone says Scorpios are cold. wikiHow's astrologer disagrees." | "Myth: cold water boils faster." |

## Workflow
1. List the article's tensions: opposite traits, the expert's sharpest sentence, the biggest problem section,
   any poll. Note the article id (`s6.1`, `qa1`, `s6.1.b2`) next to each.
2. Write **5 variants**, at least 4 different patterns. For each: the spoken line, the on-screen text, the tension
   word, the source ids.
3. Drop any variant that breaks a hard rule.
4. **Score each variant 0-2 on five criteria (max 10):**
   - **Tension timing:** 2 = tension word spoken by 1.5 s (estimate 2.6 words/s; confirm after TTS), 1 = by 2.5 s, 0 = later / none.
   - **Four-killer audit** (from xplainAI): Delay, Confusion, Irrelevance, Disinterest. 2 = all pass, 1 = one flag, 0 = two or more. Quote the words that fail.
   - **Viewer signal:** 2 = the sign(s) / situation in the first 3 words, 1 = in the first sentence, 0 = not at all.
   - **Truth:** 2 = traceable at the source's strength, 1 = slight stretch, 0 = overclaims or contradicts the article (drop it).
   - **Screen fit:** 2 = on-screen <= 7 words and one clear idea, 1 = 8-9 words or two ideas, 0 = more.
5. Mark one **Recommended** with a one-line reason. Ties: prefer the variant that sets up the payoff and the loop.
6. Put the winner in the story file: beat 1 `say`, `title` / `title2`, and `hook.tension_cue`. Keep the table in the
   example folder (`hooks.md`).
7. After the voice is rendered, `timeline.py` checks the tension time and the on-screen word count. If the tension
   lands late, cut words before it (not the tension itself) and re-voice.

## Output
```
--- Hooks for: <article title> | format: <ranked list ...> | payoff: <verdict ...> ---
| # | Pattern | Spoken | On screen | Tension word | Timing | 4-killer | Signal | Truth | Screen | Total |
...
Recommended: #N - <reason>
```

## Credit
Adapted from the xplainAI `hook-writer` skill (pattern library, guardrails, four-killer audit), which itself credits
blacktwist/social-media-skills (MIT) and artemnovitckii/content-skills (MIT). AI-news specifics (model names,
benchmarks, "AI brain" vocabulary) removed; zodiac / relationship / how-to rules added.
