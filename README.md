# Ghost Queue

An offline stranger-to-stranger gift relay for the Cloud9 x JetBrains "Sky's The Limit" hackathon 2026, Category 3 (Event Mini Game). This is a separate submission from Dry Run; Dry Run remains the priority and Ghost Queue is cut first if it slips.

Each visitor sees “The last player left you a gift,” completes a 60-second relay leg with that stranger's ghost replayed beside them, then leaves one gift for the next visitor. The ghost is a deterministic comparison; the differentiator is the visible stranger-to-stranger gift handoff, not “race the ghost.”

Original names, art and assets only. No Riot Games or Cloud9 IP, logos or likenesses; no GRID data. Not affiliated with or endorsed by Cloud9, Riot Games, or JetBrains.

Each gift uses an icon and text label as well as a distinct color, so identifying help does not depend on color alone.

## Play

Needs Node 20 or newer to build. Build once before taking the booth machine offline:

```bash
npm install
npm run build
npm run preview
```

Then open `http://127.0.0.1:4173`. Attract screen has one large `PLAY` button. Steer with the left/right arrows or `A`/`D`, a gamepad left stick, or by holding the left/right side of the screen. On the result screen, choose one gift and place it on the road; the optional display name is attached to the gift the next stranger receives. `R` or `Esc` abandons an unfinished leg without saving it (on the result screen it leaves the default shield), `M` mutes, and `Shift+R` on the attract screen clears local data and reseeds the demo.

The built game uses only files in `dist/`: no accounts, network calls, remote fonts, CDNs, or external assets. Serve that folder with a local static server (`file://` blocks module scripts). Runs and the leaderboard stay in browser local storage. During a leg, 25 seconds without input returns to attract mode without committing that leg or changing the chain/board.

## Develop

```bash
npm run dev        # Vite dev server
npm test           # unit tests (ghost determinism, gift rules, turn flow)
npm run typecheck
```

Status: core loop implemented; the five-person cold playtest gate is **pending** and heavy polish is on hold until it is run. See `docs/DESIGN.md` for the loop and rules, `docs/PLAYTEST_GATE.md` for the scorecard, `docs/DEMO_SCRIPT.md` for the capture outline, and `docs/ai-workflow.md` for dated, truthful IDE/agent evidence. `docs/WORKFLOW_LOG.md` is an earlier historical log.

## Licence

MIT, see `LICENSE`.
