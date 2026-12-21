# Emberwell

A 3D tilt labyrinth for the phone. Tip the board to roll a glowing ember, light every wick, stay out of the wells and reach the hearth. Eight boards, endless seeded ones after that, and a pass-the-phone family mode.

Controls: phone tilt (in a browser that allows motion), drag anywhere, or the arrow keys. The Claude app gives pages no motion readings, so drag is the control there.

## Run
```
npm install
npm run build        # dist/index.html: one self-contained page, open it in any browser
```

## Test
```
npm test             # what CI runs: boards solvable, a bot wins all eight by tilting, physics, tilt maths, build, engine copy
npm run play         # optional: headless play-through with screenshots (needs a global Playwright)
```

## Code
- `src/config.js`: every tunable number (tilt, physics, boards, look, performance)
- `src/maze.js`, `src/physics.js`, `src/tilt_math.js`: pure, no browser needed
- `src/scene.js`, `src/input.js`, `src/audio.js`, `src/main.js`: drawing, controls, generated sound, screens
- `vendor/3d_engine/`: 3D_engine 0.50.0, never edited here; the game loads its `flame`, `motes` and `budget`

## Deployed
- Live: J's homepage picks the day up after the nightly refresh
- Day snapshot: `2026-12-21 - Emberwell` (frozen; never edited)
- Living version: `live/Emberwell.html` (created by the first change after the sprint day)

## Ship a sprint day
Set `project` in `sprint.config.json`, then freeze the day's page:
```
node scripts/snapshot.mjs <page.html>            # private
node scripts/snapshot.mjs <page.html> --public   # opts in to the public sprint site
```
Commit `snapshots/` and merge the PR to `main` the same day, before midnight ET: the index's nightly refresh reads only `main`, so a snapshot left in an open PR is a lost day. Then prove it landed from an index_engine checkout: `python tools/check_day.py OWNER/REPO --project "Project" --public` must say `OK`. Public pages still have to pass the refresh's UAT and secret scan.

After the day, changes refresh the living version instead (never a new snapshot):
```
node scripts/snapshot.mjs <page.html> --live    # live/<Project>.html; the homepage tile opens it
```
