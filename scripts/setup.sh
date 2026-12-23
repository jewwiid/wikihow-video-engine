#!/usr/bin/env bash
# One-time install, split into steps so no single command runs much over ~100 s (agent sandboxes often kill
# commands at 120 s). Run `scripts/setup.sh all` on a normal machine, or each step in order in a sandbox:
#
#   scripts/setup.sh check      ffmpeg, Node 18+, Python 3.10-3.13, git, curl
#   scripts/setup.sh clone      upstream packs, pinned: claude-animation-skills (/stick-figure engine) + castfig
#   scripts/setup.sh npm        Playwright (+ three.js) into the pack's kit/node_modules
#   scripts/setup.sh chromium   Playwright's Chromium, downloaded + unzipped by hand (its own installer can hang)
#   scripts/setup.sh libs       Linux only: if Chromium can't start for missing libs (libatk, libatspi, libXcomposite,
#                               libXdamage ...) and you have no root/apt, pull Debian packages into .vendor/libs
#   scripts/setup.sh venv       Python venv with kokoro-onnx, sherpa-onnx, numpy, scipy, soundfile
#   scripts/setup.sh kokoro     Kokoro voice model (~330 MB) + voices
#   scripts/setup.sh parakeet   Parakeet word-timing model (~650 MB, tar.bz2 unpacked with Python's tarfile: no bzip2 needed)
#   scripts/setup.sh verify     launches Chromium, loads both models, prints what's missing
#
# Big downloads use `curl -C -` so a step killed by a time limit resumes where it stopped: just run it again.
# Everything lands in $WHV_VENDOR (default <repo>/.vendor, git-ignored). Already have an install? Skip setup and write
# .vendor/env.local with ANIM_SKILLS=..., CASTFIG=..., PLAYWRIGHT_BROWSERS_PATH=..., LD_LIBRARY_PATH=... instead.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$HERE/env.sh"
mkdir -p "$WHV_VENDOR"
ANIM_REPO=https://github.com/artemnovitckii/claude-animation-skills; ANIM_REV=e225238a715e5533c0c8f1579eb159a2b849760a
CAST_REPO=https://github.com/BarakBurger/castfig;                   CAST_REV=4bd92b742028228dc585998960561ebc4c49f817
CURL=(curl -fL --retry 3 --connect-timeout 20)
say() { printf '\033[1m== %s\033[0m\n' "$*"; }

check() {
  local ok=1
  command -v ffmpeg >/dev/null || { echo "missing ffmpeg (mac: brew install ffmpeg; debian: apt install ffmpeg)"; ok=0; }
  command -v node >/dev/null && node -e 'process.exit(+process.versions.node.split(".")[0] >= 18 ? 0 : 1)' || { echo "need Node 18+"; ok=0; }
  command -v git >/dev/null || { echo "missing git"; ok=0; }
  command -v curl >/dev/null || { echo "missing curl"; ok=0; }
  PYV=""; for c in python3.13 python3.12 python3.11 python3.10 python3; do
    p=$(command -v $c 2>/dev/null) || continue
    "$p" -c 'import sys; sys.exit(0 if (3,10) <= sys.version_info[:2] <= (3,13) else 1)' && { PYV=$p; break; }
  done
  [ -n "$PYV" ] && echo "python for the voice: $PYV" || { echo "need Python 3.10-3.13 for kokoro-onnx (mac: brew install python@3.12)"; ok=0; }
  [ $ok = 1 ] && echo "check ok" || exit 1
}
clone() {
  for spec in "$ANIM_REPO $ANIM_REV $WHV_VENDOR/claude-animation-skills" "$CAST_REPO $CAST_REV $WHV_VENDOR/castfig"; do
    set -- $spec
    [ -d "$3/.git" ] || git clone -q "$1" "$3"
    git -C "$3" fetch -q origin "$2" 2>/dev/null || true
    git -C "$3" checkout -q "$2" && echo "$(basename "$3") @ ${2:0:7}"
  done
}
npm_() { (cd "$KIT" && npm install --silent --no-audit --no-fund) && echo "node_modules ok"; }
chromium() {
  export PLAYWRIGHT_BROWSERS_PATH; mkdir -p "$PLAYWRIGHT_BROWSERS_PATH"
  local plan; plan=$(cd "$KIT" && npx --yes playwright install --dry-run chromium)
  printf '%s\n' "$plan" | awk '/Install location:/ { if (d != "") print d "\t" u; d = $0; sub(/^.*Install location: */, "", d); u = "" }
    /Download (url|fallback [0-9]+):/ { u = u " " $NF } END { if (d != "") print d "\t" u }' | sort -u |
  while IFS=$'\t' read -r dir urls; do
    [ -n "$dir" ] || continue; [ -f "$dir/INSTALLATION_COMPLETE" ] && { echo "have $(basename "$dir")"; continue; }
    local zip="$WHV_VENDOR/$(basename "$dir").zip" got=0
    for u in $urls; do "${CURL[@]}" -C - -o "$zip" "$u" && { got=1; break; }; done
    [ $got = 1 ] || { echo "download failed for $(basename "$dir")"; exit 1; }
    rm -rf "$dir"; mkdir -p "$dir"
    python3 -c "import zipfile,sys,os
z=zipfile.ZipFile(sys.argv[1])
for i in z.infolist():
    p=z.extract(i,sys.argv[2]); m=(i.external_attr>>16)&0o777
    if m: os.chmod(p,m)" "$zip" "$dir"
    touch "$dir/INSTALLATION_COMPLETE"; rm -f "$zip"; echo "installed $(basename "$dir")"
  done
}
libs() {
  [ "$(uname)" = Linux ] || { echo "not Linux: nothing to do"; return; }
  local bin; bin=$(ls -d "$PLAYWRIGHT_BROWSERS_PATH"/chromium_headless_shell-*/chrome-linux/headless_shell 2>/dev/null | head -1)
  [ -n "$bin" ] || { echo "run the chromium step first"; exit 1; }
  python3 "$HERE/linux_libs.py" "$WHV_VENDOR/libs" "$bin"
}
venv() {
  local PYV=""; for c in python3.13 python3.12 python3.11 python3.10 python3; do
    p=$(command -v $c 2>/dev/null) || continue
    "$p" -c 'import sys; sys.exit(0 if (3,10) <= sys.version_info[:2] <= (3,13) else 1)' && { PYV=$p; break; }; done
  [ -x "$KIT/.venv/bin/python" ] || "$PYV" -m venv "$KIT/.venv"
  "$KIT/.venv/bin/python" -m pip install -q --timeout 30 --retries 5 --upgrade pip
  "$KIT/.venv/bin/python" -m pip install -q --timeout 30 --retries 5 numpy scipy soundfile kokoro-onnx sherpa-onnx && echo "venv ok"
}
kokoro() {
  local M="$KIT/models" K=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0; mkdir -p "$M"
  for f in kokoro-v1.0.onnx voices-v1.0.bin; do
    [ -s "$M/$f" ] && [ ! -f "$M/$f.partial" ] && { echo "have $f"; continue; }
    touch "$M/$f.partial"; "${CURL[@]}" -C - -o "$M/$f" "$K/$f" && rm -f "$M/$f.partial" && echo "got $f"
  done
}
parakeet() {
  local M="$KIT/models" P=sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8; mkdir -p "$M"
  [ -s "$M/$P/tokens.txt" ] && { echo "have $P"; return; }
  "${CURL[@]}" -C - -o "$WHV_VENDOR/$P.tar.bz2" "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$P.tar.bz2"
  python3 -c "import tarfile,sys; tarfile.open(sys.argv[1],'r:bz2').extractall(sys.argv[2])" "$WHV_VENDOR/$P.tar.bz2" "$M" && rm -f "$WHV_VENDOR/$P.tar.bz2" && echo "unpacked $P"
}
verify() {
  local ok=1
  [ -d "$ENGINE" ] && [ -f "$CASTFIG/cast.js" ] || { echo "upstream packs missing (clone)"; ok=0; }
  [ -d "$NODE_PATH/playwright" ] || { echo "playwright missing (npm)"; ok=0; }
  node -e "require('playwright').chromium.launch().then(b=>{console.log('chromium launches');return b.close()}).catch(e=>{console.log('chromium FAILS: '+e.message.split('\n').find(l=>/error while loading|not found/.test(l))||e.message.slice(0,200));process.exit(1)})" || ok=0
  "$VPY" -c "import kokoro_onnx, sherpa_onnx, scipy, soundfile; print('python voice stack ok')" || ok=0
  ls "$KIT/models/kokoro-v1.0.onnx" "$KIT/models/voices-v1.0.bin" "$KIT"/models/sherpa-onnx-nemo-parakeet*/tokens.txt >/dev/null || { echo "models missing (kokoro / parakeet)"; ok=0; }
  [ $ok = 1 ] && echo "verify ok: ready to render" || { echo "verify found problems (see above)"; exit 1; }
}
case "${1:-all}" in
  check) check ;; clone) clone ;; npm) npm_ ;; chromium) chromium ;; libs) libs ;; venv) venv ;;
  kokoro) kokoro ;; parakeet) parakeet ;; verify) verify ;;
  all) check; clone; npm_; chromium; libs; venv; kokoro; parakeet; verify ;;
  *) echo "unknown step $1"; exit 1 ;;
esac
