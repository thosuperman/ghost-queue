# Methodology: how Ghost Queue answers the booth brief

## The problem

Category 3 asks for a quick game that anyone can start without a tutorial, that resets cleanly, and that keeps fans entertained at a booth. Most booth games serve one player at a time. The people waiting have nothing to do with the person playing, and a leaderboard only remembers the best few.

Ghost Queue makes the queue itself the game. Each player gets help from the person before them and leaves help for the person after.

## Approach

1. **One idea, three steps.** Receive a gift, drive for 60 seconds, leave one gift. An early version offered two gifts per turn; it was cut to one so the exchange is easy to see.
2. **A real link between players.** The last player's ghost is an exact replay of their run, not a recording of positions. The game simulates 60 fixed steps per second with no randomness, so a saved run is only the steering inputs and the gifts received. The final score is recalculated from that log.
3. **A reason to use the gift.** Using it adds a link to the Chain of Nine and raises the score multiplier by 0.25, up to ×3.25. Missing it breaks the chain.
4. **Something to watch.** A second window shows the chain, who helped whom and the top runs. It lights up when a gift is used, so the person who left it can see it happen.
5. **Built for an unattended machine.** Everything runs from static files and is stored in the browser, with no server or network. Walking away at any point returns the game to its first screen.

## The gamer skill

The run rewards holding a racing line: reading the bend early, drifting for coins and the gift, and straightening in time to avoid hazards. The previous player's ghost gives a live comparison on the same track.

## How we tested it

| Question | Method | Result |
| --- | --- | --- |
| Is a replay exact? | Automated tests compare a run with its replay | Pass |
| Is one turn short enough for a queue? | Full-speed turns by key press and by touch event | About 66 s and 69 s |
| Does it keep working offline? | 20 autopilot turns at 6× speed with the browser offline | 20 finished, no errors, no network requests |
| Can a slow player still succeed? | Simulated players with 0.2, 0.35 and 0.6 s of reaction delay | All reached the gift and out-scored doing nothing |
| Does it recover when someone leaves? | Scripted walk-aways mid-run and at the result | Mid-run saves nothing; at the result it leaves a shield |

The simulated players are a model, not evidence about people. No playtest with people has been run yet, and no physical touchscreen or gamepad has been tried. `docs/PLAYTEST_GATE.md` has the plan and its pass marks.
