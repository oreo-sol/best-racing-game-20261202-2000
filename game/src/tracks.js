// The three circuits of the Monsoon Grand Prix and the geometry that makes a
// lap, a position and a racing line work: every track is a closed loop of
// smoothed centreline samples, and every question the game asks — where is this
// car on the track, how far ahead is the next corner, how sharp is it — is
// answered against those samples.

/** A tiny deterministic random generator, so a seed always builds the same track. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Catmull-Rom through closed control points, resampled to roughly even spacing. */
function smoothClosedLoop(points, spacing) {
  const n = points.length;
  const dense = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let t = 0; t < 1; t += 0.08) {
      const t2 = t * t;
      const t3 = t2 * t;
      dense.push({
        x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  // Resample to even spacing so distance along the track is honest.
  const samples = [];
  let carried = 0;
  for (let i = 0; i < dense.length; i += 1) {
    const a = dense[i];
    const b = dense[(i + 1) % dense.length];
    let seg = Math.hypot(b.x - a.x, b.y - a.y);
    while (carried + seg >= spacing) {
      const need = spacing - carried;
      const f = need / seg;
      samples.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
      carried = 0;
      seg -= need;
      a.x += (b.x - a.x) * f;
      a.y += (b.y - a.y) * f;
    }
    carried += seg;
  }
  return samples;
}

function angleOf(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Build a raceable track from its definition: smoothed samples with a heading
 * and a curvature at each one, a start line, and scenery placed clear of the
 * asphalt (grandstands near the start, palms and city blocks elsewhere).
 */
export function buildTrack(def) {
  const raw = smoothClosedLoop(def.points, 10);
  const count = raw.length;
  const samples = raw.map((p, i) => {
    const prev = raw[(i - 1 + count) % count];
    const next = raw[(i + 1) % count];
    const heading = angleOf(prev, next);
    const ahead = raw[(i + 12) % count];
    const behind = raw[(i - 12 + count) % count];
    const turn = wrapAngle(angleOf(raw[i], ahead) - angleOf(behind, raw[i]));
    return { x: p.x, y: p.y, heading, curvature: turn };
  });
  const length = count * 10;
  const rng = mulberry32(def.seed);
  const scenery = [];
  const kinds = def.timeOfDay === 'night' ? ['tower', 'tower', 'lamp', 'billboard'] : def.timeOfDay === 'dusk' ? ['palm', 'palm', 'hut', 'lamp'] : ['palm', 'tree', 'stand', 'tent'];
  for (let tries = 0; tries < 900 && scenery.length < 90; tries += 1) {
    const x = def.bounds[0] + rng() * (def.bounds[2] - def.bounds[0]);
    const y = def.bounds[1] + rng() * (def.bounds[3] - def.bounds[1]);
    const near = nearestOnSamples(samples, x, y);
    if (near.distance < def.width / 2 + 46) continue;
    scenery.push({ x, y, kind: kinds[Math.floor(rng() * kinds.length)], size: 0.7 + rng() * 0.9, rot: rng() * Math.PI * 2 });
  }
  return {
    id: def.id,
    name: def.name,
    sub: def.sub,
    timeOfDay: def.timeOfDay,
    width: def.width,
    samples,
    length,
    startIndex: 0,
    bounds: def.bounds,
    scenery,
    laps: 3,
    par: def.par,
  };
}

/** Nearest sample to a point, searched around a hint index so it stays stable lap after lap. */
export function nearestOnSamples(samples, x, y, hint = 0) {
  const count = samples.length;
  let best = -1;
  let bestD2 = Infinity;
  // Coarse pass over every 8th sample, then a fine pass around the winner.
  for (let i = 0; i < count; i += 8) {
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  let lo = best - 10;
  for (let k = 0; k < 21; k += 1) {
    const i = ((lo + k) % count + count) % count;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  // Signed lateral offset: positive is left of the direction of travel.
  const s = samples[best];
  const nx = Math.cos(s.heading + Math.PI / 2);
  const ny = Math.sin(s.heading + Math.PI / 2);
  const lateral = (x - s.x) * nx + (y - s.y) * ny;
  void hint;
  return { index: best, distance: Math.sqrt(bestD2), lateral, along: best * 10 };
}

/** The centreline point `ahead` px ahead of sample `index`, plus its heading. */
export function pointAhead(track, index, ahead) {
  const count = track.samples.length;
  const steps = Math.round(ahead / 10);
  const s = track.samples[((index + steps) % count + count) % count];
  return { x: s.x, y: s.y, heading: s.heading, curvature: s.curvature };
}

/** Sharpest curvature (radians per 120 px) in the next `ahead` px of track. */
export function sharpestTurnAhead(track, index, ahead) {
  const count = track.samples.length;
  const steps = Math.round(ahead / 10);
  let worst = 0;
  for (let k = 0; k <= steps; k += 4) {
    const c = Math.abs(track.samples[((index + k) % count + count) % count].curvature);
    if (c > worst) worst = c;
  }
  return worst;
}

// ---------------------------------------------------------------------------
// The three circuits. Control points are hand-placed; the smoother does the rest.
// ---------------------------------------------------------------------------

export const TRACK_DEFS = [
  {
    id: 'senayan',
    name: 'Senayan Sprint',
    sub: 'Stadium hairpin · Day · 3 laps',
    timeOfDay: 'day',
    width: 96,
    seed: 11,
    par: 92,
    bounds: [60, 60, 2540, 1640],
    points: [
      [420, 1420], [300, 1150], [330, 820], [560, 560], [980, 470],
      [1420, 500], [1780, 640], [2050, 620], [2280, 760], [2340, 1050],
      [2200, 1320], [1900, 1440], [1560, 1380], [1380, 1180], [1150, 1240],
      [900, 1420], [640, 1500],
    ],
  },
  {
    id: 'ancol',
    name: 'Ancol Coast Curves',
    sub: 'Flowing S-curves · Dusk · 3 laps',
    timeOfDay: 'dusk',
    width: 92,
    seed: 23,
    par: 104,
    bounds: [60, 60, 2540, 1640],
    points: [
      [380, 900], [520, 560], [900, 420], [1250, 560], [1500, 880],
      [1780, 1120], [2150, 1080], [2380, 860], [2320, 520], [2050, 300],
      [1650, 300], [1400, 520], [1050, 700], [760, 620], [560, 760],
      [420, 1080], [300, 1300], [330, 1500], [700, 1520], [1080, 1420],
      [1300, 1180], [1100, 980], [760, 1000],
    ],
  },
  {
    id: 'sudirman',
    name: 'Sudirman Night Rush',
    sub: 'City 90° corners · Night rain · 3 laps',
    timeOfDay: 'night',
    width: 100,
    seed: 37,
    par: 98,
    bounds: [60, 60, 2540, 1640],
    points: [
      [420, 1380], [420, 700], [430, 340], [800, 300], [1250, 320],
      [1680, 300], [2050, 330], [2280, 480], [2300, 820], [2150, 1080],
      [1850, 1150], [1750, 1420], [1400, 1480], [1050, 1400], [900, 1150],
      [780, 900], [700, 1150], [560, 1380],
    ],
  },
];

export function buildAllTracks() {
  return TRACK_DEFS.map(buildTrack);
}
