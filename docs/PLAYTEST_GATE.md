# Cold playtest gate — status pending

Do not begin heavy polish or claim the game is submission-ready until five fresh testers have tried the game without instructions. If the measured gate fails, stop and report it; Dry Run remains the priority.

| Criterion | Required | Status |
| --- | ---: | --- |
| Start unaided within 10 seconds | ≥4 of 5 | **Not run — 0 fresh testers recorded** |
| Explain the leave-help-for-next-player loop unprompted | ≥3 of 5 | **Not run** |
| Voluntarily replay | ≥3 of 5 | **Not run** |
| Median completed leg | ≤75 seconds | **Not measured** |
| Offline booth/browser runs without stuck states | 20 | **20 of 20 by autopilot (2026-12-23); 0 by people** |

Browser checks on 2026-12-23 (installed Chrome driven by a script, not people):

- Run again after the steering change and the crowd screen were added; these are the results of that second round.
- 20 turns of the built game with the browser set offline after loading: 20 finished, no stuck state, no page errors, no network requests. They were four sessions of five turns at 6× speed. The autopilot is deterministic, so all four sessions played the same five turns.
- One full-speed turn steered with key presses and one with touch events: about 66 s and 69 s from Play to result. In both, the gift was collected and the turn reached the "sent" screen.
- Separately: a ninth link (chain set to 8 beforehand) paid ×3.25 and restarted the chain; walking away mid-run saved nothing; walking away at the result left a shield; saved data survived a reload; sound was produced after a tap.
- The crowd screen, open in a second window, followed every step of a turn: waiting, playing, gift used, choosing, sent.
- Simulated players with 0.2 s, 0.35 s and 0.6 s of reaction delay all collected the gift and out-scored a player who does nothing. This is a model, not evidence about people.
- Not covered: a physical touchscreen, a gamepad, real speakers, and any human player.

Automation evidence (not a gate pass): the current Vitest suite validates deterministic replay, a seeded gift pickup within 20 seconds, and a 25-turn logic-only queue soak. It does not exercise browser offline mode, physical controls, or cold-player comprehension.

## Tester scorecard

Use one row per fresh tester, capture only with consent, and record observations before asking questions. Ask for the loop explanation only after the unaided run; do not coach. Track start time from first view of attract and leg duration from Play to result.

| Tester | Started ≤10s | Loop explained unprompted | Voluntary replay | Leg seconds | Notes |
| --- | --- | --- | --- | ---: | --- |
| 1 | — | — | — | — | — |
| 2 | — | — | — | — | — |
| 3 | — | — | — | — | — |
| 4 | — | — | — | — | — |
| 5 | — | — | — | — | — |

## Running a session (about 5 minutes per tester)

1. Before each tester, press `R` to return to the title. Do not press `Shift+R`: it wipes the queue, and each tester should find the previous one's gift.
2. Say only: "This is a small game. Have a go." Do not mention gifts, ghosts, steering or the next player.
3. Start a timer when they first see the title. Note the seconds until they press Play.
4. Stay silent during the run and while they leave a gift. Note where they hesitate.
5. When the "SENT!" screen appears, stay quiet for 15 seconds and see whether they play again on their own.
6. Then ask: "What was that game about?" Write their words down. It counts only if they mention help from the last player and leaving help for the next one, without a hint.

After the five cold tests, separately run 20 complete offline booth turns and record any stuck state, reset, persistence, or network issue. If any threshold fails, stop and report it; Dry Run continues alone.
