#!/usr/bin/env bash
# Render a reel folder: voice -> align -> timeline (+ pacing audit) -> mix -> parallel shot render -> join + mux -> sheet + QA.
#   scripts/render.sh <reel-dir> <step> [args]
# Steps (each one finishes well under ~100 s, except `all`, so agents with a per-command time limit can run them one by one):
#   voice [voice] [speed]  Kokoro TTS of script.json (defaults from story.json voice, else af_heart 1.08); trims silence
#   align                  Parakeet word timings -> audio/words_new.json + web/words.js
#   timeline               cue words -> timeline.json + web/timeline.js; writes pacing_report.md (hook/pacing rules)
#   mix                    synth music + SFX + ducked voice -> audio/mix.wav
#   shots [workers]        starts the shot render in the BACKGROUND (default workers = CPU count, max 4) and returns
#   status                 how many shots are done; exits 0 when all are
#   join                   concat shots + mux audio (limiter + loudnorm -14 LUFS) -> <reel>/<slug>.mp4
#   sheet                  contact sheet every 4 s from the final mp4 (scripts/contact_sheet.sh)
#   qa                     text-box layout + caption QA (render_frames.js qa + qa_check.py)
#   all                    everything above in order, waiting for the shots (needs no command time limit)
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$HERE/env.sh"
DIR="$(cd "${1:?usage: render.sh <reel-dir> <step>}" && pwd)"; STEP="${2:-all}"
cd "$DIR"
SLUG=$(python3 -c "import json;print(json.load(open('story.json')).get('slug','reel'))")
nshots() { python3 -c "import json;print(len(json.load(open('timeline.json'))['beats']))"; }

voice() {
  local v s; v=${1:-$(python3 -c "import json;print(json.load(open('story.json')).get('voice',{}).get('id','af_heart'))")}
  s=${2:-$(python3 -c "import json;print(json.load(open('story.json')).get('voice',{}).get('speed',1.08))")}
  "$VPY" "$ENGINE/tools/tts_kokoro.py" "$v" "$s"
  cp audio/vo_kokoro.wav audio/vo.wav
  ffmpeg -v error -y -i audio/vo.wav -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse" audio/vo_trim.wav && mv audio/vo_trim.wav audio/vo.wav
}
align() { rm -f audio/words_ref.json; "$VPY" "$ENGINE/tools/align.py" audio/vo.wav; }
timeline() { python3 "$HERE/timeline.py" "$DIR"; }
mix() { "$VPY" mix.py; }
shots() {
  # renders only the shots that are missing (delete seg/ or pass FRESH=1 to start over); workers are fully
  # detached ( setsid nohup ... & ) so they survive the end of this command in sandboxes with a time limit
  local W=${1:-$(nproc 2>/dev/null || sysctl -n hw.ncpu)}; [ "$W" -gt 4 ] && W=4
  local N; N=$(nshots); [ "${FRESH:-0}" = "1" ] && rm -rf seg; mkdir -p seg; rm -f seg/*.part.mp4
  local todo=(); for ((i = 0; i < N; i++)); do [ -f "seg/shot_$(printf %02d $i).mp4" ] || todo+=("$i"); done
  [ ${#todo[@]} -eq 0 ] && { echo "all $N shots already rendered"; return 0; }
  for ((w = 0; w < W; w++)); do
    ids=""; for ((k = w; k < ${#todo[@]}; k += W)); do ids="${ids:+$ids,}${todo[$k]}"; done
    [ -n "$ids" ] && ( cd "$DIR" && setsid nohup node "$HERE/render_frames.js" segments "$ids" > "seg/log$w.txt" 2>&1 < /dev/null & )
  done
  echo "rendering ${#todo[@]} of $N shots with $W workers in the background; poll with:  render.sh $DIR status"
}
status() { local N d; N=$(nshots); d=$(ls seg/shot_??.mp4 2>/dev/null | wc -l | tr -d ' '); echo "$d/$N shots done"; grep -h "err\]\|failed" seg/log*.txt 2>/dev/null | head -5 || true; [ "$d" -eq "$N" ]; }
join() {
  local N; N=$(nshots); [ "$(ls seg/shot_??.mp4 | wc -l | tr -d ' ')" -eq "$N" ] || { echo "not all shots are rendered"; exit 1; }
  for f in seg/shot_??.mp4; do echo "file '$PWD/$f'"; done > seg/list.txt
  ffmpeg -v error -y -f concat -safe 0 -i seg/list.txt -c copy silent.mp4
  ffmpeg -v error -y -i silent.mp4 -i audio/mix.wav -map 0:v -map 1:a -c:v copy \
    -af "alimiter=limit=0.8:attack=2:release=60,loudnorm=I=-14:TP=-1.5:LRA=9" \
    -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart "$SLUG.part.mp4"
  mv "$SLUG.part.mp4" "$SLUG.mp4"; echo "done: $DIR/$SLUG.mp4"
  ffprobe -v error -show_entries format=duration:stream=width,height,codec_name -of compact "$SLUG.mp4"
}
sheet() { bash "$HERE/contact_sheet.sh" "$SLUG.mp4" contact_sheet.jpg 4; }
qa() { node "$HERE/render_frames.js" qa 0.5 >/dev/null && python3 "$HERE/qa_check.py" "$DIR"; }
case "$STEP" in
  voice) shift 2; voice "$@" ;; align) align ;; timeline) timeline ;; mix) mix ;;
  shots) shift 2; shots "$@" ;; status) status ;; join) join ;; sheet) sheet ;; qa) qa ;;
  all) voice; align; timeline; mix; shots; until status >/dev/null; do sleep 10; done; join; sheet; qa || true ;;
  *) echo "unknown step $STEP"; exit 1 ;;
esac
