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
- **JetBrains Air / Junie**: not used.
- **TypeScript compiler, Vitest, Vite**: used from the terminal for type checks, 18 unit tests and the static build.
- **Browser pane**: used to play the built game (title, countdown, run, gift pickup banner, result, next player's run with the new gifts, `R` reset). Finding: the pane throttles animation when not in view, so real-time play looked slow; the `?autoplay&fast` QA flags were added to get around that.

## 2026-12-23

- **Junie session**: see `ai-workflow.md`.
- **Browser checks and later changes** (steering, crowd screen, layout, video tools): done from the terminal with an AI coding agent, the TypeScript compiler, Vitest, Vite, and installed Chrome driven by Playwright. No JetBrains tool was used for this part; the IDE's MCP server was not reachable from that session.
