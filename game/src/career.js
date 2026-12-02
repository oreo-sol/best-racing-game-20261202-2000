// The championship around the racing: three rounds in order, points per round
// (10-8-6-4-2-1), one upgrade picked between rounds, and the records the game
// remembers between visits — best lap per track and the best championship.

import { DRIVERS, UPGRADES, pointsForPosition } from './cars.js';

const RECORD_KEY = 'monsoon-gp-records-v1';

/** The player's tuned stats: the base coupe plus every upgrade fitted so far. */
export function playerStats(upgradesTaken) {
  const base = DRIVERS[0];
  const stats = { topSpeed: base.topSpeed, accel: base.accel, grip: base.grip };
  for (const id of upgradesTaken) {
    const u = UPGRADES.find((x) => x.id === id);
    if (u) u.apply(stats);
  }
  return stats;
}

export function freshChampionship() {
  return {
    round: 0,
    standings: Object.fromEntries(DRIVERS.map((d) => [d.id, 0])),
    upgradesTaken: [],
    unlocked: 1,
    finished: false,
  };
}

/** Add one round's points to the standings; returns the round's points table. */
export function awardRoundPoints(champ, racers) {
  const order = [...racers].sort((a, b) => a.position - b.position);
  const gained = {};
  for (const r of order) {
    const pts = pointsForPosition(r.position);
    champ.standings[r.driver.id] += pts;
    gained[r.driver.id] = pts;
  }
  return gained;
}

/** The current championship leader (ties go to the earlier finisher). */
export function championshipLeader(champ, racers) {
  const order = [...racers].sort((a, b) => (champ.standings[b.driver.id] - champ.standings[a.driver.id]));
  return order[0];
}

/** Records kept in localStorage, guarded — the game plays fine without them. */
export function loadRecords() {
  try {
    const raw = window.localStorage.getItem(RECORD_KEY);
    if (!raw) return { bestLaps: {}, bestChampionship: null };
    const parsed = JSON.parse(raw);
    return { bestLaps: parsed.bestLaps ?? {}, bestChampionship: parsed.bestChampionship ?? null };
  } catch {
    return { bestLaps: {}, bestChampionship: null };
  }
}

export function saveRecords(records) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(records));
  } catch {
    // Private mode, file://, or a blocked store: records just do not persist.
  }
}

/** Note a lap time; returns true when it is a new best for that track. */
export function noteLap(records, trackId, seconds) {
  const prev = records.bestLaps[trackId];
  if (prev !== undefined && prev <= seconds) return false;
  records.bestLaps[trackId] = seconds;
  saveRecords(records);
  return true;
}

/** Note a finished championship; returns true when it beats the old best. */
export function noteChampionship(records, points, bestLap) {
  const prev = records.bestChampionship;
  if (prev && prev.points >= points) return false;
  records.bestChampionship = { points, lap: bestLap };
  saveRecords(records);
  return true;
}
