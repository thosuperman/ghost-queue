# Cold playtest gate — status pending

Do not begin heavy polish or claim the game is submission-ready until five fresh testers have tried the game without instructions. If the measured gate fails, stop and report it; Dry Run remains the priority.

| Criterion | Required | Status |
| --- | ---: | --- |
| Start unaided within 10 seconds | ≥4 of 5 | **Not run — 0 fresh testers recorded** |
| Explain the leave-help-for-next-player loop unprompted | ≥3 of 5 | **Not run** |
| Voluntarily replay | ≥3 of 5 | **Not run** |
| Median completed leg | ≤75 seconds | **Not measured** |
| Offline booth/browser runs without stuck states | 20 | **Not run** |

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

After the five cold tests, separately run 20 complete offline booth turns and record any stuck state, reset, persistence, or network issue. If any threshold fails, stop and report it; Dry Run continues alone.
