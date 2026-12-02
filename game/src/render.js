// Canvas drawing for Monsoon Grand Prix: the world first (ground, track ribbon
// with kerbs, start line, scenery), then the evidence of the race (tyre marks,
// sparks, dust, rain), then the cars themselves, each drawn from its silhouette
// so a rival is recognisable at a glance. Everything is flat vector art — no
// images, no network, nothing to load.

import { BODY_SHAPES } from './cars.js';

const TWO_PI = Math.PI * 2;

/** Ground palettes per time of day. */
const GROUND = {
  day: { base: '#3d7a3a', alt: '#35702f', kerbA: '#e8e4da', kerbB: '#c23b2e', asphalt: '#3a3d44', edge: '#2c2f36', line: '#e8e4da' },
  dusk: { base: '#4a5a6e', alt: '#425266', kerbA: '#e8e4da', kerbB: '#c23b2e', asphalt: '#33363e', edge: '#262932', line: '#d8c98a' },
  night: { base: '#1d2733', alt: '#18222e', kerbA: '#cfd6de', kerbB: '#a32e26', asphalt: '#23262d', edge: '#17191f', line: '#e8e4da' },
};

function hexA(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Paint the ground in big soft patches so the world is not one flat colour. */
function drawGround(ctx, track, view) {
  const g = GROUND[track.timeOfDay];
  ctx.fillStyle = g.base;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  ctx.fillStyle = g.alt;
  for (let i = 0; i < track.scenery.length; i += 1) {
    const s = track.scenery[i];
    if (s.kind === 'palm' || s.kind === 'tree') continue;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 90 * s.size, 0, TWO_PI);
    ctx.fill();
  }
  // The coast on the dusk track: a band of sea along the top edge.
  if (track.timeOfDay === 'dusk') {
    ctx.fillStyle = '#2e6f8e';
    ctx.fillRect(view.x, view.y, view.w, 210);
    ctx.fillStyle = '#3d84a5';
    for (let x = view.x; x < view.x + view.w; x += 90) {
      ctx.fillRect(x + ((view.y * 0.13) % 40), view.y + 150 + Math.sin(x * 0.01) * 12, 46, 4);
    }
  }
}

/** The asphalt ribbon, kerbs and centre dashes, drawn from the centreline. */
function drawTrackSurface(ctx, track) {
  const g = GROUND[track.timeOfDay];
  const pts = track.samples;
  const n = pts.length;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  };
  // Kerb glow: a wider ribbon underneath in alternating red/white dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  path();
  ctx.strokeStyle = g.kerbB;
  ctx.lineWidth = track.width + 14;
  ctx.stroke();
  ctx.setLineDash([26, 26]);
  path();
  ctx.strokeStyle = g.kerbA;
  ctx.lineWidth = track.width + 14;
  ctx.stroke();
  ctx.setLineDash([]);
  // Asphalt.
  path();
  ctx.strokeStyle = g.asphalt;
  ctx.lineWidth = track.width;
  ctx.stroke();
  // Edge lines.
  path();
  ctx.strokeStyle = g.edge;
  ctx.lineWidth = track.width - 6;
  ctx.stroke();
  path();
  ctx.strokeStyle = g.asphalt;
  ctx.lineWidth = track.width - 10;
  ctx.stroke();
  // Centre dashes.
  ctx.setLineDash([30, 34]);
  path();
  ctx.strokeStyle = hexA(g.line, 0.55);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
}

/** The chequered start/finish line across the track at the start sample. */
function drawStartLine(ctx, track) {
  const s = track.samples[track.startIndex];
  const dx = Math.cos(s.heading);
  const dy = Math.sin(s.heading);
  const nx = Math.cos(s.heading + Math.PI / 2);
  const ny = Math.sin(s.heading + Math.PI / 2);
  const half = track.width / 2;
  const rows = 2;
  const cols = 10;
  const cellW = (half * 2) / cols;
  const cellH = 12;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const lx = -half + c * cellW;
      const ly = -cellH + r * cellH;
      const cx = s.x + dx * ly + nx * lx;
      const cy = s.y + dy * ly + ny * lx;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f2f0ea' : '#14161a';
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.heading);
      ctx.fillRect(0, 0, cellW + 1, cellH + 1);
      ctx.restore();
    }
  }
  // A gantry over the line with the championship name.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.heading);
  ctx.fillStyle = '#14161a';
  ctx.fillRect(-track.width / 2 - 16, -46, track.width + 32, 12);
  ctx.fillStyle = '#ffcf3d';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MONSOON GRAND PRIX', 0, -40);
  ctx.restore();
}

/** Scenery: palms, trees, grandstands, tents, towers, lamps, billboards. */
function drawScenery(ctx, track, view) {
  const night = track.timeOfDay === 'night';
  for (let i = 0; i < track.scenery.length; i += 1) {
    const s = track.scenery[i];
    if (s.x < view.x - 80 || s.x > view.x + view.w + 80 || s.y < view.y - 80 || s.y > view.y + view.h + 80) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    if (s.kind === 'palm' || s.kind === 'tree') {
      ctx.fillStyle = night ? '#0e2a1a' : '#2c5e2a';
      ctx.beginPath();
      ctx.arc(0, 0, 16 * s.size, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = night ? '#123a22' : '#3d7a3a';
      ctx.beginPath();
      ctx.arc(-4 * s.size, -4 * s.size, 10 * s.size, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#5a3d24';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, TWO_PI);
      ctx.fill();
    } else if (s.kind === 'stand') {
      ctx.rotate(s.rot);
      ctx.fillStyle = '#8c8f96';
      ctx.fillRect(-46 * s.size, -18 * s.size, 92 * s.size, 36 * s.size);
      ctx.fillStyle = '#ffcf3d';
      ctx.fillRect(-46 * s.size, -18 * s.size, 92 * s.size, 6 * s.size);
      ctx.fillStyle = '#2b2e35';
      for (let r = 0; r < 3; r += 1) ctx.fillRect(-40 * s.size, (-10 + r * 9) * s.size, 80 * s.size, 4 * s.size);
    } else if (s.kind === 'tent') {
      ctx.fillStyle = '#e8e4da';
      ctx.beginPath();
      ctx.moveTo(0, -22 * s.size);
      ctx.lineTo(20 * s.size, 12 * s.size);
      ctx.lineTo(-20 * s.size, 12 * s.size);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c23b2e';
      ctx.beginPath();
      ctx.moveTo(0, -22 * s.size);
      ctx.lineTo(0, 12 * s.size);
      ctx.lineTo(-20 * s.size, 12 * s.size);
      ctx.closePath();
      ctx.fill();
    } else if (s.kind === 'tower') {
      ctx.fillStyle = night ? '#2a3442' : '#5a6472';
      ctx.fillRect(-14 * s.size, -52 * s.size, 28 * s.size, 52 * s.size);
      if (night) {
        ctx.fillStyle = '#ffd76a';
        for (let w = 0; w < 4; w += 1) {
          for (let h = 0; h < 3; h += 1) {
            if ((w * 3 + h + i) % 3 !== 0) ctx.fillRect((-10 + w * 6) * s.size, (-46 + h * 13) * s.size, 3.5, 5);
          }
        }
      }
    } else if (s.kind === 'lamp') {
      ctx.fillStyle = '#3a3d44';
      ctx.fillRect(-2, -26, 4, 26);
      if (night) {
        ctx.fillStyle = 'rgba(255, 214, 106, 0.25)';
        ctx.beginPath();
        ctx.arc(0, -26, 26, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath();
        ctx.arc(0, -26, 5, 0, TWO_PI);
        ctx.fill();
      }
    } else if (s.kind === 'billboard') {
      // Billboards stay upright so their text always reads.
      ctx.fillStyle = '#14161a';
      ctx.fillRect(-30 * s.size, -34 * s.size, 60 * s.size, 26 * s.size);
      ctx.fillStyle = night ? '#ffcf3d' : '#e5484d';
      ctx.font = `bold ${Math.round(10 * s.size)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MONSOON GP', 0, -21 * s.size);
    }
    ctx.restore();
  }
}

/** One car, drawn from its silhouette: body, nose, roof, spoiler, number. */
export function drawCar(ctx, racer, isPlayer) {
  const shape = BODY_SHAPES[racer.driver.body];
  const L = shape.length;
  const W = shape.width;
  ctx.save();
  ctx.translate(racer.x, racer.y);
  ctx.rotate(racer.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, L / 2 + 2, W / 2 + 2, 0, 0, TWO_PI);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#101216';
  const wheelX = L * 0.26;
  const wheelY = W / 2 - 1;
  ctx.fillRect(-wheelX - 7, -wheelY - 3, 14, 6);
  ctx.fillRect(-wheelX - 7, wheelY - 3, 14, 6);
  ctx.fillRect(wheelX - 7, -wheelY - 3, 14, 6);
  ctx.fillRect(wheelX - 7, wheelY - 3, 14, 6);
  // Body: nose taper, tail, roof and spoiler give the silhouette.
  ctx.fillStyle = racer.driver.color;
  ctx.beginPath();
  ctx.moveTo(L / 2, 0);
  ctx.lineTo(L * shape.nose * 0.5, -W / 2);
  ctx.lineTo(-L * shape.tail * 0.5, -W / 2);
  ctx.lineTo(-L / 2, -W * 0.32);
  ctx.lineTo(-L / 2, W * 0.32);
  ctx.lineTo(-L * shape.tail * 0.5, W / 2);
  ctx.lineTo(L * shape.nose * 0.5, W / 2);
  ctx.closePath();
  ctx.fill();
  // Roof and windscreen.
  ctx.fillStyle = racer.driver.dark;
  ctx.beginPath();
  ctx.ellipse(-L * 0.06, 0, L * shape.roof * 0.42, W * 0.32, 0, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(L * 0.12, -W * 0.26, 4, W * 0.52);
  // Spoiler.
  ctx.fillStyle = racer.driver.dark;
  ctx.fillRect(-L / 2 - 2, -W / 2 - 2, 5, W + 4);
  // Trim stripe and number.
  ctx.fillStyle = racer.driver.trim;
  ctx.fillRect(-L * 0.2, -W / 2, 3, W);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(racer.gridSlot + 1), -L * 0.06, 0.5);
  // Player marker: a small chevron above the car.
  if (isPlayer) {
    ctx.fillStyle = '#ffcf3d';
    ctx.beginPath();
    ctx.moveTo(0, -W / 2 - 16);
    ctx.lineTo(-7, -W / 2 - 26);
    ctx.lineTo(7, -W / 2 - 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Tyre marks left by drifts, fading over a few seconds. */
export function drawSkidMarks(ctx, marks) {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < marks.length; i += 1) {
    const m = marks[i];
    ctx.strokeStyle = `rgba(12,12,14,${(m.life * 0.55).toFixed(3)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Sparks, dust and rain streaks. */
export function drawParticles(ctx, particles) {
  for (let i = 0; i < particles.length; i += 1) {
    const p = particles[i];
    if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(255, 207, 61, ${p.life.toFixed(2)})`;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    } else if (p.kind === 'dust') {
      ctx.fillStyle = `rgba(180, 160, 120, ${(p.life * 0.5).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7 * (1.6 - p.life), 0, TWO_PI);
      ctx.fill();
    } else if (p.kind === 'rain') {
      ctx.strokeStyle = `rgba(180, 200, 230, ${(p.life * 0.5).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - 4, p.y + 14);
      ctx.stroke();
    }
  }
}

/** Night headlights: a soft cone ahead of each car, drawn additively. */
export function drawHeadlights(ctx, racers, track) {
  if (track.timeOfDay !== 'night') return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < racers.length; i += 1) {
    const r = racers[i];
    const grad = ctx.createRadialGradient(r.x, r.y, 10, r.x + Math.cos(r.angle) * 120, r.y + Math.sin(r.angle) * 120, 150);
    grad.addColorStop(0, 'rgba(255, 240, 180, 0.20)');
    grad.addColorStop(1, 'rgba(255, 240, 180, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(r.x + Math.cos(r.angle) * 120, r.y + Math.sin(r.angle) * 120, 150, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();
}

/** The whole world, in camera space. */
export function drawWorld(ctx, track, racers, marks, particles, player, view) {
  drawGround(ctx, track, view);
  drawTrackSurface(ctx, track);
  drawSkidMarks(ctx, marks);
  drawStartLine(ctx, track);
  drawScenery(ctx, track, view);
  drawParticles(ctx, particles);
  for (let i = 0; i < racers.length; i += 1) {
    drawCar(ctx, racers[i], racers[i] === player);
  }
  drawHeadlights(ctx, racers, track);
}
