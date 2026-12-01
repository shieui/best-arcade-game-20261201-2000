// MOTHLIGHT — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The lantern-moth you fly. */
export const MOTH = {
  radius: 16,
  accel: 2600,
  maxSpeed: 430,
  drag: 3.2,
  /** Seconds of flashing safety after a hit. */
  invulnerable: 2.0,
  /** Dash: burst speed, how long the burst and its shield last, and its cooldown. */
  dashSpeed: 980,
  dashTime: 0.16,
  dashShield: 0.45,
  dashCooldown: 1.8,
};

export const LIVES = 3;

/** A small ember: drifts, glows, feeds the lantern. */
export const EMBER = {
  radius: 11,
  points: 10,
  /** Seconds between ember spawns at wave 1; each wave spawns a little faster. */
  interval: 0.85,
  intervalPerWave: 0.05,
  minInterval: 0.38,
  /** Seconds an ember lives before it winks out. */
  lifetime: 13,
  drift: 26,
};

/** A golden ember: worth five small ones, but it always appears near a gust lane. */
export const GOLDEN = {
  radius: 15,
  points: 50,
  interval: 7.5,
  lifetime: 9,
};

/** A wind gust: a vertical column that sweeps across the garden. It warns first
 * (a pale shimmer), then blows: touch it while it blows and you lose a life.
 * The column covers part of the garden's height, so the moth can slip above
 * or below it as well as outrun it. */
export const GUST = {
  width: 92,
  height: 430,
  speed: 135,
  speedPerWave: 16,
  maxSpeed: 320,
  /** Seconds of warning shimmer before the gust starts blowing. */
  warn: 0.9,
  interval: 6.8,
  intervalPerWave: 0.3,
  minInterval: 3.0,
  /** Never more than this many gusts sweeping at once: the garden stays escapable. */
  maxActive: 2,
};

/** A bat: crosses the garden on a swooping sine path, from wave 2 on. */
export const BAT = {
  radius: 20,
  speed: 250,
  speedPerWave: 18,
  maxSpeed: 430,
  interval: 6.5,
  intervalPerWave: 0.4,
  minInterval: 3.0,
  swoop: 90,
};

/** Combo: pick embers up before the window runs out and the multiplier climbs. */
export const COMBO = {
  window: 3.0,
  max: 5,
};

/** Seconds of play per wave, and the last wave: spawns and speeds stop growing there. */
export const WAVE = { seconds: 20, max: 12 };

/** Bonus points for clearing a wave, times the wave number. */
export const WAVE_BONUS = 100;

/** How many of each thing can exist at once; the pools are allocated once, at boot. */
export const POOL = { embers: 48, gusts: 6, bats: 8, particles: 256, popups: 24 };

export const PALETTE = {
  night: '#0b1026',
  nightDeep: '#070a1a',
  garden: '#101a33',
  leaf: '#1d3a2a',
  leafDark: '#142b1f',
  moth: '#ffd76a',
  mothWing: '#ffe9a8',
  mothBody: '#3a2a18',
  ember: '#ff9d2e',
  emberCore: '#ffe08a',
  golden: '#ffd700',
  gust: '#7fd4ff',
  gustWarn: '#3d6f8f',
  bat: '#b678e8',
  batWing: '#8b4fc0',
  text: '#f4f1e6',
  muted: '#9aa3c0',
  danger: '#ff5a6e',
  panel: '#141b36',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'mothlight.best';
