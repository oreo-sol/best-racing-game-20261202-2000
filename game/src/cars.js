// The six drivers of the Monsoon Grand Prix. Each one is told apart by colour
// AND by silhouette — a long-nosed GT, a boxy kei hatch, a wide prototype, a
// low wedge, a tall rally van, the player's balanced coupe — and by how they
// drive: top speed, acceleration, grip, how late they brake, and how far off
// the racing line they are willing to wander.

export const DRIVERS = [
  {
    id: 'you',
    name: 'Oreo',
    nickname: 'The Rookie',
    color: '#ffcf3d',
    dark: '#c98f00',
    trim: '#1c1c22',
    body: 'coupe',
    topSpeed: 342,
    accel: 168,
    grip: 1.0,
    bravery: 0.72,
    wander: 0.12,
    aggression: 0.5,
    blurb: 'Balanced coupe. Your car, your championship to lose.',
  },
  {
    id: 'ratna',
    name: 'Ratna',
    nickname: 'The Professor',
    color: '#e5484d',
    dark: '#8f1d20',
    trim: '#f5f0e6',
    body: 'gt',
    topSpeed: 336,
    accel: 158,
    grip: 1.08,
    bravery: 0.62,
    wander: 0.05,
    aggression: 0.35,
    blurb: 'Never misses an apex. Fastest through the corners, gentle on the brakes.',
  },
  {
    id: 'dimas',
    name: 'Dimas',
    nickname: 'Late Braker',
    color: '#2f7de1',
    dark: '#173f7d',
    trim: '#ffffff',
    body: 'wedge',
    topSpeed: 352,
    accel: 172,
    grip: 0.94,
    bravery: 0.92,
    wander: 0.22,
    aggression: 0.85,
    blurb: 'Brakes a heartbeat later than anyone. Sometimes it works. Sometimes it rains.',
  },
  {
    id: 'sari',
    name: 'Sari',
    nickname: 'Rain Dancer',
    color: '#12b886',
    dark: '#075e43',
    trim: '#e8fff4',
    body: 'hatch',
    topSpeed: 328,
    accel: 182,
    grip: 1.12,
    bravery: 0.7,
    wander: 0.18,
    aggression: 0.55,
    blurb: 'Quickest off the line and unbothered by the wet. Loves the S-curves.',
  },
  {
    id: 'budi',
    name: 'Budi',
    nickname: 'The Wall',
    color: '#f76707',
    dark: '#7d2e00',
    trim: '#1c1c22',
    body: 'van',
    topSpeed: 322,
    accel: 150,
    grip: 1.05,
    bravery: 0.5,
    wander: 0.08,
    aggression: 0.25,
    blurb: 'Wide, patient, impossible to pass cleanly. Holds the inside line like a wall.',
  },
  {
    id: 'kenji',
    name: 'Kenji',
    nickname: 'Ghost',
    color: '#9775fa',
    dark: '#3f2a7d',
    trim: '#ffffff',
    body: 'proto',
    topSpeed: 348,
    accel: 164,
    grip: 0.98,
    bravery: 0.8,
    wander: 0.3,
    aggression: 0.7,
    blurb: 'Drifts everywhere, appears in your mirrors, vanishes down the straight.',
  },
];

/** Car dimensions per silhouette, in world px. Long nose, boxy hatch, wide prototype... */
export const BODY_SHAPES = {
  coupe: { length: 46, width: 24, nose: 0.62, tail: 0.5, roof: 0.52 },
  gt: { length: 52, width: 24, nose: 0.66, tail: 0.44, roof: 0.5 },
  wedge: { length: 48, width: 22, nose: 0.74, tail: 0.4, roof: 0.42 },
  hatch: { length: 40, width: 24, nose: 0.5, tail: 0.52, roof: 0.62 },
  van: { length: 50, width: 28, nose: 0.48, tail: 0.5, roof: 0.78 },
  proto: { length: 54, width: 30, nose: 0.7, tail: 0.46, roof: 0.44 },
};

/** Fresh race state for one driver on a track. */
export function makeRacer(driver, gridSlot) {
  return {
    driver,
    gridSlot,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    velX: 0,
    velY: 0,
    steer: 0,
    drifting: false,
    offTrack: false,
    lap: 1,
    along: 0,
    totalProgress: 0,
    lastIndex: 0,
    position: gridSlot + 1,
    lapStart: 0,
    lastLap: null,
    bestLap: null,
    finished: false,
    finishTime: null,
    lapTimes: [],
    spin: 0,
    slipstream: false,
    color: driver.color,
  };
}

/** Championship points for a finishing position (10-8-6-4-2-1). */
export const POINTS_TABLE = [10, 8, 6, 4, 2, 1];

export function pointsForPosition(position) {
  return POINTS_TABLE[position - 1] ?? 0;
}

/** The three between-round upgrades, each a real stat change. */
export const UPGRADES = [
  {
    id: 'topspeed',
    name: 'Turbocharger',
    detail: '+6% top speed',
    apply: (stats) => { stats.topSpeed *= 1.06; },
  },
  {
    id: 'accel',
    name: 'Launch Control',
    detail: '+9% acceleration',
    apply: (stats) => { stats.accel *= 1.09; },
  },
  {
    id: 'grip',
    name: 'Wet Tyres',
    detail: '+8% grip, steadier drift',
    apply: (stats) => { stats.grip *= 1.08; },
  },
];
