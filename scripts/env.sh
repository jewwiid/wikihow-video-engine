# Source me:  . scripts/env.sh
# Where the upstream packs, Node modules, Chromium, voice models and extra Linux libs live.
# setup.sh installs everything under $WHV_VENDOR (default: <repo>/.vendor) and writes .vendor/env.local;
# point the variables at an existing install instead by editing .vendor/env.local.
WHV_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")/.." && pwd)"
export WHV_ROOT
export WHV_VENDOR="${WHV_VENDOR:-$WHV_ROOT/.vendor}"
[ -f "$WHV_VENDOR/env.local" ] && . "$WHV_VENDOR/env.local"
export ANIM_SKILLS="${ANIM_SKILLS:-$WHV_VENDOR/claude-animation-skills}"
export CASTFIG="${CASTFIG:-$WHV_VENDOR/castfig}"
export KIT="${KIT:-$ANIM_SKILLS/kit}"
export ENGINE="${ENGINE:-$ANIM_SKILLS/skills/stick-figure/engine}"
export NODE_PATH="${NODE_PATH:-$KIT/node_modules}"
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$WHV_VENDOR/pw}"
export VPY="${VPY:-$KIT/.venv/bin/python}"
if [ -d "$WHV_VENDOR/libs/usr/lib" ]; then
  for d in "$WHV_VENDOR"/libs/usr/lib/*-linux-gnu "$WHV_VENDOR"/libs/lib/*-linux-gnu; do [ -d "$d" ] && LD_LIBRARY_PATH="$d${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"; done
fi
if [ -n "${LD_LIBRARY_PATH:-}" ]; then export LD_LIBRARY_PATH; fi
