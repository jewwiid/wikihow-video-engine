---
name: wikihow-pacing
description: >-
  Pacing and narration rules for 45-60 s vertical wikiHow explainer reels: word budget, WPM, beat length caps,
  a visual change every 2-3 s, one stat moment with a count-up, payoff before CTA, loop-friendly ending, plain
  spoken English. Checked automatically by scripts/timeline.py (pacing_report.md). Adapted from xplainAI.
---
# wikiHow Pacing

## Targets (all checked by `scripts/timeline.py`, which writes `<reel>/pacing_report.md`)
| Rule | Target | Why |
|---|---|---|
| Spoken words | **120-145** | 45-60 s at a lively but followable pace |
| Speaking rate | **140-160 WPM** over the voiceover (first word to last) | faster loses the facts, slower loses the scroller |
| Video length | **45-60 s** | the list format needs ~6 beats of content plus hook, stat, verdict, CTA |
| Hook tension | spoken **by 1.5 s** (`hook.tension_cue`) | see wikihow-hook-writer |
| On-screen hook | **<= 7 words** per title card | readable in the first 1.5 s |
| Visual change | at least every **2-3 s** (the report flags any gap > 3.0 s) | a cue word that pops a chip, a gag, a cut |
| Stat moment | **exactly one** count-up (`poll` beat, `role: stat`) | one number people remember beats four they don't |
| Payoff before CTA | the `payoff` beat (verdict / last step / the fact) sits right before the `cta` | the CTA asks for a tag after the viewer got what was promised |
| Loop | last line ends open ("...Because on paper,") and the tail after the last word is **<= 1.0 s** | rewatches count; the CTA beat eases back to the hook's frame 1 |

### Beat length caps (seconds on screen, by `role`)
| role | cap | typical words |
|---|---|---|
| hook | 5.5 | 12-16 |
| context | 5.0 | 9-13 |
| item (one category / list entry) | 6.0 | 10-15 |
| step (how-to) | 6.5 | 12-16 |
| myth (myth vs fact pair) | 6.5 | 12-16 |
| deal_breaker | 6.5 | 12-15 |
| stat | 5.5 | 9-13 |
| payoff | 4.0 | 8-11 |
| cta | 4.0 (incl. tail) | 4-8 |

When a beat runs over: first cut words that the screen already shows (planet names, numbers, labels: **let the visual
carry the exact fact while the voice says what it means**), then merge sentences (every full stop costs Kokoro
~0.3-0.6 s), then split the beat in two. Don't speed the voice up past 1.1.

## Writing for the ear (from xplainAI plain-English narration)
- **Friend-at-coffee test.** If a word sounds like a horoscope column, a textbook or a press release, swap it:
  "mutable sign" -> "easygoing", "co-ruled by Mars and Pluto" -> skip it (or a chip), "complement each other" ->
  "balance each other out".
- **One idea per beat, short sentences** (4-12 words). Label-first category beats work: "Chemistry. Sag is
  spontaneous..." The label is the header card, so it is spoken once and shown at the same moment.
- **Contractions and plain numbers.** "it's", "doesn't"; "sixty-nine percent" (spelled out for the voice, shown as
  69% through `caption_swaps`).
- **Connect beats** with "But / So / Yet / The catch?" instead of a dry list. The deal-breaker beat plays the role of
  xplainAI's "The catch?" beat: the honest problem, stated plainly.
- **Faithful, not louder.** Simpler never means stronger: "can make it work" must not become "perfect match"; a
  wikiHow "may" stays a "may" (or "can"). Expert words go to the expert ("the second someone becomes controlling,
  Sagittarius tends to run away" -> "The second it gets controlling, Sag runs" + an on-screen expert credit).
- **Playback beats:** if a beat plays real audio (a clip, a sound that is the point), give it silence: say "Listen."
  then stop the narration. Playback time does not count toward WPM. (Rare in wikiHow reels; kept from xplainAI.)

## Visual rhythm
- Every 2-3 s something new must happen on screen, driven by a **cue word** in the story file: a chip pops on the
  word it names, a gag starts on the verb ("falls" drops the heart, "runs" snaps the rope), the header lands on the
  label word. Cut on section changes (whip on every other beat), never mid-sentence.
- Chips repeat the spoken word or compress it (2-4 words, CAPS). Never put a sentence on a chip.
- Captions: 2-3 words, sentence case, current word yellow, inside the safe area (y 1400). They are generated from the
  word timings, so they are in sync by construction; the QA step checks order and minimum on-screen time.

## The one stat moment
Pick the strongest number the article has (usually a wikiHow reader poll: sample size, percent, finding). Lead the
beat with the number so the count-up starts on the first word, show the population under it ("of 855 Scorpio
readers") and the source footnote ("Source: wikiHow ..."). If the article has no number, don't make one up: drop the
`poll` beat and let the verdict / meter be the visual climax.

## Loop-friendly ending
The CTA line ends open and is written to flow into the hook ("Tag your Sag or Scorpio. Because on paper..." ->
"Sag and Scorpio shouldn't work."). Set `loopTitle` on the CTA beat to the hook's first title and `set: "hook"` so the
last 0.35 s eases back to frame 1 (same set, rest poses, the hook's title). Story `tail` <= 1.0.

## Checklist before rendering pictures
- [ ] `pacing_report.md` has no flags (or each flag is a conscious choice written in NOTES).
- [ ] Words 120-145, WPM 140-160, duration 45-60 s.
- [ ] Tension by 1.5 s, on-screen hook <= 7 words.
- [ ] No beat over its cap; longest stretch without a visual change <= 3 s.
- [ ] One stat moment, payoff right before the CTA, open last line, tail <= 1 s.

## Credit
Adapted from the xplainAI `plain-english-explainer-narration` (135-160 WPM, one idea per beat, friend-at-coffee test,
playback beats, faithful simplification) and `ai-explainer-video` (word-triggered animation, inter-beat pauses, QA
gate) skills. AI-news beat structure (proof / reveal / how it works / how it helps) replaced by the format structures in
wikihow-reel; AI vocabulary swaps replaced by astrology / relationship ones.
