# Story file format (`story.json`)

One JSON file describes a whole reel: what is said, what is shown, and which spoken word triggers each thing.
There are **no hard-coded times**: `scripts/timeline.py` turns cue words into seconds after the voice is aligned, so
re-voicing (new speed, new line) re-times every animation and SFX automatically.

Worked example: `examples/sag-scorpio/story.json` (v2, the current cut) and `story_v1.json` (the first cut, same
format, for comparison).

## Top level
| key | type | meaning |
|---|---|---|
| `slug` | string | output name: `<reel>/<slug>.mp4` |
| `format` | string | `ranked_list` \| `compat_meter` \| `myth_fact` \| `steps` (informational; the beats decide the picture) |
| `series_tag` | string | gold tag top-left on every frame (`"ZODIAC MATCH #1"`); omit for none |
| `source` | object | `url`, `title`, `expert`, `expert_credential`, `updated`, `article_json`: used for credits and caption |
| `voice` | object | `engine: "kokoro"`, `id` (Kokoro voice, e.g. `af_heart`, `am_michael`, `bf_emma`), `speed` (1.0-1.1) |
| `caption_swaps` | object | spoken words -> caption text, multi-word allowed: `{"sixty-nine percent": "69%", "eight hundred fifty-five": "855"}` |
| `cast` | object | `A` and `B`: the two characters (below) |
| `hook` | object | `tension_cue` (word whose start is checked against 1.5 s), `pattern`, `variants` (path to hooks.md) |
| `loop` | object \| null | set for loop-friendly endings: `last_line_ends`, `runs_into`. Enables the tail/open-line checks |
| `lead` | number | seconds a beat starts before its first word (default 0.08) |
| `tail` | number | seconds after the last word (default 1.5; <= 1.0 for loops) |
| `beats` | array | one per voiceover line, in order (below) |

## Cast (`cast.A`, `cast.B`)
castfig options (see castfig's README for the full lists) plus four of ours:
| key | values |
|---|---|
| `persona` | `bold` (open arms, grin; default for A) \| `cool` (arms crossed, half-lidded smirk; default for B) |
| `prop` | `bow` (bow in hand + quiver: Sagittarius) |
| `emblem` | chest patch: `scorpion` \| `flame` \| `drop` \| `heart` \| `star`; `emblemCol` colour |
| castfig | `build` (slim, athletic, muscular, broad, curvy, petite), `skin`, `hair`, `hairCol`, `beard`, `outfit` (tee, sport, leather, knit, hoodie ...), `cols` [top, bottom], `earrings`, `earringCol`, `glasses` |
`name` is informational.

## Beat (common keys)
| key | meaning |
|---|---|
| `id` | short name, used in reports |
| `type` | a beat type below |
| `role` | `hook` \| `context` \| `item` \| `step` \| `myth` \| `deal_breaker` \| `stat` \| `payoff` \| `cta`: sets the length cap and the music mood |
| `say` | the voiceover line (spoken form: numbers as words) |
| `tr` | transition **out of** this beat: `cut` (default) or `whip` (motion-blur slide + whoosh) |
| `cues` | `{ name: spec }`: named moments in this line (syntax below) |
| `source` | article ids this line rests on (`s2.1`, `s6.1.b2`, `qa1`): the traceability rule |
| `opinion` | `true` when the beat shows an invented score: the video must label scores as opinion |
| everything else | the beat type's params (below) |

### Cue spec
| spec | resolves to |
|---|---|
| `"word"` | start of the first word in this line whose letters match (case and punctuation ignored; `"Jupiter-ruled"` works) |
| `"word#2"` | the second match ("what **it** knows. **It** works" -> `"It#2"`) |
| `"word+0.3"` / `"word-0.2"` | offset in seconds |
| `"@1.2"` | 1.2 s after the beat starts |
| `"end-0.5"` | 0.5 s before the beat ends |
Chips and gags refer to cues **by name** (`"at": "spontaneous"`), so give each cue a name equal to its word when you
can. A missing word stops `timeline.py` with a list of the words that line actually has.

### Chips (`chips: [...]`) and gags (`gags: [...]`)
Chip: `{text, at, until?, row?, x?, y?, align?, size?, icon?, bg?}`. `text` in CAPS, 2-4 words; `at`/`until` are cue
names; `row` stacks chips (row 0 at y 550, +70 per row, left column x 280); `icon`: `heart | check | x | star | fire | drop`.
Chips shrink to fit (max 860 px) so they never overflow.

Gag: `{type, at, until?, ...}`, a character action that starts on a cue:
| type | what happens | extra |
|---|---|---|
| `jump` | A hops with both arms up | |
| `a_skeptical` / `b_skeptical` | flat mouth, raised brow | |
| `step_together` | both step in and hold hands | |
| `float_heart` | a heart rises between them | |
| `fall_heart` | a heart drops onto B, bounces, B is smitten | |
| `walk_in` | A walks in from off-screen, looks flat until `warm`, then smiles with a growing heart | `warm` (cue), `dur` |
| `point_up` | A points at the sky (Jupiter set) | |
| `crystal_ball` | B holds a glowing crystal ball | |
| `bubbles` | two speech bubbles | `texts: [a, b]` |
| `high_five` | both raise a hand, burst | |
| `talk` | A talks with a waving hand | |
| `heart_sleeve` | heart on A's sleeve + a bubble of hearts | |
| `quiet` | B crosses arms, "..." bubble | |
| `cheer` | both wave | |
| `blush` | both blush | |

## Beat types and their params
Sets (`set`): `stage` (curtains, string lights; `curtain` colour), `campfire`, `night_city`, `jupiter`, `cafe`,
`red_stage`, `party`. `layout: "swap"` puts B on the left.

| type | params | cues it reads |
|---|---|---|
| `hook_stage` | `title` + `title2` (lines: `"TEXT"` or `["TEXT", "yellow"\|"red"\|"#hex"]`), `iconA`/`iconB` (`flame drop heart star scorpion`), `set`, `curtain` | `icon_a`, `icon_b`, `a_wave`, `b_brow`, `title2`, `heart` |
| `split` | `left`/`right` gradient pairs, `labelA`/`labelB`, `stamp` (e.g. RARE PAIR), `title`, `title2`, `chips` | `label_a`, `label_b`, `stamp`, `step` |
| `score` | `score` (0-10), `title`, `sub`, `set`, `layout`, `chips`, `gags` | any |
| `deal_breaker` | `title`, `main` (big chip), `chips`, `footnote`, `set` | `main`, `tug`, `run`, `jealous` |
| `poll` | `label`, `value`, `suffix` (`%`), `sub` (population line), `answer`, `emblem`, `footnote` | `number` (count-up start), `sub`, `answer` |
| `verdict` | `score`, `out` (`/10`), `chip`, `footnote` (defaults to the opinion label), `title` | `score`, `chip` |
| `cta` | `title`, `iconA`/`iconB`, `set` (`"hook"` = mirror the hook's stage), `curtain`, `loopTitle` (the hook's first title) | |
| `step` | `n`, `title`, `sub`, `set`, `chips`, `gags` | any |
| `myth_fact` | `myth`, `fact` (sentences on cards), `set`, `gags` | `myth`, `fact` |
| `meter` | `score`, `title`, `chips`, `footnote`, `set`, `gags` | `score` |

`score`, `verdict` and `meter` beats show invented numbers: keep `opinion: true` and the opinion footnote.

## What gets generated
`build_reel.py` -> `script.json` (the `say` lines), `web/story.js`. `render.sh align` -> `audio/words_new.json`,
`web/words.js`. `timeline.py` -> `timeline.json` / `web/timeline.js` (beat spans, resolved cues, events for the SFX
mixer) and `pacing_report.md`. `mix.py` reads `timeline.json` for every whoosh, pop and sting.

## Adding a beat type
Add `BEATS.<name> = (ctx, lt, t, B) => {...}` to `templates/web/beats.js` (`B.p` = params, `B.at` = cue times,
`B.start/end`), draw in world space with `drawSet` + `fig`/`poseScene`, then `ctx.setTransform(1,0,0,1,0,0)` for UI.
Give named cues a sound in `templates/audio/mix.py` (`SPECIAL`) if a pop isn't right. Keep text inside x 100-980,
y 220-1500; `render.sh qa` checks it.
