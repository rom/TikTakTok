// Shared helpers for the scene pack A (club, garden, cafe, gameroom, livingroom).
// Mood grading, skies, cached sprites, cheap per-frame particle systems and a few
// reusable props. Everything is deterministic (seeded) except per-frame time.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, roundRect, blob, curve, vgrad, hgrad, glow,
} from '../kit.js';

// ------------------------------------------------------------------ geometry

/** Common layout numbers. s = scale relative to a 900 px tall reference. */
export function geom(w, h) {
  const U = Math.min(w, h);
  const s = Math.min(w * 1.15, h) / 900;
  return { w, h, U, s, fy: h * 0.88, cx: w / 2 };
}

/** Floor perspective helper: horizon yH, wall base wb. Returns mapper (X world, z depth) -> screen. */
export function persp(w, h, wb, yH, vx = w / 2) {
  const D = h - yH;
  const zFar = D / Math.max(1, wb - yH);
  return {
    zFar, D, yH, vx,
    y: (z) => yH + D / z,
    x: (X, z) => vx + (X * D) / z,
    z: (y) => D / Math.max(0.0001, y - yH),
  };
}

// ------------------------------------------------------------------ canvases

const _pool = [];
/** Offscreen layer with the same CSS-px transform as ctx. */
export function layer(w, h, ctx) {
  const dpr = (ctx.getTransform && ctx.getTransform().a) || 1;
  const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
  let c = _pool.find((p) => !p.used && p.c.width === W && p.c.height === H);
  if (!c) {
    const cv = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(W, H);
    cv.width = W; cv.height = H;
    c = { c: cv, used: false };
    _pool.push(c);
    if (_pool.length > 6) { const i = _pool.findIndex((p) => !p.used && p !== c); if (i >= 0) _pool.splice(i, 1); }
  }
  c.used = true;
  const x = c.c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  x.clearRect(0, 0, W, H);
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { c: c.c, x, dpr, free() { c.used = false; } };
}

function mkCanvas(W, H) {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(W, H);
  c.width = W; c.height = H;
  return c;
}

// ------------------------------------------------------------------ moods

export const MOOD = {
  day: { id: 'day', mul: null, lamp: 0.28, haze: '#fff2dc', hazeA: 0.05, dark: 0 },
  night: { id: 'night', mul: [[0, '#28305e'], [0.6, '#3a3e6c'], [1, '#2c2c50']], sat: 0.15, lamp: 1, haze: '#ffb46a', hazeA: 0.06, dark: 0.7 },
  storm: { id: 'storm', mul: [[0, '#4e5668'], [1, '#626a78']], sat: 0.4, lamp: 0.75, haze: '#9fb0c8', hazeA: 0.08, dark: 0.5 },
  boss: { id: 'boss', mul: [[0, '#3a1448'], [0.55, '#6e1c3a'], [1, '#521024']], sat: 0.25, lamp: 0.7, haze: '#ff2a3a', hazeA: 0.1, dark: 0.75 },
  cosmic: { id: 'cosmic', mul: [[0, '#2a2470'], [0.6, '#4a3c8c'], [1, '#3a2c6a']], sat: 0.2, lamp: 0.75, haze: '#b07aff', hazeA: 0.08, dark: 0.6 },
};
export const moodOf = (o) => MOOD[(o && o.mood) || 'day'] || MOOD.day;

/** Multiply-grade an offscreen layer by mood, preserving its alpha. */
export function gradeLayer(L, w, h, M, k = 1) {
  if (!M.mul) return;
  const x = L.x;
  const m = layer(w, h, x);
  m.x.setTransform(1, 0, 0, 1, 0, 0);
  m.x.drawImage(L.c, 0, 0);
  x.save();
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = vgrad(x, 0, h, k === 1 ? M.mul : M.mul.map(([o, c]) => [o, mix(c, '#ffffff', 1 - k)]));
  x.fillRect(0, 0, w, h);
  if (M.sat) {
    x.globalCompositeOperation = 'saturation';
    x.globalAlpha = M.sat;
    x.fillStyle = '#808080';
    x.fillRect(0, 0, w, h);
    x.globalAlpha = 1;
  }
  x.globalCompositeOperation = 'destination-in';
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.drawImage(m.c, 0, 0);
  x.restore();
  m.free();
}

/** Draw fn into a layer, grade it by mood and composite onto ctx. */
export function graded(ctx, w, h, M, fn, k = 1) {
  const L = layer(w, h, ctx);
  fn(L.x);
  gradeLayer(L, w, h, M, k);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(L.c, 0, 0);
  ctx.restore();
  L.free();
}

// ------------------------------------------------------------------ sprites

const _sprites = new Map();
/** Cached soft radial glow sprite (128 px). */
export function glowSprite(color, soft = 0) {
  const k = 'g' + color + soft;
  let c = _sprites.get(k);
  if (c) return c;
  c = mkCanvas(128, 128);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  if (soft) {
    g.addColorStop(0, rgba(color, 0.55)); g.addColorStop(0.5, rgba(color, 0.2)); g.addColorStop(1, rgba(color, 0));
  } else {
    g.addColorStop(0, rgba(color, 1)); g.addColorStop(0.18, rgba(color, 0.55)); g.addColorStop(0.45, rgba(color, 0.18));
    g.addColorStop(0.75, rgba(color, 0.05)); g.addColorStop(1, rgba(color, 0));
  }
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  _sprites.set(k, c);
  return c;
}
/** Draw a cached glow (set the composite op yourself, e.g. 'lighter'). */
export function sglow(ctx, x, y, r, color, a = 1, sy = 1, soft = 0) {
  if (a <= 0.003 || r <= 0) return;
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(glowSprite(color, soft), x - r, y - r * sy, r * 2, r * 2 * sy);
  ctx.globalAlpha = 1;
}
/** Cached soft smoke puff sprite. */
export function smokeSprite(color = '#ffffff', seed = 7) {
  const k = 's' + color + seed;
  let c = _sprites.get(k);
  if (c) return c;
  c = mkCanvas(256, 256);
  const x = c.getContext('2d');
  const R = rng(seed);
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU, d = R() * 60, r = 30 + R() * 50;
    const px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d * 0.7;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, rgba(color, 0.16)); g.addColorStop(1, rgba(color, 0));
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  }
  _sprites.set(k, c);
  return c;
}

/** Full-size cached vignette canvas (per size/colour). */
export function vignette(ctx, w, h, color = '#000000', a = 0.55, inner = 0.45) {
  const g = ctx.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * inner * 0.6, w / 2, h * 0.48, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.55, rgba(color, a * 0.35));
  g.addColorStop(1, rgba(color, a));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

// ------------------------------------------------------------------ glyphs

export function glyphX(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s);
  ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s);
}
export function glyphO(ctx, x, y, s) { ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); }

// ------------------------------------------------------------------ skies

/** Painterly cumulus cloud (rendered via a small temp canvas for shading). */
export function cloud(ctx, x, y, s, R, top = '#ffffff', bottom = '#c9d3e6', a = 1) {
  const dpr = (ctx.getTransform && ctx.getTransform().a) || 1;
  const W = Math.ceil(s * 3.2 * dpr), H = Math.ceil(s * 1.7 * dpr);
  if (W < 4 || H < 4) return;
  const cv = mkCanvas(W, H);
  const c = cv.getContext('2d');
  c.scale(dpr, dpr);
  const cx = s * 1.6, base = s * 1.55;
  const n = 9 + Math.floor(R() * 6);
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const u = (i + R() * 0.6) / n * 2 - 1; // -1..1
    const dome = Math.sqrt(Math.max(0, 1 - u * u));
    const r = s * (0.2 + dome * 0.32 + R() * 0.1);
    puffs.push([cx + u * s * 1.2, base - r * 0.6 - dome * s * 0.35 - R() * s * 0.1, r]);
  }
  // a few cauliflower tops
  for (let i = 0; i < 4; i++) {
    const u = (R() - 0.5) * 1.2;
    const r = s * (0.18 + R() * 0.14);
    puffs.push([cx + u * s, base - s * (0.75 + R() * 0.3) - r * 0.3, r]);
  }
  for (const [px, py, r] of puffs) {
    const g = c.createRadialGradient(px - r * 0.25, py - r * 0.45, r * 0.05, px, py, r);
    g.addColorStop(0, top); g.addColorStop(1, mix(top, bottom, 0.1));
    c.fillStyle = g; circle(c, px, py, r); c.fill();
  }
  // flat base + bottom shade
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = vgrad(c, base - s * 0.08, base + s * 0.05, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,1)']]);
  c.fillRect(0, base - s * 0.08, s * 3.2, s * 0.3);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = vgrad(c, base - s * 1.1, base, [[0, rgba(bottom, 0)], [0.55, rgba(bottom, 0.25)], [1, rgba(bottom, 0.85)]]);
  c.fillRect(0, 0, s * 3.2, s * 1.7);
  c.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.globalAlpha = a;
  ctx.drawImage(cv, x - cx, y - base, s * 3.2, s * 1.7);
  ctx.restore();
}

/** Mood sky into a rectangle (absolute coordinates). o: {horizon (0..1 of rect), seed, sun:{x,y}} */
export function paintSky(ctx, x, y, w, h, mood, seed = 1, o = {}) {
  const R = rng(seed * 31 + 7);
  const U = Math.max(60, Math.min(o.U || Math.max(w, h), 4000));
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const stars = (n, a = 1, colorful = false) => {
    for (let i = 0; i < n; i++) {
      const sx = x + R() * w, sy = y + Math.pow(R(), 1.3) * h, r = (0.4 + Math.pow(R(), 3) * 1.6) * Math.max(0.7, U / 900);
      ctx.fillStyle = colorful ? ['#ffffff', '#cfe3ff', '#ffe6c8', '#ffd0f0'][i % 4] : '#ffffff';
      ctx.globalAlpha = a * (0.35 + R() * 0.65);
      ctx.fillRect(sx - r / 2, sy - r / 2, r, r);
      if (r > 1.6 * Math.max(0.7, U / 900)) { ctx.globalAlpha *= 0.5; ctx.fillRect(sx - r * 2, sy - 0.3, r * 4, 0.6); ctx.fillRect(sx - 0.3, sy - r * 2, 0.6, r * 4); }
    }
    ctx.globalAlpha = 1;
  };
  const sun = o.sun || { x: x + w * 0.75, y: y + h * 0.25 };
  if (mood === 'night') {
    ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#060a1e'], [0.55, '#14204a'], [1, '#2c3a6e']]);
    ctx.fillRect(x, y, w, h);
    stars(Math.round(w * h / 1400), 0.9);
    const mx = sun.x, my = sun.y, mr = U * 0.035;
    ctx.globalCompositeOperation = 'lighter';
    sglow(ctx, mx, my, mr * 9, '#5a78c0', 0.5);
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, 0, mx, my, mr);
    g.addColorStop(0, '#fffbe8'); g.addColorStop(1, '#d8d4c0');
    ctx.fillStyle = g; circle(ctx, mx, my, mr); ctx.fill();
    ctx.fillStyle = 'rgba(150,140,120,0.35)';
    for (let i = 0; i < 5; i++) { circle(ctx, mx + (R() - 0.5) * mr, my + (R() - 0.5) * mr, mr * (0.1 + R() * 0.15)); ctx.fill(); }
    for (let i = 0; i < 4; i++) cloud(ctx, x + R() * w, y + h * (0.3 + R() * 0.4), U * (0.05 + R() * 0.05), R, '#2c3866', '#141c3c', 0.55);
  } else if (mood === 'storm') {
    ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#2a303c'], [0.5, '#46505e'], [1, '#6a7280']]);
    ctx.fillRect(x, y, w, h);
    for (let i = 0; i < Math.max(6, w / (U * 0.12)); i++) cloud(ctx, x + R() * w, y + h * (0.1 + R() * 0.6), U * (0.08 + R() * 0.08), R, '#5c6676', '#262c38', 0.85);
  } else if (mood === 'boss') {
    ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#14040e'], [0.45, '#4a0c22'], [0.8, '#a01e1e'], [1, '#e0502a']]);
    ctx.fillRect(x, y, w, h);
    stars(Math.round(w * h / 5000), 0.4);
    const mx = sun.x, my = sun.y, mr = U * 0.045;
    ctx.globalCompositeOperation = 'lighter';
    sglow(ctx, mx, my, mr * 7, '#ff3020', 0.55);
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, 0, mx, my, mr);
    g.addColorStop(0, '#ffb080'); g.addColorStop(0.7, '#e0301c'); g.addColorStop(1, '#801010');
    ctx.fillStyle = g; circle(ctx, mx, my, mr); ctx.fill();
    for (let i = 0; i < Math.max(5, w / (U * 0.14)); i++) cloud(ctx, x + R() * w, y + h * (0.2 + R() * 0.6), U * (0.06 + R() * 0.07), R, '#5a1630', '#1a0614', 0.8);
  } else if (mood === 'cosmic') {
    cosmicSky(ctx, x, y, w, h, seed, U);
  } else {
    ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#3f86d8'], [0.55, '#86bdec'], [1, '#d8ecf6']]);
    ctx.fillRect(x, y, w, h);
    ctx.globalCompositeOperation = 'lighter';
    sglow(ctx, sun.x, sun.y, U * 0.35, '#fff0c0', 0.45);
    ctx.globalCompositeOperation = 'source-over';
    const n = Math.max(4, Math.round(w / (U * 0.22)));
    for (let i = 0; i < n; i++) {
      const cy = y + h * (0.12 + R() * 0.5);
      const far = (cy - y) / h;
      cloud(ctx, x + (i + R() * 0.8) * (w / n), cy, U * (0.05 + R() * 0.06) * (1.2 - far * 0.6), R, '#ffffff', '#b8c8e0', 0.92);
    }
  }
  ctx.restore();
}

/** Deep space: nebula clouds, star field, a ringed planet. */
export function cosmicSky(ctx, x, y, w, h, seed = 1, U = 900) {
  const R = rng(seed * 97 + 3);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#05031a'], [0.5, '#130a36'], [1, '#2a1250']]);
  ctx.fillRect(x, y, w, h);
  ctx.globalCompositeOperation = 'lighter';
  const cols = ['#c02a9a', '#3a4adc', '#20a0c8', '#8a2ad8', '#e0508a'];
  const n = Math.max(10, Math.round((w * h) / (U * U) * 14));
  for (let i = 0; i < n; i++) {
    const px = x + R() * w, py = y + R() * h, r = U * (0.08 + R() * 0.22);
    sglow(ctx, px, py, r, cols[i % cols.length], 0.28 + R() * 0.3, 0.55 + R() * 0.6, 1);
  }
  // milky band
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(-0.35);
  for (let i = 0; i < 14; i++) sglow(ctx, (i / 13 - 0.5) * Math.max(w, h) * 1.3, (R() - 0.5) * U * 0.08, U * (0.12 + R() * 0.1), i % 2 ? '#8a7ad8' : '#d8a0e8', 0.22, 0.45, 1);
  ctx.restore();
  // star field
  for (let i = 0; i < Math.round(w * h / 700); i++) {
    const r = (0.4 + Math.pow(R(), 4) * 2) * Math.max(0.7, U / 900);
    ctx.globalAlpha = 0.3 + R() * 0.7;
    ctx.fillStyle = ['#ffffff', '#cfe3ff', '#ffd8f4', '#fff2c8'][i % 4];
    ctx.fillRect(x + R() * w, y + R() * h, r, r);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < Math.round(w * h / (U * U) * 8); i++) {
    const px = x + R() * w, py = y + R() * h;
    sglow(ctx, px, py, U * (0.01 + R() * 0.015), '#bfd8ff', 0.8);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

/** A ringed planet (used in cosmic windows / sky). */
export function planet(ctx, x, y, r, base = '#e0a060', ring = '#f0d0a0') {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  sglow(ctx, x, y, r * 2.6, base, 0.35);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(ring, 0.6); ctx.lineWidth = r * 0.12;
  ctx.beginPath(); ctx.ellipse(x, y, r * 1.9, r * 0.45, -0.3, Math.PI, TAU); ctx.stroke();
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, shade(base, 0.4)); g.addColorStop(0.7, base); g.addColorStop(1, shade(base, -0.6));
  ctx.fillStyle = g; circle(ctx, x, y, r); ctx.fill();
  ctx.save(); circle(ctx, x, y, r); ctx.clip();
  ctx.strokeStyle = rgba(shade(base, -0.3), 0.35); ctx.lineWidth = r * 0.12;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(x, y + i * r * 0.33, r * 1.2, r * 0.12, -0.3, 0, TAU); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = rgba(ring, 0.8); ctx.lineWidth = r * 0.12;
  ctx.beginPath(); ctx.ellipse(x, y, r * 1.9, r * 0.45, -0.3, 0, Math.PI); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ mood atmosphere (static)

/** Static mood finishing pass for drawBack: cosmic bleed, boss smoke/rim light, haze, vignette. */
export function moodFinish(ctx, w, h, M, seed = 1, o = {}) {
  const U = Math.min(w, h);
  ctx.save();
  if (M.id === 'cosmic') {
    // nebula bleeding in from the top / ceiling
    const L = layer(w, h, ctx);
    cosmicSky(L.x, 0, 0, w, h, seed, U);
    const R = rng(seed + 55);
    L.x.globalCompositeOperation = 'destination-in';
    const g = L.x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0.92)'); g.addColorStop(0.22, 'rgba(0,0,0,0.6)'); g.addColorStop(0.5, 'rgba(0,0,0,0.12)'); g.addColorStop(0.75, 'rgba(0,0,0,0)');
    L.x.fillStyle = g; L.x.fillRect(0, 0, w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(L.c, 0, 0);
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    L.free();
    // a ringed planet in a corner + cosmic light wash
    if (o.planet !== false) planet(ctx, o.planetX != null ? o.planetX : w * 0.5 + (R() < 0.5 ? -1 : 1) * w * 0.3, o.planetY != null ? o.planetY : h * 0.07, U * 0.035, '#d88a6a', '#ffd6b0');
    ctx.globalCompositeOperation = 'lighter';
    sglow(ctx, w * 0.2, h * 0.3, U * 0.7, '#6a2ac0', 0.18, 1, 1);
    sglow(ctx, w * 0.8, h * 0.25, U * 0.7, '#2a6ad0', 0.16, 1, 1);
    // stars sprinkled through the room
    for (let i = 0; i < 140; i++) {
      const px = R() * w, py = Math.pow(R(), 1.6) * h * 0.85, r = U * (0.0012 + Math.pow(R(), 3) * 0.003);
      ctx.fillStyle = '#e8f0ff'; ctx.globalAlpha = 0.5 + R() * 0.5;
      ctx.fillRect(px - r / 2, py - r / 2, r, r);
      if (r > U * 0.0025) sglow(ctx, px, py, r * 5, '#9fc0ff', 0.4);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  if (M.id === 'boss') {
    ctx.globalCompositeOperation = 'lighter';
    sglow(ctx, 0, h, U * 0.9, '#ff1a20', 0.35, 1, 1);
    sglow(ctx, w, h, U * 0.9, '#ff1a20', 0.35, 1, 1);
    sglow(ctx, w / 2, 0, U * 0.9, '#8a20ff', 0.28, 0.6, 1);
    ctx.globalCompositeOperation = 'source-over';
    // low smoke bank
    const sm = smokeSprite('#ff6070', 11);
    const R = rng(seed + 91);
    for (let i = 0; i < 14; i++) {
      const px = (i / 13) * w + (R() - 0.5) * U * 0.2, r = U * (0.25 + R() * 0.2);
      ctx.globalAlpha = 0.35;
      ctx.drawImage(sm, px - r, h * 0.86 - r * 0.5, r * 2, r);
    }
    ctx.globalAlpha = 1;
  }
  if (M.id === 'storm') {
    ctx.fillStyle = 'rgba(40,60,90,0.12)';
    ctx.fillRect(0, 0, w, h);
  }
  // haze band
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = vgrad(ctx, h * 0.3, h * 0.9, [[0, rgba(M.haze, 0)], [0.5, rgba(M.haze, M.hazeA)], [1, rgba(M.haze, 0)]]);
  ctx.fillRect(0, h * 0.3, w, h * 0.6);
  ctx.globalCompositeOperation = 'source-over';
  vignette(ctx, w, h, M.id === 'boss' ? '#1a0008' : '#06040c', o.vig != null ? o.vig : (M.id === 'day' ? 0.32 : 0.55));
  ctx.restore();
}

// ------------------------------------------------------------------ per-frame systems (cheap)

const _parts = new Map();
/** Cached Float32Array of n*k random values for a key. */
export function parts(key, n, k, seed) {
  const id = key + '|' + n + '|' + seed;
  let a = _parts.get(id);
  if (a) return a;
  a = new Float32Array(n * k);
  const R = rng(seed * 7919 + n);
  for (let i = 0; i < a.length; i++) a[i] = R();
  _parts.set(id, a);
  return a;
}

/** Rain streaks in a rect; one stroke per layer. */
export function rain(ctx, x0, y0, w, h, t, o = {}) {
  const n = o.n || 220, seed = o.seed || 1, U = o.U || 900;
  const P = parts('rain', n, 4, seed);
  const wind = o.wind != null ? o.wind : 0.25;
  const len = U * (o.len || 0.05), spd = U * (o.speed || 2.2);
  ctx.save();
  ctx.lineCap = 'round';
  for (let layerI = 0; layerI < 2; layerI++) {
    ctx.beginPath();
    const near = layerI === 1;
    for (let i = layerI; i < n; i += 2) {
      const px = P[i * 4], py = P[i * 4 + 1], sp = 0.7 + P[i * 4 + 2] * 0.6;
      const L = len * (near ? 1.4 : 0.8) * (0.7 + P[i * 4 + 3] * 0.6);
      const travel = (py * (h + L) + t * spd * sp * (near ? 1.3 : 1)) % (h + L);
      const y = y0 + travel - L;
      let x = x0 + ((px * w + travel * wind) % w);
      ctx.moveTo(x, y);
      ctx.lineTo(x + L * wind, y + L);
    }
    ctx.strokeStyle = o.color || (near ? 'rgba(200,215,240,0.45)' : 'rgba(170,190,220,0.3)');
    ctx.lineWidth = Math.max(0.8, U * (near ? 0.0022 : 0.0013));
    ctx.stroke();
  }
  ctx.restore();
}

/** Raindrops sliding down glass inside rect (clip it yourself). */
export function glassDrops(ctx, x0, y0, w, h, t, o = {}) {
  const n = o.n || 40, U = o.U || 900;
  const P = parts('drops', n, 4, o.seed || 3);
  ctx.save();
  ctx.fillStyle = 'rgba(220,235,255,0.35)';
  ctx.strokeStyle = 'rgba(220,235,255,0.18)';
  ctx.lineWidth = Math.max(0.6, U * 0.0015);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const px = P[i * 4], py = P[i * 4 + 1], sp = P[i * 4 + 2], r = U * (0.002 + P[i * 4 + 3] * 0.004);
    const slide = sp > 0.6;
    const yy = slide ? (py + t * (0.03 + (sp - 0.6) * 0.25)) % 1 : py;
    const x = x0 + px * w, y = y0 + yy * h;
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    if (P[i * 4 + 2] <= 0.6) continue;
    const px = P[i * 4], py = P[i * 4 + 1], sp = P[i * 4 + 2];
    const yy = (py + t * (0.03 + (sp - 0.6) * 0.25)) % 1;
    const x = x0 + px * w, y = y0 + yy * h;
    ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(i) * U * 0.002, Math.max(y0, y - h * 0.12));
  }
  ctx.stroke();
  ctx.restore();
}

/** Lightning intensity 0..1 at time t (deterministic). */
export function flash(t, seed = 1) {
  const period = 7.5;
  const k = Math.floor(t / period);
  const R = rng(k * 131 + seed * 17);
  const at = 1 + R() * (period - 2.5);
  const d = t - k * period - at;
  if (d < 0 || d > 0.7) return 0;
  const a = Math.exp(-d * 9) * (d < 0.06 ? d / 0.06 : 1);
  const b = d > 0.18 ? Math.exp(-(d - 0.18) * 12) * 0.8 : 0;
  return clamp(Math.max(a, b));
}
/** Bolt polyline cache for the current strike. */
let _bolt = { k: -1, pts: null };
export function boltPoints(t, x0, y0, len, seed = 1) {
  const k = Math.floor(t / 7.5);
  if (_bolt.k !== k || _bolt.x0 !== x0) {
    const R = rng(k * 77 + seed);
    const pts = [];
    let x = x0 + (R() - 0.5) * len * 0.8, y = y0;
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      pts.push([x, y]);
      x += (R() - 0.5) * len * 0.14;
      y += len / steps;
    }
    _bolt = { k, x0, pts };
  }
  return _bolt.pts;
}
export function drawBolt(ctx, pts, a, U) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `rgba(160,190,255,${0.35 * a})`;
  ctx.lineWidth = U * 0.012;
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  ctx.strokeStyle = `rgba(240,245,255,${a})`;
  ctx.lineWidth = U * 0.0028;
  ctx.stroke();
  ctx.restore();
}

/** Mood-dependent animated overlay for interiors (called from drawAnim). */
export function moodAnim(ctx, w, h, t, M, seed = 1, o = {}) {
  const U = Math.min(w, h);
  if (M.id === 'cosmic') {
    const S = parts('cstar', 60, 4, seed);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const spr = glowSprite('#d8e6ff');
    for (let i = 0; i < 60; i++) {
      const x = S[i * 4] * w, y = Math.pow(S[i * 4 + 1], 1.5) * h * 0.8;
      const a = 0.25 + 0.75 * Math.max(0, Math.sin(t * (0.8 + S[i * 4 + 2] * 2.5) + S[i * 4 + 3] * 40));
      const r = U * (0.003 + S[i * 4 + 2] * 0.005);
      ctx.globalAlpha = a; ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    floatingGlyphs(ctx, w, h, t, seed, U, o.glyphs || 12);
    ctx.restore();
  } else if (M.id === 'boss') {
    ctx.save();
    const sm = smokeSprite('#ff5060', 5);
    const P = parts('bsmoke', 4, 4, seed);
    for (let i = 0; i < (o.quality === 0 ? 1 : 4); i++) {
      const r = U * (0.16 + P[i * 4 + 2] * 0.1);
      const x = ((P[i * 4] * (w + r * 2) + t * U * (0.02 + P[i * 4 + 3] * 0.03)) % (w + r * 2)) - r;
      const y = h * (0.7 + P[i * 4 + 1] * 0.25) + Math.sin(t * 0.3 + i) * U * 0.02;
      ctx.globalAlpha = 0.25;
      ctx.drawImage(sm, x - r, y - r * 0.5, r * 2, r);
    }
    // embers
    ctx.globalCompositeOperation = 'lighter';
    const E = parts('bember', 40, 4, seed);
    ctx.fillStyle = '#ff7a3a';
    for (let i = 0; i < 40; i++) {
      const life = (E[i * 4 + 1] + t * (0.05 + E[i * 4 + 2] * 0.08)) % 1;
      const x = E[i * 4] * w + Math.sin(t * 1.3 + i) * U * 0.02;
      const y = h * (1 - life * 0.9);
      const r = U * (0.0015 + E[i * 4 + 3] * 0.003);
      ctx.globalAlpha = Math.sin(life * Math.PI) * 0.9;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    // pulsing red pressure along the floor
    const p = 0.5 + 0.5 * Math.sin(t * 1.6);
    sglow(ctx, w * 0.12, h * 1.0, U * 0.32, '#ff2030', 0.12 + p * 0.12, 0.5, 1);
    sglow(ctx, w * 0.88, h * 1.0, U * 0.32, '#ff2030', 0.12 + (1 - p) * 0.12, 0.5, 1);
    ctx.restore();
  }
}

/** Floating glowing X and O glyphs (cosmic mood). */
export function floatingGlyphs(ctx, w, h, t, seed, U, n = 12) {
  const G = parts('glyph', n, 5, seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const side = G[i * 5] < 0.5 ? G[i * 5] * 0.5 : 0.75 + (G[i * 5] - 0.5) * 0.5; // keep them at the sides
    const x = side * w + Math.sin(t * 0.25 + i * 2.1) * U * 0.03;
    const y = (h * (0.08 + G[i * 5 + 1] * 0.7) - t * U * 0.01 * (0.5 + G[i * 5 + 2])) % (h * 0.8);
    const yy = y < 0 ? y + h * 0.8 : y;
    const s = U * (0.012 + G[i * 5 + 3] * 0.018);
    const isX = i % 2 === 0;
    const col = isX ? '#ff5ad0' : '#5ae0ff';
    const a = 0.45 + 0.35 * Math.sin(t * 1.2 + i);
    sglow(ctx, x, yy, s * 3.2, col, a * 0.6);
    ctx.save(); ctx.translate(x, yy); ctx.rotate(Math.sin(t * 0.4 + i) * 0.5);
    ctx.strokeStyle = rgba(col, a); ctx.lineWidth = s * 0.28;
    if (isX) glyphX(ctx, 0, 0, s * 0.8); else glyphO(ctx, 0, 0, s * 0.85);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${a * 0.8})`; ctx.lineWidth = s * 0.09; ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Floating dust motes inside a region (e.g. a light beam). */
export function motes(ctx, x0, y0, w, h, t, n, seed, U, color = '#fff2d0', a = 0.6) {
  const P = parts('mote', n, 4, seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = x0 + ((P[i * 4] + noise1(t * 0.15 + i, 3) * 0.08 + 1) % 1) * w;
    const y = y0 + ((P[i * 4 + 1] + t * 0.01 * (P[i * 4 + 2] - 0.3) + 1) % 1) * h;
    const r = U * (0.0012 + P[i * 4 + 3] * 0.0022);
    ctx.globalAlpha = a * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + i)));
    ctx.fillRect(x, y, r, r);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Full-screen lightning flash tint (interiors: low alpha). */
export function flashOverlay(ctx, w, h, f, a = 0.35, color = '#cfe0ff') {
  if (f <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(color, f * a);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// ------------------------------------------------------------------ props

/** Wood planks (vertical = false: horizontal boards) with grain. */
export function planks(ctx, x, y, w, h, base, R, o = {}) {
  const vertical = !!o.vertical, bw = o.board || 30;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
  const n = Math.ceil((vertical ? w : h) / bw) + 1;
  for (let i = 0; i < n; i++) {
    const c = shade(base, (R() - 0.5) * 0.22);
    ctx.fillStyle = c;
    if (vertical) ctx.fillRect(x + i * bw, y, bw, h); else ctx.fillRect(x, y + i * bw, w, bw);
    ctx.strokeStyle = rgba(shade(base, -0.45), 0.25);
    ctx.lineWidth = Math.max(0.5, bw * 0.03);
    for (let g = 0; g < 3; g++) {
      ctx.beginPath();
      if (vertical) {
        const gx = x + i * bw + bw * (0.2 + R() * 0.6);
        ctx.moveTo(gx, y);
        for (let yy = y; yy <= y + h; yy += h / 12) ctx.lineTo(gx + Math.sin(yy * 0.02 + R() * 3) * bw * 0.08, yy);
      } else {
        const gy = y + i * bw + bw * (0.2 + R() * 0.6);
        ctx.moveTo(x, gy);
        for (let xx = x; xx <= x + w; xx += w / 12) ctx.lineTo(xx, gy + Math.sin(xx * 0.02 + R() * 3) * bw * 0.08);
      }
      ctx.stroke();
    }
    ctx.fillStyle = rgba(shade(base, -0.6), 0.55);
    if (vertical) ctx.fillRect(x + i * bw, y, Math.max(1, bw * 0.04), h); else ctx.fillRect(x, y + i * bw, w, Math.max(1, bw * 0.04));
  }
  ctx.restore();
}

/** Brick wall with mortar and per-brick variation. */
export function bricks(ctx, x, y, w, h, bw, bh, base, R, o = {}) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = o.mortar || shade(base, -0.55); ctx.fillRect(x, y, w, h);
  const gap = Math.max(1, bh * 0.12);
  const rows = Math.ceil(h / bh) + 1;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * bw * 0.5;
    for (let bx = x - off; bx < x + w; bx += bw) {
      const by = y + r * bh;
      const c = shade(base, (R() - 0.5) * 0.3 + (R() < 0.08 ? -0.15 : 0));
      ctx.fillStyle = c;
      ctx.fillRect(bx + gap / 2, by + gap / 2, bw - gap, bh - gap);
      ctx.fillStyle = rgba('#ffffff', 0.06);
      ctx.fillRect(bx + gap / 2, by + gap / 2, bw - gap, Math.max(1, bh * 0.14));
      ctx.fillStyle = rgba('#000000', 0.15);
      ctx.fillRect(bx + gap / 2, by + bh - gap / 2 - Math.max(1, bh * 0.12), bw - gap, Math.max(1, bh * 0.12));
    }
  }
  ctx.restore();
}

/** Leaf shape (pointed ellipse) at x,y pointing angle a. */
export function leaf(ctx, x, y, len, wid, a, fill, vein) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
  ctx.fillStyle = fill; ctx.fill();
  if (vein) { ctx.strokeStyle = vein; ctx.lineWidth = Math.max(0.5, wid * 0.12); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.9, 0); ctx.stroke(); }
  ctx.restore();
}

/** Potted plant. kind: 'fern' | 'monstera' | 'snake' | 'palm' | 'ficus'. (x,y) = pot base centre, s = size. */
export function pottedPlant(ctx, x, y, s, R, kind = 'fern', pot = '#b8643a') {
  const ph = s * 0.32, pw = s * 0.32;
  const G = ['#2f6b34', '#3f8a3e', '#57a34a', '#2a5a30', '#6dbb55'];
  ctx.save();
  // contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, x, y, pw * 0.75, pw * 0.14); ctx.fill();
  const top = y - ph;
  if (kind === 'monstera') {
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (R() - 0.5) * 2.2, L = s * (0.45 + R() * 0.4);
      const ex = x + Math.cos(a) * L, ey = top + Math.sin(a) * L * 0.9;
      ctx.strokeStyle = '#3a6a2c'; ctx.lineWidth = s * 0.012;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.quadraticCurveTo(x + Math.cos(a) * L * 0.3, top - L * 0.6, ex, ey); ctx.stroke();
      const lw = s * (0.16 + R() * 0.08), col = G[i % 4];
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(a + Math.PI / 2 + (R() - 0.5));
      ctx.beginPath(); ctx.moveTo(0, -lw * 0.2);
      ctx.bezierCurveTo(lw, -lw * 0.9, lw * 1.1, lw * 0.6, 0, lw);
      ctx.bezierCurveTo(-lw * 1.1, lw * 0.6, -lw, -lw * 0.9, 0, -lw * 0.2);
      ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = shade(col, 0.25); ctx.lineWidth = Math.max(0.5, lw * 0.05);
      ctx.beginPath(); ctx.moveTo(0, -lw * 0.2); ctx.lineTo(0, lw); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.0)';
      ctx.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < 3; k++) { ellipse(ctx, lw * 0.55, lw * (k * 0.35 - 0.1), lw * 0.28, lw * 0.05, 0.4); ctx.fillStyle = '#000'; ctx.fill(); ellipse(ctx, -lw * 0.55, lw * (k * 0.35 - 0.1), lw * 0.28, lw * 0.05, -0.4); ctx.fill(); }
      ctx.restore();
    }
  } else if (kind === 'snake') {
    for (let i = 0; i < 9; i++) {
      const bx = x + (i - 4) * pw * 0.09, L = s * (0.4 + R() * 0.45), lean = (i - 4) * 0.05 + (R() - 0.5) * 0.1;
      const lw = s * 0.045;
      ctx.beginPath();
      ctx.moveTo(bx - lw, top);
      ctx.quadraticCurveTo(bx - lw + lean * L * 0.5, top - L * 0.6, bx + lean * L, top - L);
      ctx.quadraticCurveTo(bx + lw + lean * L * 0.5, top - L * 0.6, bx + lw, top);
      const g = ctx.createLinearGradient(bx - lw, 0, bx + lw, 0);
      g.addColorStop(0, '#24502a'); g.addColorStop(0.5, '#4f8a3a'); g.addColorStop(1, '#2c5e2e');
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = '#c8c060'; ctx.lineWidth = s * 0.004; ctx.stroke();
    }
  } else if (kind === 'palm') {
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.38 + (R() - 0.5) * 0.2, L = s * (0.6 + R() * 0.3);
      const ex = x + Math.cos(a) * L, ey = top + Math.sin(a) * L * 0.8;
      const mx = x + Math.cos(a) * L * 0.5, my = top + Math.sin(a) * L * 0.6 - L * 0.15;
      ctx.strokeStyle = '#4a6a2a'; ctx.lineWidth = s * 0.01;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      for (let k = 2; k < 14; k++) {
        const u = k / 14, px = (1 - u) * (1 - u) * x + 2 * (1 - u) * u * mx + u * u * ex, py = (1 - u) * (1 - u) * top + 2 * (1 - u) * u * my + u * u * ey;
        const la = Math.atan2(ey - my, ex - mx);
        leaf(ctx, px, py, s * 0.14 * (1 - u * 0.5), s * 0.018, la + 1.1, G[(k + i) % 4]);
        leaf(ctx, px, py, s * 0.14 * (1 - u * 0.5), s * 0.018, la - 1.1, G[(k + i + 1) % 4]);
      }
    }
  } else if (kind === 'ficus') {
    ctx.strokeStyle = '#5a3c24'; ctx.lineWidth = s * 0.025;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.quadraticCurveTo(x + s * 0.05, top - s * 0.4, x - s * 0.02, top - s * 0.75); ctx.stroke();
    for (let i = 0; i < 70; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * s * 0.33;
      const cx = x + Math.cos(a) * d, cy = top - s * 0.78 + Math.sin(a) * d * 0.85;
      const shadeAmt = (cy - (top - s * 0.78)) / (s * 0.33);
      leaf(ctx, cx, cy, s * 0.08, s * 0.03, R() * TAU, shade(G[i % 5], -0.15 + -shadeAmt * 0.2 + (Math.cos(a) < 0 ? 0.08 : -0.08)), null);
    }
  } else { // fern
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI / 2 + (i / 13 - 0.5) * 2.8 + (R() - 0.5) * 0.15, L = s * (0.4 + R() * 0.3);
      const ex = x + Math.cos(a) * L, ey = top + Math.sin(a) * L * 0.7 + L * 0.25;
      const mx = x + Math.cos(a) * L * 0.45, my = top + Math.sin(a) * L * 0.7 - L * 0.1;
      ctx.strokeStyle = '#3a6a2c'; ctx.lineWidth = s * 0.006;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      for (let k = 1; k < 12; k++) {
        const u = k / 12, px = (1 - u) * (1 - u) * x + 2 * (1 - u) * u * mx + u * u * ex, py = (1 - u) * (1 - u) * top + 2 * (1 - u) * u * my + u * u * ey;
        const la = Math.atan2(ey - my, ex - mx);
        const ll = s * 0.07 * Math.sin(u * Math.PI * 0.9 + 0.2);
        leaf(ctx, px, py, ll, s * 0.012, la + 1.2, G[(k + i) % 3 + 1]);
        leaf(ctx, px, py, ll, s * 0.012, la - 1.2, G[(k + i) % 3]);
      }
    }
  }
  // pot
  const g = ctx.createLinearGradient(x - pw / 2, 0, x + pw / 2, 0);
  g.addColorStop(0, shade(pot, -0.35)); g.addColorStop(0.35, shade(pot, 0.18)); g.addColorStop(1, shade(pot, -0.45));
  ctx.beginPath();
  ctx.moveTo(x - pw / 2, top); ctx.lineTo(x + pw / 2, top); ctx.lineTo(x + pw * 0.38, y); ctx.lineTo(x - pw * 0.38, y); ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  roundRect(ctx, x - pw * 0.55, top - ph * 0.04, pw * 1.1, ph * 0.18, ph * 0.04);
  ctx.fillStyle = shade(pot, 0.05); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x - pw * 0.5, top + ph * 0.14, pw, ph * 0.04);
  ctx.restore();
}

/** Picture frame with a tiny painting. kind: 'land' | 'xo' | 'portrait' | 'abstract' */
export function framed(ctx, x, y, w, h, R, kind = 'land', frame = '#b8902c') {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(x + w * 0.04, y + h * 0.05, w, h);
  const fw = Math.min(w, h) * 0.09;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, shade(frame, 0.35)); g.addColorStop(0.5, frame); g.addColorStop(1, shade(frame, -0.4));
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = shade(frame, -0.5); ctx.lineWidth = Math.max(0.5, fw * 0.12);
  ctx.strokeRect(x + fw * 0.45, y + fw * 0.45, w - fw * 0.9, h - fw * 0.9);
  const ix = x + fw, iy = y + fw, iw = w - fw * 2, ih = h - fw * 2;
  ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
  if (kind === 'xo') {
    ctx.fillStyle = '#f2ead6'; ctx.fillRect(ix, iy, iw, ih);
    const cell = Math.min(iw, ih) / 3.4, ox = ix + (iw - cell * 3) / 2, oy = iy + (ih - cell * 3) / 2;
    const cols = ['#d43a2a', '#2a5ad4', '#f0c020', '#f2ead6'];
    for (let i = 0; i < 9; i++) { ctx.fillStyle = cols[Math.floor(R() * 4)]; ctx.fillRect(ox + (i % 3) * cell, oy + Math.floor(i / 3) * cell, cell, cell); }
    ctx.strokeStyle = '#111'; ctx.lineWidth = cell * 0.1;
    for (let i = 0; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(ox + i * cell, oy); ctx.lineTo(ox + i * cell, oy + cell * 3); ctx.moveTo(ox, oy + i * cell); ctx.lineTo(ox + cell * 3, oy + i * cell); ctx.stroke(); }
    ctx.lineWidth = cell * 0.12; ctx.lineCap = 'round';
    glyphX(ctx, ox + cell * 0.5, oy + cell * 0.5, cell * 0.25); ctx.stroke();
    glyphO(ctx, ox + cell * 1.5, oy + cell * 1.5, cell * 0.27); ctx.stroke();
    glyphX(ctx, ox + cell * 2.5, oy + cell * 2.5, cell * 0.25); ctx.stroke();
  } else if (kind === 'portrait') {
    ctx.fillStyle = vgrad(ctx, iy, iy + ih, [[0, '#3a2a20'], [1, '#1a120c']]); ctx.fillRect(ix, iy, iw, ih);
    ctx.fillStyle = '#4a3a5a';
    ellipse(ctx, ix + iw / 2, iy + ih * 1.02, iw * 0.42, ih * 0.38); ctx.fill();
    ctx.fillStyle = '#e0b090';
    ellipse(ctx, ix + iw / 2, iy + ih * 0.45, iw * 0.17, ih * 0.16); ctx.fill();
    ctx.fillStyle = '#2a1a10';
    ellipse(ctx, ix + iw / 2, iy + ih * 0.36, iw * 0.2, ih * 0.1); ctx.fill();
  } else if (kind === 'abstract') {
    ctx.fillStyle = '#efe6d2'; ctx.fillRect(ix, iy, iw, ih);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = ['#e05a3a', '#2a6ab0', '#f2c040', '#1a1a2a', '#5ab08a'][i % 5];
      if (R() < 0.5) { circle(ctx, ix + R() * iw, iy + R() * ih, Math.min(iw, ih) * (0.1 + R() * 0.2)); ctx.fill(); }
      else ctx.fillRect(ix + R() * iw * 0.7, iy + R() * ih * 0.7, iw * (0.1 + R() * 0.3), ih * (0.1 + R() * 0.3));
    }
  } else {
    ctx.fillStyle = vgrad(ctx, iy, iy + ih, [[0, '#8ab4d8'], [0.6, '#f0dcb0'], [1, '#f0dcb0']]); ctx.fillRect(ix, iy, iw, ih);
    ctx.fillStyle = '#7a9a6a';
    ctx.beginPath(); ctx.moveTo(ix, iy + ih * 0.7);
    for (let i = 0; i <= 6; i++) ctx.lineTo(ix + (i / 6) * iw, iy + ih * (0.5 + R() * 0.2));
    ctx.lineTo(ix + iw, iy + ih); ctx.lineTo(ix, iy + ih); ctx.fill();
    ctx.fillStyle = '#4a6a40';
    ctx.beginPath(); ctx.moveTo(ix, iy + ih * 0.85);
    ctx.quadraticCurveTo(ix + iw * 0.5, iy + ih * 0.6, ix + iw, iy + ih * 0.8); ctx.lineTo(ix + iw, iy + ih); ctx.lineTo(ix, iy + ih); ctx.fill();
    ctx.fillStyle = '#fff4d0'; circle(ctx, ix + iw * 0.72, iy + ih * 0.3, Math.min(iw, ih) * 0.08); ctx.fill();
  }
  // varnish sheen
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(ix + iw * 0.5, iy); ctx.lineTo(ix, iy + ih * 0.6); ctx.fill();
  ctx.restore();
}

/** Bentwood bistro chair seen from the front-ish. (x,y) floor centre, s = height. */
export function bistroChair(ctx, x, y, s, col = '#3a2416', flip = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(flip, 1);
  ctx.strokeStyle = col; ctx.lineCap = 'round';
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(ctx, 0, 0, s * 0.3, s * 0.05); ctx.fill();
  ctx.lineWidth = s * 0.03;
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, 0); ctx.lineTo(-s * 0.17, -s * 0.48);
  ctx.moveTo(s * 0.2, 0); ctx.lineTo(s * 0.17, -s * 0.48);
  ctx.moveTo(-s * 0.1, -s * 0.02); ctx.lineTo(-s * 0.1, -s * 0.46);
  ctx.moveTo(s * 0.12, -s * 0.02); ctx.lineTo(s * 0.1, -s * 0.46);
  ctx.stroke();
  ctx.lineWidth = s * 0.018;
  ctx.beginPath(); ctx.ellipse(0, -s * 0.18, s * 0.17, s * 0.03, 0, 0, TAU); ctx.stroke();
  // back hoop
  ctx.lineWidth = s * 0.03;
  ctx.beginPath(); ctx.moveTo(-s * 0.17, -s * 0.5); ctx.bezierCurveTo(-s * 0.22, -s * 1.05, s * 0.22, -s * 1.05, s * 0.17, -s * 0.5); ctx.stroke();
  ctx.lineWidth = s * 0.02;
  ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.52); ctx.bezierCurveTo(-s * 0.13, -s * 0.85, s * 0.13, -s * 0.85, s * 0.1, -s * 0.52); ctx.stroke();
  // seat
  const g = ctx.createLinearGradient(0, -s * 0.54, 0, -s * 0.44);
  g.addColorStop(0, shade(col, 0.35)); g.addColorStop(1, shade(col, -0.2));
  ctx.fillStyle = g; ellipse(ctx, 0, -s * 0.49, s * 0.22, s * 0.06); ctx.fill();
  ctx.restore();
}

/** Small round café/club table with a cloth or marble top. (x,y) floor centre; s = height. */
export function roundTable(ctx, x, y, s, top = '#f0ebe0', cloth = false, base = '#2a2420') {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, x, y, s * 0.55, s * 0.09); ctx.fill();
  const ty = y - s * 0.95;
  if (cloth) {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.55, ty);
    ctx.bezierCurveTo(x - s * 0.6, ty + s * 0.3, x - s * 0.62, ty + s * 0.6, x - s * 0.6, y - s * 0.08);
    for (let i = 0; i <= 8; i++) ctx.quadraticCurveTo(x - s * 0.6 + (i - 0.5) * s * 0.15, y - s * 0.02 + (i % 2) * s * 0.03, x - s * 0.6 + i * s * 0.15, y - s * 0.08);
    ctx.bezierCurveTo(x + s * 0.62, ty + s * 0.6, x + s * 0.6, ty + s * 0.3, x + s * 0.55, ty);
    ctx.closePath();
    const g = ctx.createLinearGradient(x - s * 0.6, 0, x + s * 0.6, 0);
    g.addColorStop(0, shade(top, -0.45)); g.addColorStop(0.4, top); g.addColorStop(1, shade(top, -0.5));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = rgba(shade(top, -0.5), 0.4); ctx.lineWidth = s * 0.008;
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x + i * s * 0.12, ty + s * 0.12); ctx.quadraticCurveTo(x + i * s * 0.16, ty + s * 0.5, x + i * s * 0.18, y - s * 0.08); ctx.stroke(); }
  } else {
    ctx.fillStyle = base;
    ctx.fillRect(x - s * 0.025, ty, s * 0.05, s * 0.9);
    ctx.beginPath(); ctx.moveTo(x - s * 0.2, y); ctx.quadraticCurveTo(x, y - s * 0.12, x + s * 0.2, y); ctx.fill();
  }
  const g2 = ctx.createLinearGradient(0, ty - s * 0.08, 0, ty + s * 0.08);
  g2.addColorStop(0, shade(top, 0.25)); g2.addColorStop(1, shade(top, -0.2));
  ctx.fillStyle = shade(top, -0.35); ellipse(ctx, x, ty + s * 0.025, s * 0.56, s * 0.1); ctx.fill();
  ctx.fillStyle = g2; ellipse(ctx, x, ty, s * 0.56, s * 0.1); ctx.fill();
  ctx.restore();
  return ty;
}

/** Hanging Edison bulb (static part). Returns bulb centre. */
export function edisonBulb(ctx, x, y0, len, s, lit = 0.8) {
  ctx.save();
  ctx.strokeStyle = '#1a1410'; ctx.lineWidth = Math.max(1, s * 0.05);
  ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 + len); ctx.stroke();
  ctx.fillStyle = '#5a4630';
  roundRect(ctx, x - s * 0.18, y0 + len, s * 0.36, s * 0.4, s * 0.05); ctx.fill();
  ctx.fillStyle = '#8a6c40'; ctx.fillRect(x - s * 0.18, y0 + len + s * 0.08, s * 0.36, s * 0.05);
  const cy = y0 + len + s * 0.95;
  const g = ctx.createRadialGradient(x, cy, 0, x, cy, s * 0.55);
  g.addColorStop(0, `rgba(255,230,170,${0.35 + lit * 0.6})`); g.addColorStop(1, `rgba(255,170,80,${0.15 + lit * 0.4})`);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.16, y0 + len + s * 0.4);
  ctx.bezierCurveTo(x - s * 0.6, cy - s * 0.2, x - s * 0.45, cy + s * 0.6, x, cy + s * 0.6);
  ctx.bezierCurveTo(x + s * 0.45, cy + s * 0.6, x + s * 0.6, cy - s * 0.2, x + s * 0.16, y0 + len + s * 0.4);
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.5)'; ctx.lineWidth = Math.max(0.5, s * 0.03); ctx.stroke();
  // filament
  ctx.strokeStyle = `rgba(255,${200 + lit * 50},${120 + lit * 100},${0.6 + lit * 0.4})`;
  ctx.lineWidth = Math.max(0.6, s * 0.04);
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) { const px = x - s * 0.18 + (i / 8) * s * 0.36, py = cy + (i % 2 ? -s * 0.12 : s * 0.05); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
  ctx.stroke();
  ctx.restore();
  return { x, y: cy };
}

/** Row of book spines on a shelf: from x0 to x1 standing on y, height up to bh. */
export function books(ctx, x0, x1, y, bh, R) {
  const cols = ['#7a1e22', '#1e3a6a', '#2a5a3a', '#8a6a2a', '#4a2a5a', '#a0502a', '#2a2a2a', '#c8b080', '#5a7a8a'];
  let x = x0;
  while (x < x1 - bh * 0.1) {
    const bw = bh * (0.1 + R() * 0.12), hh = bh * (0.7 + R() * 0.3);
    if (x + bw > x1) break;
    const lean = R() < 0.06 && x + bh * 0.5 < x1;
    const c = cols[Math.floor(R() * cols.length)];
    ctx.save();
    if (lean) { ctx.translate(x, y); ctx.rotate(0.35); ctx.translate(-x, -y); }
    const g = ctx.createLinearGradient(x, 0, x + bw, 0);
    g.addColorStop(0, shade(c, -0.3)); g.addColorStop(0.4, shade(c, 0.15)); g.addColorStop(1, shade(c, -0.35));
    ctx.fillStyle = g; ctx.fillRect(x, y - hh, bw, hh);
    ctx.fillStyle = 'rgba(230,200,120,0.7)';
    ctx.fillRect(x + bw * 0.15, y - hh * 0.85, bw * 0.7, Math.max(0.6, hh * 0.025));
    ctx.fillRect(x + bw * 0.15, y - hh * 0.2, bw * 0.7, Math.max(0.6, hh * 0.025));
    ctx.restore();
    x += lean ? bh * 0.45 : bw + bh * 0.005;
  }
}

/** Soft light beam (cone) from (x,y) towards (tx,ty) with half-width at end hw. Use 'lighter'/'screen'. */
export function beam(ctx, x, y, tx, ty, hw0, hw, color, a) {
  const dx = tx - x, dy = ty - y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const g = ctx.createLinearGradient(x, y, tx, ty);
  g.addColorStop(0, rgba(color, a)); g.addColorStop(0.7, rgba(color, a * 0.35)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + nx * hw0, y + ny * hw0);
  ctx.lineTo(tx + nx * hw, ty + ny * hw);
  ctx.lineTo(tx - nx * hw, ty - ny * hw);
  ctx.lineTo(x - nx * hw0, y - ny * hw0);
  ctx.closePath();
  ctx.fill();
}


/** Velvet/drape fold gradient across x0..x1 (fill a shape with it). */
export function folds(ctx, x0, x1, base, R, fw, depth = 0.55, sheen = 0.2) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  const W = Math.max(1, x1 - x0);
  let x = 0;
  g.addColorStop(0, shade(base, -depth));
  while (x < W) {
    const f = fw * (0.6 + R() * 0.8);
    const a = x / W, b = Math.min(1, (x + f) / W);
    g.addColorStop(Math.min(1, a + (b - a) * 0.35), shade(base, sheen * (0.6 + R() * 0.6)));
    g.addColorStop(Math.min(1, a + (b - a) * 0.6), base);
    g.addColorStop(b, shade(base, -depth * (0.7 + R() * 0.3)));
    x += f;
  }
  return g;
}

/** Memo helper for per-size layouts. */
export function memo(fn) {
  let k = null, v = null;
  return (...a) => { const key = a.join('|'); if (key !== k) { k = key; v = fn(...a); } return v; };
}

export { TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, roundRect, blob, curve, vgrad, hgrad, glow };
