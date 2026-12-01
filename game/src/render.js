// Everything the eye sees: the night garden, the moth, the embers, the gusts and
// bats, and the one screen that carries the score, the lives, the wave and the
// game-over panel. The canvas is a fixed 1280x720 logical field scaled to fit the
// window; draw() always paints in field coordinates.

import { BAT, COMBO, EMBER, FIELD, GOLDEN, GUST, LIVES, MOTH, PALETTE, WAVE } from './config.js';
import { CAUSE_BAT, CAUSE_GUST } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD_TOP = 30;

/** Stars for the night sky, placed once so they never twinkle out of place. */
const STARS = [];
{
  let seed = 1234567;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let index = 0; index < 110; index += 1) {
    STARS.push({ x: next() * FIELD.width, y: next() * 420, r: 0.6 + next() * 1.5, twinkle: next() * Math.PI * 2 });
  }
}

/** Fireflies drifting in the garden, purely decorative. */
const FIREFLIES = [];
{
  let seed = 7654321;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let index = 0; index < 26; index += 1) {
    FIREFLIES.push({ x: next() * FIELD.width, y: 90 + next() * 540, phase: next() * Math.PI * 2, speed: 0.3 + next() * 0.7 });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  /** Fit the 1280x720 field into the window, letterboxed, and resize the canvas. */
  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    scale = Math.min(width / FIELD.width, height / FIELD.height);
    offsetX = (width - FIELD.width * scale) / 2;
    offsetY = (height - FIELD.height * scale) / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  /** The scale the input module needs to turn CSS pixels into field pixels. */
  function getScale() {
    return scale;
  }

  function drawBackground(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.nightDeep);
    sky.addColorStop(0.55, PALETTE.night);
    sky.addColorStop(1, PALETTE.garden);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // The moon, high and calm.
    const moon = ctx.createRadialGradient(1120, 92, 8, 1120, 92, 90);
    moon.addColorStop(0, 'rgba(255, 244, 200, 0.9)');
    moon.addColorStop(0.25, 'rgba(255, 244, 200, 0.28)');
    moon.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = moon;
    ctx.beginPath();
    ctx.arc(1120, 92, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(1120, 92, 30, 0, Math.PI * 2);
    ctx.fill();

    // Stars, gently twinkling.
    for (const star of STARS) {
      const alpha = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 1.4 + star.twinkle));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#dfe6ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Fireflies.
    for (const fly of FIREFLIES) {
      const fx = fly.x + Math.sin(time * fly.speed + fly.phase) * 26;
      const fy = fly.y + Math.cos(time * fly.speed * 0.8 + fly.phase) * 18;
      const glow = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2 + fly.phase * 3));
      ctx.globalAlpha = glow;
      ctx.fillStyle = '#b8ff9e';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Leafy silhouettes along the bottom, and a fence of grass at the top edge.
    ctx.fillStyle = PALETTE.leafDark;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.height);
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.quadraticCurveTo(x + 40, FIELD.height - 46 - ((x / 80) % 2) * 14, x + 80, FIELD.height);
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.leaf;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.height);
    for (let x = 0; x <= FIELD.width; x += 110) {
      ctx.quadraticCurveTo(x + 55, FIELD.height - 26 - ((x / 110) % 2) * 10, x + 110, FIELD.height);
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.closePath();
    ctx.fill();
  }

  function drawEmber(ember, time) {
    const radius = ember.golden ? GOLDEN.radius : EMBER.radius;
    const pulse = 1 + 0.16 * Math.sin(time * 5 + ember.phase);
    const fade = ember.age > ember.life - 2 ? Math.max((ember.life - ember.age) / 2, 0) : 1;
    const glow = ctx.createRadialGradient(ember.x, ember.y, 1, ember.x, ember.y, radius * 3.2);
    const core = ember.golden ? PALETTE.golden : PALETTE.ember;
    glow.addColorStop(0, core);
    glow.addColorStop(0.35, ember.golden ? 'rgba(255, 215, 0, 0.45)' : 'rgba(255, 157, 46, 0.4)');
    glow.addColorStop(1, 'rgba(255, 157, 46, 0)');
    ctx.globalAlpha = fade;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, radius * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ember.golden ? '#fff6c0' : PALETTE.emberCore;
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    if (ember.golden) {
      ctx.strokeStyle = 'rgba(255, 246, 192, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ember.x, ember.y, radius * pulse + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawGust(gust, time) {
    const half = GUST.width / 2;
    const top = gust.y - GUST.height / 2;
    if (gust.warn > 0) {
      // Warning shimmer: a pale outline and a drifting "!" so the player sees it coming.
      const blink = 0.35 + 0.3 * Math.sin(time * 14);
      ctx.globalAlpha = blink;
      ctx.fillStyle = PALETTE.gustWarn;
      ctx.fillRect(gust.x - half, top, GUST.width, GUST.height);
      ctx.fillStyle = '#cfe9ff';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', gust.x, gust.y);
      ctx.globalAlpha = 1;
      return;
    }
    const grad = ctx.createLinearGradient(gust.x - half, 0, gust.x + half, 0);
    grad.addColorStop(0, 'rgba(127, 212, 255, 0)');
    grad.addColorStop(0.5, 'rgba(127, 212, 255, 0.34)');
    grad.addColorStop(1, 'rgba(127, 212, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(gust.x - half, top, GUST.width, GUST.height);
    // Streaks blowing through the column.
    ctx.strokeStyle = 'rgba(220, 242, 255, 0.75)';
    ctx.lineWidth = 2.5;
    for (let index = 0; index < 5; index += 1) {
      const y = top + 30 + ((index * 97 + Math.floor(time * 420)) % (GUST.height - 60));
      const offset = Math.sin(gust.phase + index * 1.7) * 22;
      ctx.beginPath();
      ctx.moveTo(gust.x - half + 12, y);
      ctx.quadraticCurveTo(gust.x + offset, y - 14, gust.x + half - 12, y + 6);
      ctx.stroke();
    }
  }

  function drawBat(bat) {
    const flap = Math.sin(bat.phase * 14) * 0.55;
    ctx.save();
    ctx.translate(bat.x, bat.y);
    ctx.scale(bat.dir, 1);
    ctx.fillStyle = PALETTE.batWing;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-14, -26 - flap * 22, -30, -8 - flap * 26);
    ctx.quadraticCurveTo(-16, 2, 0, 4);
    ctx.quadraticCurveTo(16, 2, 30, -8 - flap * 26);
    ctx.quadraticCurveTo(14, -26 - flap * 22, 0, 0);
    ctx.fill();
    ctx.fillStyle = PALETTE.bat;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1038';
    ctx.beginPath();
    ctx.arc(4, -3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMoth(moth, time) {
    // Blinking while invulnerable; a pale ring while the dash shield holds.
    if (moth.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) return;
    const flap = Math.sin(time * 22) * 0.6 + 0.25;
    const glow = ctx.createRadialGradient(moth.x, moth.y, 2, moth.x, moth.y, 74);
    glow.addColorStop(0, 'rgba(255, 215, 106, 0.55)');
    glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(moth.x, moth.y, 74, 0, Math.PI * 2);
    ctx.fill();
    if (moth.shield > 0) {
      ctx.strokeStyle = 'rgba(255, 233, 168, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(moth.x, moth.y, MOTH.radius + 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(moth.x, moth.y);
    ctx.scale(moth.facing, 1);
    // Wings, beating.
    ctx.fillStyle = PALETTE.mothWing;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-6, -26 - flap * 14, -30, -20 - flap * 16);
    ctx.quadraticCurveTo(-34, -2, -8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-4, 20 + flap * 8, -24, 18 + flap * 8);
    ctx.quadraticCurveTo(-26, 4, -6, 5);
    ctx.closePath();
    ctx.fill();
    // Body and lantern glow.
    ctx.fillStyle = PALETTE.mothBody;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.moth;
    ctx.beginPath();
    ctx.arc(5, -2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.mothBody;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, -11);
    ctx.quadraticCurveTo(10, -20, 16, -18);
    ctx.moveTo(4, -11);
    ctx.quadraticCurveTo(12, -16, 18, -12);
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      if (!particle.active) continue;
      ctx.globalAlpha = Math.max(1 - particle.age / particle.life, 0);
      ctx.fillStyle = particle.colour;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(state) {
    ctx.textAlign = 'center';
    for (const popupItem of state.popups) {
      if (!popupItem.active) continue;
      ctx.globalAlpha = Math.max(1 - popupItem.age / 1.1, 0);
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillStyle = popupItem.colour;
      // Keep the text on screen even when the moth is at the garden's edge.
      const x = Math.min(Math.max(popupItem.x, 90), FIELD.width - 90);
      ctx.fillText(popupItem.text, x, popupItem.y);
    }
    ctx.globalAlpha = 1;
  }

  /** One small moth glyph, used to count lives in the corner. */
  function drawLifeGlyph(x, y, lit) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = lit ? 1 : 0.22;
    ctx.fillStyle = PALETTE.mothWing;
    ctx.beginPath();
    ctx.ellipse(-7, -4, 8, 5, -0.5, 0, Math.PI * 2);
    ctx.ellipse(7, -4, 8, 5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.moth;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHud(state, best) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // Wave, top left.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('WAVE', 28, HUD_TOP - 8);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(String(state.wave), 28, HUD_TOP + 22);
    // Score, top centre, with the combo bar beneath it.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('SCORE', FIELD.width / 2, HUD_TOP - 8);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(String(state.score), FIELD.width / 2, HUD_TOP + 26);
    if (state.combo >= 2) {
      const frac = state.comboTime / COMBO.window;
      ctx.fillStyle = 'rgba(255, 224, 138, 0.25)';
      roundRect(ctx, FIELD.width / 2 - 70, HUD_TOP + 36, 140, 7, 3.5);
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      roundRect(ctx, FIELD.width / 2 - 70, HUD_TOP + 36, 140 * frac, 7, 3.5);
      ctx.fill();
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillStyle = '#ffe08a';
      ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, HUD_TOP + 62);
    }
    // Lives, top right, as moth glyphs; best score beneath them.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('LIVES', FIELD.width - 28, HUD_TOP - 8);
    for (let index = 0; index < LIVES; index += 1) {
      drawLifeGlyph(FIELD.width - 44 - index * 34, HUD_TOP + 14, index < state.lives);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, FIELD.width - 28, HUD_TOP + 44);
    // Dash cooldown, bottom left.
    const dashFrac = 1 - Math.max(state.moth.dashCooldown, 0) / MOTH.dashCooldown;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('DASH  [SPACE]', 28, FIELD.height - 46);
    ctx.fillStyle = 'rgba(255, 233, 168, 0.25)';
    roundRect(ctx, 28, FIELD.height - 38, 120, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = dashFrac >= 1 ? '#ffe9a8' : '#8a7a4d';
    roundRect(ctx, 28, FIELD.height - 38, 120 * dashFrac, 7, 3.5);
    ctx.fill();
    // Wave progress, bottom right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`NEXT WAVE ${Math.max(0, Math.ceil(WAVE.seconds - state.waveTime))}s`, FIELD.width - 28, FIELD.height - 46);
  }

  function drawPanel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10, 14, 32, 0.72)';
    roundRect(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(7, 10, 26, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(FIELD.width / 2 - 350, 148, 700, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.moth;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('MOTHLIGHT', FIELD.width / 2, 232);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText('Guide the lantern-moth through the night garden.', FIELD.width / 2, 276);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Catch embers to feed your light. Golden embers pay five times more,', FIELD.width / 2, 316);
    ctx.fillText('but they glow beside the wind. Dodge the gusts and the bats.', FIELD.width / 2, 342);
    ctx.fillText('Chain catches for a combo up to x5. Three lives. Good luck, little moth.', FIELD.width / 2, 368);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('ARROWS / WASD or hold the MOUSE to fly  •  SPACE or CLICK to dash', FIELD.width / 2, 414);
    ctx.fillText('P to pause', FIELD.width / 2, 442);
    ctx.fillStyle = PALETTE.moth;
    ctx.font = 'bold 24px system-ui, sans-serif';
    const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillText('Press SPACE or click to start', FIELD.width / 2, 500);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText(`Best score: ${best}`, FIELD.width / 2, 528);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(7, 10, 26, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(FIELD.width / 2 - 210, FIELD.height / 2 - 90, 420, 180);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 8);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Press P or SPACE to keep flying', FIELD.width / 2, FIELD.height / 2 + 34);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(7, 10, 26, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(FIELD.width / 2 - 300, 150, 600, 380);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('GAME OVER', FIELD.width / 2, 226);
    const cause = state.lastCause === CAUSE_GUST
      ? 'The wind caught your lantern.'
      : state.lastCause === CAUSE_BAT
        ? 'A bat snuffed your light.'
        : 'Your light went out.';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillText(cause, FIELD.width / 2, 264);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 316);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(String(state.score), FIELD.width / 2, 384);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(`Best combo x${state.bestCombo}   •   Reached wave ${state.wave}   •   Best ${Math.max(best, state.score)}`, FIELD.width / 2, 424);
    ctx.fillStyle = PALETTE.moth;
    ctx.font = 'bold 23px system-ui, sans-serif';
    const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillText('Press SPACE or click to fly again', FIELD.width / 2, 486);
    ctx.globalAlpha = 1;
  }

  function drawWaveBanner(state) {
    if (state.waveBanner <= 0) return;
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(state.waveBanner, 1);
    ctx.fillStyle = PALETTE.moth;
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width / 2, FIELD.height / 2 - 60);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('The garden grows wilder…', FIELD.width / 2, FIELD.height / 2 - 24);
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, best) {
    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = PALETTE.nightDeep;
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    drawBackground(state.time);
    for (const ember of state.embers) {
      if (ember.active) drawEmber(ember, state.time);
    }
    for (const gust of state.gusts) {
      if (gust.active) drawGust(gust, state.time);
    }
    for (const bat of state.bats) {
      if (bat.active) drawBat(bat);
    }
    drawParticles(state);
    drawMoth(state.moth, state.time);
    drawPopups(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);
    if (screen === SCREEN_PLAY) drawWaveBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    ctx.restore();
  }

  return { draw, getScale };
}
