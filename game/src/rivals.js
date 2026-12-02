// Rival AI: each driver chases a point ahead on the racing line — the
// centreline shifted sideways by their own wander — brakes before the corners
// their bravery lets them take flat, and eases off when they are far ahead so
// the field stays close for a whole race. The player's autopilot (for the
// staged screenshots) is the same brain with a calmer head.

import { pointAhead, sharpestTurnAhead } from './tracks.js';
import { wrapAngle, clamp } from './physics.js';

/**
 * Decide one rival's controls for this step. `me` is the racer, `player` is
 * the human racer (for rubber-banding), `raceTime` is seconds since green.
 */
export function driveRival(me, player, track, raceTime) {
  const driver = me.driver;
  const idx = me.lastIndex;

  // The racing line: centreline plus the driver's own lateral habit, swaying
  // gently so no two rivals trace the same groove.
  const sway = Math.sin((me.totalProgress / 420) + me.gridSlot * 1.7) * driver.wander * track.width * 0.32;
  const look = 150 + Math.abs(me.speed) * 0.55;
  const target = pointAhead(track, idx, look);
  const sideX = Math.cos(target.heading + Math.PI / 2);
  const sideY = Math.sin(target.heading + Math.PI / 2);
  const tx = target.x + sideX * sway;
  const ty = target.y + sideY * sway;

  const wantAngle = Math.atan2(ty - me.y, tx - me.x);
  const angleError = wrapAngle(wantAngle - me.angle);
  const steer = clamp(angleError * 2.4, -1, 1);

  // Brake for the corner ahead: the sharper it is, the earlier and harder.
  // Brave drivers brake later; everyone lifts a little for a hairpin.
  const corner = sharpestTurnAhead(track, idx, 260);
  const cornerSpeed = corner > 0.001 ? 300 - Math.min(190, corner * 1500) : 999;
  const braveSpeed = cornerSpeed + driver.bravery * 70;
  let throttle = 1;
  if (Math.abs(me.speed) > braveSpeed) throttle = -0.7;
  else if (Math.abs(me.speed) > braveSpeed * 0.92) throttle = 0.25;

  // Rubber-band: a rival far ahead of the player lifts, one far behind pushes,
  // so the pack never strings out into a procession.
  if (player && me !== player) {
    const gap = me.totalProgress - player.totalProgress;
    if (gap > 900) throttle = Math.min(throttle, 0.55);
    if (gap < -900) throttle = 1;
  }

  // A nudge of chaos: Kenji drifts the hairpins on purpose, Dimas occasionally
  // overcooks a corner and runs wide.
  let handbrake = false;
  if (driver.id === 'kenji' && corner > 0.16 && Math.abs(me.speed) > 170) handbrake = true;
  if (driver.id === 'dimas' && corner > 0.2 && raceTime % 17 < 0.4) throttle = 1;

  return { throttle, steer, handbrake };
}

/** The autopilot that drives the player's car for staged screenshots. */
export function driveAutopilot(me, track) {
  const calm = driveRival(me, null, track, 0);
  // No rubber-banding, no drama: a clean, fast, honest racing line.
  calm.handbrake = Math.abs(me.speed) > 165 && sharpestTurnAhead(track, me.lastIndex, 200) > 0.15;
  return calm;
}

/**
 * Grid slots: two cars per row, staggered, behind the start line, facing the
 * first straight. Returns the spawn pose for a slot.
 */
export function gridPose(track, slot) {
  const count = track.samples.length;
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const back = 46 + row * 58;
  const idx = ((track.startIndex - Math.round(back / 10)) % count + count) % count;
  const s = track.samples[idx];
  const sideX = Math.cos(s.heading + Math.PI / 2);
  const sideY = Math.sin(s.heading + Math.PI / 2);
  const lat = side * track.width * 0.22;
  return {
    x: s.x + sideX * lat,
    y: s.y + sideY * lat,
    angle: s.heading,
  };
}
