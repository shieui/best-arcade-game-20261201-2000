// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (chase the nearest ember, shy away from gusts and bats), so the frame
// is what a short game really looks like and the same seed always gives the same
// frame. The "end" scene's pilot is careless: it chases embers and ignores the
// wind, so it is caught out once the garden speeds up, as a hurried player is.

import { GUST, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const WAVE_SECONDS = 58;
const END_LIMIT_SECONDS = 600;
/** How far ahead, in pixels, the pilot starts shying away from a hazard. */
const SHY_GUST = 230;
const SHY_BAT = 170;
/** How close a hazard must be before the pilot dashes through it. */
const DASH_DISTANCE = 90;

/** True when the ember sits inside a gust's column (or about to be): not worth the risk. */
function emberInGust(state, ember) {
  for (const gust of state.gusts) {
    if (!gust.active) continue;
    const futureX = gust.warn > 0 ? gust.x : gust.x + gust.dir * gust.speed * 0.6;
    if (Math.abs(ember.x - futureX) < GUST.width / 2 + 50 && Math.abs(ember.y - gust.y) < GUST.height / 2 + 50) return true;
  }
  return false;
}

/** The steering the pilot wants this step: toward the nearest safe ember, away from danger. */
function autopilot(state, careful) {
  const moth = state.moth;
  let steerX = 0;
  let steerY = 0;
  let fleeing = false;

  if (careful) {
    // Flee first: shy away from where each gust will be, not where it is — and
    // slip above or below its column, not just sideways from it.
    for (const gust of state.gusts) {
      if (!gust.active) continue;
      const futureX = gust.warn > 0 ? gust.x : gust.x + gust.dir * gust.speed * 0.6;
      const dx = moth.x - futureX;
      const dy = moth.y - gust.y;
      const gapX = Math.abs(dx);
      const gapY = Math.abs(dy);
      if (gapX < SHY_GUST && gapY < GUST.height / 2 + 90) {
        const push = (1 - gapX / SHY_GUST) * 3;
        steerX += (dx >= 0 ? 1 : -1) * push;
        // The column is tall but not endless: drifting out of its height helps too.
        if (gapY < GUST.height / 2 + 40) steerY += (dy >= 0 ? 1 : -1) * push * 0.8;
        fleeing = true;
      }
    }
    // Shy away from bats, in every direction.
    for (const bat of state.bats) {
      if (!bat.active) continue;
      const dx = moth.x - bat.x;
      const dy = moth.y - bat.y;
      const dist = Math.hypot(dx, dy);
      if (dist < SHY_BAT && dist > 0.01) {
        const push = (1 - dist / SHY_BAT) * 2.6;
        steerX += (dx / dist) * push;
        steerY += (dy / dist) * push;
        fleeing = true;
      }
    }
  }

  // Chase the nearest ember — but never one sitting in a gust's column, and never
  // while fleeing: getting clear of the wind comes first.
  if (!fleeing) {
    let nearest = null;
    let nearestDist = Infinity;
    for (const ember of state.embers) {
      if (!ember.active) continue;
      if (careful && emberInGust(state, ember)) continue;
      const dist = Math.hypot(ember.x - moth.x, ember.y - moth.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = ember;
      }
    }
    if (nearest !== null) {
      steerX += (nearest.x - moth.x) / (nearestDist || 1);
      steerY += (nearest.y - moth.y) / (nearestDist || 1);
    }
  }

  const len = Math.hypot(steerX, steerY);
  if (len < 0.01) return { steer: null, dash: false };
  const steer = { x: steerX / len, y: steerY / len };
  // Dash when a gust is right on top of the moth: the shield carries it through.
  let dash = false;
  if (careful) {
    for (const gust of state.gusts) {
      if (
        gust.active && gust.warn <= 0 &&
        Math.abs(moth.x - gust.x) < DASH_DISTANCE &&
        Math.abs(moth.y - gust.y) < GUST.height / 2
      ) dash = true;
    }
    for (const bat of state.bats) {
      if (bat.active && Math.hypot(bat.x - moth.x, bat.y - moth.y) < DASH_DISTANCE) dash = true;
    }
  }
  return { steer, dash };
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, null, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  const careful = name !== 'end';
  for (let index = 0; index < limit / STEP; index += 1) {
    const pilot = autopilot(world.state, careful);
    if (world.step(STEP, pilot.steer, pilot.dash, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
