// Arcade car physics for a top-down racer: speed along the heading, steering
// that bites harder the slower you go, a handbrake that breaks the rear loose
// into a drift (tyre marks and sparks, not a spin), and grass that steals your
// speed. No simulation pretence — it has to feel fast, readable and fair.

import { nearestOnSamples } from './tracks.js';

const TWO_PI = Math.PI * 2;

function wrapAngle(a) {
  while (a > Math.PI) a -= TWO_PI;
  while (a < -Math.PI) a += TWO_PI;
  return a;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * One physics step for a car. `drive` is {throttle: -1..1, steer: -1..1,
 * handbrake: bool}. `stats` holds topSpeed (px/s), accel (px/s^2) and grip.
 * Returns nothing; mutates the racer and records drift / off-track flags the
 * renderer reads for tyre marks, sparks and dust.
 */
export function stepCar(car, drive, stats, track, dt) {
  const onGrass = Math.abs(car.lateral ?? 0) > track.width / 2 + 4;
  car.offTrack = onGrass;

  // Top speed is lower off the asphalt, and the grass drags at the car.
  let top = stats.topSpeed;
  if (onGrass) top *= 0.55;
  if (car.slipstream) top *= 1.04;

  const want = drive.throttle;
  if (want > 0) {
    car.speed += stats.accel * want * dt * (car.speed < 0 ? 2.2 : 1);
  } else if (want < 0) {
    if (car.speed > 8) car.speed -= stats.accel * 1.9 * -want * dt;
    else car.speed += stats.accel * 0.55 * want * dt; // reverse, gently
  } else {
    car.speed -= Math.sign(car.speed) * 26 * dt;
    if (Math.abs(car.speed) < 4) car.speed = 0;
  }
  // Drag and the grass's extra drag.
  car.speed -= car.speed * (onGrass ? 0.55 : 0.12) * dt;
  if (car.speed > top) car.speed = Math.max(top, car.speed - 320 * dt);
  if (car.speed < -70) car.speed = -70;

  // Steering: full lock only at low speed, a gentle hand at full chat.
  const speedFactor = clamp(Math.abs(car.speed) / 150, 0, 1);
  const steerAuthority = 2.6 * (1 - speedFactor * 0.55);
  const targetSteer = drive.steer * steerAuthority;
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 9);
  const direction = car.speed >= 0 ? 1 : -1;
  car.angle += car.steer * dt * direction * clamp(Math.abs(car.speed) / 60, 0, 1);

  // Drift: the handbrake at speed breaks the rear loose — the car keeps its
  // heading while its velocity swings sideways, then the grip catches it.
  const wantDrift = drive.handbrake && Math.abs(car.speed) > 130 && Math.abs(drive.steer) > 0.25;
  car.drifting = wantDrift;
  const gripNow = stats.grip * (onGrass ? 0.55 : 1) * (wantDrift ? 0.42 : 1);

  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  let vx = forwardX * car.speed;
  let vy = forwardY * car.speed;
  // Blend the carried velocity toward the new heading by grip: low grip
  // keeps the old slide alive, which is what a drift looks like.
  const blend = clamp(gripNow * dt * 7, 0, 1);
  car.velX += (vx - car.velX) * blend;
  car.velY += (vy - car.velY) * blend;
  car.x += car.velX * dt;
  car.y += car.velY * dt;

  // Where on the track are we now? The windowed search keeps the lap honest.
  const near = nearestOnSamples(track.samples, car.x, car.y, car.lastIndex);
  car.lastIndex = near.index;
  car.lateral = near.lateral;
  const along = near.along;
  let delta = along - car.along;
  if (delta < -track.length / 2) delta += track.length;
  if (delta > track.length / 2) delta -= track.length;
  // Only count forward progress; reversing across the line gains nothing.
  if (delta > -30) {
    car.along = along;
    car.totalProgress += Math.max(0, delta);
  }
  return { drift: wantDrift, offTrack: onGrass };
}

/** Push two overlapping cars apart so the pack cannot stack into one sprite. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 34;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const damp = 0.86;
  a.speed *= damp;
  b.speed *= damp;
}

/** Is `behind` close behind `ahead` and roughly in its wake? Slipstream. */
export function inSlipstream(behind, ahead) {
  const dx = ahead.x - behind.x;
  const dy = ahead.y - behind.y;
  const d = Math.hypot(dx, dy);
  if (d > 130 || d < 20) return false;
  const aheadAngle = Math.atan2(dy, dx);
  return Math.abs(wrapAngle(aheadAngle - behind.angle)) < 0.45;
}

/** Rank racers by total progress (laps first, then distance along the track). */
export function rankRacers(racers) {
  const order = [...racers].sort((a, b) => b.totalProgress - a.totalProgress);
  order.forEach((r, i) => { r.position = i + 1; });
  return order;
}

/** Lap counter: returns the lap the racer is on, given total progress. */
export function lapFromProgress(car, track) {
  return Math.floor(car.totalProgress / track.length) + 1;
}

export { wrapAngle, clamp };
