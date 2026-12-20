// Drawing helpers for the film sequences (cinema.js): keyframe tracks,
// chalk rendering, the blackboard, stateless (seekable) particle systems,
// weather effects and the text cards drawn over the films.
//
// Everything here is a pure function of time so a film can be rendered at
// any timestamp (used for seeking / freezing in the developer preview).
import {
  TAU, rng, clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeOutBack, noise1, rgba, mix, shade, roundRect, glow,
} from './art/kit.js';

export const FONT = '"Trebuchet MS", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const CHALK_FONT = '"Chalkboard SE", "Segoe Print", "Bradley Hand", "Comic Sans MS", "Trebuchet MS", "Segoe UI", sans-serif';
export const BOARD_INK = '#1f3a2d'; // blackboard colour (chalk pupils, cut-outs)

/** Deterministic hash -> [0,1). */
export const hash = (n, s = 0) => { const x = Math.sin(n * 127.1 + s * 311.7 + 74.7) * 43758.5453; return x - Math.floor(x); };
/** Progress of t through [a, b] clamped to 0..1. */
export const win = (t, a, b) => clamp((t - a) / (b - a));
export const font = (px, weight = 700, fam = FONT) => `${weight} ${Math.round(px)}px ${fam}`;

// ------------------------------------------------------------------ tracks

export const EASE = {
  io: easeInOut, o: easeOut, i: easeIn, l: (t) => clamp(t), s: smooth, back: easeOutBack,
  step: (t) => (t >= 1 ? 1 : 0),
};
/** Numeric keyframe track: keys [[t, v, ease?], ...] (ease names the segment ending at that key). */
export function track(keys, t) {
  if (keys == null || typeof keys === 'number') return keys;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t < k[0]) {
      const p = keys[i - 1];
      return lerp(p[1], k[1], (EASE[k[2] || 'io'] || easeInOut)((t - p[0]) / (k[0] - p[0] || 1e-6)));
    }
  }
  return keys[keys.length - 1][1];
}
/** Discrete track: { v, at, prev } of the last key at or before t. */
export function step(keys, t) {
  let v = keys[0][1], at = keys[0][0], prev = v;
  for (const k of keys) if (t >= k[0]) { prev = v; v = k[1]; at = k[0]; }
  return { v, at, prev };
}

// ------------------------------------------------------------------ text

/** Word wrap; returns lines. */
export function wrap(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const cand = line ? line + ' ' + word : word;
      if (line && ctx.measureText(cand).width > maxW) { out.push(line); line = word; } else line = cand;
    }
    out.push(line);
  }
  return out;
}

// ------------------------------------------------------------------ chalk

let grainC = null;
function grain() {
  if (grainC) return grainC;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'), r = rng(7);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.7})`;
    const s = 0.5 + r() * 1.8;
    g.fillRect(r() * 128, r() * 128, s, s * (0.5 + r()));
  }
  for (let i = 0; i < 40; i++) { // a few streaks along the stroke direction
    g.strokeStyle = `rgba(0,0,0,${0.15 + r() * 0.3})`; g.lineWidth = 0.6;
    const x = r() * 128, y = r() * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4 + r() * 10, y + (r() - 0.5) * 2); g.stroke();
  }
  grainC = c;
  return c;
}

/** Punch chalk grain into a layer (identity transform, device pixels). */
export function grainOut(ctx, W, H, amount = 0.7) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = amount;
  ctx.fillStyle = ctx.createPattern(grain(), 'repeat');
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** Points of a polyline subdivided into steps of ~seg px. */
function subdivide(pts, seg) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / seg));
    for (let k = 1; k <= n; k++) out.push([lerp(ax, bx, k / n), lerp(ay, by, k / n)]);
  }
  return out;
}
/** Partial polyline up to fraction prog of its length. */
export function partial(pts, prog) {
  if (prog >= 1) return pts;
  let L = 0;
  const seg = [];
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
  let rem = L * clamp(prog);
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (rem >= seg[i - 1]) { out.push(pts[i]); rem -= seg[i - 1]; continue; }
    const f = rem / (seg[i - 1] || 1);
    out.push([lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)]);
    break;
  }
  return out;
}
/** Points along a circle (start angle a0, direction dir). */
export function arcPts(cx, cy, rx, ry, a0 = -Math.PI / 2, sweep = TAU * 1.04, n = 48) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + sweep * (i / n); out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
  return out;
}

/**
 * Draw a chalk stroke along pts, revealed up to prog. Returns the tip [x, y] (or null).
 * Several jittered passes with broken dashes give the dusty, grainy chalk texture.
 */
export function chalkLine(ctx, pts, prog, width, color = '#f4f1e8', seed = 1, alpha = 1) {
  if (prog <= 0 || alpha <= 0) return null;
  const p = partial(subdivide(pts, Math.max(3, width * 1.6)), prog);
  if (p.length < 2) return null;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let k = 0; k < 3; k++) {
    const r = rng(seed * 31 + k * 7 + 1);
    const j = width * (k === 0 ? 0.12 : 0.4);
    ctx.beginPath();
    for (let i = 0; i < p.length; i++) {
      const x = p[i][0] + (r() - 0.5) * j, y = p[i][1] + (r() - 0.5) * j;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.globalAlpha = alpha * (k === 0 ? 0.88 : 0.32);
    ctx.strokeStyle = color;
    ctx.lineWidth = k === 0 ? width : width * (0.45 + k * 0.12);
    ctx.setLineDash(k === 0 ? [width * 4, width * 0.22, width * 1.6, width * 0.35, width * 2.5, width * 0.18] : [width * 0.7, width * 0.9, width * 0.3, width * 0.6]);
    ctx.lineDashOffset = seed * 13 + k * 5;
    ctx.stroke();
  }
  ctx.restore();
  return p[p.length - 1];
}

/** Chalk dust puffs emitted along pts while drawn during [t0, t0+dur]. */
export function chalkDust(ctx, pts, t, t0, dur, size, seed = 1, color = '#f4f1e8') {
  const n = 18;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const at = t0 + dur * (i / n), life = t - at;
    if (life < 0 || life > 1.1) continue;
    const tip = partial(pts, i / n), [x, y] = tip[tip.length - 1];
    const a = (1 - life / 1.1);
    const dx = (hash(i, seed) - 0.5) * size * 3 * life, dy = size * (1.5 + hash(i, seed + 1) * 3) * life;
    ctx.globalAlpha = a * 0.5;
    ctx.fillStyle = color;
    const r = size * (0.15 + hash(i, seed + 2) * 0.25) * (1 + life);
    ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/** A stick of chalk, tip at (x, y). */
export function chalkStick(ctx, x, y, size, ang = -0.75, color = '#f6f3ea') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang + Math.PI);
  const L = size * 3.4, r = size * 0.42;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  roundRect(ctx, size * 0.5, -r + size * 0.55, L, r * 2, r); ctx.fill();
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, shade(color, 0.3)); g.addColorStop(0.45, color); g.addColorStop(1, shade(color, -0.22));
  ctx.fillStyle = g;
  roundRect(ctx, 0, -r, L, r * 2, r); ctx.fill();
  // worn tip
  ctx.fillStyle = shade(color, -0.08);
  ctx.beginPath(); ctx.ellipse(r * 0.4, 0, r * 0.55, r * 0.95, 0, 0, TAU); ctx.fill();
  // paper sleeve
  ctx.fillStyle = '#d84f45';
  roundRect(ctx, L * 0.55, -r * 1.06, L * 0.42, r * 2.12, r * 0.5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(L * 0.58, -r * 0.8, L * 0.36, r * 0.25);
  ctx.restore();
}

const textCache = new Map();
/** Cached grainy chalk text image. */
function chalkTextImg(text, px, color, dpr, fam, weight) {
  const key = `${text}|${px | 0}|${color}|${dpr}|${fam}|${weight}`;
  let e = textCache.get(key);
  if (e) { textCache.delete(key); textCache.set(key, e); return e; }
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const f = `${weight} ${Math.round(px)}px ${fam}`;
  g.font = f;
  const tw = g.measureText(text).width, pad = px * 0.25;
  const W = tw + pad * 2, H = px * 1.45;
  c.width = Math.max(1, Math.ceil(W * dpr)); c.height = Math.max(1, Math.ceil(H * dpr));
  g.scale(dpr, dpr);
  g.font = f; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.fillStyle = color; g.strokeStyle = color;
  const r = rng(px | 0);
  g.globalAlpha = 0.92; g.fillText(text, pad, H / 2);
  g.lineWidth = px * 0.035; g.globalAlpha = 0.4;
  for (let i = 0; i < 3; i++) g.strokeText(text, pad + (r() - 0.5) * px * 0.04, H / 2 + (r() - 0.5) * px * 0.04);
  g.globalCompositeOperation = 'destination-out';
  g.globalAlpha = 0.6;
  g.setTransform(1, 0, 0, 1, 0, 0);
  const pat = g.createPattern(grain(), 'repeat');
  g.fillStyle = pat;
  g.fillRect(0, 0, c.width, c.height);
  e = { c, w: W, h: H, pad, tw };
  textCache.set(key, e);
  if (textCache.size > 80) textCache.delete(textCache.keys().next().value);
  return e;
}
/**
 * Chalk text centred at (x, y), revealed left to right up to prog.
 * Returns { tip: [x, y], w } (tip = current writing position).
 */
export function chalkText(ctx, text, x, y, px, o = {}) {
  const { color = '#f4f1e8', prog = 1, dpr = 1, fam = CHALK_FONT, weight = 700, alpha = 1, glowColor = null } = o;
  const e = chalkTextImg(text, px, color, dpr, fam, weight);
  const left = x - e.w / 2, top = y - e.h / 2;
  const revealX = left + e.pad + e.tw * clamp(prog);
  if (prog > 0 && alpha > 0) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.rect(left - 2, top - px, prog >= 1 ? e.w + 4 : revealX - left + px * 0.08, e.h + px * 2); ctx.clip();
    if (glowColor) { ctx.shadowColor = glowColor; ctx.shadowBlur = px * 0.35; }
    ctx.drawImage(e.c, left, top, e.w, e.h);
    ctx.restore();
  }
  const wob = Math.sin(prog * e.tw / px * 9) * px * 0.22;
  return { tip: [revealX, y + px * 0.12 + wob], w: e.w };
}

// ------------------------------------------------------------------ blackboard

const board = { key: '', c: null };
/** The classroom blackboard (cached). */
export function blackboard(ctx, w, h, dpr) {
  const key = `${w}x${h}@${dpr}`;
  if (board.key !== key) {
    const c = board.c || document.createElement('canvas');
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const U = Math.min(w, h), r = rng(42);
    let gr = g.createRadialGradient(w * 0.5, h * 0.4, U * 0.05, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    gr.addColorStop(0, '#3a6150'); gr.addColorStop(0.5, '#284738'); gr.addColorStop(1, '#13241c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // eraser smudges and sweeps
    for (let i = 0; i < 34; i++) {
      g.save(); g.translate(r() * w, r() * h); g.rotate((r() - 0.5) * 0.7);
      g.fillStyle = `rgba(225,240,230,${0.012 + r() * 0.03})`;
      g.beginPath(); g.ellipse(0, 0, U * (0.12 + r() * 0.4), U * (0.03 + r() * 0.07), 0, 0, TAU); g.fill();
      g.restore();
    }
    g.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      g.strokeStyle = `rgba(230,240,232,${0.02 + r() * 0.025})`;
      g.lineWidth = U * (0.04 + r() * 0.05);
      g.beginPath(); g.arc(r() * w, r() * h + U * 0.3, U * (0.3 + r() * 0.4), Math.PI * (1.15 + r() * 0.2), Math.PI * (1.6 + r() * 0.3)); g.stroke();
    }
    // ghosts of old lessons
    g.save();
    g.globalAlpha = 0.075; g.strokeStyle = '#eef'; g.fillStyle = '#eef'; g.lineWidth = Math.max(1.5, U * 0.004);
    const gx = w * 0.12, gy = h * 0.16, gs = U * 0.16;
    for (let k = 1; k < 3; k++) {
      g.beginPath(); g.moveTo(gx + gs * k / 3, gy); g.lineTo(gx + gs * k / 3, gy + gs); g.stroke();
      g.beginPath(); g.moveTo(gx, gy + gs * k / 3); g.lineTo(gx + gs, gy + gs * k / 3); g.stroke();
    }
    g.font = `600 ${Math.round(U * 0.045)}px ${CHALK_FONT}`;
    g.fillText('x + o = ?', w * 0.7, h * 0.2);
    g.fillText('3 → ✓', w * 0.78, h * 0.75);
    g.fillText('a² + b²', w * 0.08, h * 0.8);
    g.beginPath(); g.arc(w * 0.86, h * 0.42, U * 0.05, 0, TAU); g.stroke();
    g.restore();
    // grain
    for (let i = 0; i < (w * h) / 700; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      g.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5);
    }
    // vignette
    gr = g.createRadialGradient(w / 2, h / 2, U * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.6);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.5)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // wooden frame
    const fw = Math.max(10, U * 0.03);
    const wood = (x, y, ww, hh, vert) => {
      const wg = vert ? g.createLinearGradient(x, 0, x + ww, 0) : g.createLinearGradient(0, y, 0, y + hh);
      wg.addColorStop(0, '#a8703f'); wg.addColorStop(0.35, '#8a5a30'); wg.addColorStop(0.8, '#5e3a1c'); wg.addColorStop(1, '#3d2410');
      g.fillStyle = wg; g.fillRect(x, y, ww, hh);
      g.strokeStyle = 'rgba(40,20,5,0.35)'; g.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        if (vert) { const xx = x + ww * (0.15 + r() * 0.7); g.moveTo(xx, y); g.bezierCurveTo(xx + 2, y + hh * 0.3, xx - 2, y + hh * 0.6, xx + 1, y + hh); } else { const yy = y + hh * (0.15 + r() * 0.7); g.moveTo(x, yy); g.bezierCurveTo(x + ww * 0.3, yy + 2, x + ww * 0.6, yy - 2, x + ww, yy + 1); }
        g.stroke();
      }
    };
    wood(0, 0, w, fw, false); wood(0, 0, fw, h, true); wood(w - fw, 0, fw, h, true);
    const tray = fw * 1.5;
    wood(0, h - tray, w, tray, false);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(fw, fw, w - fw * 2, Math.max(2, fw * 0.18));
    g.fillRect(fw, fw, Math.max(2, fw * 0.18), h - fw - tray);
    g.fillStyle = 'rgba(255,230,190,0.25)'; g.fillRect(0, h - tray, w, 2);
    // chalk pieces and eraser on the tray
    const pieces = [['#f6f3ea', 0.2], ['#ffb3b3', 0.26], ['#b3e5ff', 0.3], ['#fff3a8', 0.7]];
    for (const [col, fx] of pieces) {
      const px = w * fx, py = h - tray + tray * 0.28, L = U * 0.05;
      g.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(g, px + 2, py + 3, L, tray * 0.3, tray * 0.15); g.fill();
      g.fillStyle = col; roundRect(g, px, py, L, tray * 0.3, tray * 0.15); g.fill();
    }
    const ex = w * 0.8, ey = h - tray + tray * 0.12, ew = U * 0.13, eh = tray * 0.55;
    g.fillStyle = '#6b4a2f'; roundRect(g, ex, ey, ew, eh * 0.55, eh * 0.15); g.fill();
    g.fillStyle = '#3c3f46'; roundRect(g, ex, ey + eh * 0.5, ew, eh * 0.45, eh * 0.1); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(ex, ey + eh * 0.85, ew, eh * 0.1);
    board.c = c; board.key = key;
  }
  ctx.drawImage(board.c, 0, 0, w, h);
}

// ------------------------------------------------------------------ chalk characters

/**
 * A living chalk X or O. (cx, cy) = body centre, s = body size.
 * o: reveal 0..1 (stroke draw-on), alive 0..1 (face, limbs), look -1..1, blink 0..1, wave 0..1,
 *    arms 0..1 (raise), legs 0..1 (stride phase), squash, alpha, seed, smile, dpr.
 */
export function chalkie(ctx, kind, cx, cy, s, t, o = {}) {
  const { reveal = 1, alive = 0, look = 0, blink = 0, wave = 0, arms = 0, stride = 0, squash = 0, alpha = 1, seed = 3, smile = 1 } = o;
  const col = o.color || (kind === 'x' ? '#ffb4a8' : '#a9e2ff');
  const lw = Math.max(2, s * 0.11);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1 + squash * 0.18, 1 - squash * 0.18);
  const a = smooth(alive);
  if (kind === 'x') {
    const L = s * 0.707;
    // four half-strokes from the centre: angles (from +x axis, y down)
    const rest = [-3 * Math.PI / 4, Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4]; // NW, SE, NE, SW
    const armL = lerp(-3 * Math.PI / 4, -Math.PI * (0.82 + 0.12 * arms), a);
    const armR = lerp(-Math.PI / 4, -Math.PI * (0.18 - 0.12 * arms) - wave * (0.35 + 0.35 * Math.sin(t * 14)), a);
    const legR = lerp(Math.PI / 4, Math.PI * (0.38 + 0.05 * Math.sin(stride * TAU)), a);
    const legL = lerp(3 * Math.PI / 4, Math.PI * (0.62 + 0.05 * Math.sin(stride * TAU)), a);
    const end = (ang, len) => [Math.cos(ang) * len, Math.sin(ang) * len];
    const nw = end(armL, L), se = end(legR, L * lerp(1, 0.92, a)), ne = end(armR, L), sw = end(legL, L * lerp(1, 0.92, a));
    const p1 = clamp(reveal * 2), p2 = clamp(reveal * 2 - 1);
    // first diagonal NW -> SE, second NE -> SW (as if drawn by hand)
    if (a < 0.05) {
      chalkLine(ctx, [nw, [0, 0], se], p1, lw, col, seed, alpha);
      chalkLine(ctx, [ne, [0, 0], sw], p2, lw, col, seed + 1, alpha);
    } else {
      chalkLine(ctx, [[0, 0], nw], 1, lw, col, seed, alpha);
      chalkLine(ctx, [[0, 0], se], 1, lw, col, seed + 2, alpha);
      chalkLine(ctx, [[0, 0], ne], 1, lw, col, seed + 1, alpha);
      chalkLine(ctx, [[0, 0], sw], 1, lw, col, seed + 3, alpha);
      // feet + hands
      ctx.globalAlpha = alpha * a;
      chalkLine(ctx, [se, [se[0] + s * 0.16, se[1]]], 1, lw * 0.9, col, seed + 5, alpha * a);
      chalkLine(ctx, [sw, [sw[0] - s * 0.16, sw[1]]], 1, lw * 0.9, col, seed + 6, alpha * a);
      ctx.fillStyle = col;
      for (const [hx, hy] of [nw, ne]) { ctx.beginPath(); ctx.arc(hx, hy, lw * 0.95, 0, TAU); ctx.fill(); }
      // head node at the crossing
      const hr = s * 0.24 * a;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = mix(BOARD_INK, col, 0.18);
      ctx.beginPath(); ctx.arc(0, -s * 0.02, hr, 0, TAU); ctx.fill();
      chalkLine(ctx, arcPts(0, -s * 0.02, hr, hr, -Math.PI / 2, TAU * 1.02, 26), 1, lw * 0.75, col, seed + 7, alpha * a);
      face(ctx, 0, -s * 0.02, hr, a, look, blink, smile, col, alpha);
    }
  } else {
    const R = s * 0.48;
    if (a > 0.02) {
      // legs and arms behind the ring
      const legLen = s * 0.42 * a;
      const sw = Math.sin(stride * TAU) * s * 0.08;
      chalkLine(ctx, [[-R * 0.38, R * 0.9], [-R * 0.42 - sw, R * 0.9 + legLen], [-R * 0.75 - sw, R * 0.9 + legLen]], 1, lw * 0.85, col, seed + 4, alpha * a);
      chalkLine(ctx, [[R * 0.38, R * 0.9], [R * 0.42 + sw, R * 0.9 + legLen], [R * 0.75 + sw, R * 0.9 + legLen]], 1, lw * 0.85, col, seed + 5, alpha * a);
      const al = -0.25 - arms * 1.2, ar = -0.25 - arms * 1.2 - wave * (0.6 + 0.45 * Math.sin(t * 14));
      const aL = s * 0.42 * a;
      chalkLine(ctx, [[-R, 0], [-R - Math.cos(al) * aL, Math.sin(al) * aL]], 1, lw * 0.85, col, seed + 6, alpha * a);
      chalkLine(ctx, [[R, 0], [R + Math.cos(ar) * aL, Math.sin(ar) * aL]], 1, lw * 0.85, col, seed + 7, alpha * a);
      ctx.fillStyle = col; ctx.globalAlpha = alpha * a;
      ctx.beginPath(); ctx.arc(-R - Math.cos(al) * aL, Math.sin(al) * aL, lw * 0.95, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(R + Math.cos(ar) * aL, Math.sin(ar) * aL, lw * 0.95, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (a > 0.02) { // solid body so the grid lines behind do not show through the face
      ctx.save(); ctx.globalAlpha = alpha * a; ctx.fillStyle = mix(BOARD_INK, col, 0.14);
      ctx.beginPath(); ctx.ellipse(0, 0, R, R * 1.02, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    chalkLine(ctx, arcPts(0, 0, R, R * 1.02, -Math.PI * 0.6, -TAU * 1.05, 56), reveal, lw, col, seed, alpha);
    if (a > 0.02) face(ctx, 0, R * 0.02, R * 0.62, a, look, blink, smile, col, alpha);
  }
  ctx.restore();
}
function face(ctx, x, y, r, a, look, blink, smile, col, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha * clamp(a * 1.5);
  const er = r * 0.27 * easeOutBack(a), ey = y - r * 0.2;
  for (const sx of [-1, 1]) {
    const ex = x + sx * r * 0.36;
    ctx.fillStyle = '#f7f5ee';
    ctx.beginPath(); ctx.ellipse(ex, ey, er, er * 1.2 * (1 - blink * 0.9), 0, 0, TAU); ctx.fill();
    if (blink < 0.7) {
      ctx.fillStyle = BOARD_INK;
      ctx.beginPath(); ctx.arc(ex + look * er * 0.4, ey + er * 0.15, er * 0.55, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(ex + look * er * 0.4 - er * 0.18, ey - er * 0.08, er * 0.18, 0, TAU); ctx.fill();
    }
  }
  // cheeks + smile
  ctx.fillStyle = 'rgba(255,140,150,0.35)';
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + sx * r * 0.62, y + r * 0.22, r * 0.16, r * 0.1, 0, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, r * 0.12); ctx.lineCap = 'round';
  ctx.beginPath();
  if (smile > 1.2) { // open grin
    ctx.fillStyle = '#7a2030';
    ctx.moveTo(x - r * 0.32, y + r * 0.22); ctx.quadraticCurveTo(x, y + r * 0.8, x + r * 0.32, y + r * 0.22); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.arc(x, y + r * 0.1, r * 0.32, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ particles (stateless)

/**
 * Confetti. o: { t0, n, seed, mode: 'rain'|'cannons', colors }.
 */
export function confetti(ctx, w, h, t, o) {
  const dt = t - o.t0;
  if (dt < 0) return;
  const U = Math.min(w, h), n = o.n || 120, seed = o.seed || 1;
  const cols = o.colors || ['#ff4f6d', '#ffd23f', '#3ec1ff', '#7cf27a', '#c27bff', '#ff9a3c', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const r1 = hash(i, seed), r2 = hash(i, seed + 1), r3 = hash(i, seed + 2), r4 = hash(i, seed + 3), r5 = hash(i, seed + 4);
    let x, y, life;
    if (o.mode === 'cannons') {
      life = dt - r1 * 0.25;
      if (life < 0) continue;
      const side = i % 2 ? 1 : -1;
      const x0 = side < 0 ? w * 0.03 : w * 0.97, y0 = h * 0.97;
      const vx = -side * U * (0.35 + r2 * 0.75), vy = -U * (1.3 + r3 * 1.1), k = 1.6, g = U * 0.55;
      const e = (1 - Math.exp(-k * life)) / k;
      x = x0 + vx * e + Math.sin(life * (2 + r4 * 3) + r1 * 6) * U * 0.02 * clamp(life - 0.6);
      y = y0 + vy * e + (g / k) * (life - e);
    } else {
      life = dt - r1 * (o.spread ?? 2.5);
      if (life < 0) continue;
      const fall = U * (0.12 + r2 * 0.12);
      x = r3 * w * 1.1 - w * 0.05 + Math.sin(life * (1.6 + r4 * 2.4) + r1 * 9) * U * 0.035;
      y = -U * 0.04 + fall * life;
    }
    if (y > h + 20 || x < -30 || x > w + 30) continue;
    const sz = U * (0.007 + r5 * 0.008);
    const flip = Math.cos(life * (4 + r3 * 8) + r2 * 6);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r1 * TAU + life * (2 + r2 * 5));
    ctx.scale(1, flip);
    const c = cols[i % cols.length];
    ctx.fillStyle = flip < 0 ? shade(c, -0.25) : c;
    if (i % 5 === 0) { ctx.beginPath(); ctx.arc(0, 0, sz * 0.8, 0, TAU); ctx.fill(); } else ctx.fillRect(-sz, -sz * 0.45, sz * 2, sz * 0.9);
    ctx.restore();
  }
}

/** Fireworks. bursts: [{ t, x, y, r, color, color2, n, seed }] (px). */
export function fireworks(ctx, w, h, t, bursts) {
  const U = Math.min(w, h);
  ctx.save();
  ctx.lineCap = 'round';
  for (const b of bursts) {
    const dt = t - b.t;
    if (dt < -0.9 || dt > 2.4) continue;
    if (dt < 0) { // rocket
      const p = (dt + 0.9) / 0.9;
      const ry = lerp(h * 1.02, b.y, easeOut(p)), rx = b.x + Math.sin(p * 9 + b.x) * U * 0.004;
      const tg = ctx.createLinearGradient(rx, ry + U * 0.1, rx, ry);
      tg.addColorStop(0, rgba(b.color, 0)); tg.addColorStop(1, rgba('#fff4d0', 0.9));
      ctx.strokeStyle = tg; ctx.lineWidth = Math.max(1.5, U * 0.004);
      ctx.beginPath(); ctx.moveTo(rx, ry + U * 0.1); ctx.lineTo(rx, ry); ctx.stroke();
      glow(ctx, rx, ry, U * 0.02, '#fff0c0', 0.9);
      continue;
    }
    ctx.globalCompositeOperation = 'lighter';
    if (dt < 0.35) glow(ctx, b.x, b.y, b.r * 1.1, b.color, 0.55 * (1 - dt / 0.35));
    const n = b.n || 64, fade = Math.pow(clamp(1 - dt / 2.4), 1.4);
    const k = 2.6, pos = (tt) => (1 - Math.exp(-k * tt)) / (1 - Math.exp(-k * 2.4));
    if (dt < 1.6) glow(ctx, b.x, b.y + U * 0.02 * dt, b.r * 1.2, b.color, 0.16 * (1 - dt / 1.6));
    ctx.lineWidth = Math.max(1.6, U * 0.0065);
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU + hash(i, b.seed || 1) * 0.15;
      const sp = b.r * (0.72 + 0.28 * hash(i, (b.seed || 1) + 5));
      const d1 = sp * pos(dt), d0 = sp * pos(Math.max(0, dt - 0.22));
      const drop = U * 0.05 * dt * dt;
      const x1 = b.x + Math.cos(ang) * d1, y1 = b.y + Math.sin(ang) * d1 + drop;
      const x0 = b.x + Math.cos(ang) * d0, y0 = b.y + Math.sin(ang) * d0 + U * 0.05 * Math.max(0, dt - 0.22) ** 2;
      const tw = dt > 1.3 ? (hash(i + Math.floor(dt * 14), 9) > 0.45 ? 1 : 0.25) : 1;
      ctx.globalAlpha = fade * tw;
      ctx.strokeStyle = i % 2 ? b.color : (b.color2 || b.color);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      if (dt < 1.0) { ctx.fillStyle = '#fff'; const q = Math.max(2, U * 0.004); ctx.fillRect(x1 - q / 2, y1 - q / 2, q, q); }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

/** Four-point twinkle star. */
export function sparkle(ctx, x, y, r, a, color = '#fff6c8') {
  if (a <= 0 || r <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(a);
  glow(ctx, x, y, r * 1.6, color, 0.5);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r * 0.95, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r * 0.95, y); ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.restore();
}
/** Field of twinkling sparkles in a rect. */
export function sparkles(ctx, t, o) {
  const { x = 0, y = 0, w = 100, h = 100, n = 20, seed = 1, size = 8, color, rise = 0, alpha = 1 } = o;
  for (let i = 0; i < n; i++) {
    const per = 1.4 + hash(i, seed) * 1.6, ph = (t / per + hash(i, seed + 1)) % 1;
    const px = x + hash(i, seed + 2) * w, py = y + ((hash(i, seed + 3) * h - rise * ph * h) % h + h) % h;
    sparkle(ctx, px, py, size * (0.5 + hash(i, seed + 4)) * Math.sin(ph * Math.PI), alpha * Math.sin(ph * Math.PI), color);
  }
}

/** Expanding dust ring / puff at the floor. */
export function dustPuff(ctx, x, y, t, t0, U, color = '#c8b89a', n = 16, seed = 3) {
  const dt = t - t0;
  if (dt < 0 || dt > 1.6) return;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const sp = U * (0.12 + hash(i, seed) * 0.3);
    const e = 1 - Math.exp(-2.5 * dt);
    const px = x + side * sp * e * (0.6 + hash(i, seed + 1)), py = y - U * 0.02 - hash(i, seed + 2) * U * 0.08 * e;
    const r = U * (0.03 + hash(i, seed + 3) * 0.05) * (0.5 + e);
    ctx.globalAlpha = 0.45 * (1 - dt / 1.6);
    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, rgba(color, 0.9)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
  ctx.restore();
}

const puffCache = new Map();
function puff(color) {
  let c = puffCache.get(color);
  if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = rng(color.length * 17);
  for (let i = 0; i < 7; i++) {
    const x = 40 + r() * 48, y = 44 + r() * 40, rr = 22 + r() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, rgba(color, 0.35)); gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  puffCache.set(color, c);
  return c;
}
/** Drifting fog / smoke / steam band. o: { y, color, alpha, n, seed, speed, size, rise } */
export function fog(ctx, w, h, t, o) {
  const U = Math.min(w, h), n = o.n || 14, seed = o.seed || 1, img = puff(o.color || '#d8dcf0');
  ctx.save();
  for (let i = 0; i < n; i++) {
    const sz = U * (o.size || 0.5) * (0.6 + hash(i, seed) * 0.8);
    const span = w + sz * 2;
    const sp = (o.speed ?? 0.03) * U * (0.5 + hash(i, seed + 1));
    const x = ((hash(i, seed + 2) * span + t * sp) % span + span) % span - sz;
    const rise = o.rise ? ((t * o.rise * U * (0.5 + hash(i, seed + 4)) + hash(i, seed + 5) * h * 0.5) % (h * 0.6)) : 0;
    const y = o.y + (hash(i, seed + 3) - 0.5) * U * (o.spreadY ?? 0.12) - rise;
    ctx.globalAlpha = (o.alpha ?? 0.5) * (o.rise ? 1 - rise / (h * 0.6) : 1);
    ctx.drawImage(img, x - sz / 2, y - sz / 2, sz, sz * 0.7);
  }
  ctx.restore();
}

/** Bolt geometry. */
function boltPts(x, y0, y1, U, seed) {
  const r = rng(seed), pts = [[x, y0]], n = 12;
  let cx = x;
  for (let i = 1; i <= n; i++) { cx += (r() - 0.5) * U * 0.09; pts.push([cx, lerp(y0, y1, i / n)]); }
  return pts;
}
/**
 * Lightning strikes [{ t, x (px), seed }]. Returns the current flash intensity 0..1.
 * With reduced motion no bright flashes are drawn (only a soft glow).
 */
export function lightning(ctx, w, h, t, strikes, o = {}) {
  const U = Math.min(w, h);
  let flash = 0;
  for (const s of strikes) {
    const dt = t - s.t;
    if (dt < 0 || dt > 0.7) continue;
    const I = dt < 0.06 ? 1 : dt < 0.12 ? 0.25 : dt < 0.2 ? 0.85 : Math.max(0, 1 - (dt - 0.2) / 0.5) * 0.55;
    flash = Math.max(flash, I);
    if (o.reduced) continue;
    const pts = boltPts(s.x, -10, o.ground ?? h * 0.8, U, s.seed || 5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const [lw, a, c] of [[U * 0.03, 0.18, '#8fb4ff'], [U * 0.012, 0.45, '#c8dcff'], [U * 0.004, 1, '#ffffff']]) {
      ctx.globalAlpha = a * I; ctx.strokeStyle = c; ctx.lineWidth = lw;
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      // a branch
      const b = pts[5], r = rng((s.seed || 5) + 9);
      ctx.beginPath(); ctx.moveTo(b[0], b[1]);
      let bx = b[0], by = b[1];
      for (let i = 0; i < 4; i++) { bx += (r() - 0.2) * U * 0.06; by += U * 0.05; ctx.lineTo(bx, by); }
      ctx.lineWidth = lw * 0.6; ctx.stroke();
    }
    ctx.restore();
  }
  if (flash > 0) {
    ctx.save();
    ctx.globalAlpha = o.reduced ? flash * 0.08 : flash * 0.42;
    ctx.fillStyle = '#dfe8ff';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  return o.reduced ? flash * 0.3 : flash;
}

/** Storm waves in front (noughtilus). rise 0..1 lifts the water. */
export function waves(ctx, w, h, t, rise, U) {
  const layers = [
    { y: 0.93, amp: 0.045, col: ['#16586b', '#06202b'], sp: 1.3, k: 9 },
    { y: 0.975, amp: 0.035, col: ['#1a7088', '#072a36'], sp: -1.7, k: 13 },
  ];
  ctx.save();
  layers.forEach((L, li) => {
    const base = h * L.y - rise * U * (0.1 - li * 0.03);
    const Y = (x) => base - (1 - Math.abs(Math.sin(x / U * L.k * 0.5 + t * L.sp + li))) * U * L.amp - Math.sin(x / U * 3 + t * 0.9) * U * 0.012;
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, Y(x));
    ctx.lineTo(w, h); ctx.closePath();
    const g = ctx.createLinearGradient(0, base - U * 0.05, 0, h);
    g.addColorStop(0, L.col[0]); g.addColorStop(1, L.col[1]);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(230,250,255,0.75)'; ctx.lineWidth = Math.max(2, U * 0.006);
    ctx.setLineDash([U * 0.05, U * 0.02, U * 0.015, U * 0.02]); ctx.lineDashOffset = -t * U * 0.08 * (li + 1);
    ctx.beginPath();
    for (let x = 0; x <= w + 8; x += 8) (x ? ctx.lineTo(x, Y(x)) : ctx.moveTo(x, Y(x)));
    ctx.stroke(); ctx.setLineDash([]);
    // spray from the crests
    ctx.fillStyle = 'rgba(235,250,255,0.7)';
    for (let i = 0; i < 26; i++) {
      const ph = (t * 0.9 + hash(i, li + 3)) % 1, x = hash(i, li + 7) * w;
      ctx.globalAlpha = 0.7 * (1 - ph);
      ctx.beginPath(); ctx.arc(x + ph * U * 0.03, Y(x) - Math.sin(ph * Math.PI) * U * 0.07, U * 0.004 * (1 + hash(i, 2)), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  ctx.restore();
}

/** Floor energy rings (ellipses) expanding from (x, y). */
export function rings(ctx, x, y, t, color, U, a = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const ph = (t * 0.7 + i / 4) % 1;
    ctx.globalAlpha = a * (1 - ph) * 0.8;
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.5, U * 0.006 * (1 - ph * 0.5));
    ctx.beginPath(); ctx.ellipse(x, y, U * 0.08 + ph * U * 0.5, (U * 0.08 + ph * U * 0.5) * 0.22, 0, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

/** Glowing X / O glyph. */
export function glyph(ctx, kind, x, y, s, color, a = 1, rot = 0) {
  if (a <= 0) return;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.globalAlpha = a;
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [lw, al] of [[s * 0.4, 0.15], [s * 0.18, 0.5], [s * 0.07, 1]]) {
    ctx.strokeStyle = al === 1 ? '#ffffff' : color; ctx.globalAlpha = a * al; ctx.lineWidth = lw;
    ctx.beginPath();
    if (kind === 'x') { ctx.moveTo(-s / 2, -s / 2); ctx.lineTo(s / 2, s / 2); ctx.moveTo(s / 2, -s / 2); ctx.lineTo(-s / 2, s / 2); } else ctx.arc(0, 0, s / 2, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/** Dark sky with stars (credits background, not cached: cheap). */
export function starSky(ctx, w, h, t, seed = 5, calm = 1) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#070818'); g.addColorStop(0.6, '#141238'); g.addColorStop(1, '#2a1740');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const U = Math.min(w, h);
  glow(ctx, w * 0.75, h * 0.3, U * 0.6, '#5a3b9a', 0.25 * calm);
  glow(ctx, w * 0.2, h * 0.7, U * 0.5, '#1d5a8a', 0.22 * calm);
  const n = Math.round((w * h) / 4000);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < n; i++) {
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (0.8 + hash(i, seed) * 2) + i));
    ctx.globalAlpha = tw * (0.3 + hash(i, seed + 1) * 0.7);
    const s = hash(i, seed + 2) < 0.92 ? 1.2 : 2.4;
    ctx.fillRect(hash(i, seed + 3) * w, hash(i, seed + 4) * h, s, s);
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ cards & UI over the film

export const barSize = (w, h) => Math.round(h * (w > h ? 0.105 : 0.085));

/** Cinematic letterbox bars, amount 0..1. */
export function letterbox(ctx, w, h, a) {
  if (a <= 0) return;
  const b = barSize(w, h) * easeInOut(a);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, b); ctx.fillRect(0, h - b, w, b);
}

/** Subtitle text at the bottom (in the letterbox bar). */
export function subtitle(ctx, w, h, text, a) {
  if (!text || a <= 0) return;
  const U = Math.min(w, h);
  const px = clamp(U * 0.033, 14, 66);
  ctx.save();
  ctx.font = font(px, 600);
  const lines = wrap(ctx, text, Math.min(w * 0.88, px * 34));
  const lh = px * 1.28, bar = barSize(w, h);
  const total = lines.length * lh;
  let y = h - bar / 2 - total / 2 + lh / 2;
  if (total > bar * 0.92) y = h - total - px * 0.35 + lh / 2;
  ctx.globalAlpha = a;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (total > bar * 0.92) {
    const mw = Math.max(...lines.map((l) => ctx.measureText(l).width));
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, w / 2 - mw / 2 - px * 0.6, y - lh / 2 - px * 0.25, mw + px * 1.2, total + px * 0.5, px * 0.4); ctx.fill();
  }
  ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = px * 0.35; ctx.shadowOffsetY = px * 0.06;
  ctx.fillStyle = '#fff6e2';
  lines.forEach((l, i) => ctx.fillText(l, w / 2, y + i * lh));
  ctx.restore();
}

/**
 * Speech bubble pointing at (ax, ay). o: { color, elapsed (s since shown), out (0..1 hide), side (+1 bubble to the right) }
 */
export function bubble(ctx, w, h, text, ax, ay, o) {
  const U = Math.min(w, h);
  const px = clamp(U * 0.036, 15, 74);
  const el = o.elapsed;
  if (el < 0 || text == null) return;
  const pop = easeOutBack(clamp(el / 0.3)) * (1 - easeIn(o.out || 0));
  if (pop <= 0.01) return;
  ctx.save();
  ctx.font = font(px, 700);
  const lines = wrap(ctx, text, Math.min(w * 0.72, px * 15));
  const lh = px * 1.22, pad = px * 0.65;
  const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + pad * 2, bh = lines.length * lh + pad * 1.6;
  const side = o.side || 1, m = U * 0.03;
  let bx = side > 0 ? ax + U * 0.03 : ax - U * 0.03 - bw;
  let by = ay - bh - U * 0.07;
  bx = clamp(bx, m, w - bw - m); by = clamp(by, barSize(w, h) + m, h - bh - m);
  const ox = clamp(ax, bx + bw * 0.15, bx + bw * 0.85), oy = by + bh;
  ctx.translate(ox, oy); ctx.scale(pop, pop); ctx.translate(-ox, -oy);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, bx + px * 0.15, by + px * 0.25, bw, bh, px * 0.7); ctx.fill();
  // body with tail
  ctx.beginPath();
  roundRect(ctx, bx, by, bw, bh, px * 0.7);
  ctx.moveTo(ox - px * 0.5, oy - 1); ctx.lineTo(ax, ay); ctx.lineTo(ox + px * 0.35, oy - 1);
  const g = ctx.createLinearGradient(0, by, 0, by + bh);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#f3ead8');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(2, px * 0.12); ctx.strokeStyle = o.color || '#333'; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, bx + px * 0.1, by + px * 0.1, bw - px * 0.2, bh * 0.3, px * 0.5); ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1;
  // typewriter text
  // words pop in one by one (a typewriter that never shows half words)
  const wt = Math.max(0, el - 0.15) * 4.5;
  let wi = 0;
  ctx.fillStyle = '#2a1d24'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  lines.forEach((l, i) => {
    let x = bx + pad;
    for (const word of l.split(' ')) {
      const a = clamp(wt - wi++);
      if (a > 0) { ctx.globalAlpha = a; ctx.fillText(word, x, by + pad * 0.8 + lh * (i + 0.5) + (1 - a) * px * 0.25); }
      x += ctx.measureText(word + ' ').width;
    }
  });
  ctx.globalAlpha = 1;
  ctx.restore();
}

/**
 * Lower-third name card. o: { name, title, color, p (0..1 in), out (0..1), portrait(ctx, cx, cy, r) }
 */
export function nameCard(ctx, w, h, o) {
  const p = clamp(o.p), out = clamp(o.out || 0);
  if (p <= 0 || out >= 1) return;
  const U = Math.min(w, h);
  const px = clamp(U * 0.058, 22, 130), tp = Math.max(13, px * 0.46);
  ctx.save();
  ctx.font = font(px, 800);
  const nw = ctx.measureText(o.name).width;
  ctx.font = font(tp, 600);
  const tw = ctx.measureText(o.title).width;
  const pr = px * 0.95;
  const cw = Math.min(w * 0.94, Math.max(nw, tw) + pr * 2 + px * 1.4), ch = px * 1.95;
  const m = U * 0.035;
  const x0 = m, y0 = h - barSize(w, h) - ch - U * 0.035;
  const slide = (1 - easeOutBack(p)) * -(cw + m * 2) + easeIn(out) * -(cw + m * 2);
  ctx.translate(slide, 0);
  const sk = ch * 0.22;
  // shadow slab
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.moveTo(x0 + sk + px * 0.2, y0 + px * 0.25); ctx.lineTo(x0 + cw + px * 0.2, y0 + px * 0.25); ctx.lineTo(x0 + cw - sk + px * 0.2, y0 + ch + px * 0.25); ctx.lineTo(x0 + px * 0.2, y0 + ch + px * 0.25); ctx.fill();
  // main slab
  const g = ctx.createLinearGradient(x0, y0, x0 + cw, y0 + ch);
  g.addColorStop(0, shade(o.color, -0.15)); g.addColorStop(0.6, shade(o.color, -0.45)); g.addColorStop(1, shade(o.color, -0.7));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x0 + sk, y0); ctx.lineTo(x0 + cw, y0); ctx.lineTo(x0 + cw - sk, y0 + ch); ctx.lineTo(x0, y0 + ch); ctx.closePath(); ctx.fill();
  // gloss + accent stripes
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.moveTo(x0 + sk, y0); ctx.lineTo(x0 + cw, y0); ctx.lineTo(x0 + cw - sk * 0.45, y0 + ch * 0.45); ctx.lineTo(x0 + sk * 0.55, y0 + ch * 0.45); ctx.fill();
  ctx.fillStyle = '#fff2c4';
  ctx.beginPath(); ctx.moveTo(x0 + cw + px * 0.25, y0); ctx.lineTo(x0 + cw + px * 0.55, y0); ctx.lineTo(x0 + cw + px * 0.55 - sk, y0 + ch); ctx.lineTo(x0 + cw + px * 0.25 - sk, y0 + ch); ctx.fill();
  // portrait
  const pcx = x0 + pr * 0.95 + px * 0.2, pcy = y0 + ch / 2;
  if (o.portrait) {
    ctx.save();
    ctx.beginPath(); ctx.arc(pcx, pcy, pr * 1.06, 0, TAU); ctx.fillStyle = '#fff6e0'; ctx.fill();
    o.portrait(ctx, pcx, pcy, pr * 0.94);
    ctx.restore();
  }
  // text with a staggered reveal
  const tx = pcx + pr + px * 0.45;
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = px * 0.15; ctx.shadowOffsetY = px * 0.05;
  ctx.font = font(px, 800); ctx.fillStyle = '#ffffff';
  ctx.fillText(o.name, tx, y0 + ch * 0.55);
  ctx.globalAlpha = clamp((p - 0.35) / 0.4);
  ctx.font = font(tp, 600); ctx.fillStyle = '#ffe9b8';
  ctx.fillText(o.title, tx, y0 + ch * 0.55 + tp * 1.35);
  ctx.restore();
}

/** Big boss title card. o: { name, title, tag, color, p (s since shown), out 0..1, reduced } */
export function bossCard(ctx, w, h, o) {
  const el = o.p;
  if (el < 0) return;
  const U = Math.min(w, h), out = clamp(o.out || 0);
  const px = clamp(U * 0.1, 30, 230), tp = Math.max(14, px * 0.3), gp = Math.max(12, px * 0.22);
  ctx.save();
  ctx.globalAlpha = 1 - out;
  const cy = h - barSize(w, h) - px * 1.55;
  // band
  const band = easeOut(clamp(el / 0.35));
  const bg = ctx.createLinearGradient(0, 0, w, 0);
  bg.addColorStop(0, rgba('#000000', 0)); bg.addColorStop(0.2, rgba(shade(o.color, -0.75), 0.85)); bg.addColorStop(0.8, rgba(shade(o.color, -0.75), 0.85)); bg.addColorStop(1, rgba('#000000', 0));
  ctx.fillStyle = bg;
  const bh = px * 2.05 * band;
  ctx.fillRect(0, cy - bh / 2 + px * 0.1, w, bh);
  ctx.fillStyle = rgba(o.color, 0.9);
  ctx.fillRect(w * 0.5 - w * 0.4 * band, cy - bh / 2 + px * 0.1, w * 0.8 * band, Math.max(2, px * 0.03));
  ctx.fillRect(w * 0.5 - w * 0.4 * band, cy + bh / 2 + px * 0.1, w * 0.8 * band, Math.max(2, px * 0.03));
  // tag ribbon
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ta = clamp((el - 0.1) / 0.3);
  ctx.globalAlpha = (1 - out) * ta;
  ctx.font = font(gp, 800);
  const label = o.tag.toUpperCase().split('').join('\u200a');
  const lw = ctx.measureText(label).width + gp * 1.6;
  ctx.fillStyle = '#c8102e';
  roundRect(ctx, w / 2 - lw / 2, cy - px * 0.98 - gp * 0.7, lw, gp * 1.4, gp * 0.3); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(label, w / 2, cy - px * 0.98);
  // the name slams in
  const s = el < 0.3 ? lerp(2.4, 1, easeIn(el / 0.3)) : 1 + Math.sin(Math.min(1, (el - 0.3) / 0.25) * Math.PI) * 0.05;
  const shake = !o.reduced && el > 0.3 && el < 0.6 ? (Math.sin(el * 90) * px * 0.04) : 0;
  ctx.globalAlpha = (1 - out) * clamp(el / 0.2);
  ctx.save();
  ctx.translate(w / 2 + shake, cy + px * 0.05);
  ctx.scale(s, s);
  ctx.font = font(Math.min(px, (w * 0.9) / Math.max(4, o.name.length * 0.62)), 900);
  ctx.lineJoin = 'round';
  ctx.lineWidth = px * 0.16; ctx.strokeStyle = '#140a10'; ctx.strokeText(o.name, 0, 0);
  const ng = ctx.createLinearGradient(0, -px * 0.5, 0, px * 0.5);
  ng.addColorStop(0, '#fff7cf'); ng.addColorStop(0.45, '#ffd34d'); ng.addColorStop(0.55, '#ff9f1c'); ng.addColorStop(1, '#ff5e3a');
  ctx.fillStyle = ng; ctx.fillText(o.name, 0, 0);
  ctx.lineWidth = px * 0.025; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.strokeText(o.name, 0, -px * 0.02);
  ctx.restore();
  // title
  ctx.globalAlpha = (1 - out) * clamp((el - 0.45) / 0.4);
  ctx.font = font(tp, 600); ctx.fillStyle = '#f5ecff';
  ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = tp * 0.4;
  ctx.fillText(o.title, w / 2, cy + px * 0.78);
  ctx.restore();
}

/** Celebration stamp ("Boss defeated!"). o: { text, sub, p (s since shown), out, reduced, y } */
export function stampCard(ctx, w, h, o) {
  const el = o.p;
  if (el < 0) return;
  const U = Math.min(w, h), out = clamp(o.out || 0);
  const px = clamp(U * 0.105, 30, 240);
  const cy = o.y ?? h * 0.3;
  ctx.save();
  ctx.globalAlpha = 1 - out;
  // sunburst
  const ra = easeOut(clamp(el / 0.5));
  ctx.save();
  ctx.translate(w / 2, cy);
  ctx.rotate(o.reduced ? 0 : el * 0.25);
  const R = Math.max(w, h) * 0.75 * ra;
  ctx.fillStyle = o.rays === false ? 'rgba(0,0,0,0)' : 'rgba(255,214,90,0.13)';
  for (let i = 0; i < 18; i++) {
    const a0 = (i / 18) * TAU;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0, a0 + TAU / 36); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  glow(ctx, w / 2, cy, U * 0.5 * ra, '#ffe08a', o.rays === false ? 0.18 : 0.35);
  // text
  const s = easeOutBack(clamp(el / 0.45)) * (o.reduced ? 1 : 1 + Math.sin(el * 3) * 0.015);
  ctx.translate(w / 2, cy);
  ctx.rotate(-0.06);
  ctx.scale(s, s);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = font(px, 900);
  let fpx = px;
  const tw = ctx.measureText(o.text).width;
  if (tw > w * 0.9) { fpx = px * (w * 0.9) / tw; ctx.font = font(fpx, 900); }
  ctx.lineJoin = 'round';
  ctx.lineWidth = fpx * 0.2; ctx.strokeStyle = '#3a1406'; ctx.strokeText(o.text, 0, fpx * 0.06);
  ctx.lineWidth = fpx * 0.12; ctx.strokeStyle = '#fff'; ctx.strokeText(o.text, 0, 0);
  const g = ctx.createLinearGradient(0, -fpx * 0.5, 0, fpx * 0.5);
  g.addColorStop(0, '#fff7c2'); g.addColorStop(0.5, '#ffc928'); g.addColorStop(1, '#ff7b1c');
  ctx.fillStyle = g; ctx.fillText(o.text, 0, 0);
  if (o.sub) {
    const sp = Math.max(14, fpx * 0.32);
    ctx.globalAlpha = (1 - out) * clamp((el - 0.4) / 0.4);
    ctx.font = font(sp, 700);
    ctx.lineWidth = sp * 0.25; ctx.strokeStyle = 'rgba(20,8,20,0.85)';
    ctx.strokeText(o.sub, 0, fpx * 0.95);
    ctx.fillStyle = '#ffffff'; ctx.fillText(o.sub, 0, fpx * 0.95);
  }
  ctx.restore();
}

/** "Skip ›" hint in the top-right corner. */
export function skipHint(ctx, w, h, text, a) {
  if (a <= 0) return;
  const U = Math.min(w, h), px = clamp(U * 0.022, 12, 44);
  ctx.save();
  ctx.font = font(px, 600);
  const tw = ctx.measureText(text).width;
  const bw = tw + px * 1.3, bh = px * 1.8, m = Math.max(8, U * 0.02);
  const x = w - bw - m, y = Math.max(m, (barSize(w, h) - bh) / 2);
  ctx.globalAlpha = a * 0.75;
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
  roundRect(ctx, x, y, bw, bh, bh / 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  ctx.fillText(text, x + bw / 2, y + bh / 2 + 1);
  ctx.restore();
}

export { noise1, mix, shade, rgba, glow, roundRect, clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeOutBack, TAU };
