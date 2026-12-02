// The staged screenshot scenes behind ?shot=start|race|finish|night. Each one
// plays the real rules forward from a fresh race for a fixed number of steps,
// the player's car steered by the same autopilot that drives the rivals, so
// the frame is what a short game really looks like — and the same seed always
// gives the same frame.

import { stepCar, separateCars, rankRacers, lapFromProgress, inSlipstream } from './physics.js';
import { driveAutopilot, driveRival } from './rivals.js';

const STEP = 1 / 60;

/** Advance the race world by one fixed step, player on autopilot. */
function advance(race, dt, marks) {
  for (let i = 0; i < race.racers.length; i += 1) {
    const r = race.racers[i];
    if (r.finished) continue;
    const drive = r === race.player ? driveAutopilot(r, race.track) : driveRival(r, race.player, race.track, race.time);
    const stats = r === race.player ? race.playerStats : { topSpeed: r.driver.topSpeed, accel: r.driver.accel, grip: r.driver.grip };
    const before = { x: r.x, y: r.y };
    stepCar(r, drive, stats, race.track, dt);
    // Drifts leave tyre marks, exactly as in a live race.
    if (r.drifting && marks) marks.push({ x1: before.x, y1: before.y, x2: r.x, y2: r.y, life: 1 });
    // Slipstream check against the car directly ahead.
    r.slipstream = false;
    for (let j = 0; j < race.racers.length; j += 1) {
      if (race.racers[j] !== r && inSlipstream(r, race.racers[j])) r.slipstream = true;
    }
    // Lap bookkeeping: lap times and best laps, exactly as a live race keeps them.
    const lap = lapFromProgress(r, race.track);
    if (lap !== r.lap) {
      const lapTime = race.time - r.lapStart;
      r.lapTimes.push(lapTime);
      if (r.bestLap === null || lapTime < r.bestLap) r.bestLap = lapTime;
      r.lapStart = race.time;
      r.lap = lap;
      if (lap > race.track.laps) {
        r.finished = true;
        r.finishTime = race.time;
      }
    }
  }
  for (let i = 0; i < race.racers.length; i += 1) {
    for (let j = i + 1; j < race.racers.length; j += 1) {
      separateCars(race.racers[i], race.racers[j]);
    }
  }
  rankRacers(race.racers);
  race.time += dt;
}

/**
 * Set `race` to the named scene and return which screen to draw over it.
 * Unknown names fall back to the start scene.
 */
export function stageShot(name, race, marks) {
  const track = race.track;
  if (name === 'race' || name === 'night') {
    // Mid-race: a lap and a half in, the pack still close, the player working
    // the hairpins so the tyre marks show.
    const seconds = name === 'night' ? 52 : 55;
    for (let i = 0; i < seconds / STEP; i += 1) advance(race, STEP, marks);
    return { screen: 'race', toast: null };
  }
  if (name === 'finish') {
    // Race to the line: run until the player takes the chequered flag, then
    // freeze on the results table with the flag still flying.
    for (let i = 0; i < 600 / STEP; i += 1) {
      advance(race, STEP, marks);
      if (race.player.finished) break;
    }
    race.phase = 'results';
    return { screen: 'results', toast: null };
  }
  // start: the grid, the lights, the moment before the green.
  return { screen: 'countdown', toast: null };
}
