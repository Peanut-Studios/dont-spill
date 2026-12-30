# Architecture

Rules are pure and run in Node (no DOM, no clock, no `Math.random`). The page steps them in sixtieths of a second and draws between two steps.

## Rules
- `tower.js`: `KINDS` (height, pay), `TOWER` (limits), `Tower`: `add(kind, mx, mz)`, `step(dt, ax, az, gx, gz)` returns what fell, `at(i)` where thing i stands, `danger` (1 = the top slides), `worth`. `lx, lz` lean, `bx, bz` bend, `p...` the values one step ago.
- `rooms.js`: `ROOMS`, all data: tables with food (`'second:things'`), seats, crew with routes, twists (`puddles`, `tilt`, `ring`, `corks`), star amounts.
- `logic.js`: `Shift(room)`: `walk(vx, vz)`, `grab`, `step()`, `drain()` (events), `table` (the one in reach), `atHatch()`, `solids()`. Constants in `RULES`.
- `career.js`: `BETS`, `Game` (stars, records, bets, hat, plates, settings, save and repair), `tonight(day)`.
- `bot.js`: a waiter for the tests. `goal` plates at a time, `delay` in seeing, `care`, `balance: false` runs without looking.

Events: go, pick, served, cleared, slip, crash, saved, bump, knock, slide, fizz, pop, corked, rise, bank, bell. `main.js` hands each one to `scene.handle` and to the sound.

## Page
- `main.js`: phases (title, play, pause, over), steering, hints, signs, buttons, the frame loop. `?new` forgets the save, `?manual` stops the loop (tests call `__pw.advance(dt)`), `?px=0.1` draws small.
- `ui.js`: the paper parts. `save.js`: local storage, IndexedDB and save codes. `audio.js`: every sound is made at the start and played from memory.
- `scene.js`: camera, floor, effects, everything that moves. `people.js`: penguin, guests, hats. `decor.js`: rooms painted on canvas. `kit.js`: instanced shapes: one draw for a shape's colour and one for its ink outline, so a full room is about 40 draws.

## Frames
Every screen picture while playing, blended between two steps (`draw(dt, q)`): anything the rules move needs its value one step ago. Never cap by the clock. The title runs at about 30, pause and paper pages draw nothing. When a computer stays under 50 pictures a second the resolution goes down by itself. `node tools/cpu_check.mjs` prints the work of one picture.

## Fairness
- What can be seen is what counts: a dotted line 1.4 s before a cork, the lamps lean with the ship.
- With a wall or a chair in the way, walking against it rights the tower slowly, so a lean towards a wall is never lost.
- The clock waits for the first plate.
