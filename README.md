# Ghost Queue

An offline stranger-to-stranger gift relay for the Cloud9 x JetBrains "Sky's The Limit" hackathon 2026, Category 3 (Event Mini Game). This is a separate submission from Dry Run; Dry Run remains the priority and Ghost Queue is cut first if it slips.

Each visitor sees “The last player left you a gift,” completes a 60-second relay leg with that stranger's ghost replayed beside them, then leaves one gift for the next visitor. The ghost is a deterministic comparison; the differentiator is the visible stranger-to-stranger gift handoff, not “race the ghost.”

Original names, art and assets only. No Riot Games or Cloud9 IP, logos or likenesses; no GRID data. Not affiliated with or endorsed by Cloud9, Riot Games, or JetBrains.

Each gift uses an icon and text label as well as a distinct color, so identifying help does not depend on color alone.

**Play it:** https://ghostqueue.hayaix.tech

## Play

Needs Node 20 or newer to build. Build once before taking the booth machine offline:

```bash
npm install
npm run build
npm run preview
```

Then open `http://127.0.0.1:4173` and press Space or tap `PLAY`. The car follows the road; hold ← or → (or `A`/`D`, a gamepad stick, or a side of the screen) to drift across it, and let go to straighten. After 60 seconds, choose one gift and place it on the road for the next player.

| Key | What it does |
| --- | --- |
| `R` or `Esc` | Back to the first screen. An unfinished run is not saved; on the result screen a shield is left |
| `B` on the first screen | Opens the crowd screen |
| `M` | Mute |
| `Shift+R` on the first screen | Clears saved runs and starts from the four seeded ones |

**Crowd screen:** put `board.html` on a second display, in a window of the same browser. It shows the chain, who helped whom and the top runs, and lights up when a gift is used. It needs no network.

The built game uses only files in `dist/`: no accounts, network calls, remote fonts, CDNs, or external assets. Serve that folder with a local static server (`file://` blocks module scripts). Runs and the leaderboard stay in browser local storage. During a leg, 25 seconds without input returns to attract mode without committing that leg or changing the chain/board.

## Develop

```bash
npm run dev        # Vite dev server
npm test           # unit tests (ghost determinism, gift rules, turn flow)
npm run typecheck
```

Status: complete and checked by automated runs; the five-person playtest has **not been run**. See `docs/DESIGN.md` for the rules, `docs/PLAYTEST_GATE.md` for checks and the playtest sheet, `docs/ai-workflow.md` and `docs/WORKFLOW_LOG.md` for how JetBrains tools were used, `docs/DEPLOYMENT.md` for the live demo, and `submission/` for the entry. `tools/video/make.sh` rebuilds the demo video.

## Licence

MIT, see `LICENSE`.
