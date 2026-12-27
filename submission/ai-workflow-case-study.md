# AI-powered workflow story: building Ghost Queue with Junie and JetBrains tools

*Bonus entry for the Cloud9 × JetBrains "Sky's The Limit" hackathon 2026. Ghost Queue is a solo project. The raw logs are [`docs/ai-workflow.md`](../docs/ai-workflow.md), written by Junie, and [`docs/WORKFLOW_LOG.md`](../docs/WORKFLOW_LOG.md).*

## In short

The first version had the right loop, but its main idea was easy to miss. **Junie** reworked the game around a single gift, using the JetBrains IDE's MCP server to edit, inspect, build and test. A second AI coding agent built the first version, then checked Junie's version in a real browser and fixed what the tests had missed.

## Who did what

| Tool | Work |
| --- | --- |
| Junie | The gift-first rework: a first screen that names the gift, one gift instead of two, optional names, gamepad support, the Chain of Nine celebration and the idle reset. New tests for gift pickup and saved turns |
| JetBrains IDE's MCP server | Used by Junie for an editor change, inspections of `src/game.ts`, the build, and tests in the IDE terminal |
| IntelliJ IDEA 2026.3 | Command-line inspections of the first version. On 27 December, with the project open: the saved test and build configurations, and inspections of all the source files, run by an AI coding agent through the IDE's MCP server |
| Second AI coding agent | First version, startup fix, steering change, crowd screen, browser checks and video |
| Project owner | Chose to build the entry, ran the Junie session, and approved committing and publishing |

## What Junie changed

**The task:** make the gift between strangers unmistakable, support keyboard, touch and gamepad, and keep finished turns while dropping abandoned ones.

- **Before:** two gifts per turn. The first screen gave only a count, such as "left you 2 gifts".
- **After:** the first screen names the gift, such as "left you a charge pad", and you leave exactly one.
- **Checks at that point:** 24 tests passed, the type check and build passed, and the IDE inspection of `src/game.ts` showed no warnings. We repeated that inspection on 27 December, for the reason given under "What did not work".

## What IntelliJ IDEA found

| Finding | Decision |
| --- | --- |
| Unused function in `src/session.ts` | Removed |
| Two fields in `src/game.ts` that never change | Made read-only |
| Redundant variable in `src/game.ts` | Inlined |
| "Two dots" in a comment in `src/bots.ts` | Rejected; it was range notation, not a typing error |
| Eight "unused" CSS names in `board.html` | Rejected; the code adds them while the page runs |

## What passing tests did not show

1. **The game froze on its first screen.** The first animation frame can carry a time slightly older than the game's start, so the clock went below zero and the loop stopped. All unit tests were passing. Opening the built page in a browser showed it, and a regression test now covers it.
2. **It was too hard for a slow player.** Simulated players with delayed reactions got stuck on the walls. The car now follows the bends by itself, and steering moves it across the road.
3. **The result panel covered the road** where players place their gift. It now sits inside the track.

## What did not work

- Running a saved test configuration through the IDE failed with "not found", although the file was in the repository. The tests ran in the IDE terminal instead. On 27 December the same configuration ran in the IDE and all 29 tests passed.
- **An empty inspection report meant nothing.** On 27 December the IDE reported no problems at all, even in a file we broke on purpose. The project had no IDE module, so nothing was being inspected. We added one, confirmed that the planted mistakes were reported, and inspected everything again, including Junie's version of `src/game.ts`. Neither version had real warnings.
- On the first day the IDE's MCP server was not running, so inspections ran from the command line.
- JetBrains Air was not used.

## Lessons

- **Test the checker.** A clean report counts only if the tool can also find a planted mistake.
- **Give the agent one clear outcome.** "Make the gift unmistakable" led to removing a feature, which improved the game more than adding one.
- **A green test run is not a working game.** The worst bug was visible only in a browser.
- **Log failures as they happen.** The failed attempts are what make the rest of the log believable.
