// The garden: what lives in it, how it moves, and what happens when things meet.
// The world knows nothing about the screen or the keyboard: step() takes a steering
// vector and a dash flag and returns a bitmask of what happened this step.

import {
  BAT,
  COMBO,
  EMBER,
  FIELD,
  GOLDEN,
  GUST,
  LIVES,
  MOTH,
  POOL,
  STEP,
  WAVE,
  WAVE_BONUS,
} from './config.js';

export const EVENT_COLLECT = 1;
export const EVENT_GOLDEN = 2;
export const EVENT_HIT = 4;
export const EVENT_WAVE = 8;
export const EVENT_OVER = 16;

export const CAUSE_GUST = 'gust';
export const CAUSE_BAT = 'bat';

/** A pooled thing: `active` false means the slot is free to spawn into. */
function makePool(size, make) {
  const pool = [];
  for (let index = 0; index < size; index += 1) pool.push(make());
  return pool;
}

function freeSlot(pool) {
  for (let index = 0; index < pool.length; index += 1) {
    if (!pool[index].active) return pool[index];
  }
  return null;
}

export function createWorld(random) {
  const state = {
    score: 0,
    lives: LIVES,
    wave: 1,
    /** Seconds into the current wave. */
    waveTime: 0,
    combo: 0,
    /** Seconds of combo window left. */
    comboTime: 0,
    bestCombo: 0,
    moth: {
      x: FIELD.width / 2,
      y: FIELD.height / 2 + 80,
      vx: 0,
      vy: 0,
      invulnerable: 0,
      dashTime: 0,
      /** Seconds of dash shield left: longer than the burst itself. */
      shield: 0,
      dashCooldown: 0,
      /** Which way the moth faces, for its wings. */
      facing: 1,
    },
    embers: makePool(POOL.embers, () => ({ active: false, golden: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0, phase: 0 })),
    gusts: makePool(POOL.gusts, () => ({ active: false, x: 0, y: 0, dir: 1, speed: 0, warn: 0, phase: 0 })),
    bats: makePool(POOL.bats, () => ({ active: false, x: 0, y: 0, vx: 0, baseY: 0, phase: 0, speed: 0 })),
    particles: makePool(POOL.particles, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0, size: 0, colour: '' })),
    popups: makePool(POOL.popups, () => ({ active: false, x: 0, y: 0, age: 0, text: '', colour: '' })),
    /** What ended the last life, for the game-over screen. */
    lastCause: null,
    /** Seconds the "Wave N" banner shows. */
    waveBanner: 0,
    /** Seconds since the world began; drives wing beats and glows. */
    time: 0,
  };

  let emberTimer = 0.4;
  let goldenTimer = 4;
  let gustTimer = 3.2;
  let batTimer = 8;

  function burst(x, y, count, colour, speed) {
    for (let index = 0; index < count; index += 1) {
      const particle = freeSlot(state.particles);
      if (particle === null) return;
      const angle = random.range(0, Math.PI * 2);
      const power = random.range(speed * 0.3, speed);
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(angle) * power;
      particle.vy = Math.sin(angle) * power;
      particle.age = 0;
      particle.life = random.range(0.35, 0.7);
      particle.size = random.range(2, 4.5);
      particle.colour = colour;
    }
  }

  function popup(x, y, text, colour) {
    const slot = freeSlot(state.popups);
    if (slot === null) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.age = 0;
    slot.text = text;
    slot.colour = colour;
  }

  function spawnEmber(golden) {
    const slot = freeSlot(state.embers);
    if (slot === null) return;
    // Golden embers appear near a gust lane on purpose: the big points sit in danger.
    let x = random.range(60, FIELD.width - 60);
    if (golden) {
      const gust = state.gusts.find((g) => g.active);
      if (gust) x = Math.min(FIELD.width - 60, Math.max(60, gust.x + random.range(-140, 140)));
    }
    slot.active = true;
    slot.golden = golden;
    slot.x = x;
    slot.y = random.range(70, FIELD.height - 90);
    slot.vx = random.range(-EMBER.drift, EMBER.drift);
    slot.vy = random.range(-14, 14);
    slot.age = 0;
    slot.life = golden ? GOLDEN.lifetime : EMBER.lifetime;
    slot.phase = random.range(0, Math.PI * 2);
  }

  function spawnGust() {
    let active = 0;
    for (const gust of state.gusts) if (gust.active) active += 1;
    if (active >= GUST.maxActive) return;
    const slot = freeSlot(state.gusts);
    if (slot === null) return;
    const dir = random.sign();
    slot.active = true;
    slot.dir = dir;
    slot.x = dir > 0 ? -GUST.width : FIELD.width + GUST.width;
    slot.y = random.range(64 + GUST.height / 2, FIELD.height - GUST.height / 2);
    slot.speed = Math.min(GUST.speed + (state.wave - 1) * GUST.speedPerWave, GUST.maxSpeed);
    slot.warn = GUST.warn;
    slot.phase = random.range(0, Math.PI * 2);
  }

  function spawnBat() {
    let active = 0;
    for (const bat of state.bats) if (bat.active) active += 1;
    if (active >= 3) return;
    const slot = freeSlot(state.bats);
    if (slot === null) return;
    const dir = random.sign();
    slot.active = true;
    slot.dir = dir;
    slot.x = dir > 0 ? -40 : FIELD.width + 40;
    slot.baseY = random.range(110, FIELD.height - 140);
    slot.y = slot.baseY;
    slot.speed = Math.min(BAT.speed + (state.wave - 1) * BAT.speedPerWave, BAT.maxSpeed);
    slot.phase = random.range(0, Math.PI * 2);
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.waveTime = 0;
    state.combo = 0;
    state.comboTime = 0;
    state.bestCombo = 0;
    state.lastCause = null;
    state.waveBanner = 0;
    state.time = 0;
    const moth = state.moth;
    moth.x = FIELD.width / 2;
    moth.y = FIELD.height / 2 + 80;
    moth.vx = 0;
    moth.vy = 0;
    moth.invulnerable = 0;
    moth.dashTime = 0;
    moth.shield = 0;
    moth.dashCooldown = 0;
    moth.facing = 1;
    for (const pool of [state.embers, state.gusts, state.bats, state.particles, state.popups]) {
      for (const item of pool) item.active = false;
    }
    emberTimer = 0.4;
    goldenTimer = 4;
    gustTimer = 3.2;
    batTimer = 8;
  }

  function hitMoth(cause) {
    const moth = state.moth;
    if (moth.invulnerable > 0 || moth.shield > 0) return 0;
    state.lives -= 1;
    state.combo = 0;
    state.comboTime = 0;
    state.lastCause = cause;
    moth.invulnerable = MOTH.invulnerable;
    // Knocked away from the middle of the garden, back toward safety.
    moth.vx = (moth.x < FIELD.width / 2 ? 1 : -1) * 320;
    moth.vy = -220;
    burst(moth.x, moth.y, 26, '#ff5a6e', 260);
    popup(moth.x, moth.y - 30, cause === CAUSE_GUST ? 'Caught by the wind!' : 'A bat got you!', '#ff5a6e');
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
    return EVENT_HIT;
  }

  function collectEmber(ember) {
    ember.active = false;
    state.combo = Math.min(state.combo + 1, COMBO.max);
    state.comboTime = COMBO.window;
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    const points = (ember.golden ? GOLDEN.points : EMBER.points) * state.combo;
    state.score += points;
    const colour = ember.golden ? '#ffd700' : '#ff9d2e';
    burst(ember.x, ember.y, ember.golden ? 22 : 10, colour, 190);
    popup(ember.x, ember.y - 18, `+${points}`, colour);
    if (state.combo >= 3) popup(ember.x, ember.y - 44, `COMBO x${state.combo}`, '#ffe08a');
    return ember.golden ? EVENT_GOLDEN : EVENT_COLLECT;
  }

  /**
   * Advance the world one fixed step. `steer` is {x, y} (a unit-ish vector) or null
   * to coast; `dash` asks for a dash this step. `attract` (title screen) lets the
   * moth drift on its own so the backdrop stays alive. Returns EVENT_* flags.
   */
  function step(dt, steer, dash, attract) {
    const moth = state.moth;
    state.time += dt;
    let events = 0;

    // --- the moth ---
    if (moth.invulnerable > 0) moth.invulnerable -= dt;
    if (moth.shield > 0) moth.shield -= dt;
    if (moth.dashCooldown > 0) moth.dashCooldown -= dt;
    if (dash && moth.dashCooldown <= 0 && moth.dashTime <= 0) {
      moth.dashTime = MOTH.dashTime;
      moth.shield = MOTH.dashShield;
      moth.dashCooldown = MOTH.dashCooldown;
      const dx = steer ? steer.x : moth.facing;
      const dy = steer ? steer.y : 0;
      const len = Math.hypot(dx, dy) || 1;
      moth.vx = (dx / len) * MOTH.dashSpeed;
      moth.vy = (dy / len) * MOTH.dashSpeed;
    }
    if (moth.dashTime > 0) {
      moth.dashTime -= dt;
    } else if (steer) {
      moth.vx += steer.x * MOTH.accel * dt;
      moth.vy += steer.y * MOTH.accel * dt;
      const speed = Math.hypot(moth.vx, moth.vy);
      if (speed > MOTH.maxSpeed) {
        moth.vx = (moth.vx / speed) * MOTH.maxSpeed;
        moth.vy = (moth.vy / speed) * MOTH.maxSpeed;
      }
      if (Math.abs(moth.vx) > 20) moth.facing = moth.vx > 0 ? 1 : -1;
    } else if (attract) {
      // On the title screen the moth wanders toward the nearest ember on its own.
      let nearest = null;
      let nearestDist = Infinity;
      for (const ember of state.embers) {
        if (!ember.active) continue;
        const dist = Math.hypot(ember.x - moth.x, ember.y - moth.y);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearest = ember;
        }
      }
      if (nearest !== null) {
        const dx = (nearest.x - moth.x) / (nearestDist || 1);
        const dy = (nearest.y - moth.y) / (nearestDist || 1);
        moth.vx += dx * MOTH.accel * 0.6 * dt;
        moth.vy += dy * MOTH.accel * 0.6 * dt;
      }
    }
    // Drag, then move, then keep the moth inside the garden.
    const drag = Math.exp(-MOTH.drag * dt);
    moth.vx *= drag;
    moth.vy *= drag;
    moth.x = Math.min(FIELD.width - MOTH.radius, Math.max(MOTH.radius, moth.x + moth.vx * dt));
    moth.y = Math.min(FIELD.height - MOTH.radius - 24, Math.max(64 + MOTH.radius, moth.y + moth.vy * dt));
    if (moth.dashTime > 0) {
      burst(moth.x, moth.y, 1, '#ffe9a8', 30);
    }

    // --- combo clock ---
    if (state.comboTime > 0) {
      state.comboTime -= dt;
      if (state.comboTime <= 0) state.combo = 0;
    }

    // --- waves ---
    state.waveTime += dt;
    if (state.waveBanner > 0) state.waveBanner -= dt;
    if (state.waveTime >= WAVE.seconds) {
      state.waveTime = 0;
      if (state.wave < WAVE.max) {
        state.wave += 1;
        state.waveBanner = 2.2;
        state.score += WAVE_BONUS * state.wave;
        popup(FIELD.width / 2, FIELD.height / 2 - 40, `WAVE ${state.wave}  +${WAVE_BONUS * state.wave}`, '#ffe08a');
        events |= EVENT_WAVE;
      } else {
        state.waveTime = 0;
      }
    }

    // --- spawns ---
    emberTimer -= dt;
    if (emberTimer <= 0) {
      spawnEmber(false);
      emberTimer = Math.max(EMBER.interval - (state.wave - 1) * EMBER.intervalPerWave, EMBER.minInterval) * random.range(0.7, 1.3);
    }
    goldenTimer -= dt;
    if (goldenTimer <= 0) {
      spawnEmber(true);
      goldenTimer = GOLDEN.interval * random.range(0.85, 1.2);
    }
    gustTimer -= dt;
    if (gustTimer <= 0) {
      spawnGust();
      gustTimer = Math.max(GUST.interval - (state.wave - 1) * GUST.intervalPerWave, GUST.minInterval) * random.range(0.8, 1.25);
    }
    if (state.wave >= 2) {
      batTimer -= dt;
      if (batTimer <= 0) {
        spawnBat();
        batTimer = Math.max(BAT.interval - (state.wave - 1) * BAT.intervalPerWave, BAT.minInterval) * random.range(0.8, 1.3);
      }
    }

    // --- embers: drift, bob, age, and get caught ---
    for (const ember of state.embers) {
      if (!ember.active) continue;
      ember.age += dt;
      if (ember.age >= ember.life) {
        ember.active = false;
        continue;
      }
      ember.x += ember.vx * dt;
      ember.y += ember.vy * dt + Math.sin(state.time * 2 + ember.phase) * 8 * dt;
      if (ember.x < 40 || ember.x > FIELD.width - 40) ember.vx = -ember.vx;
      if (ember.y < 70 || ember.y > FIELD.height - 60) ember.vy = -ember.vy;
      const radius = ember.golden ? GOLDEN.radius : EMBER.radius;
      if (Math.hypot(ember.x - moth.x, ember.y - moth.y) < radius + MOTH.radius - 2) {
        events |= collectEmber(ember);
      }
    }

    // --- gusts: warn, then sweep across ---
    for (const gust of state.gusts) {
      if (!gust.active) continue;
      gust.phase += dt;
      if (gust.warn > 0) {
        gust.warn -= dt;
        continue;
      }
      gust.x += gust.dir * gust.speed * dt;
      if (gust.x < -GUST.width - 40 || gust.x > FIELD.width + GUST.width + 40) {
        gust.active = false;
        continue;
      }
      if (
        Math.abs(moth.x - gust.x) < GUST.width / 2 + MOTH.radius - 6 &&
        Math.abs(moth.y - gust.y) < GUST.height / 2 + MOTH.radius - 6
      ) {
        events |= hitMoth(CAUSE_GUST);
        if (events & EVENT_OVER) return events;
      }
    }

    // --- bats: swoop across on a sine path ---
    for (const bat of state.bats) {
      if (!bat.active) continue;
      bat.phase += dt;
      bat.x += bat.dir * bat.speed * dt;
      bat.y = bat.baseY + Math.sin(bat.phase * 2.4) * BAT.swoop;
      if (bat.x < -80 || bat.x > FIELD.width + 80) {
        bat.active = false;
        continue;
      }
      if (Math.hypot(bat.x - moth.x, bat.y - moth.y) < BAT.radius + MOTH.radius - 6) {
        events |= hitMoth(CAUSE_BAT);
        if (events & EVENT_OVER) return events;
      }
    }

    // --- particles and popups age out ---
    for (const particle of state.particles) {
      if (!particle.active) continue;
      particle.age += dt;
      if (particle.age >= particle.life) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 60 * dt;
    }
    for (const popupItem of state.popups) {
      if (!popupItem.active) continue;
      popupItem.age += dt;
      popupItem.y -= 34 * dt;
      if (popupItem.age >= 1.1) popupItem.active = false;
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
