// Shared helpers for the outdoor/indoor scenes beach, woods, jungle, lounge and
// station: sprite caches, mood colour grading, sky pieces (clouds, stars,
// nebula, moon), particle systems (rain, embers, fireflies, leaves, mist,
// floating X/O glyphs), lightning, and a few plant shapes.
// Everything is deterministic (seeded) and the per-frame helpers only use
// pre-generated data plus cached sprites, so they stay cheap.
import { rng, clamp, lerp, mix, shade, rgba, hex2rgb, rgb2hex, TAU, noise1, curve } from '../kit.js';

/** Scale unit: big pieces scale with the shorter side, but phones in portrait get a bit more. */
export const unit = (w, h) => Math.min(h / 1000, w / 600);
export const dprOf = (ctx) => { const m = ctx.getTransform(); return Math.hypot(m.a, m.b) || 1; };

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

// ------------------------------------------------------------------ memo

const MEMO = new Map();
/** Memoise a value by key (bounded). */
export function memo(key, make) {
  let v = MEMO.get(key);
  if (v === undefined) {
    v = make();
    MEMO.set(key, v);
    if (MEMO.size > 300) MEMO.delete(MEMO.keys().next().value);
  }
  return v;
}

// ------------------------------------------------------------------ sprites

const SPR = new Map();
/** Cached offscreen sprite of size (sw x sh) device px; draw(ctx, sw, sh) paints it once. */
export function sprite(key, sw, sh, draw) {
  let s = SPR.get(key);
  if (!s) {
    s = makeCanvas(sw, sh);
    draw(s.getContext('2d'), s.width, s.height);
    SPR.set(key, s);
    if (SPR.size > 500) SPR.delete(SPR.keys().next().value);
  }
  return s;
}

// Software canvas rasterisers resample scaled/rotated images slowly, so large
// animated sprites are cached at their exact device size (radius quantised in
// 5 % steps) and blitted unscaled at device-pixel-aligned positions.
const QSPR = new Map();
function qsprite(key, make) {
  let s = QSPR.get(key);
  if (s) { QSPR.delete(key); QSPR.set(key, s); return s; }
  s = make();
  QSPR.set(key, s);
  if (QSPR.size > 900) QSPR.delete(QSPR.keys().next().value);
  return s;
}
const qstep = (v) => Math.max(2, Math.round(Math.exp(Math.round(Math.log(Math.max(2, v)) / 0.05) * 0.05)));
/** Draw a device-pixel sprite unscaled at CSS position (x, y), snapped to the device grid. */
export function blit(ctx, spr, x, y) {
  const d = dprOf(ctx);
  ctx.drawImage(spr, Math.round(x * d) / d, Math.round(y * d) / d, spr.width / d, spr.height / d);
}
/** A puff/smoke sprite rendered at (quantised) device width dw. */
export function puffAt(ctx, x, y, w, color, variant = 0, alpha = 1, aspect = 0.8) {
  if (alpha <= 0.003 || w <= 0) return;
  const d = dprOf(ctx);
  const W = qstep(w * d);
  const spr = qsprite(`pq|${color}|${variant}|${W}|${aspect}`, () => {
    const c = makeCanvas(W, Math.round(W * aspect));
    c.getContext('2d').drawImage(puffSprite(color, variant), 0, 0, c.width, c.height);
    return c;
  });
  const a = ctx.globalAlpha; ctx.globalAlpha = a * alpha;
  blit(ctx, spr, x - spr.width / d / 2, y - spr.height / d / 2);
  ctx.globalAlpha = a;
}

/** Soft round glow sprite (white core -> colour -> transparent). */
export function glowSprite(color, core = 0.0) {
  return sprite(`glow|${color}|${core}`, 128, 128, (c, w) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    if (core > 0) g.addColorStop(0, rgba('#ffffff', core));
    g.addColorStop(core > 0 ? 0.08 : 0, rgba(color, 1));
    g.addColorStop(0.22, rgba(color, 0.5));
    g.addColorStop(0.5, rgba(color, 0.14));
    g.addColorStop(1, rgba(color, 0));
    c.fillStyle = g; c.fillRect(0, 0, w, w);
  });
}
/** Draw a glow of radius r using the sprite (cheap, use 'lighter' for bloom). */
export function glowAt(ctx, x, y, r, color, alpha = 1, core = 0) {
  if (alpha <= 0.003 || r <= 0) return;
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * Math.min(1, alpha);
  const d = dprOf(ctx);
  if (r * d > 20) {
    const R = qstep(r * d);
    const spr = qsprite(`gq|${color}|${core}|${R}`, () => {
      const c = makeCanvas(R * 2, R * 2);
      c.getContext('2d').drawImage(glowSprite(color, core), 0, 0, R * 2, R * 2);
      return c;
    });
    blit(ctx, spr, x - R / d, y - R / d);
  } else ctx.drawImage(glowSprite(color, core), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = a;
}
/** Additive glow (bloom-ish). */
export function bloom(ctx, x, y, r, color, alpha = 1, core = 0) {
  const op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y, r, color, alpha, core);
  ctx.globalCompositeOperation = op;
}

/** Irregular soft puff (smoke, steam, mist, cloud fluff). */
export function puffSprite(color, variant = 0) {
  return sprite(`puff|${color}|${variant}`, 160, 128, (c, w, h) => {
    const r = rng(77 + variant * 13);
    for (let i = 0; i < 9; i++) {
      const x = w * (0.28 + r() * 0.44), y = h * (0.35 + r() * 0.3), rr = h * (0.18 + r() * 0.2);
      const g = c.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, rgba(color, 0.34));
      g.addColorStop(0.5, rgba(color, 0.18));
      g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }
  });
}

/** Glowing X / O glyph sprite (type 'x' | 'o'). */
export function glyphSprite(type, color, lwFrac = 0.11) {
  return sprite(`glyph|${type}|${color}|${lwFrac}`, 128, 128, (c, w) => {
    c.lineCap = 'round';
    const draw = (lw, col, blur) => {
      c.save();
      c.shadowColor = color; c.shadowBlur = blur;
      c.strokeStyle = col; c.lineWidth = lw;
      c.beginPath();
      if (type === 'x') { c.moveTo(38, 38); c.lineTo(90, 90); c.moveTo(90, 38); c.lineTo(38, 90); }
      else c.arc(64, 64, 28, 0, TAU);
      c.stroke(); c.restore();
    };
    draw(w * lwFrac, rgba(color, 0.9), 22);
    draw(w * lwFrac * 0.38, rgba('#ffffff', 0.95), 6);
  });
}

// ------------------------------------------------------------------ geometry glyphs

export function pathX(ctx, x, y, r) {
  ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r);
}
export function pathO(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }

// ------------------------------------------------------------------ colour grading

/** Multiply-grade stops per mood (top -> bottom). */
export const GRADE = {
  day: null,
  night: [[0, '#3a4c98'], [0.55, '#2e3c80'], [1, '#232c60']],
  storm: [[0, '#5e6a7c'], [1, '#434c5a']],
  boss: [[0, '#8a2a5a'], [0.5, '#6a1c3c'], [1, '#4a1026']],
  cosmic: [[0, '#6a48b4'], [0.6, '#4a3488'], [1, '#2e2260']],
};
const _mul = (a, b) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A[0] * B[0] / 255, A[1] * B[1] / 255, A[2] * B[2] / 255); };
/** Apply the mood grade to a single colour (for animated pieces drawn after the cached layer). y01 = vertical position. */
export function mc(hex, mood, y01 = 0.5) {
  const st = GRADE[mood];
  if (!st) return hex;
  let g = st[0][1];
  for (let i = 0; i < st.length - 1; i++) {
    if (y01 >= st[i][0] && y01 <= st[i + 1][0]) { g = mix(st[i][1], st[i + 1][1], (y01 - st[i][0]) / ((st[i + 1][0] - st[i][0]) || 1)); break; }
    if (y01 > st[i + 1][0]) g = st[i + 1][1];
  }
  return _mul(hex, g);
}

const SCRATCH = {};
function scratch(name, cw, ch) {
  let c = SCRATCH[name];
  if (!c || c.width !== cw || c.height !== ch) { c = makeCanvas(cw, ch); SCRATCH[name] = c; }
  return c;
}
/**
 * Draw `world(ctx)` into an offscreen layer, multiply-grade it by `stops`
 * (respecting its alpha, so the sky behind is untouched), then composite.
 */
export function gradedLayer(ctx, w, h, stops, world) {
  const T = ctx.getTransform();
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const W = scratch('W', cw, ch), wc = W.getContext('2d');
  wc.setTransform(1, 0, 0, 1, 0, 0); wc.globalCompositeOperation = 'source-over'; wc.globalAlpha = 1;
  wc.clearRect(0, 0, cw, ch);
  wc.setTransform(T);
  world(wc);
  if (stops) {
    const G = scratch('G', cw, ch), gc = G.getContext('2d');
    gc.setTransform(1, 0, 0, 1, 0, 0); gc.globalCompositeOperation = 'source-over';
    gc.clearRect(0, 0, cw, ch);
    gc.setTransform(T);
    const g = gc.createLinearGradient(0, 0, 0, h);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    gc.fillStyle = g; gc.fillRect(0, 0, w, h);
    gc.setTransform(1, 0, 0, 1, 0, 0);
    gc.globalCompositeOperation = 'destination-in';
    gc.drawImage(W, 0, 0);
    gc.globalCompositeOperation = 'source-over';
    wc.setTransform(1, 0, 0, 1, 0, 0);
    wc.globalCompositeOperation = 'multiply';
    wc.drawImage(G, 0, 0);
    wc.globalCompositeOperation = 'source-over';
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(W, 0, 0);
  ctx.restore();
  wc.setTransform(1, 0, 0, 1, 0, 0);
}

/** Edge vignette. */
export function vignette(ctx, w, h, alpha = 0.5, color = '#000000', inner = 0.45) {
  const r = Math.hypot(w, h) / 2;
  const g = ctx.createRadialGradient(w / 2, h * 0.48, r * inner, w / 2, h * 0.48, r * 1.05);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.7, rgba(color, alpha * 0.55));
  g.addColorStop(1, rgba(color, alpha));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

/** Soft additive light pool (ellipse) on a floor. */
export function lightPool(ctx, x, y, rx, ry, color, alpha = 0.5) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, ry / rx);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(color, alpha)); g.addColorStop(0.5, rgba(color, alpha * 0.35)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

/** Diagonal god rays from a point (screen blend). */
export function godRays(ctx, x, y, ang, spread, n, len, color, alpha, rand) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < n; i++) {
    const a = ang + (rand() - 0.5) * spread;
    const wd = len * (0.03 + rand() * 0.07);
    const L = len * (0.7 + rand() * 0.5);
    const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
    const nx = -Math.sin(a), ny = Math.cos(a);
    const g = ctx.createLinearGradient(x, y, ex, ey);
    const al = alpha * (0.4 + rand() * 0.6);
    g.addColorStop(0, rgba(color, al)); g.addColorStop(0.6, rgba(color, al * 0.45)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + nx * wd * 0.15, y + ny * wd * 0.15);
    ctx.lineTo(ex + nx * wd, ey + ny * wd);
    ctx.lineTo(ex - nx * wd, ey - ny * wd);
    ctx.lineTo(x - nx * wd * 0.15, y - ny * wd * 0.15);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ sky

export function skyFill(ctx, w, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g; ctx.fillRect(0, y0, w, y1 - y0);
}

/** Static star field in rect. */
export function stars(ctx, rand, x, y, w, h, n, u, color = '#ffffff') {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const sx = x + rand() * w, sy = y + Math.pow(rand(), 1.4) * h;
    const r = (0.4 + Math.pow(rand(), 4) * 1.8) * Math.max(0.6, u);
    const a = 0.35 + rand() * 0.65;
    ctx.fillStyle = rgba(rand() < 0.15 ? '#ffd9a8' : rand() < 0.2 ? '#a8c8ff' : color, a);
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
    if (r > 1.6 * u) glowAt(ctx, sx, sy, r * 6, '#cfe0ff', 0.35);
  }
  ctx.restore();
}

/** Cosmic nebula wash (screen blended), plus a dust band and a ringed planet. */
export function nebula(ctx, rand, x, y, w, h, u, opt = {}) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const cols = opt.colors || ['#ff3fa4', '#7a4bff', '#2fd6ff', '#ff8a3d', '#b03cff'];
  for (let i = 0; i < (opt.n || 14); i++) {
    const cx = x + rand() * w, cy = y + rand() * h * 0.9;
    const r = (0.15 + rand() * 0.35) * Math.max(w, h);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const c = cols[i % cols.length];
    const a = (opt.alpha || 0.32) * (0.5 + rand() * 0.5);
    g.addColorStop(0, rgba(c, a)); g.addColorStop(0.45, rgba(c, a * 0.35)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rand() * TAU); ctx.scale(1, 0.35 + rand() * 0.5); ctx.translate(-cx, -cy);
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  }
  // milky dust band
  ctx.translate(x + w * 0.5, y + h * 0.45); ctx.rotate(-0.35);
  for (let i = 0; i < 260; i++) {
    const px = (rand() - 0.5) * Math.max(w, h) * 1.4, py = (rand() + rand() + rand() - 1.5) * h * 0.12;
    const r = u * (2 + rand() * 16);
    glowAt(ctx, px, py, r, rand() < 0.5 ? '#d9c8ff' : '#ffc8ec', 0.08 + rand() * 0.1);
  }
  ctx.restore();
}

/** Planet with rings (for cosmic skies). */
export function planet(ctx, x, y, r, base = '#7a5cff', ring = '#ffd6a0', tilt = -0.25) {
  ctx.save();
  const ringPath = (front) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 2.1, r * 0.48, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
    ctx.lineWidth = r * 0.16; ctx.strokeStyle = rgba(ring, 0.55); ctx.stroke();
    ctx.lineWidth = r * 0.05; ctx.strokeStyle = rgba('#ffffff', 0.35); ctx.stroke();
    ctx.restore();
  };
  ringPath(false);
  glowAt(ctx, x, y, r * 2.4, base, 0.35);
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r);
  g.addColorStop(0, shade(base, 0.55)); g.addColorStop(0.5, base); g.addColorStop(1, shade(base, -0.75));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = rgba(i % 2 ? '#ffffff' : '#000000', 0.07);
    ctx.fillRect(x - r, y - r + (i / 6) * r * 2 + r * 0.12, r * 2, r * 0.14);
  }
  ctx.restore();
  ringPath(true);
  ctx.restore();
}

/** Moon with craters and glow. */
export function moon(ctx, x, y, r, color = '#f4f0dc', glowCol = '#cfe0ff', glowA = 0.5) {
  glowAt(ctx, x, y, r * 7, glowCol, glowA * 0.5);
  glowAt(ctx, x, y, r * 2.6, glowCol, glowA);
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, shade(color, 0.3)); g.addColorStop(1, shade(color, -0.12));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  const cr = [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.17], [-0.05, 0.4, 0.12], [0.35, -0.35, 0.1], [-0.45, 0.25, 0.08]];
  cr.forEach(([cx, cy, rr]) => { ctx.fillStyle = rgba(shade(color, -0.3), 0.35); ctx.beginPath(); ctx.arc(x + cx * r, y + cy * r, rr * r, 0, TAU); ctx.fill(); });
}

/** Painterly cumulus cloud. s = size. Colours: light top, body, shadow underside. */
export function cloud(ctx, rand, x, y, s, light, body, dark, flat = 0.55) {
  const puffs = [];
  const n = 6 + Math.floor(rand() * 5);
  for (let i = 0; i < n; i++) {
    const px = (i / (n - 1) - 0.5) * s * 2;
    const top = Math.sin((i / (n - 1)) * Math.PI);
    puffs.push([x + px + (rand() - 0.5) * s * 0.2, y - top * s * (0.25 + rand() * 0.35), s * (0.28 + top * 0.32 + rand() * 0.12)]);
  }
  const lay = (dx, dy, k, col, a) => {
    ctx.fillStyle = rgba(col, a);
    ctx.beginPath();
    puffs.forEach(([px, py, r]) => { ctx.moveTo(px + dx + r * k, py + dy); ctx.arc(px + dx, py + dy, r * k, 0, TAU); });
    ctx.fill();
  };
  ctx.save();
  // flat bottom
  ctx.beginPath(); ctx.rect(x - s * 2, y - s * 2, s * 4, s * 2 + s * 0.22 * flat * 2); ctx.clip();
  lay(0, s * 0.08, 1.02, dark, 0.9);
  lay(-s * 0.04, -s * 0.02, 0.94, body, 0.95);
  lay(-s * 0.08, -s * 0.12, 0.72, light, 0.85);
  lay(-s * 0.1, -s * 0.18, 0.45, shade(light, 0.4), 0.5);
  ctx.restore();
}

/** Soft, volumetric cloud mass built from puff sprites: dark underside, lit top. */
export function softCloud(ctx, rand, x, y, s, light, dark, opt = {}) {
  const n = opt.n || 9;
  const a0 = ctx.globalAlpha;
  for (let i = 0; i < n; i++) {
    const px = x + (rand() - 0.5) * s * 2.4, py = y + (rand() - 0.5) * s * 0.5;
    const sw = s * (1.2 + rand() * 1.2), sh = sw * 0.8;
    ctx.globalAlpha = a0 * (opt.alpha || 1);
    ctx.drawImage(puffSprite(dark, i % 4), px - sw / 2, py - sh / 2, sw, sh);
    ctx.drawImage(puffSprite(dark, (i + 1) % 4), px - sw / 2, py - sh / 2, sw, sh);
    ctx.globalAlpha = a0 * (opt.alpha || 1) * (opt.lit || 0.8);
    ctx.drawImage(puffSprite(light, (i + 2) % 4), px - sw * 0.42, py - sh * 0.62, sw * 0.8, sh * 0.7);
  }
  ctx.globalAlpha = a0;
}

/** Layer of distant stratus streaks. */
export function streaks(ctx, rand, w, y0, y1, n, color, a, u) {
  for (let i = 0; i < n; i++) {
    const x = rand() * w, y = lerp(y0, y1, rand()), len = u * (120 + rand() * 380), th = u * (3 + rand() * 9);
    const g = ctx.createLinearGradient(x - len, 0, x + len, 0);
    g.addColorStop(0, rgba(color, 0)); g.addColorStop(0.5, rgba(color, a * (0.4 + rand() * 0.6))); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, len, th, 0, 0, TAU); ctx.fill();
  }
}

// ------------------------------------------------------------------ lightning

const hash = (n, s = 0) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Lightning schedule. Returns { f: flash 0..1, k: strike id, bolt: 0..1 visibility, x: 0..1 position }. */
export function lightning(t, seed = 1, period = 7) {
  const k = Math.floor(t / period);
  const start = k * period + hash(k, seed) * period * 0.55;
  const d = t - start;
  let f = 0;
  if (d >= 0 && d < 1.2) {
    f = Math.max(d < 0.07 ? 1 : 0, Math.exp(-(d - 0.07) * 9) * (d >= 0.07 ? 0.8 : 0));
    if (d > 0.16 && d < 0.26) f = Math.max(f, 0.85);
    f = Math.max(f, d > 0.26 ? Math.exp(-(d - 0.26) * 7) * 0.6 : 0);
  }
  return { f: clamp(f), k, bolt: d >= 0 && d < 0.32 ? 1 : 0, x: 0.12 + hash(k, seed + 5) * 0.76, side: hash(k, seed + 9) };
}
/** Draw a branching bolt from (x, y0) down to y1. */
export function drawBolt(ctx, x, y0, y1, k, u, alpha = 1, color = '#dfe8ff') {
  const r = rng(k * 7919 + 13);
  const segs = 14;
  const pts = [[x, y0]];
  let cx = x;
  for (let i = 1; i <= segs; i++) { cx += (r() - 0.5) * u * 70; pts.push([cx, lerp(y0, y1, i / segs)]); }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const stroke = (lw, col, a) => {
    ctx.strokeStyle = rgba(col, a * alpha); ctx.lineWidth = lw;
    ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
    for (let b = 0; b < 3; b++) {
      const i0 = 2 + Math.floor(r() * (segs - 5));
      let bx = pts[i0][0], by = pts[i0][1];
      ctx.beginPath(); ctx.moveTo(bx, by);
      const dir = r() < 0.5 ? -1 : 1;
      for (let j = 0; j < 4; j++) { bx += dir * u * (10 + r() * 30); by += u * (15 + r() * 25); ctx.lineTo(bx, by); }
      ctx.lineWidth = lw * 0.5; ctx.stroke();
    }
  };
  stroke(u * 14, color, 0.18);
  stroke(u * 5, color, 0.5);
  stroke(u * 1.8, '#ffffff', 1);
  ctx.restore();
}
export function drawFlash(ctx, w, h, f, color = '#cfd8ff') {
  if (f <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(color, f * 0.28);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// ------------------------------------------------------------------ particles

/** Rain streaks (two depth layers) + optional splashes on a floor band. */
export function rain(ctx, w, h, t, u, opt = {}) {
  const n = opt.n || 220;
  const P = memo(`rain|${n}|${opt.seed || 1}`, () => {
    const r = rng(opt.seed || 1);
    return Array.from({ length: n }, () => ({ x: r(), p: r(), s: 0.7 + r() * 0.6, z: r() }));
  });
  const ang = opt.angle == null ? 0.22 : opt.angle;
  const dx = Math.sin(ang), dy = Math.cos(ang);
  const span = h * 1.15;
  ctx.save();
  if (opt.clip) opt.clip(ctx);
  ctx.lineCap = 'round';
  for (let layer = 0; layer < 2; layer++) {
    ctx.beginPath();
    const near = layer === 1;
    for (let i = layer; i < n; i += 2) {
      const d = P[i];
      const sp = (near ? 1.5 : 1.0) * d.s;
      const yy = ((d.p + t * sp) % 1) * span - h * 0.08;
      const len = u * (near ? 46 : 26) * d.s;
      const xx = ((d.x * (w + h * dx)) - yy * dx / dy * 0.9) % (w + 40) - 20;
      ctx.moveTo(xx, yy); ctx.lineTo(xx - dx * len, yy - dy * len);
    }
    ctx.strokeStyle = rgba(opt.color || '#c8d6ea', (near ? 0.42 : 0.24) * (opt.alpha || 1));
    ctx.lineWidth = u * (near ? 1.9 : 1.1);
    ctx.stroke();
  }
  if (opt.floor) {
    const [fy0, fy1] = opt.floor;
    ctx.beginPath();
    for (let i = 0; i < n * 0.35; i++) {
      const d = P[i];
      const ph = (d.p * 3 + t * 2.2 * d.s) % 1;
      const x = d.x * w, y = lerp(fy0, fy1, d.z);
      const rr = u * (2 + ph * 9) * (0.5 + d.z);
      ctx.moveTo(x + rr, y); ctx.ellipse(x, y, rr, rr * 0.3, 0, 0, TAU);
    }
    ctx.strokeStyle = rgba(opt.color || '#c8d6ea', 0.22 * (opt.alpha || 1));
    ctx.lineWidth = u * 1.2; ctx.stroke();
  }
  ctx.restore();
}

/** Rising embers (boss mood). */
export function embers(ctx, w, h, t, u, opt = {}) {
  const n = opt.n || 40;
  const P = memo(`emb|${n}|${opt.seed || 3}`, () => { const r = rng(opt.seed || 3); return Array.from({ length: n }, () => ({ x: r(), p: r(), s: 0.4 + r() * 0.8, w: r() * 6, sz: 0.5 + r() })); });
  const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  const col = opt.color || '#ff5a2a';
  for (const d of P) {
    const k = (d.p + t * 0.08 * d.s) % 1;
    const x = d.x * w + Math.sin(t * 0.9 + d.w) * u * 30 + k * u * 60;
    const y = h * (1.02 - k * (opt.rise || 0.9));
    const a = Math.sin(k * Math.PI) * (0.6 + 0.4 * Math.sin(t * 7 + d.w * 3));
    glowAt(ctx, x, y, u * 9 * d.sz, col, a * 0.9, 0.9);
  }
  ctx.globalCompositeOperation = op;
}

/** Fireflies wandering in a region (x0,x1,y0,y1 in px). */
export function fireflies(ctx, t, u, region, opt = {}) {
  const n = opt.n || 24;
  const P = memo(`ff|${n}|${opt.seed || 5}`, () => { const r = rng(opt.seed || 5); return Array.from({ length: n }, () => ({ x: r(), y: r(), a: r() * 10, b: r() * 10, s: 0.3 + r() * 0.5, bl: r() * 6 })); });
  const [x0, x1, y0, y1] = region;
  const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  for (const d of P) {
    const x = x0 + (x1 - x0) * (d.x + 0.06 * Math.sin(t * d.s + d.a) + 0.03 * Math.sin(t * d.s * 2.3 + d.b));
    const y = y0 + (y1 - y0) * (d.y + 0.08 * Math.sin(t * d.s * 0.8 + d.b));
    const bl = Math.max(0, Math.sin(t * 1.3 + d.bl * 2)) ** 3;
    const a = (0.25 + 0.75 * bl) * (opt.alpha || 1);
    glowAt(ctx, x, y, u * (opt.size || 18), opt.color || '#d8ff6a', a, 0.9);
  }
  ctx.globalCompositeOperation = op;
}

/** Leaf sprite (almond leaf with midrib). */
export function leafSprite(color, kind = 0) {
  return sprite(`leaf|${color}|${kind}`, 64, 40, (c, w, h) => {
    c.translate(4, h / 2);
    const L = w - 8, W = h * (kind === 1 ? 0.42 : 0.32);
    c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(L * 0.3, -W, L * 0.75, -W * 0.8, L, 0);
    c.bezierCurveTo(L * 0.75, W * 0.8, L * 0.3, W, 0, 0);
    const g = c.createLinearGradient(0, -W, 0, W);
    g.addColorStop(0, shade(color, 0.25)); g.addColorStop(1, shade(color, -0.3));
    c.fillStyle = g; c.fill();
    c.strokeStyle = rgba(shade(color, -0.45), 0.7); c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(L * 0.92, 0); c.stroke();
  });
}

/** Falling / blowing leaves. */
export function fallingLeaves(ctx, w, h, t, u, opt = {}) {
  const n = opt.n || 16;
  const cols = opt.colors || ['#c8782a', '#d9a23a', '#8a9a2a', '#b04a22'];
  const P = memo(`fl|${n}|${opt.seed || 7}`, () => { const r = rng(opt.seed || 7); return Array.from({ length: n }, () => ({ x: r(), p: r(), s: 0.5 + r() * 0.7, sw: r() * 6, c: Math.floor(r() * 4), sz: 0.6 + r() * 0.8 })); });
  const wind = opt.wind || 0;
  const y0 = opt.y0 == null ? -0.05 : opt.y0, y1 = opt.y1 == null ? 1.0 : opt.y1;
  for (const d of P) {
    const k = (d.p + t * 0.05 * d.s * (1 + wind * 2)) % 1;
    const y = h * lerp(y0, y1, k);
    const x = ((d.x * w + Math.sin(t * 1.1 * d.s + d.sw) * u * 50 + k * wind * w * 0.8) % (w + 60) + w + 60) % (w + 60) - 30;
    const rot = Math.sin(t * 1.7 * d.s + d.sw) * 1.4 + d.sw;
    const s = u * 22 * d.sz;
    const flip = Math.cos(t * 2.3 * d.s + d.sw);
    const a = Math.min(1, (1 - k) * 4) * (opt.alpha || 1);
    if (a <= 0) continue;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, 0.35 + 0.65 * Math.abs(flip));
    ctx.drawImage(leafSprite(opt.mood ? mc(cols[d.c % cols.length], opt.mood) : cols[d.c % cols.length], 0), -s / 2, -s * 0.31, s, s * 0.62);
    ctx.restore();
  }
}

/** Drifting mist bank (puff sprites) between y0..y1. */
export function mist(ctx, w, h, t, u, opt = {}) {
  const n = opt.n || 8;
  const P = memo(`mist|${n}|${opt.seed || 9}`, () => { const r = rng(opt.seed || 9); return Array.from({ length: n }, () => ({ x: r(), y: r(), s: 0.6 + r() * 0.8, v: r() })); });
  const col = opt.color || '#ffffff';
  const sp = opt.speed == null ? 0.012 : opt.speed;
  for (const d of P) {
    const sw = u * 700 * d.s * (opt.scale || 1), sh = sw * 0.45;
    const x = (((d.x + t * sp * (0.5 + d.s * 0.5)) % 1) * (w + sw * 2)) - sw * 1.5;
    const y = lerp(opt.y0, opt.y1, d.y);
    puffAt(ctx, x + sw / 2, y, sw, col, Math.floor(d.v * 4), opt.alpha == null ? 0.5 : opt.alpha, 0.45);
  }
  ctx.globalAlpha = 1;
}

/** Floating glowing X/O glyphs for the cosmic mood. */
export function cosmicGlyphs(ctx, w, h, t, u, opt = {}) {
  const n = opt.n || 12;
  const P = memo(`cg|${n}|${opt.seed || 11}`, () => { const r = rng(opt.seed || 11); return Array.from({ length: n }, (_, i) => ({ x: r(), y: r(), s: 0.5 + r(), ph: r() * TAU, sp: 0.2 + r() * 0.4, x2: r() < 0.5, c: i % 3 })); });
  const cols = opt.colors || ['#ff5ad8', '#5ae0ff', '#c38bff'];
  const y0 = opt.y0 == null ? 0.04 : opt.y0, y1 = opt.y1 == null ? 0.9 : opt.y1;
  const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  for (const d of P) {
    // keep away from the centre (board) area by pushing towards the sides
    let fx = d.x;
    if (opt.avoidCentre !== false) fx = d.x < 0.5 ? d.x * 0.5 : 0.5 + (d.x - 0.5) * 0.5 + 0.25;
    const x = fx * w + Math.sin(t * d.sp + d.ph) * u * 30;
    const y = h * lerp(y0, y1, d.y) + Math.sin(t * d.sp * 1.3 + d.ph * 2) * u * 24;
    const s = u * 46 * d.s;
    const a = 0.5 + 0.35 * Math.sin(t * 1.2 + d.ph);
    const dd = dprOf(ctx), S = Math.round(s * 2 * dd);
    const spr = qsprite(`cg|${d.x2}|${cols[d.c]}|${S}`, () => { const c = makeCanvas(S, S); c.getContext('2d').drawImage(glyphSprite(d.x2 ? 'x' : 'o', cols[d.c]), 0, 0, S, S); return c; });
    ctx.globalAlpha = a * (opt.alpha || 1);
    blit(ctx, spr, x - s, y - s);
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = op;
}

/** Twinkling sparkle stars (pre-generated positions in a region). */
export function twinkles(ctx, t, u, region, opt = {}) {
  const n = opt.n || 30;
  const P = memo(`tw|${n}|${opt.seed || 13}`, () => { const r = rng(opt.seed || 13); return Array.from({ length: n }, () => ({ x: r(), y: r(), ph: r() * TAU, sp: 1 + r() * 3, s: 0.5 + r() })); });
  const [x0, x1, y0, y1] = region;
  const col = opt.color || '#ffffff';
  const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(col, 0.9); ctx.lineCap = 'round';
  for (const d of P) {
    const k = Math.max(0, Math.sin(t * d.sp + d.ph));
    const a = k * k * k * (opt.alpha || 1);
    if (a < 0.03) continue;
    const x = x0 + (x1 - x0) * d.x, y = y0 + (y1 - y0) * (opt.yPow ? Math.pow(d.y, opt.yPow) : d.y);
    const s = u * (opt.size || 10) * d.s * (0.5 + k * 0.5);
    glowAt(ctx, x, y, s * 1.6, col, a * 0.7, 0.8);
    ctx.globalAlpha = a;
    ctx.lineWidth = Math.max(0.7, u * 1.2);
    ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = op;
}

/** Low rolling smoke along the floor (boss) – uses puff sprites. */
export function floorSmoke(ctx, w, h, t, u, opt = {}) {
  mist(ctx, w, h, t, u, { n: opt.n || 7, seed: opt.seed || 21, y0: opt.y0 || h * 0.86, y1: opt.y1 || h * 1.02, color: opt.color || '#3a1030', alpha: opt.alpha || 0.55, speed: opt.speed || 0.01, scale: opt.scale || 0.9 });
}

/** Standard per-mood animated effects behind the board. sky = [y0,y1] region where bolts may be drawn. */
export function moodAnim(ctx, w, h, t, u, mood, opt = {}) {
  if (mood === 'storm' && opt.sky) {
    const L = lightning(t, opt.seed || 1, opt.period || 7);
    if (L.bolt && opt.bolts !== false) {
      const bx = (L.side < 0.5 ? lerp(0.03, 0.3, L.x) : lerp(0.7, 0.97, L.x)) * w;
      drawBolt(ctx, bx, opt.sky[0], opt.sky[1], L.k, u, 1);
    }
    if (L.f > 0.01) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba('#b8c8ff', L.f * 0.22);
      ctx.fillRect(0, opt.sky[0], w, opt.sky[1] - opt.sky[0]);
      ctx.restore();
    }
  } else if (mood === 'boss') {
    // pulsing ominous under-glow
    const p = 0.75 + 0.25 * Math.sin(t * 1.6);
    const dd = dprOf(ctx);
    const gw = Math.round(w * 0.8 * dd), gh = Math.round(h * 0.42 * dd);
    const spr = qsprite(`bossglow|${gw}|${gh}`, () => {
      const c = makeCanvas(gw, gh), g = c.getContext('2d');
      const R = Math.max(gw, gh * 1.8) * 0.75;
      const gr = g.createRadialGradient(gw / 2, gh * 1.09, 0, gw / 2, gh * 1.09, R);
      gr.addColorStop(0, rgba('#ff2a3a', 0.26)); gr.addColorStop(0.5, rgba('#a0186a', 0.09)); gr.addColorStop(1, rgba('#300018', 0));
      g.fillStyle = gr; g.fillRect(0, 0, gw, gh);
      return c;
    });
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = p;
    blit(ctx, spr, w * 0.1, h - spr.height / dd);
    ctx.restore();
    embers(ctx, w, h, t, u, { n: opt.embers || 36 });
  } else if (mood === 'cosmic') {
    twinkles(ctx, t, u, [0, w, 0, h * 0.7], { n: 26, color: '#e8d8ff', size: 9, yPow: 1.6 });
    cosmicGlyphs(ctx, w, h, t, u, { n: opt.glyphs || 12 });
  }
}

/** Standard per-mood foreground (over characters + board). */
export function moodFront(ctx, w, h, t, u, mood, opt = {}) {
  if (mood === 'storm') {
    if (opt.rain !== false) rain(ctx, w, h, t, u, { n: opt.rainN || 200, angle: opt.angle == null ? 0.25 : opt.angle, floor: opt.floor, clip: opt.clip, seed: 3 });
    drawFlash(ctx, w, h, lightning(t, opt.seed || 1, opt.period || 7).f * (opt.flash || 1));
  } else if (mood === 'boss') {
    floorSmoke(ctx, w, h, t, u, { alpha: 0.42, color: '#2a0a24' });
  }
}

// ------------------------------------------------------------------ plants

/** Fern frond: a curved rachis with paired leaflets. */
export function fern(ctx, x, y, len, ang, col, u, rand, curl = 0.5) {
  const n = 14;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const a = ang + curl * k * k * 1.2;
    const px = (pts.length ? pts[pts.length - 1][0] : x) + (i ? Math.cos(a) * len / n : 0);
    const py = (pts.length ? pts[pts.length - 1][1] : y) + (i ? Math.sin(a) * len / n : 0);
    pts.push([px, py, a]);
  }
  ctx.strokeStyle = shade(col, -0.35); ctx.lineWidth = Math.max(1, u * 2.2); ctx.lineCap = 'round';
  curve(ctx, pts.map((p) => [p[0], p[1]])); ctx.stroke();
  for (let i = 1; i < n; i++) {
    const [px, py, a] = pts[i];
    const k = i / n;
    const L = len * 0.2 * Math.sin(Math.min(1, k * 1.15) * Math.PI) + len * 0.02;
    for (const s of [-1, 1]) {
      const la = a + s * (1.1 - k * 0.3);
      const ex = px + Math.cos(la) * L, ey = py + Math.sin(la) * L;
      const nx = -Math.sin(la) * L * 0.18, ny = Math.cos(la) * L * 0.18;
      ctx.beginPath(); ctx.moveTo(px, py);
      ctx.quadraticCurveTo((px + ex) / 2 + nx, (py + ey) / 2 + ny, ex, ey);
      ctx.quadraticCurveTo((px + ex) / 2 - nx, (py + ey) / 2 - ny, px, py);
      ctx.fillStyle = shade(col, (s > 0 ? -0.12 : 0.08) + (rand() - 0.5) * 0.15);
      ctx.fill();
    }
  }
}

/** Large tropical leaf (banana/monstera-like) from base (x,y), length len, angle ang. holes: monstera slits. */
export function bigLeaf(ctx, x, y, len, ang, col, u, rand, opt = {}) {
  const wid = len * (opt.wid || 0.32);
  const bend = opt.bend == null ? 0.25 : opt.bend;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  // stem
  const stem = len * (opt.stem || 0.18);
  ctx.strokeStyle = shade(col, -0.2); ctx.lineWidth = Math.max(1.5, u * 5 * (len / (u * 300))); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(stem * 0.5, -stem * bend * 0.3, stem, 0); ctx.stroke();
  ctx.translate(stem, 0);
  const L = len - stem;
  const droop = (k) => k * k * L * bend;
  const edge = (s) => {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      const wd = Math.sin(Math.pow(k, 0.8) * Math.PI) * wid * (1 - k * 0.25);
      pts.push([k * L, droop(k) + s * wd]);
    }
    return pts;
  };
  const top = edge(-1), bot = edge(1);
  ctx.beginPath(); ctx.moveTo(0, 0);
  top.forEach(([px, py]) => ctx.lineTo(px, py));
  for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -wid, 0, wid + droop(1));
  g.addColorStop(0, shade(col, 0.22)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.35));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // veins
  ctx.strokeStyle = rgba(shade(col, -0.4), 0.5); ctx.lineWidth = Math.max(0.6, u * 1.1);
  ctx.beginPath();
  for (let i = 1; i < 16; i++) {
    const k = i / 16, px = k * L, py = droop(k);
    for (const s of [-1, 1]) { ctx.moveTo(px, py); ctx.quadraticCurveTo(px + L * 0.06, py + s * wid * 0.5, px + L * 0.12, py + s * wid * 1.1); }
  }
  ctx.stroke();
  // slits (banana tears / monstera)
  if (opt.slits) {
    if (opt.cut) { ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = '#000'; }
    else ctx.strokeStyle = rgba(shade(col, -0.55), 0.7);
    ctx.lineWidth = Math.max(1, u * 2.2);
    ctx.beginPath();
    for (let i = 0; i < opt.slits; i++) {
      const k = 0.15 + rand() * 0.75, px = k * L, py = droop(k), s = rand() < 0.5 ? -1 : 1;
      ctx.moveTo(px + L * 0.04, py + s * wid * 0.3); ctx.lineTo(px + L * 0.14, py + s * wid * 1.3);
    }
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }
  // sheen
  ctx.fillStyle = rgba('#ffffff', 0.08);
  ctx.beginPath(); ctx.ellipse(L * 0.4, droop(0.4) - wid * 0.35, L * 0.3, wid * 0.2, 0.1, 0, TAU); ctx.fill();
  ctx.restore();
  // midrib
  ctx.strokeStyle = shade(col, 0.3); ctx.lineWidth = Math.max(1, u * 2.4);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.5, droop(0.5) - L * 0.02, L * 0.98, droop(0.98)); ctx.stroke();
  ctx.restore();
}

/** Grass tuft (blades). */
export function grassTuft(ctx, x, y, hgt, n, col, u, rand, lean = 0) {
  for (let i = 0; i < n; i++) {
    const bx = x + (rand() - 0.5) * hgt * 0.5;
    const hh = hgt * (0.5 + rand() * 0.5);
    const tip = bx + (rand() - 0.5 + lean) * hh * 0.6;
    const bw = u * (2 + rand() * 2);
    ctx.fillStyle = shade(col, (rand() - 0.5) * 0.35);
    ctx.beginPath(); ctx.moveTo(bx - bw, y);
    ctx.quadraticCurveTo(bx, y - hh * 0.6, tip, y - hh);
    ctx.quadraticCurveTo(bx + bw * 0.4, y - hh * 0.5, bx + bw, y);
    ctx.closePath(); ctx.fill();
  }
}

export { rng, clamp, lerp, mix, shade, rgba, TAU, noise1 };
