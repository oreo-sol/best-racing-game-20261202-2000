# Monsoon Grand Prix — Make the best racing game

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/oreo-sol/best-racing-game-20261202-2000/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/oreo-sol/best-racing-game-20261202-2000/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A top-down arcade racer set on the street circuits of Jakarta: **Monsoon Grand Prix**.
Race a 3-round championship against five rival drivers, each with their own car,
silhouette and driving style, through a hairpin stadium circuit, a coastal S-curve
run, and a night city sprint in the rain.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network, no build step — every file the game loads
lives under `game/`.

- **Drive:** ↑ / W accelerate, ↓ / S brake and reverse, ← → / A D steer,
  **Space** handbrake drift, **P** pause, **M** mute, **R** restart race.
- **Race:** 3 laps per round, 6 cars on the grid, countdown start lights,
  championship points (10-8-6-4-2-1), and a pick-1-of-3 upgrade between rounds
  (top speed, acceleration, or grip).
- **Feel:** drift with visible tyre marks and sparks, off-track slowdown and
  dust, slipstream on the straights, a minimap, live position (P1/6), lap
  counter, speed readout in km/h, best-lap and total-time records.
- **Rivals:** five named drivers — Ratna "The Professor", Dimas "Late Braker",
  Sari "Rain Dancer", Budi "The Wall", and Kenji "Ghost" — each with different
  top speed, acceleration, grip, cornering bravery and racing line.

## Tracks

1. **Senayan Sprint** — day. Stadium hairpin circuit, tight and technical.
2. **Ancol Coast Curves** — dusk. Flowing S-curves along the coast.
3. **Sudirman Night Rush** — night. Long straights, 90° city corners, rain.

## Screenshots

`?shot=start` (grid + countdown lights), `?shot=race` (mid-race pack, drift
marks), `?shot=finish` (chequered flag + results), `?shot=night` (night city
circuit under lights). Each shot is a real render of the game's own code,
played forward from a fresh race by the same autopilot that drives the rivals.

## Layout

- `game/index.html` — the page; `game/src/main.js` — game loop and screens
- `game/src/tracks.js` — the three circuits and their geometry
- `game/src/cars.js` — the six drivers, cars and silhouettes
- `game/src/physics.js` — arcade car physics: grip, drift, off-track
- `game/src/rivals.js` — rival AI: racing line, braking, rubber-banding
- `game/src/audio.js` — WebAudio synth engine, skid and fanfare
- `game/src/input.js` — keyboard and mouse
- `game/src/career.js` — championship points, upgrades and records
- `game/src/render.js` — canvas drawing: track, cars, marks, particles
- `game/src/hud.js` — lap / speed / position / minimap / menus
- `game/src/shots.js` — the `?shot=` staged states
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the kit's `vendor/makefun-game.ts`

Entry for the [make.fun](https://make.fun/c/best-racing-game-20261202-2000)
competition **best-racing-game-20261202-2000** — "Make the best racing game".
