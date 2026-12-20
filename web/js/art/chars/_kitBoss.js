// Shared helpers for the boss characters (golem, noughtilus, baron, xoxo).
// Pure drawing / maths helpers on top of art/kit.js; nothing here keeps state.
import { TAU, clamp, lerp, smooth, rng, rgba, shade } from '../kit.js';

/** Localised string helper. */
export const L = (en, sv) => ({ en, sv });

/**
 * Pose system: every boss defines POSES = { idle: {...numbers, face strings}, think: {...}, ... }.
 * Numeric fields are blended from the previous mood to the current mood over `ramp` seconds
 * (smoothstep); non-numeric fields (mouth shapes etc.) switch at the half-way point.
 */
export function blendPose(s, poses, ramp = 0.32) {
  const base = poses.idle;
  const a = poses[s.prevMood] || base, b = poses[s.mood] || base;
  const k = smooth(s.moodT / ramp);
  const out = {};
  for (const key in base) {
    const va = key in a ? a[key] : base[key], vb = key in b ? b[key] : base[key];
    out[key] = typeof vb === 'number' ? lerp(va, vb, k) : (k > 0.5 ? vb : va);
  }
  out.k = k;
  return out;
}

/** Progress of action `name` (0..1) or -1 when another / no action is running. */
export const actT = (s, name) => (s.action === name ? clamp(s.actionT) : -1);

/** Window helper: maps t in [a,b] to 0..1 (clamped). */
export const win = (t, a, b) => clamp((t - a) / (b - a));

/** Hit reaction: shake offset + flash strength. */
export function hitFx(s) {
  const t = actT(s, 'hit');
  if (t < 0) return { k: 0, dx: 0, dy: 0, rot: 0, flash: 0 };
  const k = Math.sin(t * Math.PI) * (1 - t * 0.4);
  return {
    k,
    dx: Math.sin(t * 46) * 14 * (1 - t) - k * 18,
    dy: -Math.abs(Math.sin(t * 30)) * 4 * (1 - t),
    rot: -k * 0.08,
    flash: clamp(1 - t * 3.2),
  };
}

/** Rounded polygon path (chiselled stone blocks, shields...). */
export function roundPoly(ctx, pts, r = 6) {
  const n = pts.length;
  ctx.beginPath();
  const m0 = [(pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2];
  ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    ctx.arcTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, r);
  }
  ctx.closePath();
}

/** Stroke current path. */
export function ink(ctx, color, lw) {
  ctx.lineWidth = lw; ctx.strokeStyle = color; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
}

/** Append an X glyph to the current path. */
export function pathX(ctx, x, y, r) {
  ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
  ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r);
}
/** Append an O glyph to the current path. */
export function pathO(ctx, x, y, r) {
  ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
}

/** Append a jagged, branching crack (deterministic by seed) to the current path. */
export function pathCrack(ctx, seed, x, y, ang, len, gens = 2) {
  const R = rng(seed);
  const walk = (x0, y0, a, l, g) => {
    const steps = 4;
    ctx.moveTo(x0, y0);
    let px = x0, py = y0;
    for (let i = 0; i < steps; i++) {
      a += (R() - 0.5) * 0.9;
      px += Math.cos(a) * l / steps; py += Math.sin(a) * l / steps;
      ctx.lineTo(px, py);
      if (g > 0 && R() < 0.45) { walk(px, py, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.6), l * 0.5, g - 1); ctx.moveTo(px, py); }
    }
  };
  walk(x, y, ang, len, gens);
}

/** Radial impact flash with rays (k 0..1 strength). */
export function impactFlash(ctx, x, y, r, k, color = '#ffffff', rays = 10, seed = 3) {
  if (k <= 0.01) return;
  const R = rng(seed);
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba('#ffffff', 0.95 * k));
  g.addColorStop(0.25, rgba(color, 0.7 * k));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < rays * 2; i++) {
    const a = (i / (rays * 2)) * TAU + seed;
    const rr = i % 2 ? r * 0.28 : r * (0.7 + R() * 0.3);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Soft round puff (smoke, dust, ink): radial gradient disc. */
export function puff(ctx, x, y, r, color, a = 0.5) {
  if (r <= 0 || a <= 0.005) return;
  const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, rgba(shade(color, 0.25), a));
  g.addColorStop(0.6, rgba(color, a * 0.75));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

/** Four-point twinkle star. */
export function twinkle(ctx, x, y, r, color = '#ffffff', a = 1) {
  if (a <= 0.01) return;
  ctx.fillStyle = rgba(color, a);
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

/** Floor shockwave ring (ellipse at y). */
export function shockRing(ctx, x, y, r, k, color = '#ffffff', lw = 8) {
  if (k <= 0 || k >= 1) return;
  ctx.save();
  ctx.globalAlpha *= (1 - k) * 0.9;
  ctx.beginPath(); ctx.ellipse(x, y, r * k, r * k * 0.22, 0, 0, TAU);
  ctx.lineWidth = lw * (1 - k) + 1; ctx.strokeStyle = color; ctx.stroke();
  ctx.restore();
}

/** Deterministic particle field: calls fn(i, R) for n particles with a stable per-particle rng. */
export function each(n, seed, fn) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) fn(i, R);
}

/** Flicker multiplier for failing glows at low hp (1 when healthy). */
export function flicker(s, seed = 0) {
  if (s.hp > 0.35) return 1;
  const amt = (0.35 - s.hp) / 0.35;
  const n = Math.sin(s.t * 23 + seed) * Math.sin(s.t * 7.3 + seed * 2) + Math.sin(s.t * 51 + seed);
  return clamp(1 - amt * 0.55 * (n > 0.6 ? 1 : n > -0.4 ? 0.3 : 0.8), 0.25, 1);
}

/** Entrance clip: everything below the floor is hidden (rise from ground / sea). */
export function clipAboveFloor(ctx, w = 1200, h = 1600) {
  ctx.beginPath(); ctx.rect(-w / 2, -h, w, h); ctx.clip();
}

/** Ribbon along a spine with width profile: pts [[x,y],...], widths [w...]; builds a closed path. */
export function ribbon(ctx, pts, widths) {
  const n = pts.length, L = [], Rr = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = widths[i] / 2;
    L.push([p[0] - dy * w, p[1] + dx * w]);
    Rr.push([p[0] + dy * w, p[1] - dx * w]);
  }
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) {
    const p = L[i - 1], q = L[i];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.lineTo(L[n - 1][0], L[n - 1][1]);
  // rounded tip
  const tip = pts[n - 1];
  ctx.quadraticCurveTo(tip[0] + (tip[0] - pts[n - 2][0]) * 0.6, tip[1] + (tip[1] - pts[n - 2][1]) * 0.6, Rr[n - 1][0], Rr[n - 1][1]);
  for (let i = n - 2; i >= 0; i--) {
    const p = Rr[i + 1], q = Rr[i];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.lineTo(Rr[0][0], Rr[0][1]);
  ctx.closePath();
  return { L, R: Rr };
}

/** Normal-side offset points along a spine (for suckers, belly plates...). side +1/-1, f fraction of width. */
export function sidePoints(pts, widths, side, f) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = widths[i] / 2 * f * side;
    out.push([p[0] - dy * w, p[1] + dx * w, Math.atan2(dy, dx)]);
  }
  return out;
}

/** Spine generator: from (x,y) with start angle a, n segments of length seg, bend(i,u) -> delta angle per segment. */
export function spine(x, y, a, n, seg, bend) {
  const pts = [[x, y]];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1 || 1);
    a += bend(i, u);
    x += Math.cos(a) * seg; y += Math.sin(a) * seg;
    pts.push([x, y]);
  }
  return pts;
}

/** Linear gradient across a direction (for rim lit tubes). */
export function lgrad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

/** Pick an item from a list deterministically by time (for flickers etc). */
export const pick = (arr, i) => arr[((i % arr.length) + arr.length) % arr.length];
