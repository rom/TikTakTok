// Shared rig + drawing helpers for the characters vinnie, rosa, pierre, pixel
// and purrkins. Pure functions; nothing here keeps state between frames.
//
// The rig is a tiny pose system: every mood is a set of joint targets (hand
// positions relative to the shoulders, lean, crouch, head tilt...). The rig
// cross-fades from the previous mood, adds a per-mood idle motion and an
// action overlay, then solves the arms and legs with two-bone IK.
import {
  TAU, clamp, lerp, smooth, easeOut, easeInOut, easeOutBack, bump,
  shade, rgba, ellipse, circle, contactShadow, brow,
} from '../kit.js';

export const INK = '#26141c';

/** Tapered capsule from a to b (widths w0 -> w1), bent by bend px. Caps bulge outward. */
export function limb(ctx, ax, ay, bx, by, w0, w1, bend = 0) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const mx = (ax + bx) / 2 + nx * bend, my = (ay + by) / 2 + ny * bend;
  const wm = (w0 + w1) / 2, an = Math.atan2(ny, nx);
  ctx.beginPath();
  ctx.moveTo(ax + nx * w0 / 2, ay + ny * w0 / 2);
  ctx.quadraticCurveTo(mx + nx * wm / 2, my + ny * wm / 2, bx + nx * w1 / 2, by + ny * w1 / 2);
  ctx.arc(bx, by, w1 / 2, an, an - Math.PI, true);
  ctx.quadraticCurveTo(mx - nx * wm / 2, my - ny * wm / 2, ax - nx * w0 / 2, ay - ny * w0 / 2);
  ctx.arc(ax, ay, w0 / 2, an - Math.PI, an - Math.PI * 2, true);
  ctx.closePath();
}

// ------------------------------------------------------------------ poses

/** Hand positions are [outward, down] relative to each shoulder (outward > 0 = away from the body). */
export const BASE_POSE = {
  lh: [14, 112], rh: [14, 112], lt: 'rest', rt: 'rest',
  lean: 0, crouch: 0, tilt: 0.03, hdx: 0, hdy: 0, shrug: 0, stance: 1,
  rootX: 0, rootY: 0, squash: 1, tuck: 0,
};

export const POSES = {
  idle: {},
  think: { rh: [-46, -24], rt: 'chin', lh: [-58, 74], lt: 'rest', tilt: -0.14, hdx: -3 },
  happy: { lh: [62, 46], rh: [62, 46], lt: 'open', rt: 'open', tilt: 0.06 },
  sad: { lh: [2, 116], rh: [2, 116], shrug: -10, hdy: 12, tilt: 0.15, lean: 0.02 },
  angry: { lh: [-6, 84], lt: 'fist', rh: [30, -50], rt: 'fist', lean: 0.04, hdy: 6, shrug: 5, tilt: -0.05, stance: 1.25 },
  taunt: { lh: [-6, 84], lt: 'fist', rh: [86, -10], rt: 'point', lean: -0.07, tilt: 0.14 },
  surprised: { lh: [26, -50], rh: [26, -50], lt: 'open', rt: 'open', shrug: 9, hdy: -8, lean: -0.03 },
  win: { lh: [60, -98], rh: [60, -98], lt: 'fist', rt: 'fist', tilt: 0 },
  lose: { lh: [12, -98], rh: [12, -98], lt: 'open', rt: 'open', crouch: 0.3, hdy: 10, tilt: -0.09, shrug: -4, stance: 1.15 },
};

export const BASE_FACE = {
  mouth: 'smile', brow: 0, btilt: 0, lid: 0.12, squint: 0, eyes: 'n', blush: 0.25,
  tears: 0, sweat: 0, vein: 0, flush: 0, pupil: 1, asym: 0, lookUp: 0, lookDown: 0, wide: 0,
};

export const FACES = {
  idle: {},
  think: { mouth: 'side', brow: 0.25, btilt: -0.1, lid: 0.32, asym: 0.7, lookUp: 1 },
  happy: { mouth: 'grin', brow: 0.6, btilt: -0.05, lid: 0, squint: 0.45, blush: 0.75 },
  sad: { mouth: 'frown', brow: 0.35, btilt: -0.42, lid: 0.45, tears: 0.5, lookDown: 1, blush: 0.1 },
  angry: { mouth: 'teeth', brow: -0.75, btilt: 0.5, lid: 0.22, vein: 1, flush: 0.65, pupil: 0.75, blush: 0 },
  taunt: { mouth: 'smirk', brow: 0.45, btilt: 0.12, lid: 0.32, eyes: 'wink', asym: 0.8, blush: 0.35 },
  surprised: { mouth: 'o', brow: 1.15, btilt: -0.12, lid: 0, pupil: 0.6, sweat: 0.9, wide: 1 },
  win: { mouth: 'grin', brow: 0.8, eyes: 'happy', blush: 0.9 },
  lose: { mouth: 'wail', brow: 0.45, btilt: -0.55, lid: 0.5, eyes: 'squeeze', tears: 1, blush: 0.2 },
};

function full(base, table, over = {}) {
  const out = {};
  for (const m of Object.keys(table)) out[m] = { ...base, ...table[m], ...(over[m] || {}) };
  return out;
}
/** Merge character overrides into the shared pose table. */
export const makePoses = (over) => full(BASE_POSE, POSES, over);
export const makeFaces = (over) => full(BASE_FACE, FACES, over);

function bv(a, b, k) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * k;
  if (Array.isArray(a) && Array.isArray(b)) return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  return k < 0.5 ? a : b;
}
export function blend(A, B, k) {
  const o = {};
  for (const key in B) o[key] = bv(A[key], B[key], k);
  return o;
}
const la = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

// ------------------------------------------------------------------ motion

function moodMotion(m, s, p, f, w, mt) {
  if (w <= 0.001) return;
  const t = s.t;
  switch (m) {
    case 'idle':
      p.lean += Math.sin(t * 1.1) * 0.014 * w;
      p.tilt += Math.sin(t * 0.7 + 1) * 0.035 * w;
      p.rootX += Math.sin(t * 1.1) * 2 * w;
      break;
    case 'think':
      p.tilt += Math.sin(t * 0.9) * 0.05 * w;
      p.rh[1] += (Math.sin(t * 6) > 0.2 ? 3 : 0) * w;
      p.rootX += Math.sin(t * 0.9) * 2 * w;
      break;
    case 'happy': {
      const b = Math.abs(Math.sin(t * 5.2));
      p.rootY += b * 12 * w;
      p.squash -= (1 - Math.min(1, b * 4)) * 0.035 * w;
      p.lh[1] -= b * 10 * w; p.rh[1] -= b * 10 * w;
      p.tilt += Math.sin(t * 2.6) * 0.07 * w;
      break;
    }
    case 'sad':
      p.lean += Math.sin(t * 0.7) * 0.016 * w;
      p.hdy += Math.sin(t * 0.7) * 2 * w;
      break;
    case 'angry':
      p.rootX += Math.sin(t * 47) * 1.4 * w;
      p.rh[1] += Math.sin(t * 13) * 9 * w;
      p.rh[0] += Math.cos(t * 13) * 3 * w;
      p.shrug += Math.abs(Math.sin(t * 3.2)) * 3 * w;
      break;
    case 'taunt':
      p.rootX += Math.sin(t * 2.4) * 4 * w;
      p.lean += Math.sin(t * 2.4) * 0.03 * w;
      p.rh[0] += Math.sin(t * 9) * 6 * w;
      p.rh[1] += Math.cos(t * 9) * 3 * w;
      break;
    case 'surprised': {
      const j = mt < 0.5 ? bump(mt / 0.5) : 0;
      p.rootY += j * 30 * w;
      p.tuck += j * 0.6 * w;
      p.rootX += Math.sin(t * 33) * 0.8 * w;
      break;
    }
    case 'win': {
      const ph = t * 4.4, b = Math.abs(Math.sin(ph));
      p.rootY += b * 26 * w;
      p.tuck += b * 0.5 * w;
      p.squash -= (1 - Math.min(1, b * 4)) * 0.05 * w;
      p.lh[1] -= b * 10 * w; p.rh[1] -= b * 10 * w;
      p.lh[0] += Math.sin(ph) * 8 * w; p.rh[0] -= Math.sin(ph) * 8 * w;
      p.tilt += Math.sin(ph * 0.5) * 0.09 * w;
      break;
    }
    case 'lose': {
      const sob = Math.max(0, Math.sin(t * 7)) * (0.5 + 0.5 * Math.sin(t * 1.3));
      p.shrug += sob * 5 * w;
      p.hdy += sob * 2 * w;
      p.lean += Math.sin(t * 0.6) * 0.025 * w;
      break;
    }
    default: break;
  }
}

function applyAction(s, p, f, fx) {
  const a = s.action ? clamp(s.actionT) : 0, t = s.t;
  switch (s.action) {
    case 'place': {
      const env = a < 0.25 ? easeOut(a / 0.25) : a > 0.75 ? 1 - smooth((a - 0.75) / 0.25) : 1;
      const sc = a * TAU * 2.2;
      p.rh = la(p.rh, [98 + Math.sin(sc) * 7, -26 + Math.cos(sc) * 6], env);
      if (env > 0.3) p.rt = 'point';
      p.lean += 0.08 * env; p.tilt += 0.07 * env;
      f.lookTo = env; f.lookX = 1; f.lookY = 0.25;
      if (env > 0.5 && f.mouth !== 'grin') f.mouth = 'tongue';
      break;
    }
    case 'hit': {
      const env = a < 0.12 ? easeOut(a / 0.12) : 1 - smooth((a - 0.12) / 0.88);
      p.rootX -= 30 * env + Math.sin(t * 60) * 3 * env;
      p.lean -= 0.2 * env; p.tilt -= 0.3 * env; p.hdx -= 6 * env;
      p.lh = la(p.lh, [52, -36], env); p.rh = la(p.rh, [64, -18], env);
      if (env > 0.3) { p.lt = 'open'; p.rt = 'open'; f.eyes = 'squeeze'; f.mouth = 'wail'; f.brow = 0.6; f.btilt = -0.4; }
      p.squash -= 0.05 * env;
      f.sweat = Math.max(f.sweat, env);
      fx.impact = a < 0.55 ? 1 - a / 0.55 : 0;
      break;
    }
    case 'cheer': {
      let y = 0, cr = 0, arms = 0;
      if (a < 0.18) { const u = a / 0.18; cr = easeOut(u) * 0.35; arms = u * 0.3; } else if (a < 0.74) {
        const u = (a - 0.18) / 0.56; y = Math.sin(u * Math.PI) * 82; cr = 0.35 * (1 - smooth(u * 4)); arms = 1;
        p.tuck += Math.sin(u * Math.PI) * 0.9;
      } else { const u = (a - 0.74) / 0.26; cr = bump(u) * 0.3; arms = 1 - smooth(u); }
      p.rootY += y; p.crouch = Math.max(p.crouch, cr);
      p.lh = la(p.lh, [58, -104], arms); p.rh = la(p.rh, [58, -104], arms);
      if (arms > 0.4) { p.lt = 'fist'; p.rt = 'fist'; f.eyes = 'happy'; f.mouth = 'grin'; f.brow = 0.8; f.blush = 0.9; }
      fx.sparkle = arms;
      break;
    }
    case 'enter': {
      const e = easeOut(a);
      p.rootX += -340 * (1 - e);
      const hop = Math.abs(Math.sin(a * Math.PI * 3)) * 36 * (1 - a);
      p.rootY += hop; p.tuck += hop / 50;
      p.lean += 0.12 * (1 - e);
      if (a > 0.6) { const u = (a - 0.6) / 0.4; p.rh = la(p.rh, [70 + Math.sin(u * 20) * 10, -70], bump(u)); p.rt = 'open'; f.mouth = 'grin'; }
      break;
    }
    case 'defeat': {
      const e = easeOut(Math.min(1, a * 1.4));
      p.crouch = lerp(p.crouch, 0.5, e);
      p.tilt = lerp(p.tilt, 0.3 + Math.sin(t * 2) * 0.06, e);
      p.lean = lerp(p.lean, 0.08, e); p.hdy += 14 * e; p.shrug -= 8 * e;
      p.lh = la(p.lh, [24, 104], e); p.rh = la(p.rh, [24, 104], e);
      if (e > 0.3) { p.lt = 'open'; p.rt = 'open'; f.eyes = 'swirl'; f.mouth = 'wail'; f.brow = 0.4; f.btilt = -0.4; f.sweat = 1; f.tears = 0; }
      fx.dizzy = e;
      break;
    }
    case 'attack': {
      if (a < 0.35) {
        const w = easeInOut(a / 0.35);
        p.lean -= 0.14 * w; p.crouch = Math.max(p.crouch, 0.22 * w);
        p.lh = la(p.lh, [44, -72], w); p.rh = la(p.rh, [44, -72], w);
        p.lt = 'fist'; p.rt = 'fist';
      } else {
        const u = (a - 0.35) / 0.65, th = easeOutBack(Math.min(1, u * 3)), back = smooth((u - 0.5) * 2);
        const k = th * (1 - back);
        p.lean += 0.12 * k; p.rootX += 22 * k;
        p.lh = la(p.lh, [-56, -14], k); p.rh = la(p.rh, [108, -14], k);
        p.lt = 'open'; p.rt = 'open';
        fx.burst = u < 0.6 ? bump(u / 0.6) : 0;
      }
      f.mouth = a < 0.35 ? 'teeth' : 'open'; f.brow = -0.7; f.btilt = 0.5; f.lid = 0.2; f.vein = 1; f.flush = 0.4;
      f.eyes = 'n';
      break;
    }
    default: break;
  }
}

// ------------------------------------------------------------------ IK

export function ik(sx, sy, hx, hy, L1, L2, sd, downBias = 0.8) {
  let dx = hx - sx, dy = hy - sy, d = Math.hypot(dx, dy) || 0.001;
  const maxD = (L1 + L2) * 0.995, minD = Math.abs(L1 - L2) + 2;
  if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; } else if (d < minD) { dx *= minD / d; dy *= minD / d; d = minD; }
  const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const base = Math.atan2(dy, dx);
  const e1 = [sx + Math.cos(base + a) * L1, sy + Math.sin(base + a) * L1];
  const e2 = [sx + Math.cos(base - a) * L1, sy + Math.sin(base - a) * L1];
  const sc = (e) => sd * (e[0] - sx) + (e[1] - sy) * downBias;
  return { el: sc(e1) >= sc(e2) ? e1 : e2, hand: [sx + dx, sy + dy] };
}

// ------------------------------------------------------------------ rig

/**
 * Compute the full rig for this frame.
 * cfg: { poses, faces, dims: { shX, shY, hipX, hipY, headY, L1, L2, thigh, shin, footX } }
 */
export function rig(s, cfg) {
  const D = cfg.dims, P = cfg.poses, F = cfg.faces;
  const mt = s.moodT, k = smooth(mt / 0.42), kf = smooth(mt / 0.25);
  const p = blend(P[s.prevMood] || P.idle, P[s.mood] || P.idle, k);
  const f = blend(F[s.prevMood] || F.idle, F[s.mood] || F.idle, kf);
  moodMotion(s.prevMood, s, p, f, 1 - k, 99);
  moodMotion(s.mood, s, p, f, k, mt);
  p.shrug += s.breath * 1.8;
  const fx = { impact: 0, burst: 0, sparkle: 0, dizzy: 0 };
  f.lookTo = 0;
  applyAction(s, p, f, fx);
  if (s.mood === 'win' || s.mood === 'happy') fx.sparkle = Math.max(fx.sparkle, s.mood === 'win' ? k : 0);

  // gaze
  let lx = s.look.x, ly = s.look.y;
  if (f.lookUp) { lx = lerp(lx, 0.55, f.lookUp); ly = lerp(ly, -0.75, f.lookUp); }
  if (f.lookDown) { ly = lerp(ly, 0.75, f.lookDown); lx *= 1 - f.lookDown * 0.6; }
  if (f.lookTo) { lx = lerp(lx, f.lookX, f.lookTo); ly = lerp(ly, f.lookY, f.lookTo); }
  const look = { x: clamp(lx, -1, 1), y: clamp(ly, -1, 1) };

  const drop = p.crouch * 44;
  const hipY = D.hipY + drop;
  const shY = D.shY + drop - p.shrug;
  const headY = D.headY + drop + p.hdy - p.shrug * 0.35;
  const shX = D.shX;
  const L1 = D.L1, L2 = D.L2;
  const lsx = -shX, rsx = shX;
  const lA = ik(lsx, shY, lsx - p.lh[0], shY + p.lh[1], L1, L2, -1);
  const rA = ik(rsx, shY, rsx + p.rh[0], shY + p.rh[1], L1, L2, 1);
  const ang = (e, h) => Math.atan2(h[1] - e[1], h[0] - e[0]);

  // legs (root frame)
  const lift = p.tuck * 26;
  const fX = D.footX * p.stance;
  const lHip = [-D.hipX, hipY], rHip = [D.hipX, hipY];
  const lFoot = [-fX, -lift], rFoot = [fX, -lift];
  const lK = ik(lHip[0], lHip[1], lFoot[0], lFoot[1], D.thigh, D.shin, -1, -0.2).el;
  const rK = ik(rHip[0], rHip[1], rFoot[0], rFoot[1], D.thigh, D.shin, 1, -0.2).el;

  return {
    s, t: s.t, q: s.quality, p, f, fx, look, k,
    rootX: p.rootX, rootY: p.rootY, squash: p.squash, lean: p.lean,
    hipY, shY, shX, headX: p.hdx + look.x * 3, headY, tilt: p.tilt + look.x * 0.05,
    ls: [lsx, shY], rs: [rsx, shY], le: lA.el, re: rA.el, lh: lA.hand, rh: rA.hand,
    lang: ang(lA.el, lA.hand), rang: ang(rA.el, rA.hand), lt: p.lt, rt: p.rt,
    lHip, rHip, lK, rK, lFoot, rFoot,
  };
}

/** Root transform (jump, squash, horizontal offset). Call inside save/restore. */
export function rootXform(ctx, R) {
  ctx.translate(R.rootX, -R.rootY);
  const sq = R.squash;
  ctx.scale(1 + (1 - sq) * 0.6, sq);
}
/** Upper-body transform: lean about the hips. */
export function upperXform(ctx, R) {
  ctx.translate(0, R.hipY); ctx.rotate(R.lean); ctx.translate(0, -R.hipY);
}
export function headXform(ctx, R) {
  ctx.translate(R.headX, R.headY); ctx.rotate(R.tilt);
}
export function floorShadow(ctx, R, rx = 92) {
  const up = clamp(R.rootY / 160, 0, 0.7);
  contactShadow(ctx, R.rootX, 0, rx * (1 - up * 0.4), 15 * (1 - up * 0.4), 0.4 * (1 - up));
}

// ------------------------------------------------------------------ shading helpers

/** Linear gradient across a limb (light on the left/top). */
export function across(ctx, ax, ay, bx, by, w, base, light = 0.22, dark = 0.3) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len, ny = dx / len;
  if (nx > 0 || (nx === 0 && ny > 0)) { nx = -nx; ny = -ny; }
  const mx = (ax + bx) / 2, my = (ay + by) / 2;
  const g = ctx.createLinearGradient(mx + nx * w * 0.5, my + ny * w * 0.5, mx - nx * w * 0.5, my - ny * w * 0.5);
  g.addColorStop(0, shade(base, light));
  g.addColorStop(0.42, base);
  g.addColorStop(1, shade(base, -dark));
  return g;
}

/** Fill + outline + optional rim light for a path built by build(). */
export function shape(ctx, build, fill, o = {}) {
  build();
  ctx.fillStyle = fill; ctx.fill();
  if (o.rim && o.q > 0) {
    ctx.save(); build(); ctx.clip();
    ctx.translate(-(o.rimW || 4), (o.rimW || 4) * 0.5); build();
    ctx.lineWidth = (o.rimW || 4) * 2; ctx.strokeStyle = o.rim; ctx.stroke();
    ctx.restore();
  }
  if (o.ink !== null) {
    build();
    ctx.lineWidth = o.lw || 3.2; ctx.strokeStyle = o.ink || INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  }
}
/** Inner shading: clip to build() and paint fn. */
export function inside(ctx, build, fn) {
  ctx.save(); build(); ctx.clip(); fn(); ctx.restore();
}
export function line(ctx, pts, lw, color, cap = 'round') {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.length === 4) ctx.quadraticCurveTo(p[0], p[1], p[2], p[3]); else ctx.lineTo(p[0], p[1]);
  }
  ctx.lineWidth = lw; ctx.strokeStyle = color; ctx.lineCap = cap; ctx.lineJoin = 'round'; ctx.stroke();
}

// ------------------------------------------------------------------ limbs

/**
 * Two-segment sleeve/pant leg with a clean union outline.
 * o: { color, w0, w1, w2, ink, lw, q, rim, bend1, bend2, folds, fold }
 */
export function twoSeg(ctx, a, b, c, o) {
  const ink = o.ink || INK, lw = o.lw || 3.2;
  const segs = [[a, b, o.w0, o.w1, o.bend1 || 0], [b, c, o.w1, o.w2, o.bend2 || 0]];
  ctx.lineJoin = 'round';
  for (const [p, q2, w0, w1, bd] of segs) {
    limb(ctx, p[0], p[1], q2[0], q2[1], w0 + lw * 2, w1 + lw * 2, bd);
    ctx.fillStyle = ink; ctx.fill();
  }
  const fillG = across(ctx, a[0], a[1], c[0], c[1], (o.w0 + o.w2) / 2 + 6, o.color, o.light ?? 0.22, o.dark ?? 0.32);
  for (const [p, q2, w0, w1, bd] of segs) {
    limb(ctx, p[0], p[1], q2[0], q2[1], w0, w1, bd);
    ctx.fillStyle = fillG; ctx.fill();
  }
  if (o.q > 0 && o.rim) {
    // rim light along the side facing away from the key light
    ctx.beginPath();
    segs.forEach(([p, q2, w0, w1], i) => {
      const dx = q2[0] - p[0], dy = q2[1] - p[1], len = Math.hypot(dx, dy) || 1;
      let nx = -dy / len, ny = dx / len;
      if (nx < 0) { nx = -nx; ny = -ny; }
      const x0 = p[0] + nx * (w0 / 2 - 3), y0 = p[1] + ny * (w0 / 2 - 3);
      const x1 = q2[0] + nx * (w1 / 2 - 3), y1 = q2[1] + ny * (w1 / 2 - 3);
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    });
    ctx.lineWidth = 3; ctx.strokeStyle = o.rim; ctx.lineCap = 'round'; ctx.stroke();
  }
  if (o.q > 0 && o.fold !== false) {
    // fabric creases at the joint
    const dx = c[0] - a[0], dy = c[1] - a[1];
    const ang = Math.atan2(c[1] - b[1], c[0] - b[0]);
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const w = o.w1 * 0.42;
    ctx.strokeStyle = rgba(shade(o.color, -0.55), 0.55); ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    const bendSide = Math.sign(dx * (b[1] - a[1]) - dy * (b[0] - a[0])) || 1;
    for (let i = 0; i < 2; i++) {
      const off = (i + 0.6) * 5;
      const cx = b[0] + Math.cos(ang) * off, cy = b[1] + Math.sin(ang) * off;
      ctx.beginPath();
      ctx.moveTo(cx + nx * w * bendSide, cy + ny * w * bendSide);
      ctx.quadraticCurveTo(cx + Math.cos(ang) * 4, cy + Math.sin(ang) * 4, cx - nx * w * 0.2 * bendSide, cy - ny * w * 0.2 * bendSide);
      ctx.stroke();
    }
  }
}

/** Band (cuff/hem) across a limb end. */
export function cuff(ctx, el, h, w, len, color, ink = INK, lw = 2.6) {
  const ang = Math.atan2(h[1] - el[1], h[0] - el[0]);
  const bx = h[0] - Math.cos(ang) * len, by = h[1] - Math.sin(ang) * len;
  const ex = h[0] - Math.cos(ang) * 1, ey = h[1] - Math.sin(ang) * 1;
  ctx.save(); ctx.translate((bx + ex) / 2, (by + ey) / 2); ctx.rotate(ang);
  const L = Math.hypot(ex - bx, ey - by);
  ctx.beginPath(); ctx.roundRect(-L / 2 - 1, -w / 2, L + 2, w, Math.min(5, w / 2));
  const g = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
  g.addColorStop(0, shade(color, 0.25)); g.addColorStop(0.5, color); g.addColorStop(1, shade(color, -0.3));
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ hands

/**
 * Cartoon hand at (x, y); ang = forearm direction (fingers point along it).
 * type: rest | open | fist | point | grip | chin | thumb.  sd: -1 left, +1 right.
 * o: { skin, ink, size, paw, pad, q }
 */
export function hand(ctx, x, y, ang, type, sd, o) {
  const sz = (o.size || 1.15), skin = o.skin, ink = o.ink || INK;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang - Math.PI / 2); ctx.scale(sz, sz);
  const th = -sd; // thumb side (local x sign)
  const g = ctx.createRadialGradient(-5, -2, 2, 0, 6, 22);
  g.addColorStop(0, shade(skin, 0.2)); g.addColorStop(0.6, skin); g.addColorStop(1, shade(skin, -0.25));
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const stroke = (lw = 2.6) => { ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.stroke(); };
  const finger = (fx, fy, len, w, a) => {
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(a);
    ctx.beginPath(); ctx.roundRect(-w / 2, -w / 2, w, len + w / 2, w / 2);
    ctx.fillStyle = g; ctx.fill(); stroke(2.3);
    ctx.restore();
  };
  if (o.paw) {
    // round mitten paw
    if (type === 'open' || type === 'rest' || type === 'point') {
      const spread = type === 'open' ? 1 : 0.4;
      for (let i = 0; i < 4; i++) {
        const fx = (i - 1.5) * 6.2;
        ellipse(ctx, fx * (1 + spread * 0.3), 15 + (i === 0 || i === 3 ? -2 : 0) + spread * 3, 5.2, 6.2);
        ctx.fillStyle = g; ctx.fill(); stroke(2.2);
      }
    }
    ellipse(ctx, 0, 5, 14, 14); ctx.fillStyle = g; ctx.fill(); stroke(2.6);
    if (type === 'open' && o.pad) {
      ellipse(ctx, 0, 8, 6, 4.5); ctx.fillStyle = o.pad; ctx.fill();
      for (let i = 0; i < 3; i++) { circle(ctx, (i - 1) * 5.5, 15.5 - (i === 1 ? 1 : 0), 2.2); ctx.fill(); }
    }
    if (type === 'fist' || type === 'grip' || type === 'chin') {
      ctx.beginPath(); for (let i = 1; i < 4; i++) { ctx.moveTo((i - 2) * 6.4, 18); ctx.lineTo((i - 2) * 6.4, 12); } stroke(1.8);
    }
    if (type === 'point') finger(0, 12, 12, 8, 0);
    ctx.restore();
    return;
  }
  switch (type) {
    case 'open': {
      finger(th * 12, 2, 11, 7, th * -0.9);
      for (let i = 0; i < 4; i++) finger((i - 1.5) * 5.8 * -th + th * -1, 14, [13, 15, 14, 11][i], 6.2, (i - 1.5) * 0.2 * -th);
      ellipse(ctx, 0, 6, 12.5, 12); ctx.fillStyle = g; ctx.fill(); stroke(2.6);
      if (o.q > 0) { ctx.beginPath(); ctx.moveTo(th * 6, 2); ctx.quadraticCurveTo(0, 9, -th * 4, 14); ctx.lineWidth = 1.3; ctx.strokeStyle = rgba(shade(skin, -0.5), 0.6); ctx.stroke(); }
      break;
    }
    case 'point': {
      finger(-th * 1, 14, 17, 6.6, -th * 0.05);
      ellipse(ctx, 0, 7, 12, 12.5); ctx.fillStyle = g; ctx.fill(); stroke(2.6);
      ctx.beginPath(); for (let i = 0; i < 3; i++) { const fx = th * (i * 4.8 + 1.5); ctx.moveTo(fx, 17); ctx.quadraticCurveTo(fx + th * 2.5, 12, fx + th * 0.5, 9); } stroke(1.7);
      finger(th * 10, 6, 8, 6.4, th * -0.35);
      break;
    }
    case 'thumb': {
      ellipse(ctx, 0, 8, 12, 13); ctx.fillStyle = g; ctx.fill(); stroke(2.6);
      finger(th * 9, 2, 12, 7, th * 2.2);
      break;
    }
    case 'rest': {
      ellipse(ctx, 0, 7, 11.5, 13); ctx.fillStyle = g; ctx.fill(); stroke(2.6);
      ctx.beginPath(); for (let i = 0; i < 3; i++) { const fx = -th * (i * 4.6 - 4.5); ctx.moveTo(fx, 19.5); ctx.lineTo(fx, 13); } stroke(1.6);
      finger(th * 9, 4, 9, 6.6, th * -0.25);
      break;
    }
    default: { // fist / grip / chin
      ctx.beginPath(); ctx.roundRect(-12.5, -1, 25, 22, 9); ctx.fillStyle = g; ctx.fill(); stroke(2.6);
      ctx.beginPath(); for (let i = 1; i < 4; i++) { const fx = -12.5 + i * 6.25; ctx.moveTo(fx, 21); ctx.lineTo(fx, 14); } stroke(1.7);
      ctx.beginPath(); ctx.moveTo(th * 12, 4); ctx.quadraticCurveTo(th * 4, 7, -th * 2, 11); stroke(2.2);
      if (o.q > 0) { ellipse(ctx, -th * 4, 4, 5, 2.5); ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill(); }
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ faces

/**
 * Eye with sclera, iris, pupil (round or slit), highlights, shaped eyelids.
 * o: { r, ry, look, close, angle, squint, iris, irisColor, pupil, slit, skin, ink, lash, style, t, sclera }
 */
export function eyeA(ctx, x, y, sd, o) {
  const r = o.r, ry = o.ry || r * 1.18, ink = o.ink || INK;
  const style = o.style || 'n';
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (style === 'happy') {
    ctx.beginPath(); ctx.moveTo(x - r * 1.05, y + ry * 0.35); ctx.quadraticCurveTo(x, y - ry * 0.95, x + r * 1.05, y + ry * 0.35);
    ctx.lineWidth = r * 0.36; ctx.strokeStyle = ink; ctx.stroke(); ctx.restore(); return;
  }
  if (style === 'squeeze') {
    ctx.beginPath(); ctx.moveTo(x + sd * r * 0.9, y - ry * 0.62); ctx.lineTo(x - sd * r * 0.75, y); ctx.lineTo(x + sd * r * 0.9, y + ry * 0.62);
    ctx.lineWidth = r * 0.34; ctx.strokeStyle = ink; ctx.stroke(); ctx.restore(); return;
  }
  const close = clamp(o.close || 0);
  if (close > 0.93 && style !== 'swirl') {
    ctx.beginPath(); ctx.moveTo(x - r, y + ry * 0.1); ctx.quadraticCurveTo(x, y + ry * 0.6, x + r, y + ry * 0.1);
    ctx.lineWidth = r * 0.3; ctx.strokeStyle = ink; ctx.stroke();
    if (o.lash) lashes(ctx, x, y + ry * 0.2, r, ry * 0.4, sd, ink, 0.6);
    ctx.restore(); return;
  }
  ellipse(ctx, x, y, r, ry);
  const sg = ctx.createLinearGradient(0, y - ry, 0, y + ry);
  sg.addColorStop(0, o.sclera ? shade(o.sclera, -0.18) : '#d9d3e6'); sg.addColorStop(0.4, o.sclera || '#ffffff'); sg.addColorStop(1, o.sclera ? shade(o.sclera, -0.06) : '#f0ecf6');
  ctx.fillStyle = sg; ctx.fill();
  ctx.save(); ctx.clip();
  if (style === 'swirl') {
    ctx.beginPath();
    const rot = (o.t || 0) * 7 * sd;
    for (let i = 0; i <= 40; i++) { const a = i * 0.42 + rot, rr = (i / 40) * r * 0.95; const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 1.1; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.lineWidth = r * 0.17; ctx.strokeStyle = ink; ctx.stroke();
    ctx.restore();
  } else {
    const look = o.look || { x: 0, y: 0 };
    const ix = x + look.x * r * 0.42, iy = y + look.y * ry * 0.36;
    const ir = r * (o.iris || 0.66);
    const ic = o.irisColor || '#5a7fd0';
    const ig = ctx.createRadialGradient(ix, iy + ir * 0.35, ir * 0.1, ix, iy, ir);
    ig.addColorStop(0, shade(ic, 0.45)); ig.addColorStop(0.55, ic); ig.addColorStop(0.9, shade(ic, -0.4)); ig.addColorStop(1, shade(ic, -0.65));
    circle(ctx, ix, iy, ir); ctx.fillStyle = ig; ctx.fill();
    const ps = o.pupil || 1;
    if (o.slit) ellipse(ctx, ix, iy, ir * 0.2 * (0.6 + ps * 0.6) + (1 - ps) * ir * 0.0, ir * 0.86);
    else circle(ctx, ix, iy, ir * 0.48 * ps);
    ctx.fillStyle = '#0d0812'; ctx.fill();
    circle(ctx, ix - ir * 0.36, iy - ir * 0.4, ir * 0.3); ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
    circle(ctx, ix + ir * 0.36, iy + ir * 0.34, ir * 0.13); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
    // upper lid shadow
    const lg = ctx.createLinearGradient(0, y - ry, 0, y - ry * 0.2);
    lg.addColorStop(0, 'rgba(50,20,50,0.38)'); lg.addColorStop(1, 'rgba(50,20,50,0)');
    ctx.fillStyle = lg; ctx.fillRect(x - r, y - ry, r * 2, ry);
    const skin = o.skin || '#f2c6a0';
    const ang = o.angle || 0;
    const edge = -ry * 1.08 + close * ry * 2.1 + Math.abs(ang) * ry * 0.4;
    if (edge > -ry * 1.05) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(-sd * ang);
      ctx.beginPath();
      ctx.moveTo(-r * 2, -ry * 3); ctx.lineTo(r * 2, -ry * 3); ctx.lineTo(r * 2, edge - ry * 0.18);
      ctx.quadraticCurveTo(0, edge + ry * 0.3, -r * 2, edge - ry * 0.18); ctx.closePath();
      const kg = ctx.createLinearGradient(0, edge - ry, 0, edge + ry * 0.1);
      kg.addColorStop(0, skin); kg.addColorStop(1, shade(skin, -0.18));
      ctx.fillStyle = kg; ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 2, edge - ry * 0.18); ctx.quadraticCurveTo(0, edge + ry * 0.3, -r * 2, edge - ry * 0.18);
      ctx.lineWidth = r * 0.26; ctx.strokeStyle = ink; ctx.stroke();
      ctx.restore();
    }
    if (o.squint > 0.01) {
      ellipse(ctx, x, y + ry * 2.05 - o.squint * ry * 1.0, r * 1.7, ry * 1.05);
      ctx.fillStyle = o.skin || '#f2c6a0'; ctx.fill();
      ctx.lineWidth = r * 0.12; ctx.strokeStyle = rgba(ink, 0.7); ctx.stroke();
    }
    ctx.restore();
  }
  ellipse(ctx, x, y, r, ry); ctx.lineWidth = Math.max(1.2, r * 0.13); ctx.strokeStyle = ink; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.lineWidth = r * 0.26; ctx.stroke();
  if (o.lash) lashes(ctx, x, y - ry * 0.55, r, ry, sd, ink, 1);
  ctx.restore();
}
function lashes(ctx, x, y, r, ry, sd, ink, k) {
  ctx.lineWidth = r * 0.16; ctx.strokeStyle = ink; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const bx = x + sd * r * (0.55 + i * 0.2), by = y - ry * (0.35 - i * 0.25) * k;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + sd * r * 0.45, by - r * (0.35 - i * 0.1) * k); ctx.stroke();
  }
}

/**
 * Mouth shapes: smile grin open o frown flat smirk teeth wail side tongue.
 * o: { ink, inside, tongue, teeth, braces, lip, q }
 */
export function mouthA(ctx, x, y, w, shape, open, o = {}) {
  const ink = o.ink || INK, ins = o.inside || '#5b1a26', tg = o.tongue || '#e46f7c';
  const hw = w / 2;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ink;
  const lw = Math.max(2, w * 0.085);
  ctx.lineWidth = lw;
  const talkMap = { smile: 'open', side: 'open', flat: 'open', smirk: 'open', tongue: 'open' };
  if (open > 0.12 && talkMap[shape]) shape = shape === 'smile' || shape === 'smirk' || shape === 'tongue' ? 'talkSmile' : 'open';
  const openM = (top, bot, cu, teethTop = true, teethBot = false) => {
    const path = () => {
      ctx.beginPath(); ctx.moveTo(x - hw, y + cu);
      ctx.quadraticCurveTo(x, y - top, x + hw, y + cu);
      ctx.quadraticCurveTo(x, y + bot, x - hw, y + cu); ctx.closePath();
    };
    path(); ctx.fillStyle = ins; ctx.fill();
    ctx.save(); path(); ctx.clip();
    const depth = (bot + top);
    ellipse(ctx, x, y + bot * 0.78, hw * 0.62, Math.max(3, depth * 0.3)); ctx.fillStyle = tg; ctx.fill();
    const topY = Math.min(y - top, y + cu) - 2;
    const th = Math.max(3, depth * 0.2);
    if (teethTop) {
      ctx.fillStyle = o.teeth || '#fffbf2'; ctx.fillRect(x - hw, topY, w, th + (y - top - topY) * 0.5 + 2);
      if (o.braces) {
        const by = topY + th * 0.55 + 2;
        ctx.fillStyle = '#9aa6b8';
        ctx.fillRect(x - hw, by - 0.8, w, 1.6);
        for (let i = -2; i <= 2; i++) { ctx.fillStyle = '#c8d2e0'; ctx.fillRect(x + i * w * 0.16 - 2, by - 2.2, 4, 4.4); }
      }
    }
    if (teethBot) { ctx.fillStyle = o.teeth || '#fffbf2'; ctx.fillRect(x - hw, y + bot - th * 0.9, w, th); }
    ctx.restore();
    path(); ctx.stroke();
  };
  switch (shape) {
    case 'grin': openM(w * 0.04, w * (0.5 + open * 0.15), -w * 0.14); break;
    case 'talkSmile': openM(w * 0.0, w * (0.16 + open * 0.34), -w * 0.07); break;
    case 'open': openM(w * (0.1 + open * 0.08), w * (0.32 + open * 0.3), 0); break;
    case 'o': {
      const rx = w * 0.22, ry = w * (0.27 + open * 0.12);
      ellipse(ctx, x, y + w * 0.06, rx, ry); ctx.fillStyle = ins; ctx.fill();
      ctx.save(); ctx.clip(); ellipse(ctx, x, y + w * 0.06 + ry * 0.8, rx * 0.8, ry * 0.5); ctx.fillStyle = tg; ctx.fill(); ctx.restore();
      ellipse(ctx, x, y + w * 0.06, rx, ry); ctx.stroke();
      break;
    }
    case 'wail': openM(-w * 0.14, w * (0.44 + open * 0.2), w * 0.14, true, false); break;
    case 'teeth': {
      const h = w * 0.3 + open * w * 0.12;
      ctx.beginPath(); ctx.moveTo(x - hw, y - h * 0.35); ctx.quadraticCurveTo(x, y - h * 0.62, x + hw, y - h * 0.35);
      ctx.lineTo(x + hw * 0.92, y + h * 0.5); ctx.quadraticCurveTo(x, y + h * 0.7, x - hw * 0.92, y + h * 0.5); ctx.closePath();
      ctx.fillStyle = o.teeth || '#fffbf2'; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = ins; ctx.fillRect(x - hw, y - 1 - open * 3, w, 2 + open * 6);
      ctx.beginPath();
      for (let i = 1; i < 6; i++) { const xx = x - hw + (w * i) / 6; ctx.moveTo(xx, y - h); ctx.lineTo(xx, y + h); }
      ctx.lineWidth = Math.max(1, w * 0.03); ctx.strokeStyle = rgba(ink, 0.7); ctx.stroke();
      if (o.braces) { ctx.fillStyle = '#9aa6b8'; ctx.fillRect(x - hw, y - h * 0.2, w, 2); }
      ctx.restore();
      ctx.lineWidth = lw; ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.moveTo(x - hw, y - h * 0.35); ctx.quadraticCurveTo(x, y - h * 0.62, x + hw, y - h * 0.35);
      ctx.lineTo(x + hw * 0.92, y + h * 0.5); ctx.quadraticCurveTo(x, y + h * 0.7, x - hw * 0.92, y + h * 0.5); ctx.closePath(); ctx.stroke();
      break;
    }
    case 'frown':
      if (open > 0.12) openM(-w * 0.06, w * (0.12 + open * 0.26), w * 0.14, false);
      else { ctx.beginPath(); ctx.moveTo(x - hw, y + w * 0.14); ctx.quadraticCurveTo(x, y - w * 0.18, x + hw, y + w * 0.14); ctx.stroke(); }
      break;
    case 'flat': ctx.beginPath(); ctx.moveTo(x - hw * 0.8, y); ctx.lineTo(x + hw * 0.8, y); ctx.stroke(); break;
    case 'side':
      ctx.beginPath(); ctx.moveTo(x - hw * 0.45, y + 3); ctx.quadraticCurveTo(x + hw * 0.2, y + 4, x + hw * 0.75, y - 4); ctx.stroke();
      break;
    case 'smirk':
      ctx.beginPath(); ctx.moveTo(x - hw * 0.8, y + w * 0.02); ctx.quadraticCurveTo(x + hw * 0.25, y + w * 0.16, x + hw, y - w * 0.16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + hw * 0.9, y - w * 0.22); ctx.quadraticCurveTo(x + hw * 1.12, y - w * 0.12, x + hw * 1.02, y - w * 0.04); ctx.lineWidth = lw * 0.7; ctx.stroke();
      break;
    case 'tongue': {
      ctx.beginPath(); ctx.moveTo(x - hw * 0.8, y - w * 0.04); ctx.quadraticCurveTo(x, y + w * 0.2, x + hw * 0.8, y - w * 0.06);
      ellipse(ctx, x + hw * 0.35, y + w * 0.12, w * 0.13, w * 0.14);
      ctx.fillStyle = tg; ctx.fill(); ctx.lineWidth = lw * 0.7; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - hw * 0.8, y - w * 0.04); ctx.quadraticCurveTo(x, y + w * 0.2, x + hw * 0.8, y - w * 0.06); ctx.lineWidth = lw; ctx.stroke();
      break;
    }
    default: { // smile
      ctx.beginPath(); ctx.moveTo(x - hw, y - w * 0.1); ctx.quadraticCurveTo(x, y + w * 0.32, x + hw, y - w * 0.1); ctx.stroke();
      ctx.lineWidth = lw * 0.8;
      ctx.beginPath(); ctx.moveTo(x - hw - w * 0.06, y - w * 0.17); ctx.quadraticCurveTo(x - hw + w * 0.02, y - w * 0.12, x - hw + w * 0.01, y - w * 0.04); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + hw + w * 0.06, y - w * 0.17); ctx.quadraticCurveTo(x + hw - w * 0.02, y - w * 0.12, x + hw - w * 0.01, y - w * 0.04); ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Standard face (eyes, brows, mouth, cheeks, tears, sweat, vein) in head-local coordinates.
 * L: { eyeX, eyeY, eyeR, eyeRy, browY, browW, browThick, browColor, mouthY, mouthW, skin, irisColor,
 *      lash, slit, sclera, noMouth, mouthOpts, cheekX, cheekY, cheekR, blushColor }
 */
export function face(ctx, R, L) {
  const f = R.f, s = R.s, look = R.look;
  const shift = look.x * 6, shy = look.y * 3;
  const ex = L.eyeX, ey = L.eyeY + shy;
  const wide = f.wide || 0;
  const er = L.eyeR * (1 + wide * 0.12), ery = (L.eyeRy || L.eyeR * 1.2) * (1 + wide * 0.18);
  // cheeks
  const bl = f.blush;
  if (bl > 0.02 && R.q > 0) {
    for (const sd of [-1, 1]) {
      const cx = sd * (L.cheekX || ex + 6) + shift * 0.8, cy = L.cheekY || ey + 22;
      const cr = L.cheekR || 14;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr);
      g.addColorStop(0, rgba(L.blushColor || '#ff6f7f', 0.55 * bl)); g.addColorStop(1, rgba(L.blushColor || '#ff6f7f', 0));
      ctx.fillStyle = g; ctx.fillRect(cx - cr, cy - cr, cr * 2, cr * 2);
    }
  }
  // eyes
  const close = Math.max(s.blink, f.lid);
  for (const sd of [-1, 1]) {
    let style = f.eyes;
    if (style === 'wink') style = sd === 1 ? 'happy' : 'n';
    eyeA(ctx, sd * ex + shift, ey, sd, {
      r: er, ry: ery, look, close: style === 'n' && f.eyes === 'wink' ? Math.max(s.blink, f.lid * 0.6) : close,
      angle: f.btilt * 0.55 * (f.brow < 0 ? 1 : 0.8), squint: f.squint, irisColor: L.irisColor, pupil: f.pupil, slit: L.slit,
      skin: L.lidColor || L.skin, lash: L.lash, style, t: R.t, sclera: L.sclera, iris: L.iris,
    });
  }
  // brows
  if (!L.noBrows) {
    for (const sd of [-1, 1]) {
      const asym = sd === 1 ? f.asym * 0.55 : -f.asym * 0.25;
      brow(ctx, sd * (ex + 1) + shift, L.browY + shy * 0.5 - wide * 5, L.browW, f.brow + asym, f.btilt, sd, L.browColor || INK, L.browThick || 6);
    }
  }
  // mouth
  if (!L.noMouth) mouthA(ctx, shift * 0.8 + (L.mouthX || 0), L.mouthY + shy * 0.5, L.mouthW, f.mouth, s.talk, L.mouthOpts || {});
  faceFx(ctx, R, L, shift);
}

export function faceFx(ctx, R, L, shift = 0) {
  const f = R.f, t = R.t, q = R.q;
  if (f.tears > 0.05) {
    for (const sd of [-1, 1]) {
      const x = sd * (L.eyeX + L.eyeR * 0.6) + shift, y0 = L.eyeY + (L.eyeRy || L.eyeR * 1.2) * 0.8;
      if (f.tears > 0.7) {
        // streams
        const g = ctx.createLinearGradient(0, y0, 0, y0 + 50);
        g.addColorStop(0, 'rgba(120,190,255,0.95)'); g.addColorStop(1, 'rgba(120,190,255,0.15)');
        ctx.beginPath(); ctx.moveTo(x - 4, y0);
        ctx.quadraticCurveTo(x + sd * 6, y0 + 25, x + sd * 4 + Math.sin(t * 9 + sd) * 2, y0 + 52);
        ctx.lineTo(x + sd * 10, y0 + 52); ctx.quadraticCurveTo(x + sd * 12, y0 + 22, x + 5, y0); ctx.closePath();
        ctx.fillStyle = g; ctx.fill();
        const ph = (t * 1.6 + (sd > 0 ? 0.5 : 0)) % 1;
        tear(ctx, x + sd * (14 + ph * 26), y0 + 8 + ph * ph * 50 - ph * 20, 5, 1 - ph);
      } else if (sd === 1) {
        const ph = (t * 0.45) % 1;
        tear(ctx, x + 1, y0 + 4 + ph * 34, 4.5 * f.tears * 2, Math.min(1, (1 - ph) * 3));
      }
    }
  }
  if (f.sweat > 0.05) {
    const ph = (t * 0.8) % 1;
    sweatDrop(ctx, L.sweatX ?? 44, (L.sweatY ?? -34) + ph * 10, 1.1, f.sweat * Math.min(1, (1 - ph) * 3));
  }
  if (f.vein > 0.05) {
    const pu = 1 + Math.sin(t * 9) * 0.12;
    vein(ctx, L.veinX ?? 36, L.veinY ?? -44, 9 * pu, f.vein, q);
  }
}

/** Reddening over the upper face; call while clipped to the head. */
export function flush(ctx, top, bot, a) {
  if (a < 0.02) return;
  const g = ctx.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, `rgba(230,30,40,${0.5 * a})`); g.addColorStop(1, 'rgba(230,30,40,0)');
  ctx.fillStyle = g; ctx.fillRect(-200, top, 400, bot - top);
}

// ------------------------------------------------------------------ fx

export function starPath(ctx, x, y, r, rot = 0, n = 5, inner = 0.45) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n - Math.PI / 2, rr = i % 2 ? r * inner : r;
    i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}
export function dizzy(ctx, cx, cy, rx, ry, t, amt) {
  if (amt < 0.02) return;
  ctx.save(); ctx.globalAlpha *= clamp(amt);
  for (let i = 0; i < 4; i++) {
    const a = t * 3.2 + (i * TAU) / 4, d = Math.sin(a);
    const x = cx + Math.cos(a) * rx, y = cy + d * ry, r = 9 + d * 3;
    starPath(ctx, x, y, r, t * 4 + i, 5, 0.48);
    ctx.fillStyle = i % 2 ? '#ffd23f' : '#fff07a'; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  }
  ctx.restore();
}
export function tear(ctx, x, y, r, a = 1) {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalAlpha *= clamp(a);
  ctx.beginPath(); ctx.moveTo(x, y - r * 1.8); ctx.quadraticCurveTo(x + r * 1.1, y - r * 0.2, x, y + r); ctx.quadraticCurveTo(x - r * 1.1, y - r * 0.2, x, y - r * 1.8);
  ctx.fillStyle = '#8fd0ff'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#2f6fb0'; ctx.stroke();
  circle(ctx, x - r * 0.3, y - r * 0.1, r * 0.28); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();
}
export function sweatDrop(ctx, x, y, s, a = 1) {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalAlpha *= clamp(a); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(8, 1, 0, 7); ctx.quadraticCurveTo(-8, 1, 0, -11);
  const g = ctx.createLinearGradient(0, -11, 0, 7); g.addColorStop(0, '#e6f6ff'); g.addColorStop(1, '#7cc6f5');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = '#2c6aa8'; ctx.stroke();
  ellipse(ctx, -1.8, 0, 1.6, 3); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();
}
export function vein(ctx, x, y, s, a, q) {
  ctx.save(); ctx.globalAlpha *= clamp(a); ctx.translate(x, y); ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.save(); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(s * 0.25, -s * 0.35); ctx.quadraticCurveTo(s * 0.55, 0, s * 0.25, s * 0.35);
    if (q > 0) { ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke(); }
    ctx.lineWidth = 3.4; ctx.strokeStyle = '#e0242e'; ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
export function sparkle(ctx, x, y, r, a = 1, color = '#fff6c0') {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalAlpha *= clamp(a); ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.12, -r * 0.12, r, 0); ctx.quadraticCurveTo(r * 0.12, r * 0.12, 0, r);
  ctx.quadraticCurveTo(-r * 0.12, r * 0.12, -r, 0); ctx.quadraticCurveTo(-r * 0.12, -r * 0.12, 0, -r);
  ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = rgba('#a87b00', 0.7); ctx.stroke();
  ctx.restore();
}
export function impact(ctx, x, y, r, a) {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalAlpha *= clamp(a); ctx.translate(x, y);
  starPath(ctx, 0, 0, r * (1.2 - a * 0.2), 0.3, 8, 0.55);
  ctx.fillStyle = '#fff3a0'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ff7a1a'; ctx.stroke();
  starPath(ctx, 0, 0, r * 0.55, 0.1, 8, 0.6); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffb52e';
  for (let i = 0; i < 6; i++) {
    const ang = i * 1.05 + 0.2, d0 = r * 1.3, d1 = r * (1.6 + (1 - a) * 0.6);
    ctx.beginPath(); ctx.moveTo(Math.cos(ang) * d0, Math.sin(ang) * d0); ctx.lineTo(Math.cos(ang) * d1, Math.sin(ang) * d1); ctx.stroke();
  }
  ctx.restore();
}
/** Radiating burst of sparkles around (x,y) for attack/cheer. */
export function burst(ctx, x, y, r, a, t, color = '#ffe27a') {
  if (a <= 0.01) return;
  for (let i = 0; i < 8; i++) {
    const ang = i * (TAU / 8) + t * 0.6, d = r * (0.6 + (1 - a) * 0.8);
    sparkle(ctx, x + Math.cos(ang) * d, y + Math.sin(ang) * d, 8 + (i % 2) * 6, a, color);
  }
}
/** Ambient sparkles around the body (win). */
export function sparkles(ctx, cx, cy, rx, ry, t, a, color) {
  if (a <= 0.01) return;
  for (let i = 0; i < 6; i++) {
    const ph = (t * 0.7 + i * 0.37) % 1;
    const ang = i * 2.1 + 0.4;
    sparkle(ctx, cx + Math.cos(ang) * rx * (0.8 + ph * 0.3), cy + Math.sin(ang) * ry - ph * 30, 5 + bump(ph) * 9, a * bump(ph), color);
  }
}
export function note(ctx, x, y, s, rot, color, a = 1) {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalAlpha *= clamp(a); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ellipse(ctx, 0, 0, 7, 5, -0.4); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(6, -26); ctx.quadraticCurveTo(14, -20, 16, -12); ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.stroke();
  ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}


// ------------------------------------------------------------------ legs

/**
 * Pelvis + two legs (thigh, shin) with one clean union outline, then shoes.
 * o: { color, w: [hip, knee, ankle], ankle (px above the foot), ink, lw, q, rim, pelvisDrop,
 *      shoe(ctx, x, y, sd), sock(ctx, ankle, foot, sd), detail(ctx, hip, knee, ankle, sd) }
 */
export function legs(ctx, R, o) {
  const ink = o.ink || INK, lw = o.lw || 3.2, [w0, w1, w2] = o.w;
  const L = [[R.lHip, R.lK, R.lFoot, -1], [R.rHip, R.rK, R.rFoot, 1]];
  const ankles = L.map(([, , f]) => [f[0], f[1] - o.ankle]);
  const pd = o.pelvisDrop ?? 30;
  const hx = R.rHip[0], hy = R.hipY;
  const pelvis = () => {
    ctx.beginPath();
    ctx.moveTo(-hx - w0 / 2, hy - 14); ctx.lineTo(hx + w0 / 2, hy - 14);
    ctx.quadraticCurveTo(hx + w0 / 2 + 2, hy + pd * 0.5, hx, hy + pd * 0.7);
    ctx.quadraticCurveTo(0, hy + pd * 1.15, -hx, hy + pd * 0.7);
    ctx.quadraticCurveTo(-hx - w0 / 2 - 2, hy + pd * 0.5, -hx - w0 / 2, hy - 14);
    ctx.closePath();
  };
  L.forEach(([, , f, sd], i) => { if (o.sock) o.sock(ctx, ankles[i], f, sd); });
  // ink pass
  pelvis(); ctx.lineWidth = lw * 2; ctx.strokeStyle = ink; ctx.lineJoin = 'round'; ctx.stroke();
  L.forEach(([h, k], i) => {
    const a = ankles[i];
    limb(ctx, h[0], h[1], k[0], k[1], w0 + lw * 2, w1 + lw * 2, 0); ctx.fillStyle = ink; ctx.fill();
    limb(ctx, k[0], k[1], a[0], a[1], w1 + lw * 2, w2 + lw * 2, 0); ctx.fill();
  });
  // fill pass
  const pg = ctx.createLinearGradient(-hx - w0, 0, hx + w0, 0);
  pg.addColorStop(0, shade(o.color, 0.15)); pg.addColorStop(0.5, o.color); pg.addColorStop(1, shade(o.color, -0.3));
  pelvis(); ctx.fillStyle = pg; ctx.fill();
  L.forEach(([h, k], i) => {
    const a = ankles[i];
    const lg = across(ctx, h[0], h[1], a[0], a[1], w0 + 8, o.color, 0.2, 0.35);
    limb(ctx, h[0], h[1], k[0], k[1], w0, w1, 0); ctx.fillStyle = lg; ctx.fill();
    limb(ctx, k[0], k[1], a[0], a[1], w1, w2, 0); ctx.fill();
  });
  // crotch seam + knee creases
  if (o.q > 0) {
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, hy - 6); ctx.quadraticCurveTo(1, hy + pd * 0.6, 0, hy + pd * 0.9);
    ctx.lineWidth = 1.8; ctx.strokeStyle = rgba(shade(o.color, -0.6), 0.7); ctx.stroke();
    L.forEach(([h, k, , sd]) => {
      ctx.beginPath();
      ctx.moveTo(k[0] - sd * w1 * 0.3, k[1] - 6); ctx.quadraticCurveTo(k[0], k[1] - 2, k[0] + sd * w1 * 0.35, k[1] - 9);
      ctx.moveTo(k[0] - sd * w1 * 0.2, k[1] + 4); ctx.quadraticCurveTo(k[0] + sd * 2, k[1] + 6, k[0] + sd * w1 * 0.3, k[1] + 1);
      ctx.lineWidth = 1.6; ctx.strokeStyle = rgba(shade(o.color, -0.6), 0.6); ctx.stroke();
    });
  }
  L.forEach(([h, k, f, sd], i) => { if (o.detail) o.detail(ctx, h, k, ankles[i], sd); });
  L.forEach(([, , f, sd]) => { if (o.shoe) o.shoe(ctx, f[0], f[1], sd); });
}

export { TAU, clamp, lerp, smooth, easeOut, easeInOut, easeOutBack, bump, shade, rgba, ellipse, circle };
