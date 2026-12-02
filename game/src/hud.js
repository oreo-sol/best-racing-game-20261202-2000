// The interface that stays off the road: the top bar (lap, position, speed,
// time), the position tower, the minimap, the countdown lights, and every menu
// screen — title, track select, upgrade pick, results and podium. All of it is
// drawn on the same canvas, in screen space, so the screenshots carry it.

function fmtTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(10, 12, 16, ${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, weight = 'bold', align = 'left') {
  ctx.font = `${weight} ${size}px sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** Top bar during a race: lap, position, speed, race time, best lap. */
export function drawRaceHud(ctx, W, H, race) {
  const player = race.player;
  const kmh = Math.round(Math.abs(player.speed) * 0.9);
  panel(ctx, 12, 10, 300, 56);
  text(ctx, `LAP ${Math.min(player.lap, race.track.laps)}/${race.track.laps}`, 26, 30, 22, '#ffffff');
  text(ctx, `P${player.position}/6`, 150, 30, 22, player.position === 1 ? '#ffcf3d' : '#ffffff');
  text(ctx, fmtTime(race.time), 226, 30, 15, '#c8ccd4', 'normal');
  text(ctx, `BEST ${fmtTime(player.bestLap)}`, 26, 56, 11, '#9aa0ab', 'normal');

  panel(ctx, W - 172, 10, 160, 56);
  text(ctx, `${kmh}`, W - 100, 32, 30, '#ffffff', 'bold', 'center');
  text(ctx, 'km/h', W - 22, 32, 13, '#c8ccd4', 'normal', 'right');
  if (player.drifting) text(ctx, 'DRIFT!', W - 100, 58, 11, '#ffcf3d', 'bold', 'center');
  else if (player.offTrack) text(ctx, 'OFF TRACK', W - 100, 58, 11, '#e5484d', 'bold', 'center');
  else if (player.slipstream) text(ctx, 'SLIPSTREAM', W - 100, 58, 11, '#7dd3fc', 'bold', 'center');

  // Position tower, left edge.
  const order = [...race.racers].sort((a, b) => a.position - b.position);
  panel(ctx, 12, 78, 132, order.length * 24 + 16);
  for (let i = 0; i < order.length; i += 1) {
    const r = order[i];
    const y = 78 + 16 + i * 24 + 8;
    ctx.fillStyle = r.driver.color;
    ctx.beginPath();
    ctx.arc(28, y, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `P${r.position}`, 42, y, 12, r === player ? '#ffcf3d' : '#ffffff');
    text(ctx, r.driver.name.toUpperCase(), 74, y, 12, r === player ? '#ffcf3d' : '#d5d8de');
  }

  drawMinimap(ctx, W - 172, H - 118, 160, 106, race);
  text(ctx, race.track.name.toUpperCase(), W - 12, H - 126, 11, '#ffffff', 'bold', 'right');
}

/** The minimap: the track outline with a dot per car, the player gold. */
export function drawMinimap(ctx, x, y, w, h, race) {
  const track = race.track;
  panel(ctx, x, y, w, h, 0.72);
  const b = track.bounds;
  const sx = (w - 16) / (b[2] - b[0]);
  const sy = (h - 16) / (b[3] - b[1]);
  const s = Math.min(sx, sy);
  const ox = x + 8 + ((w - 16) - (b[2] - b[0]) * s) / 2;
  const oy = y + 8 + ((h - 16) - (b[3] - b[1]) * s) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ox + (track.samples[0].x - b[0]) * s, oy + (track.samples[0].y - b[1]) * s);
  for (let i = 1; i < track.samples.length; i += 1) {
    ctx.lineTo(ox + (track.samples[i].x - b[0]) * s, oy + (track.samples[i].y - b[1]) * s);
  }
  ctx.closePath();
  ctx.strokeStyle = '#e8e4da';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < race.racers.length; i += 1) {
    const r = race.racers[i];
    ctx.fillStyle = r === race.player ? '#ffcf3d' : r.driver.color;
    ctx.beginPath();
    ctx.arc(ox + (r.x - b[0]) * s, oy + (r.y - b[1]) * s, r === race.player ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The five countdown lights: red while waiting, green on go. */
export function drawCountdownLights(ctx, W, H, lightsOn, go) {
  const cx = W / 2;
  const cy = H / 2 - 60;
  panel(ctx, cx - 130, cy - 34, 260, 68, 0.85);
  for (let i = 0; i < 5; i += 1) {
    const x = cx - 100 + i * 50;
    ctx.beginPath();
    ctx.arc(x, cy, 17, 0, Math.PI * 2);
    if (go) {
      ctx.fillStyle = '#2fbf5a';
    } else if (i < lightsOn) {
      ctx.fillStyle = '#e5484d';
    } else {
      ctx.fillStyle = '#2a2d33';
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  text(ctx, go ? 'GO!' : 'GET READY', cx, cy + 56, 20, go ? '#2fbf5a' : '#ffffff', 'bold', 'center');
}

/** Title screen: the championship name, the hook, the controls. */
export function drawTitle(ctx, W, H, tracks, selected, best) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.55)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'MONSOON', W / 2, H / 2 - 118, 64, '#ffcf3d', 'bold', 'center');
  text(ctx, 'GRAND PRIX', W / 2, H / 2 - 58, 64, '#ffffff', 'bold', 'center');
  text(ctx, 'Jakarta street-circuit championship · 3 tracks · 5 rivals · 3 laps a race', W / 2, H / 2 - 14, 16, '#e8e4da', 'normal', 'center');
  text(ctx, '↑ accelerate · ↓ brake · ← → steer · SPACE drift · P pause · M mute', W / 2, H / 2 + 16, 14, '#c8ccd4', 'normal', 'center');
  const bw = 300;
  const bh = 54;
  const bx = W / 2 - bw / 2;
  const by = H / 2 + 44;
  ctx.fillStyle = '#ffcf3d';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 10);
  ctx.fill();
  text(ctx, 'START CHAMPIONSHIP', W / 2, by + bh / 2, 18, '#14161a', 'bold', 'center');
  text(ctx, 'Click or press ENTER', W / 2, by + bh + 22, 12, '#9aa0ab', 'normal', 'center');
  if (best) {
    text(ctx, `Best championship: ${best.points} pts · best lap ${fmtTime(best.lap)}`, W / 2, H - 26, 13, '#9aa0ab', 'normal', 'center');
  }
  void tracks;
  void selected;
}

/** Track select: three cards, locked ones greyed until the earlier cup is won. */
export function drawTrackSelect(ctx, W, H, tracks, unlocked, selected) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.6)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'CHOOSE YOUR CIRCUIT', W / 2, 74, 30, '#ffffff', 'bold', 'center');
  text(ctx, 'Win a round to unlock the next circuit', W / 2, 104, 14, '#c8ccd4', 'normal', 'center');
  const cw = 300;
  const ch = 210;
  const gap = 28;
  const total = tracks.length * cw + (tracks.length - 1) * gap;
  const x0 = (W - total) / 2;
  const y0 = 140;
  const boxes = [];
  for (let i = 0; i < tracks.length; i += 1) {
    const t = tracks[i];
    const x = x0 + i * (cw + gap);
    const open = i < unlocked;
    const hot = i === selected;
    panel(ctx, x, y0, cw, ch, open ? 0.9 : 0.55);
    if (hot && open) {
      ctx.strokeStyle = '#ffcf3d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y0, cw, ch, 8);
      ctx.stroke();
    }
    text(ctx, `ROUND ${i + 1}`, x + 20, y0 + 30, 12, open ? '#ffcf3d' : '#9aa0ab');
    text(ctx, t.name.toUpperCase(), x + 20, y0 + 62, 20, open ? '#ffffff' : '#8a8f98');
    text(ctx, t.sub, x + 20, y0 + 90, 13, '#c8ccd4', 'normal');
    // A tiny outline of the circuit on the card.
    const b = t.bounds;
    const s = Math.min((cw - 40) / (b[2] - b[0]), 58 / (b[3] - b[1]));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + 20 + (t.samples[0].x - b[0]) * s, y0 + 108 + (t.samples[0].y - b[1]) * s);
    for (let k = 1; k < t.samples.length; k += 1) {
      ctx.lineTo(x + 20 + (t.samples[k].x - b[0]) * s, y0 + 108 + (t.samples[k].y - b[1]) * s);
    }
    ctx.closePath();
    ctx.strokeStyle = open ? '#ffcf3d' : '#6a6f78';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    text(ctx, open ? 'Click to race' : '🔒 Win the round before', x + 20, y0 + ch - 22, 12, open ? '#c8ccd4' : '#8a8f98', 'normal');
    boxes.push({ x, y: y0, w: cw, h: ch, index: i });
  }
  text(ctx, '← → choose · ENTER race · 1/2/3 jump', W / 2, y0 + ch + 36, 13, '#9aa0ab', 'normal', 'center');
  return boxes;
}

/** Between-round upgrade pick: three cards, click or press 1/2/3. */
export function drawUpgradePick(ctx, W, H, upgrades, selected, roundName) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.6)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, `${roundName.toUpperCase()} — DONE`, W / 2, 74, 26, '#ffffff', 'bold', 'center');
  text(ctx, 'Pick one upgrade for the next round', W / 2, 104, 15, '#c8ccd4', 'normal', 'center');
  const cw = 280;
  const ch = 150;
  const gap = 24;
  const total = upgrades.length * cw + (upgrades.length - 1) * gap;
  const x0 = (W - total) / 2;
  const y0 = 150;
  const boxes = [];
  for (let i = 0; i < upgrades.length; i += 1) {
    const u = upgrades[i];
    const x = x0 + i * (cw + gap);
    panel(ctx, x, y0, cw, ch, 0.92);
    if (i === selected) {
      ctx.strokeStyle = '#ffcf3d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y0, cw, ch, 8);
      ctx.stroke();
    }
    text(ctx, `${i + 1}`, x + 20, y0 + 30, 13, '#ffcf3d');
    text(ctx, u.name.toUpperCase(), x + 20, y0 + 62, 19, '#ffffff');
    text(ctx, u.detail, x + 20, y0 + 92, 14, '#c8ccd4', 'normal');
    boxes.push({ x, y: y0, w: cw, h: ch, index: i });
  }
  text(ctx, '← → choose · ENTER or click to fit it', W / 2, y0 + ch + 34, 13, '#9aa0ab', 'normal', 'center');
  return boxes;
}

/** Results after a race: the table, the points, the next step. */
export function drawResults(ctx, W, H, race, standings) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.62)';
  ctx.fillRect(0, 0, W, H);
  const title = race.player.finished ? (race.player.position === 1 ? 'YOU WIN THE ROUND!' : `P${race.player.position} — ROUND OVER`) : 'ROUND OVER';
  text(ctx, title, W / 2, 66, 32, race.player.position === 1 ? '#ffcf3d' : '#ffffff', 'bold', 'center');
  text(ctx, `${race.track.name} · ${fmtTime(race.player.finishTime)} · best lap ${fmtTime(race.player.bestLap)}`, W / 2, 98, 14, '#c8ccd4', 'normal', 'center');
  const order = [...race.racers].sort((a, b) => a.position - b.position);
  const rh = 30;
  const tableW = 520;
  const x0 = W / 2 - tableW / 2;
  const y0 = 130;
  panel(ctx, x0, y0, tableW, order.length * rh + 44, 0.9);
  text(ctx, 'POS', x0 + 18, y0 + 22, 12, '#9aa0ab');
  text(ctx, 'DRIVER', x0 + 80, y0 + 22, 12, '#9aa0ab');
  text(ctx, 'BEST LAP', x0 + 300, y0 + 22, 12, '#9aa0ab');
  text(ctx, 'PTS', x0 + 430, y0 + 22, 12, '#9aa0ab');
  for (let i = 0; i < order.length; i += 1) {
    const r = order[i];
    const y = y0 + 44 + i * rh + rh / 2;
    const isPlayer = r === race.player;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255, 207, 61, 0.14)';
      ctx.fillRect(x0 + 6, y - rh / 2 + 2, tableW - 12, rh - 4);
    }
    ctx.fillStyle = r.driver.color;
    ctx.beginPath();
    ctx.arc(x0 + 26, y, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `P${r.position}`, x0 + 44, y, 14, isPlayer ? '#ffcf3d' : '#ffffff');
    text(ctx, `${r.driver.name} "${r.driver.nickname}"`, x0 + 80, y, 14, isPlayer ? '#ffcf3d' : '#e8e4da');
    text(ctx, fmtTime(r.bestLap), x0 + 300, y, 13, '#c8ccd4', 'normal');
    text(ctx, `+${standings[r.driver.id] ?? 0}`, x0 + 430, y, 14, '#ffffff');
  }
  text(ctx, 'ENTER — continue', W / 2, y0 + order.length * rh + 76, 14, '#ffcf3d', 'bold', 'center');
}

/** The podium: the top three, the champion, the final standings. */
export function drawPodium(ctx, W, H, standings, champion) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.66)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'MONSOON GRAND PRIX', W / 2, 64, 30, '#ffcf3d', 'bold', 'center');
  text(ctx, champion.driver.id === 'you' ? 'CHAMPION — YOU DID IT!' : `CHAMPION — ${champion.driver.name.toUpperCase()} TAKES THE CROWN`, W / 2, 96, 18, '#ffffff', 'bold', 'center');
  const order = Object.entries(standings).sort((a, b) => b[1] - a[1]);
  const heights = [150, 110, 80];
  const podiumY = 340;
  const cw = 170;
  const cx = W / 2;
  const slots = [1, 0, 2]; // left P2, centre P1, right P3
  for (let s = 0; s < 3; s += 1) {
    const place = slots[s];
    const entry = order[place];
    if (!entry) continue;
    const x = cx + (s - 1) * (cw + 16) - cw / 2;
    const h = heights[place];
    ctx.fillStyle = place === 0 ? '#ffcf3d' : place === 1 ? '#c8ccd4' : '#b0713a';
    ctx.fillRect(x, podiumY - h, cw, h);
    text(ctx, `${place + 1}`, x + cw / 2, podiumY - h - 26, 26, '#ffffff', 'bold', 'center');
    text(ctx, entry[0].toUpperCase(), x + cw / 2, podiumY - h + 26, 15, '#14161a', 'bold', 'center');
    text(ctx, `${entry[1]} PTS`, x + cw / 2, podiumY - h + 50, 13, '#14161a', 'normal', 'center');
  }
  text(ctx, 'ENTER — race again', W / 2, podiumY + 40, 14, '#ffcf3d', 'bold', 'center');
  text(ctx, '🏁', W / 2, podiumY + 72, 20, '#ffffff', 'bold', 'center');
}

/** Pause overlay. */
export function drawPaused(ctx, W, H) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.6)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H / 2 - 10, 40, '#ffffff', 'bold', 'center');
  text(ctx, 'P resume · R restart race · ESC back to title', W / 2, H / 2 + 30, 14, '#c8ccd4', 'normal', 'center');
}

/** A short toast line at the bottom of the screen (lap records, position gained). */
export function drawToast(ctx, W, H, message) {
  if (!message) return;
  const w = ctx.measureText(message).width + 36;
  panel(ctx, W / 2 - w / 2, H - 52, w, 34, 0.85);
  text(ctx, message, W / 2, H - 35, 14, '#ffcf3d', 'bold', 'center');
}

export { fmtTime };
