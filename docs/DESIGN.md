# Ghost Queue: booth game

## Core loop

One visitor at a time, about 60 seconds per leg, no tutorial. The first screen makes the gift handoff the headline.

1. **Attract.** Large `PLAY` button; “THE LAST PLAYER LEFT YOU A GIFT”; a named example such as “Mina left you a shield”; one-line steer/leave-help instruction; previous ghost and gift marker visible. Space/Enter, click/tap, or gamepad A starts.
2. **Run (60 s).** Original loop track; the car cruises and follows the bends by itself. Holding a side (arrows/A-D, gamepad left stick, or a screen half) drifts it across the road and letting go straightens it. Five hazards and six coins are deterministic; the coins sit off the centre line and come back each lap. The road edge is a wall that slows the car but cannot trap it.
3. **Receive help.** The previous stranger's chosen display name and gift type are shown in a banner as the marker is collected (for example, “Mina left you a shield”). Each gift has an icon and text label as well as a distinct, color-blind-conscious color; the message never relies on hue alone. The seeded first gift is tested to be reachable within the first 20 seconds; the attract screen already demonstrates the gift.
4. **Ghost as context.** The previous stranger's input log is replayed as a translucent car; a live distance gap is shown. It is not the headline mechanic: the visitor receives help from the previous stranger and then becomes the helper for the next one.
5. **Result and give back.** Score, chain position and multiplier, followed by one gift choice and optional display name. Click/tap a gift and a road position, or use arrows/D-pad and Space/gamepad A. If a completed result is left idle for 25 seconds, a default shield is committed for the next player.
6. **Pass it on.** Local leaderboard and next-player handoff. Idle for 12 seconds returns to attract. `R`/`Esc` abandons an unfinished leg without affecting the saved chain or leaderboard; on a completed result it commits the default gift.

## Gift rules

- Each turn leaves exactly 1 gift (`MAX_GIFTS_LEFT`), at most 30 px off the road centre.
- Types: **Shield** (absorbs the next crash), **Skip gate** (jumps you 14 % of a lap ahead), **Decoy** (removes the next two hazards ahead for the rest of your run), **Charge pad** (2.5 s speed boost).
- A gift only reaches the **next** player and can be collected once. A run is a pure function of its saved gift layout and fixed-step inputs.
- **Chain of Nine.** Collecting help from the previous stranger extends the shared chain by one; skipping it breaks the chain to zero. A ninth completed leg receives the full ×3.25 score multiplier, shows a celebration, and stores the next player's starting chain as zero.
- Each coin is worth 50 points before the chain multiplier. Score is `(distance in px / 10 + collected points + 300 if ahead of the previous ghost) × multiplier`.
- The previous stranger's record counts whether the next player used their help (`helped`). The "SENT!" screen names who helped you.

## Crowd screen

`board.html` is for a second display in the same browser. It reads the saved queue (`src/board-model.ts`) and receives live messages from the game window over a `BroadcastChannel` (`src/live.ts`). It shows the current chain with names, who helped whom, the top runs, and a full-width highlight at the moment a gift is used. That is the giver's reward: they usually finish their turn only a minute before it happens.

## Determinism

`src/sim.ts` is a fixed 60 Hz step with no randomness or wall-clock input. A run stores a run-length-encoded input log and the original gift layout it received. Replaying that pair reproduces the same frames; `tests/determinism.test.ts` checks frame-by-frame parity including after encode/decode. Collectibles occupy a fixed course layout and are included in the deterministic simulation and score. The result screen re-simulates the log instead of trusting live state.

## Seeded strangers (solo path)

On first load, four autopilot strangers (`src/bots.ts`) are generated with the same simulation, each using the gifts the previous one left. This lets a lone visitor see a previous run, a named gift, and a live chain immediately. They are flagged `seeded`; `Shift+R` on attract clears local data and reseeds.

## How this differs from other ghost games

The core differentiator is a stranger-to-stranger gift: the previous visitor's choice changes the next run, and the next visitor chooses help for someone they will never meet. The previous run supplies context and a deterministic ghost, but user-facing copy leads with receiving and leaving help, not “race the ghost.”

## Booth and release boundaries

- QR share card, daily or event-wide leaderboards.
- More tracks or music; sound effects are synthesised and use no external assets.
- Physical touchscreen/gamepad testing (scripted touch events only so far) and fresh cold playtests; see `docs/PLAYTEST_GATE.md`. Automation is not a substitute for the gate.
- GRID data (optional, not used).
- Opening `dist/index.html` by double-click does not work (browsers block module scripts from `file://`); serve the folder instead.

## Offline and QA

The built `dist/` contains the complete runtime. It makes no network requests and uses local storage for the queue and leaderboard. The game returns to attract after 25 seconds of no activity during a run without committing it; a completed result idle for 25 seconds is saved with a default shield.

`tests/determinism.test.ts` verifies ghost replay parity. The current unit suite also checks pickup/score, named gifts, ninth-leg rollover, persistence, idle threshold, and a 25-turn logic-only soak. Scripted browser runs, including 20 offline turns, are recorded in `docs/PLAYTEST_GATE.md`.

`?autoplay` makes the page play whole turns by itself; add `&fast` to run it 6× faster. Use it for automation only, not as evidence of cold usability.
