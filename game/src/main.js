// Monsoon Grand Prix — the game loop and the screens around it. The race
// itself lives in physics.js, rivals.js and render.js; this file owns the
// state machine (title → track select → countdown → race → results → upgrade
// → podium), the camera, the skid marks and particles, and the ?shot= scenes.

import { buildAllTracks, nearestOnSamples } from './tracks.js';
import { DRIVERS, makeRacer, UPGRADES } from './cars.js';
import { stepCar, separateCars, rankRacers, lapFromProgress, inSlipstream, clamp } from './physics.js';
import { driveRival, gridPose } from './rivals.js';
import { drawWorld } from './render.js';
import { drawRaceHud, drawCountdownLights, drawTitle, drawTrackSelect, drawUpgradePick, drawResults, drawPodium, drawPaused, drawToast } from './hud.js';
import { RaceAudio } from './audio.js';
import { Input } from './input.js';
import { freshChampionship, playerStats, awardRoundPoints, championshipLeader, loadRecords, noteLap, noteChampionship } from './career.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const TRACKS = buildAllTracks();
const audio = new RaceAudio();
const input = new Input(canvas);
const records = loadRecords();
const champ = freshChampionship();

const game = {
  screen: 'title',
  trackIndex: 0,
  selectedTrack: 0,
  selectedUpgrade: 0,
  race: null,
  marks: [],
  particles: [],
  toast: null,
  toastUntil: 0,
  camera: { x: 0, y: 0 },
  muted: false,
  trackBoxes: [],
  upgradeBoxes: [],
  shotMode: null,
  lastTime: 0,
};

/** Build a fresh race on a track: grid, lights, clean state. */
function startRace(trackIndex) {
  const track = TRACKS[trackIndex];
  const racers = DRIVERS.map((d, i) => makeRacer(d, i));
  const stats = playerStats(champ.upgradesTaken);
  for (const r of racers) {
    const pose = gridPose(track, r.gridSlot);
    r.x = pose.x;
    r.y = pose.y;
    r.angle = pose.angle;
    const near = nearestOnSamples(track.samples, r.x, r.y);
    r.lastIndex = near.index;
    r.along = near.along;
    r.lateral = near.lateral;
  }
  game.marks = [];
  game.particles = [];
  game.race = {
    track,
    trackIndex,
    racers,
    player: racers[0],
    playerStats: stats,
    time: 0,
    phase: 'countdown',
    countdown: 0,
    lights: 0,
    go: false,
    gained: null,
    standings: null,
    lapNoted: false,
  };
  game.screen = 'race';
  game.camera.x = racers[0].x;
  game.camera.y = racers[0].y;
  audio.ensure();
  audio.countdownBeeps();
  announce(`Round ${trackIndex + 1}: ${track.name}. Lights out in three seconds.`);
}

function announce(msg) {
  statusEl.textContent = msg;
}

function showToast(msg, seconds = 2.5) {
  game.toast = msg;
  game.toastUntil = performance.now() / 1000 + seconds;
}

/** One race step: countdown, driving, laps, finishes, particles. */
function stepRace(dt) {
  const race = game.race;
  if (race.phase === 'countdown') {
    race.countdown += dt;
    race.lights = Math.min(5, Math.floor(race.countdown / 0.6) + 1);
    if (race.countdown >= 3.0) {
      race.phase = 'racing';
      race.go = true;
      showToast('GO! GO! GO!', 1.6);
    }
    return;
  }
  if (race.phase !== 'racing') return;
  race.time += dt;
  const player = race.player;
  const prevLap = player.lap;
  const prevPos = player.position;

  for (let i = 0; i < race.racers.length; i += 1) {
    const r = race.racers[i];
    if (r.finished) continue;
    const drive = r === player ? input.drive() : driveRival(r, player, race.track, race.time);
    const stats = r === player ? race.playerStats : { topSpeed: r.driver.topSpeed, accel: r.driver.accel, grip: r.driver.grip };
    const before = { x: r.x, y: r.y };
    stepCar(r, drive, stats, race.track, dt);
    // Slipstream: a tow down the straights from the car ahead.
    r.slipstream = false;
    for (let j = 0; j < race.racers.length; j += 1) {
      if (race.racers[j] !== r && inSlipstream(r, race.racers[j])) r.slipstream = true;
    }
    // Tyre marks and sparks while drifting; dust while off the asphalt.
    if (r.drifting) {
      game.marks.push({ x1: before.x, y1: before.y, x2: r.x, y2: r.y, life: 1 });
      if (Math.random() < 0.5) {
        game.particles.push({ kind: 'spark', x: r.x + (Math.random() - 0.5) * 20, y: r.y + (Math.random() - 0.5) * 20, vx: 0, vy: 0, life: 0.4 });
      }
    }
    if (r.offTrack && Math.abs(r.speed) > 60 && Math.random() < 0.4) {
      game.particles.push({ kind: 'dust', x: r.x, y: r.y, vx: 0, vy: 0, life: 0.7 });
    }
    // Lap bookkeeping and the chequered flag.
    const lap = lapFromProgress(r, race.track);
    if (lap !== r.lap) {
      const lapTime = race.time - r.lapStart;
      r.lapTimes.push(lapTime);
      if (r === player) {
        if (r.bestLap === null || lapTime < r.bestLap) r.bestLap = lapTime;
        if (noteLap(records, race.track.id, lapTime)) showToast(`NEW BEST LAP ${lapTime.toFixed(3)}!`, 2.5);
      }
      r.lapStart = race.time;
      r.lap = lap;
      if (lap > race.track.laps) {
        r.finished = true;
        r.finishTime = race.time;
        if (r === player) {
          audio.fanfare();
          showToast('CHEQUERED FLAG!', 3);
        }
      }
    }
  }
  for (let i = 0; i < race.racers.length; i += 1) {
    for (let j = i + 1; j < race.racers.length; j += 1) {
      const a = race.racers[i];
      const b = race.racers[j];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < 34 && d > 0) audio.thud();
      separateCars(a, b);
    }
  }
  rankRacers(race.racers);
  if (player.lap > prevLap && player.lap <= race.track.laps) {
    announce(`Lap ${player.lap} of ${race.track.laps}. Position ${player.position} of 6.`);
  }
  if (player.position < prevPos) showToast(`P${player.position} — position gained!`, 1.8);

  // Rain on the night circuit.
  if (race.track.timeOfDay === 'night' && Math.random() < 0.35) {
    game.particles.push({ kind: 'rain', x: game.camera.x + (Math.random() - 0.5) * 1400, y: game.camera.y + (Math.random() - 0.5) * 700, vx: 0, vy: 0, life: 0.5 });
  }

  // Age the marks and particles.
  for (let i = game.marks.length - 1; i >= 0; i -= 1) {
    game.marks[i].life -= dt / 9;
    if (game.marks[i].life <= 0) game.marks.splice(i, 1);
  }
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const p = game.particles[i];
    p.life -= dt;
    p.x += (p.vx ?? 0) * dt;
    p.y += (p.vy ?? 0) * dt;
    if (p.life <= 0) game.particles.splice(i, 1);
  }

  // The race ends when the player finishes, or when everyone is home.
  const allDone = race.racers.every((r) => r.finished);
  if (player.finished || allDone) {
    race.phase = 'results';
    race.gained = awardRoundPoints(champ, race.racers);
    race.standings = { ...champ.standings };
    champ.round += 1;
    if (champ.round >= TRACKS.length) champ.finished = true;
    const leader = championshipLeader(champ, race.racers);
    if (champ.finished) {
      noteChampionship(records, champ.standings.you, player.bestLap);
      announce(`Championship over. ${leader.driver.name} wins with ${champ.standings[leader.driver.id]} points.`);
    }
    game.screen = 'results';
  }

  audio.updateEngine(player.speed, Math.max(0, input.drive().throttle), true);
  audio.updateSkid(player.drifting);
}

/** Camera: ease toward the player, never past the track's edge. */
function updateCamera(dt) {
  const p = game.race.player;
  const tx = p.x + Math.cos(p.angle) * 90;
  const ty = p.y + Math.sin(p.angle) * 60;
  const k = Math.min(1, dt * 3.2);
  game.camera.x += (tx - game.camera.x) * k;
  game.camera.y += (ty - game.camera.y) * k;
}

function draw() {
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (game.screen === 'title') {
    drawTitle(ctx, W, H, TRACKS, game.selectedTrack, records.bestChampionship);
    return;
  }
  if (game.screen === 'select') {
    game.trackBoxes = drawTrackSelect(ctx, W, H, TRACKS, champ.unlocked, game.selectedTrack);
    return;
  }
  if (game.screen === 'upgrade') {
    game.upgradeBoxes = drawUpgradePick(ctx, W, H, UPGRADES, game.selectedUpgrade, TRACKS[game.race.trackIndex].name);
    return;
  }
  if (game.screen === 'podium') {
    const leader = championshipLeader(champ, game.race.racers);
    const names = {};
    for (const d of DRIVERS) names[d.id] = d.name;
    const named = {};
    for (const [id, pts] of Object.entries(champ.standings)) named[names[id]] = pts;
    drawPodium(ctx, W, H, named, leader);
    return;
  }
  const race = game.race;
  if (!race) return;
  // World in camera space.
  ctx.save();
  const view = { x: game.camera.x - W / 2, y: game.camera.y - H / 2, w: W, h: H };
  ctx.translate(-view.x, -view.y);
  drawWorld(ctx, race.track, race.racers, game.marks, game.particles, race.player, view);
  ctx.restore();
  if (game.screen === 'race') {
    // The HUD is live even on the grid: the cover shot then shows the lap
    // counter, the speed and the finish line in a single frame.
    drawRaceHud(ctx, W, H, race);
    if (race.phase === 'countdown') drawCountdownLights(ctx, W, H, race.lights, false);
    if (game.toast && performance.now() / 1000 < game.toastUntil) drawToast(ctx, W, H, game.toast);
  } else if (game.screen === 'results') {
    drawResults(ctx, W, H, race, race.gained);
  } else if (game.screen === 'paused') {
    drawRaceHud(ctx, W, H, race);
    drawPaused(ctx, W, H);
  }
}

/** Menus: clicks and keys, one screen at a time. */
function handleMenus() {
  const click = input.takeClick();
  if (game.screen === 'title') {
    if (input.wasPressed('Enter') || click) {
      audio.ensure();
      game.screen = 'select';
    }
    return;
  }
  if (game.screen === 'select') {
    if (input.wasPressed('ArrowLeft')) game.selectedTrack = (game.selectedTrack + TRACKS.length - 1) % TRACKS.length;
    if (input.wasPressed('ArrowRight')) game.selectedTrack = (game.selectedTrack + 1) % TRACKS.length;
    if (input.wasPressed('Digit1')) game.selectedTrack = 0;
    if (input.wasPressed('Digit2')) game.selectedTrack = 1;
    if (input.wasPressed('Digit3')) game.selectedTrack = 2;
    if (click) {
      for (const box of game.trackBoxes) {
        if (click.x >= box.x && click.x <= box.x + box.w && click.y >= box.y && click.y <= box.y + box.h) {
          if (box.index < champ.unlocked) game.selectedTrack = box.index;
        }
      }
    }
    if (input.wasPressed('Enter') && game.selectedTrack < champ.unlocked) {
      startRace(game.selectedTrack);
    }
    if (input.wasPressed('Escape')) game.screen = 'title';
    return;
  }
  if (game.screen === 'results') {
    if (input.wasPressed('Enter') || click) {
      if (champ.finished) {
        game.screen = 'podium';
      } else {
        // Winning a round unlocks the next circuit.
        if (game.race.player.position === 1) champ.unlocked = Math.min(TRACKS.length, champ.unlocked + 1);
        game.screen = 'upgrade';
      }
    }
    return;
  }
  if (game.screen === 'upgrade') {
    if (input.wasPressed('ArrowLeft')) game.selectedUpgrade = (game.selectedUpgrade + UPGRADES.length - 1) % UPGRADES.length;
    if (input.wasPressed('ArrowRight')) game.selectedUpgrade = (game.selectedUpgrade + 1) % UPGRADES.length;
    if (input.wasPressed('Digit1')) game.selectedUpgrade = 0;
    if (input.wasPressed('Digit2')) game.selectedUpgrade = 1;
    if (input.wasPressed('Digit3')) game.selectedUpgrade = 2;
    if (click) {
      for (const box of game.upgradeBoxes) {
        if (click.x >= box.x && click.x <= box.x + box.w && click.y >= box.y && click.y <= box.y + box.h) {
          game.selectedUpgrade = box.index;
        }
      }
    }
    if (input.wasPressed('Enter') || click) {
      champ.upgradesTaken.push(UPGRADES[game.selectedUpgrade].id);
      game.selectedTrack = Math.min(champ.unlocked - 1, champ.round);
      game.screen = 'select';
    }
    return;
  }
  if (game.screen === 'podium') {
    if (input.wasPressed('Enter') || click) {
      Object.assign(champ, freshChampionship());
      game.screen = 'title';
    }
    return;
  }
  if (game.screen === 'race' || game.screen === 'paused') {
    if (input.wasPressed('KeyP')) {
      game.screen = game.screen === 'paused' ? 'race' : 'paused';
    }
    if (input.wasPressed('KeyR') && game.screen === 'race') {
      startRace(game.race.trackIndex);
    }
    if (input.wasPressed('Escape') && game.screen === 'paused') {
      game.screen = 'title';
      game.race = null;
    }
  }
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  resize();
  const dt = Math.min(0.05, (now - game.lastTime) / 1000 || 0.016);
  game.lastTime = now;
  if (input.wasPressed('KeyM')) {
    game.muted = !game.muted;
    audio.setMuted(game.muted);
  }
  handleMenus();
  if (game.screen === 'race' && game.race) {
    // A staged ?shot= frame is frozen: the screenshot must show the moment the
    // autopilot built, not a few frames of coasting after it.
    if (!game.shotMode) {
      stepRace(dt);
      updateCamera(dt);
    }
  }
  draw();
  input.endFrame();
}

/** ?shot= staging: build a race, play it forward, freeze the frame. */
function applyShot() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return;
  const seed = Number(params.get('seed') ?? 1);
  void seed;
  const trackIndex = shot === 'night' ? 2 : 0;
  game.shotMode = shot;
  startRace(trackIndex);
  const staged = stageShot(shot, game.race, game.marks);
  // The staged screen is always drawn over the race screen: 'countdown' means
  // the race screen in its countdown phase, with the lights showing.
  game.screen = staged.screen === 'results' ? 'results' : 'race';
  if (staged.screen === 'results') {
    game.race.phase = 'results';
    game.race.gained = awardRoundPoints(champ, game.race.racers);
    game.race.standings = { ...champ.standings };
  }
  if (staged.screen === 'countdown') {
    game.race.countdown = 1.25;
    game.race.lights = 3;
  }
  if (staged.screen === 'race') {
    // Freeze mid-race with the HUD live: stop the clock on this frame.
    game.race.phase = 'racing';
  }
  updateCamera(1);
  game.camera.x = game.race.player.x;
  game.camera.y = game.race.player.y;
  draw();
}

resize();
applyShot();
requestAnimationFrame(frame);
