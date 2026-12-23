# Demo video

`make.sh` rebuilds `submission/demo-video.mp4` and its captions from the real game. It needs `ffmpeg` and a Playwright install, and no other Vite dev server running for this project.

```bash
GQ_PLAYWRIGHT=/path/to/playwright/index.mjs PW_CHANNEL=chrome bash tools/video/make.sh
```

Narration uses Deepgram when `DEEPGRAM_API_KEY` is set in the environment or in a `.env` file one level above the repository (kept out of git), and macOS `say` otherwise. Only the text in `script.json` is sent.
