# Workflow log

What each tool actually did, including what did not work. Dated entries, newest last.

## 2026-12-19

- **JetBrains IDE MCP server (`idea`)**: the session tried to use it and it failed to connect (`ECONNREFUSED`; the IDE was not running with its MCP server enabled). Nothing was done through it. Failure, not retried.
- **IntelliJ IDEA 2026.3 headless inspections** (`/Applications/IntelliJ IDEA.app/Contents/bin/inspect.sh`, run from the command line, not from the IDE UI): ran against the project once. First attempt failed only because I wrapped it in `timeout`, which does not exist on macOS; second attempt finished with exit 0. I supplied a profile with five JS/TypeScript inspections; the output also contained spelling/grammar results from the IDE's default profile, so I am not certain the custom profile was applied in full. Findings and decisions:
  - Unused function `recordInputs` in `src/session.ts`: accepted, deleted.
  - Two fields in `src/game.ts` could be `readonly`: accepted.
  - Redundant local variable `pulse` in `src/game.ts`: accepted, inlined.
  - Grazie "two consecutive dots" in a comment in `src/bots.ts` (`1..count`): **rejected**, it is range notation, not a typo.
- **Run configurations**: `.run/` holds three npm run configurations (dev server, tests, build) written by hand in the IDE's XML format. They have **not** been opened or executed in the IDE, so treat them as unverified.
- **JetBrains Air / Junie**: not used on this day. Junie was used on 2026-12-23.
- **TypeScript compiler, Vitest, Vite**: used from the terminal for type checks, 18 unit tests and the static build.
- **Browser pane**: used to play the built game (title, countdown, run, gift pickup banner, result, next player's run with the new gifts, `R` reset). Finding: the pane throttles animation when not in view, so real-time play looked slow; the `?autoplay&fast` QA flags were added to get around that.

## 2026-12-23

- **Junie session**: see `ai-workflow.md`.
- **Browser checks and later changes** (steering, crowd screen, layout, video tools): done from the terminal with an AI coding agent, the TypeScript compiler, Vitest, Vite, and installed Chrome driven by Playwright. No JetBrains tool was used for this part; the IDE's MCP server was not reachable from that session.

## 2026-12-27

- **IntelliJ IDEA 2026.3 with the project open**, driven by an AI coding agent through the IDE's MCP server:
  - **Run configurations:** "Unit tests" (29 passed) and "Static build" (passed) ran from the shared `.run/` files. They could not be found on 2026-12-23. "Dev server" was listed but not run.
  - **Inspections, first attempt: invalid.** All 19 files came back clean, but so did a temporary file with deliberate mistakes. The project had no IDE module, so its files were not being inspected. Adding `.idea/ghost-queue.iml` and `.idea/modules.xml` and reopening the project fixed it, and the IDE then reported the unused code in the temporary file. It did not report the type error there; `tsc` covers that.
  - **Inspections, second attempt:** no warnings in the TypeScript files. Eight "unused CSS selector" warnings in `board.html`: **rejected**, because `src/board.ts` adds those class names while the page runs.
  - **Re-check of 2026-12-23:** Junie's "no warnings" result for `src/game.ts` may have had the same setup problem, so that version (`21e5362`) was inspected again. Apart from duplicate-code notes caused by having two copies of the file side by side, it had no warnings.
