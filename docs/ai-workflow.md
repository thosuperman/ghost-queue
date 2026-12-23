# AI workflow log

This log records only work observed in this repository session. Agent: **Junie**. Session date: **2026-12-23**.

## Task 1 — Gift-first booth loop

- **Prompt summary:** Make the stranger-to-stranger gift unmistakable in the attract screen and result handoff; support keyboard, touch and gamepad; allow an optional display name; preserve completed progress and discard abandoned legs.
- **Tools used:** Junie code edits; JetBrains IDE-MCP editor patch for `index.html`; IDE-MCP inspections of `src/game.ts`.
- **Diff accepted:** Large `PLAY` attract screen with a named gift example, visible optional name input, one-gift result flow, gift attribution banner, Chain-of-Nine celebration, gamepad support, and 25-second active-leg idle reset. Inspection reported no warnings in `src/game.ts`.
- **Diff rejected:** None. No human playtest observations were substituted for code evidence.

## Task 2 — Deterministic pickup and local progress checks

- **Prompt summary:** Verify replay parity, prompt gift pickup, ninth-leg rollover and local persistence; build a static offline bundle.
- **Tools used:** JetBrains IDE-MCP terminal for `npm test` and `npm run build`; IDE-MCP build and inspection endpoints.
- **Diff accepted:** Tests for first seeded gift pickup within 20 seconds and completed-turn save/load were added; existing fixed-step replay parity, coin scoring, chain rollover, and queue soak tests retained.
- **Verification:** `npm test` passed 24 tests. `npm run build` passed (`tsc --noEmit` and Vite; 15 modules). IDE inspection reported no warnings. The IDE build endpoint reported success but noted that build diagnostics are limited.
- **Local serving check:** Vite preview served `dist/index.html` and the referenced JavaScript bundle over loopback with HTTP 200; no browser/device interaction was available in this check.
- **Diff rejected:** None.

## Task 3 — Run-configuration discovery (honest failure)

- **Prompt summary:** Run the saved unit-test configuration through the IDE.
- **Tools used:** JetBrains IDE-MCP `get_run_configurations` and `execute_run_configuration` endpoints, then read `.run/Unit_tests.run.xml` to confirm the repository file.
- **Outcome:** The discovery endpoint did not accept the project/file argument used in this session, and execution returned `Run configuration with name 'Unit tests' not found` despite the `.run` file. No IDE run-configuration pass is claimed; the tests were run through the IDE-MCP terminal instead.
- **How caught:** The explicit endpoint error was checked against the saved `.run` XML and the successful terminal test output. The failure was recorded rather than described as a successful IDE configuration run.

## Air and MCP evidence boundary

- Junie and JetBrains IDE-MCP were used for repository work in this session. The session was **not verified as launched inside Air**; no `.air/` evidence was generated, and no Air task is claimed.
- The bundled IDE-MCP interface was available for editor, inspection, build and terminal work. Its settings/version and external-client auto-configuration were not verified in this session.
- No project-scoped server was added to `.junie/mcp/mcp.json`: no additional server was genuinely needed for the work, and none would be added just for appearance.
- Before submission, if Air use and the MCP client/server settings are required as scored evidence, run a real Junie task inside Air, capture the IDE MCP configuration, and append that actual task here. Do not edit this log to imply it already happened.

## Playtest boundary

Five-person cold playtesting and 20 offline browser/booth turns were not performed here. The automated 25-turn simulation soak is logic-only and is not a playtest-gate pass; see `PLAYTEST_GATE.md`.
