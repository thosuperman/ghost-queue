# Ghost Queue

An asynchronous co-op booth game for the Cloud9 x JetBrains "Sky's The Limit" hackathon 2026, Category 3 (Event Mini Game).

Each player runs a 60-second relay leg, races the previous stranger's ghost, uses the help that stranger left behind, and leaves help for the next player. Original names, art and assets only; no Riot Games IP and no GRID data.

## Play

Needs Node 20 or newer.

```bash
npm install
npm run build
npm run preview
```

Then open http://127.0.0.1:4173. Steer with the left and right arrow keys (or A and D, or hold the left or right half of the screen). `R` or `Esc` resets to the title between players, `M` mutes, `Shift+R` on the title wipes local data.

Everything runs offline from the static `dist/` folder (serve it with any static server; `file://` will not load module scripts). Runs are kept in the browser's local storage.

## Develop

```bash
npm run dev        # Vite dev server
npm test           # unit tests (ghost determinism, gift rules, turn flow)
npm run typecheck
```

Status: playable vertical slice. See `docs/DESIGN.md` for the loop, gift rules and what is not built, `docs/PLAYTEST_GATE.md` for the cold playtest gate and `docs/WORKFLOW_LOG.md` for tooling notes.

## Licence

MIT, see `LICENSE`.
