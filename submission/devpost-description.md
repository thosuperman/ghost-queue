# Devpost submission text: Ghost Queue

Copy each section into the matching Devpost field.

**Project name:** Ghost Queue

**Tagline:** A one-minute booth game where every player finds a gift from the last stranger, and leaves one for the next.

**Category:** 3 — Event Mini Game

**Links**
- Live demo: https://ghostqueue.hayaix.tech (no sign-in; works on desktop, and on a phone held sideways)
- Crowd screen: https://ghostqueue.hayaix.tech/board.html (open it in the same browser as the game)
- Repository: https://github.com/thosuperman/ghost-queue
- Video: https://youtu.be/7EulMzQAPeg
- AI-powered workflow story (bonus): https://github.com/thosuperman/ghost-queue/blob/main/submission/ai-workflow-case-study.md

---

## Inspiration

Booth games are lonely. You play for a minute, see a score, and walk away. A leaderboard only remembers the best player; everyone else leaves no trace.

A queue is a line of strangers who never meet. We wanted each one to do something small and kind for the next, and to let them see it land.

## What it does

- **Receive.** The first screen says what the last player left you: "Lucky Moth left you a charge pad." One button starts the game, with no login or tutorial.
- **Drive.** A 60-second lap run. The car follows the road by itself. Hold a side to drift, let go to straighten. Collect coins, avoid hazards and drive through the gift. The last player's ghost drives beside you, replayed exactly.
- **Give.** Choose one gift (shield, skip gate, decoy or charge pad), add a name if you like, and place it anywhere on the road for the next player.
- **Chain of Nine.** Using the last player's gift adds a link and raises the score multiplier, up to ×3.25. Missing it breaks the chain. The ninth link gets a celebration, and a new chain starts.
- **Crowd screen.** A second window for the queue shows the chain with everyone's name, which gifts helped whom, and the top runs. The moment a gift is used, it lights up: "Mina's shield just helped a stranger!" Mina, still standing nearby, sees it.

It is made for an unattended booth. Walk away mid-run and it returns to the first screen without breaking the chain. Walk away before leaving a gift and it leaves a shield for you. One key resets it between players.

## How we built it

- **TypeScript, Canvas and Vite**, with no runtime dependencies. The whole build is a few static files.
- **Exact ghosts.** The game runs a fixed 60-steps-per-second simulation with no randomness. A run is saved as its steering inputs plus the gifts it received, and replaying those gives the same frames. The final score is recalculated from that log.
- **Offline.** Runs are kept in the browser. The crowd screen gets live updates from the game window through the browser itself, so no server or network is needed.
- **Always someone before you.** Four autopilot runs fill the queue on first launch, so the first real player also gets a gift, a ghost and a live chain.
- **Accessible.** Keyboard, touch, mouse and gamepad controls. Every gift has an icon and a label as well as a colour, from a palette chosen for colour-blind players.
- Sound effects are generated in the browser. All names, art and code are original.

## JetBrains tools

- **Junie** did the main rework on 23 December 2026: it made the gift the headline, cut the choice from two gifts to one, and added names, coins, gamepad support and the idle reset.
- Junie worked through the **JetBrains IDE's MCP server**: editor changes, code inspections, the build, and tests in the IDE terminal.
- **IntelliJ IDEA** command-line inspections found an unused function and two fields that should be read-only, which we fixed.
- With the project open in **IntelliJ IDEA 2026.3**, the saved test and build configurations pass, and inspections show no warnings in the TypeScript code.
- Not everything worked, and the log says so: IDEA's first inspection report was empty because the project was not set up as a module. A file broken on purpose exposed that, and we fixed the setup and inspected again. See `docs/ai-workflow.md` and `docs/WORKFLOW_LOG.md`.
- Another AI coding agent, working under review, built the first version, the crowd screen and the browser checks.

## Challenges

- **A frozen first screen.** The first animation frame can carry a slightly older time than the game's start. The clock went below zero and the game stopped for good, on most loads in our checks. Unit tests had not caught it; opening the real page did.
- **Too hard for newcomers.** In the first version the player had to steer round every bend. Simulated players who reacted late spent the run scraping the wall, and one who did nothing covered 3% of the ghost's distance. The car now follows the bends by itself, and steering moves it across the road. In simulation, players with 0.2 to 0.6 seconds of delay all reach the gift and clearly out-score doing nothing.
- **Hiding the thing you must tap.** The result panel covered most of the road where players place the gift. Both panels now sit inside the track.

## What we checked

- 29 automated tests cover exact replay, gifts, scoring, the chain, saved data, steering and the crowd screen.
- 20 turns with the browser offline: all finished, with no errors and no network requests. The autopilot played them at 6× speed.
- Full-speed turns by key press and by touch took about 66 and 69 seconds from Play to result.
- **Not checked yet:** we have not run a playtest with people, or tried a physical touchscreen or gamepad.

## What's next

- Test with real queues and tune the difficulty from what we see.
- More tracks, and an event-wide chain across several machines.

---

**Methodology write-up:** `submission/methodology.md`

**Testing instructions:** Open the demo and press Space or tap Play. Steer with ← and →, A and D, or by holding a side of the screen. For the crowd screen, press `B` on the first screen, or open `/board.html` in a second window of the same browser. `R` resets, `M` mutes, and `Shift+R` on the first screen clears saved runs.

*Not affiliated with Cloud9, Riot Games, or JetBrains.*
