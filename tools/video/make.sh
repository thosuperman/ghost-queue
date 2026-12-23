#!/bin/bash
# Rebuild submission/demo-video.mp4 (and .srt) from the real game.   bash tools/video/make.sh [WORK_DIR]
# Needs ffmpeg and Playwright (GQ_PLAYWRIGHT=/path/to/playwright/index.mjs, PW_CHANNEL=chrome to use installed Chrome).
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WORK=${1:-$(mktemp -d)}
mkdir -p "$WORK/tts"
python3 - "$ROOT/tools/video" "$WORK/tts" <<'PY'
import json, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, sys.argv[1])
from tts import speak
d = json.loads((Path(sys.argv[1]) / 'script.json').read_text())
with ThreadPoolExecutor(4) as pool:
    print('narration engine:', set(pool.map(lambda s: speak(s['text'], f"{sys.argv[2]}/{s['id']}.aiff", d['voice'], d['rate']), d['scenes'])))
PY
rm -rf "$WORK/cap"
node "$ROOT/tools/video/capture.mjs" "$WORK/cap" "$WORK/tts"
python3 "$ROOT/tools/video/assemble.py" "$WORK/cap" "$WORK/tts" "$ROOT/submission/demo-video.mp4"
