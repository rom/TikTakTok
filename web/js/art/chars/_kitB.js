// Extra helpers shared by the "B" character set (sunny, fenn, macaw, lux, conductor):
// a tiny pose rig (mood poses blended + actions layered on top), two-segment
// limbs, expressive eyes and mood "emotes" (sweat, sparkles, anger veins...).
import {
  TAU, clamp, lerp, smooth, easeOut, easeInOut, easeOutBack, bump,
  shade, rgba, ellipse, circle, limb,
} from '../kit.js';

export const INK = '#21141f';

// ------------------------------------------------------------------ pose rig
// Angle convention for arms: a = shoulder angle measured from "straight down",
// positive swings the arm outward (away from the body) and up; pi = straight up.
// e = elbow bend added to a for the forearm (same convention).

export const BASE_POSE = {
  x: 0, y: 0, rot: 0, sq: 0, // body offset / lean (rad, + leans top to +x) / squash (+ = flatter)
  hx: 0, hy: 0, ht: 0, // head offset & tilt
  la: 0.18, le: 0.12, ra: 0.18, re: 0.12, // arms
  lh: 'open', rh: 'open', // hand shapes
  kl: 0, kr: 0, st: 0, kin: 0, // knee bend (0..1), extra stance width, knees inward (0/1)
  br: 0, bt: 0, lid: 0.12, sqz: 0, // brows raise/tilt, upper lid, squint
  mouth: 'smile', mo: 0, eyes: 'normal', // mouth shape, extra mouth open, eye style
  emote: '', ex: 0, // emote kind + custom 0..1 parameter for characters
};

function mergePose(a, b, w) {
  const o = {};
  for (const k in a) {
    const va = a[k], vb = b[k];
    if (typeof va === 'number' && typeof vb === 'number') o[k] = va + (vb - va) * w;
    else o[k] = w < 0.5 ? va : vb;
  }
  return o;
}

/**
 * Evaluate the pose for state s.
 * moods: { idle(t, s) => partial pose, ... }; base: character defaults merged over BASE_POSE.
 */
export function rigPose(s, moods, base) {
  const B = Object.assign({}, BASE_POSE, base);
  const get = (m) => Object.assign({}, B, (moods[m] || moods.idle)(s.t, s));
  let p = get(s.mood);
  const w = s.prevMood !== s.mood ? easeOutBack(clamp(s.moodT / 0.45)) : 1;
  if (w < 1) p = mergePose(get(s.prevMood), p, clamp(w, 0, 1.08));
  p.emoteA = s.prevMood !== s.mood ? smooth(s.moodT / 0.35) : 1;
  applyAction(p, s);
  return p;
}

/** Envelope: rises over [0,a], holds, falls over [b,1]. */
export function env(t, a, b) { return t < a ? easeOut(t / a) : t < b ? 1 : 1 - easeInOut((t - b) / (1 - b)); }

function applyAction(p, s) {
  const t = s.actionT, A = s.action;
  p.act = A; p.actT = t;
  if (!A) return;
  if (A === 'place') {
    const k = env(t, 0.22, 0.72);
    const scribble = t > 0.22 && t < 0.72 ? Math.sin(t * 46) * 0.14 : 0;
    p.ra = lerp(p.ra, 1.42 + scribble * 0.4, k); p.re = lerp(p.re, 0.22 + scribble, k);
    p.rh = k > 0.4 ? 'point' : p.rh;
    p.rot += 0.07 * k; p.ht += 0.08 * k; p.lookX = k;
  } else if (A === 'hit') {
    const k = t < 0.12 ? easeOut(t / 0.12) : 1 - easeInOut((t - 0.12) / 0.88);
    const sh = Math.sin(t * 70) * 5 * k;
    p.x += -26 * k + sh; p.rot -= 0.2 * k; p.ht -= 0.28 * k; p.hy += 5 * k;
    p.la = lerp(p.la, 1.95, k); p.le = lerp(p.le, 1.35, k);
    p.ra = lerp(p.ra, 1.7, k); p.re = lerp(p.re, 1.5, k);
    p.lh = p.rh = 'open';
    if (k > 0.3) { p.eyes = 'shut'; p.mouth = 'wail'; p.br = 0.5; p.bt = -0.3; }
    p.hitK = k;
  } else if (A === 'cheer') {
    let y = 0, sq = 0;
    if (t < 0.15) sq = 0.1 * easeOut(t / 0.15);
    else if (t < 0.8) { const u = (t - 0.15) / 0.65; y = -95 * bump(u); sq = -0.08 * bump(u) + (u < 0.2 ? 0.1 * (1 - u / 0.2) : 0); }
    else sq = 0.09 * bump((t - 0.8) / 0.2);
    const k = env(t, 0.15, 0.85);
    p.y += y; p.sq += sq;
    const wav = Math.sin(t * 30) * 0.25;
    p.la = lerp(p.la, 2.75 + wav, k); p.le = lerp(p.le, 0.15, k);
    p.ra = lerp(p.ra, 2.75 - wav, k); p.re = lerp(p.re, 0.15, k);
    p.lh = p.rh = k > 0.5 ? 'fist' : p.rh;
    const air = t > 0.2 && t < 0.75 ? 1 : 0;
    p.kl = Math.max(p.kl, air * 0.7); p.kr = Math.max(p.kr, air * 0.5);
    if (k > 0.4) { p.mouth = 'grin'; p.eyes = 'happy'; p.br = 0.8; p.bt = -0.1; p.emote = 'sparkle'; p.emoteA = 1; }
  } else if (A === 'enter') {
    const u = clamp(t / 0.7);
    p.x += -320 * (1 - easeOutBack(u));
    p.y += -Math.abs(Math.sin(u * Math.PI * 3)) * 34 * (1 - u);
    p.rot += 0.12 * (1 - u) * Math.sin(u * 18);
    p.alpha = clamp(t / 0.12);
    const k = env(clamp((t - 0.55) / 0.45), 0.25, 0.8);
    p.ra = lerp(p.ra, 2.55, k); p.re = lerp(p.re, 0.5 + Math.sin(t * 34) * 0.45, k); p.rh = k > 0.3 ? 'open' : p.rh;
    if (k > 0.2) { p.mouth = 'grin'; p.br = 0.6; }
  } else if (A === 'defeat') {
    const k = easeInOut(clamp(t / 0.55));
    const wob = Math.sin(s.t * 2.2) * 0.05 * k;
    p.y += 20 * k; p.kl = Math.max(p.kl, 0.6 * k); p.kr = Math.max(p.kr, 0.6 * k); p.kin = Math.max(p.kin, k);
    p.rot = lerp(p.rot, -0.07 + wob, k); p.ht = lerp(p.ht, 0.3 + wob * 2, k); p.hy += 10 * k;
    p.la = lerp(p.la, 0.08, k); p.le = lerp(p.le, -0.05, k);
    p.ra = lerp(p.ra, 0.1, k); p.re = lerp(p.re, -0.05, k);
    p.lh = p.rh = 'open';
    if (k > 0.45) { p.eyes = 'dizzy'; p.mouth = 'wail'; p.mo = 0.1; p.br = 0.3; p.bt = -0.4; p.emote = 'dizzy'; p.emoteA = 1; }
    p.sq += 0.04 * k;
  } else if (A === 'attack') {
    let k1 = 0, k2 = 0;
    if (t < 0.3) k1 = easeOut(t / 0.3);
    else if (t < 0.85) { k1 = 1 - easeOut((t - 0.3) / 0.12); k2 = easeOutBack(clamp((t - 0.3) / 0.15)); }
    else k2 = 1 - easeInOut((t - 0.85) / 0.15);
    const sh = t > 0.42 && t < 0.85 ? Math.sin(t * 90) * 2.5 : 0;
    p.rot += -0.13 * k1 + 0.12 * k2; p.y += 10 * k1; p.sq += 0.06 * k1; p.x += sh + 10 * k2;
    p.ra = lerp(p.ra, lerp(0.4, 1.55, k2 / (k1 + k2 + 1e-6)), Math.max(k1, k2));
    p.re = lerp(p.re, k1 > k2 ? -0.9 : 0.05, Math.max(k1, k2));
    p.la = lerp(p.la, k2 > k1 ? 2.6 : 0.9, Math.max(k1, k2)); p.le = lerp(p.le, k2 > k1 ? 0.3 : 1.2, Math.max(k1, k2));
    p.rh = k2 > 0.5 ? 'point' : 'fist';
    if (k2 > 0.3) { p.mouth = 'grin'; p.br = -0.4; p.bt = 0.35; p.lid = 0.2; p.eyes = 'normal'; }
    p.atkK = k2; p.atkWind = k1;
  }
}

/** Two-bone IK in arm convention: returns {a, e} so the hand reaches (tx, ty). out=+1 elbow outward, -1 inward. */
export function ik(side, sx, sy, tx, ty, l1, l2, out = 1) {
  const dx = tx - sx, dy = ty - sy;
  const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  const base = Math.atan2(side * dx, dy);
  const al = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  // pick the elbow solution that lies outward (out = 1) or inward (out = -1) of the body
  const a1 = base + al, a2 = base - al;
  const x1 = side * Math.sin(a1), x2 = side * Math.sin(a2);
  const a = (out > 0) === (x1 * side >= x2 * side) ? a1 : a2;
  const ex = sx + side * Math.sin(a) * l1, ey = sy + Math.cos(a) * l1;
  let f = Math.atan2(side * (tx - ex), ty - ey);
  let e = f - a;
  while (e > Math.PI) e -= TAU;
  while (e < -Math.PI) e += TAU;
  return { a, e };
}

/** Knee position for a two-bone leg from hip to foot (knee pushed outward by side). */
export function knee(hx, hy, fx, fy, l1, l2, side, extra = 0) {
  const dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy) || 1;
  const dd = Math.min(d, l1 + l2 - 0.01);
  const a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) + extra;
  const mx = hx + dx * a / d, my = hy + dy * a / d;
  const nx = -dy / d, ny = dx / d; // perpendicular
  const sgn = nx * side >= 0 ? 1 : -1;
  return { x: mx + nx * h * sgn, y: my + ny * h * sgn };
}

/** Arm joint positions. */
export function armPts(sx, sy, side, a, e, l1, l2) {
  const ex = sx + side * Math.sin(a) * l1, ey = sy + Math.cos(a) * l1;
  const f = a + e;
  const hx = ex + side * Math.sin(f) * l2, hy = ey + Math.cos(f) * l2;
  return { sx, sy, ex, ey, hx, hy, f, a };
}

/** Screen angle (radians, canvas convention) of a direction expressed in arm convention. */
export function armDir(side, ang) { return Math.atan2(Math.cos(ang), side * Math.sin(ang)); }

/**
 * One continuous tapered two-segment limb (shoulder -> elbow -> wrist) as a single closed path,
 * with a smoothly rounded joint (no visible "puppet" seams). Call fill/stroke afterwards.
 */
export function limb2(ctx, ax, ay, bx, by, cx, cy, w0, w1, w2) {
  const n = (x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
  const [n1x, n1y] = n(ax, ay, bx, by), [n2x, n2y] = n(bx, by, cx, cy);
  let nbx = n1x + n2x, nby = n1y + n2y; const nl = Math.hypot(nbx, nby) || 1; nbx /= nl; nby /= nl;
  const sc = 1 / Math.max(0.55, nbx * n1x + nby * n1y);
  const h0 = w0 / 2, h1 = w1 / 2, h2 = w2 / 2;
  const P = (x0, y0, x1, y1, u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u];
  const [p1x, p1y] = P(ax, ay, bx, by, 0.72), [p2x, p2y] = P(bx, by, cx, cy, 0.28);
  const hm1 = lerp(h0, h1, 0.72), hm2 = lerp(h1, h2, 0.28);
  ctx.beginPath();
  ctx.moveTo(ax + n1x * h0, ay + n1y * h0);
  ctx.lineTo(p1x + n1x * hm1, p1y + n1y * hm1);
  ctx.quadraticCurveTo(bx + nbx * h1 * sc, by + nby * h1 * sc, p2x + n2x * hm2, p2y + n2y * hm2);
  ctx.lineTo(cx + n2x * h2, cy + n2y * h2);
  ctx.arc(cx, cy, h2, Math.atan2(n2y, n2x), Math.atan2(n2y, n2x) + Math.PI, true);
  ctx.lineTo(p2x - n2x * hm2, p2y - n2y * hm2);
  ctx.quadraticCurveTo(bx - nbx * h1 * sc, by - nby * h1 * sc, p1x - n1x * hm1, p1y - n1y * hm1);
  ctx.lineTo(ax - n1x * h0, ay - n1y * h0);
  ctx.arc(ax, ay, h0, Math.atan2(-n1y, -n1x), Math.atan2(-n1y, -n1x) + Math.PI, true);
  ctx.closePath();
}

/** Tapered capsule from a to b (round caps, correct winding). */
export function tube(ctx, ax, ay, bx, by, w0, w1) {
  const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  const an = Math.atan2(ny, nx);
  ctx.beginPath();
  ctx.moveTo(ax + nx * w0 / 2, ay + ny * w0 / 2);
  ctx.lineTo(bx + nx * w1 / 2, by + ny * w1 / 2);
  ctx.arc(bx, by, w1 / 2, an, an + Math.PI, true);
  ctx.lineTo(ax - nx * w0 / 2, ay - ny * w0 / 2);
  ctx.arc(ax, ay, w0 / 2, an + Math.PI, an, true);
  ctx.closePath();
}

/** Filled + outlined tapered segment. */
export function seg(ctx, ax, ay, bx, by, w0, w1, fill, ink = INK, lw = 3) {
  tube(ctx, ax, ay, bx, by, w0, w1);
  ctx.fillStyle = fill; ctx.fill();
  if (ink) { ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.lineJoin = 'round'; ctx.stroke(); }
}

/** Gradient across a segment (light on the left/upper side). */
export function segGrad(ctx, ax, ay, bx, by, w, base, l = 0.22, d = 0.3) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len, mx = (ax + bx) / 2, my = (ay + by) / 2;
  const g = ctx.createLinearGradient(mx - nx * w, my - ny * w, mx + nx * w, my + ny * w);
  const lightFirst = nx < 0 || (nx === 0 && ny < 0);
  g.addColorStop(0, shade(base, lightFirst ? l : -d));
  g.addColorStop(0.45, base);
  g.addColorStop(1, shade(base, lightFirst ? -d : l));
  return g;
}

/**
 * Cartoon hand (mitten style with thumb + finger lines). ang: canvas angle the hand points to.
 * kind: 'open' | 'fist' | 'point' | 'hold'
 */
export function hand(ctx, x, y, r, ang, kind, fill, ink = INK, glove = false) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang - Math.PI / 2);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.2, r * 0.1, 0, r * 0.3, r * 1.4);
  g.addColorStop(0, shade(fill, 0.25)); g.addColorStop(0.6, fill); g.addColorStop(1, shade(fill, -0.25));
  ctx.fillStyle = g; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.5, r * 0.2);
  if (kind === 'fist' || kind === 'hold') {
    ellipse(ctx, 0, r * 0.55, r * 1.0, r * 0.95); ctx.fill(); ctx.stroke();
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) { ctx.moveTo(i * r * 0.42, r * 0.95); ctx.lineTo(i * r * 0.42 + r * 0.05, r * 1.3); }
    ctx.stroke();
    ellipse(ctx, -r * 0.8, r * 0.35, r * 0.38, r * 0.55, 0.4); ctx.fill(); ctx.lineWidth = Math.max(1.5, r * 0.16); ctx.stroke();
  } else if (kind === 'point') {
    ellipse(ctx, 0, r * 0.45, r * 0.9, r * 0.85); ctx.fill(); ctx.stroke();
    tube(ctx, r * 0.05, r * 0.7, r * 0.1, r * 2.1, r * 0.55, r * 0.45); ctx.fill(); ctx.stroke();
    ellipse(ctx, -r * 0.75, r * 0.4, r * 0.35, r * 0.5, 0.5); ctx.fill(); ctx.stroke();
  } else if (kind === 'shaka') {
    ellipse(ctx, 0, r * 0.5, r * 0.95, r * 0.9); ctx.fill(); ctx.stroke();
    tube(ctx, -r * 0.55, r * 0.3, -r * 1.55, -r * 0.35, r * 0.5, r * 0.42); ctx.fill(); ctx.stroke();
    tube(ctx, r * 0.55, r * 0.95, r * 1.25, r * 1.9, r * 0.42, r * 0.36); ctx.fill(); ctx.stroke();
    ctx.lineWidth = Math.max(1, r * 0.11);
    ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 1.1); ctx.lineTo(-r * 0.25, r * 1.35); ctx.moveTo(r * 0.1, r * 1.15); ctx.lineTo(r * 0.15, r * 1.38); ctx.stroke();
  } else { // open
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, 0);
    ctx.quadraticCurveTo(-r * 1.05, r * 1.0, -r * 0.55, r * 1.55);
    ctx.quadraticCurveTo(0, r * 1.95, r * 0.55, r * 1.55);
    ctx.quadraticCurveTo(r * 1.05, r * 1.0, r * 0.85, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = Math.max(1, r * 0.11);
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, r * 1.0); ctx.lineTo(-r * 0.25, r * 1.6);
    ctx.moveTo(r * 0.22, r * 1.0); ctx.lineTo(r * 0.25, r * 1.6);
    ctx.stroke();
    ellipse(ctx, r * 0.95, r * 0.6, r * 0.3, r * 0.58, -0.5); ctx.fill(); ctx.lineWidth = Math.max(1.5, r * 0.16); ctx.stroke();
  }
  if (glove) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ellipse(ctx, -r * 0.3, r * 0.3, r * 0.25, r * 0.12, -0.5); ctx.fill(); }
  ctx.restore();
}

// ------------------------------------------------------------------ eyes

/**
 * Eye drawn according to pose style. o: kit.eye options; style from pose.eyes.
 * side -1/1 mirrors asymmetric shapes.
 */
export function styledEye(ctx, x, y, r, style, side, o, eyeFn, t = 0) {
  const ink = o.ink || INK;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ink;
  if (style === 'happy') {
    ctx.lineWidth = r * 0.32;
    ctx.beginPath(); ctx.moveTo(x - r * 0.9, y + r * 0.25); ctx.quadraticCurveTo(x, y - r * 1.05, x + r * 0.9, y + r * 0.25); ctx.stroke();
    if (o.lash) { ctx.lineWidth = r * 0.16; ctx.beginPath(); ctx.moveTo(x + side * r * 0.85, y + r * 0.1); ctx.lineTo(x + side * r * 1.3, y - r * 0.25); ctx.stroke(); }
  } else if (style === 'shut') {
    ctx.lineWidth = r * 0.3;
    ctx.beginPath(); ctx.moveTo(x - side * r * 0.9, y - r * 0.55); ctx.lineTo(x + side * r * 0.55, y); ctx.lineTo(x - side * r * 0.9, y + r * 0.55); ctx.stroke();
  } else if (style === 'dizzy') {
    ellipse(ctx, x, y, r, r * 1.12); ctx.fillStyle = o.sclera || '#fbfbff'; ctx.fill();
    ctx.lineWidth = r * 0.12; ctx.stroke();
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    const rot = t * 6 * side;
    for (let i = 0; i <= 40; i++) {
      const a = rot + i * 0.42, rr = r * 0.85 * (i / 40);
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 1.1;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (style === 'x') {
    ctx.lineWidth = r * 0.3;
    ctx.beginPath(); ctx.moveTo(x - r * 0.7, y - r * 0.7); ctx.lineTo(x + r * 0.7, y + r * 0.7);
    ctx.moveTo(x + r * 0.7, y - r * 0.7); ctx.lineTo(x - r * 0.7, y + r * 0.7); ctx.stroke();
  } else {
    const oo = Object.assign({}, o);
    if (style === 'wide') { oo.iris = 0.45; oo.pupil = 0.45; oo.lidTop = 0; oo.blink = o.blink * 0.5; }
    eyeFn(ctx, x, y, oo);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ effects

/** 4-point sparkle star. */
export function sparkle(ctx, x, y, r, color = '#fff8d0', a = 1) {
  if (a <= 0.01 || r <= 0.2) return;
  ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * 0.14, y - r * 0.14, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.14, y + r * 0.14, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.14, y + r * 0.14, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.14, y - r * 0.14, x, y - r);
  ctx.fill(); ctx.restore();
}

/** 5-point cartoon star. */
export function star5(ctx, x, y, r, rot, fill, ink = INK) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot + i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (ink) { ctx.lineWidth = Math.max(1, r * 0.16); ctx.strokeStyle = ink; ctx.lineJoin = 'round'; ctx.stroke(); }
}

/** Teardrop (sweat / tear) pointing up. */
export function drop(ctx, x, y, r, color = '#8fd3ff', ink = '#2b5c8a') {
  ctx.beginPath();
  ctx.moveTo(x, y - r * 2);
  ctx.bezierCurveTo(x + r * 0.4, y - r * 1.2, x + r, y - r * 0.5, x + r, y);
  ctx.arc(x, y, r, 0, Math.PI);
  ctx.bezierCurveTo(x - r, y - r * 0.5, x - r * 0.4, y - r * 1.2, x, y - r * 2);
  const g = ctx.createLinearGradient(x - r, y - r * 2, x + r, y + r);
  g.addColorStop(0, '#e8f8ff'); g.addColorStop(1, color);
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = Math.max(1, r * 0.22); ctx.strokeStyle = ink; ctx.stroke();
  ellipse(ctx, x - r * 0.35, y - r * 0.2, r * 0.22, r * 0.4, 0.3); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
}

/**
 * Mood emotes around the head. (hx, hy, hr) head centre & radius in current coordinates.
 * kind: 'think' 'angry' 'sweat' 'tears' 'sparkle' 'shock' 'dizzy' 'love' 'smug'
 */
export function emote(ctx, kind, hx, hy, hr, t, a = 1, q = 2) {
  if (!kind || a <= 0.01) return;
  ctx.save(); ctx.globalAlpha *= clamp(a); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'think') {
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.8 + i / 3) % 1;
      const x = hx + hr * (1.05 + i * 0.28), y = hy - hr * (0.75 + i * 0.4) - ph * 6;
      circle(ctx, x, y, hr * (0.07 + i * 0.05)); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    }
    // question mark as a path (never text)
    const qx = hx + hr * 1.95, qy = hy - hr * 2.05 + Math.sin(t * 2.5) * 4, qs = hr * 0.34;
    ctx.save(); ctx.translate(qx, qy); ctx.rotate(Math.sin(t * 1.7) * 0.15);
    ctx.beginPath(); ctx.moveTo(-qs * 0.6, -qs * 0.5);
    ctx.bezierCurveTo(-qs * 0.6, -qs * 1.3, qs * 0.8, -qs * 1.3, qs * 0.7, -qs * 0.45);
    ctx.bezierCurveTo(qs * 0.6, 0, 0, 0, 0, qs * 0.5);
    ctx.lineWidth = qs * 0.55; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = qs * 0.3; ctx.strokeStyle = '#ffd54a'; ctx.stroke();
    circle(ctx, 0, qs * 1.05, qs * 0.22); ctx.fillStyle = '#ffd54a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  } else if (kind === 'angry') {
    const x = hx + hr * 0.78, y = hy - hr * 0.78, s = hr * 0.2 * (1 + 0.15 * Math.sin(t * 14));
    ctx.strokeStyle = '#e02b2b'; ctx.lineWidth = s * 0.45;
    for (let i = 0; i < 4; i++) {
      const ang = i * Math.PI / 2 + Math.PI / 4;
      const cx = x + Math.cos(ang) * s * 0.9, cy = y + Math.sin(ang) * s * 0.9;
      ctx.beginPath(); ctx.arc(cx, cy, s * 0.7, ang + Math.PI * 0.6, ang + Math.PI * 1.4); ctx.stroke();
    }
    // steam puffs from both sides of the head
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 2; i++) {
        const ph = (t * 1.6 + i * 0.5 + (side > 0 ? 0.25 : 0)) % 1;
        const px = hx + side * hr * (1.0 + ph * 0.6), py = hy - hr * (0.4 + ph * 0.9);
        circle(ctx, px, py, hr * (0.12 + ph * 0.16));
        ctx.fillStyle = `rgba(255,255,255,${0.75 * (1 - ph)})`; ctx.fill();
      }
    }
  } else if (kind === 'sweat') {
    const y = hy - hr * 0.4 + ((t * 0.6) % 1) * hr * 0.4;
    drop(ctx, hx + hr * 0.92, y, hr * 0.11);
    ctx.strokeStyle = 'rgba(60,40,120,0.35)'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) { const x = hx - hr * 0.5 + i * hr * 0.2; ctx.moveTo(x, hy - hr * 0.65); ctx.lineTo(x, hy - hr * 0.35); }
    ctx.stroke();
  } else if (kind === 'tears') {
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 3; i++) {
        const ph = (t * 1.4 + i / 3 + (side > 0 ? 0.17 : 0)) % 1;
        const x = hx + side * hr * (0.42 + ph * 0.55), y = hy + hr * (0.05 + ph * ph * 1.1);
        drop(ctx, x, y, hr * 0.07 * (1 - ph * 0.3));
      }
    }
  } else if (kind === 'sparkle') {
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.9 + i * 0.21) % 1;
      const ang = i * 1.3 + 0.4;
      const x = hx + Math.cos(ang) * hr * (1.4 + 0.2 * i % 2), y = hy - hr * 0.3 + Math.sin(ang) * hr * 1.1;
      sparkle(ctx, x, y, hr * 0.18 * bump(ph), i % 2 ? '#fff2a8' : '#ffffff', 1);
    }
  } else if (kind === 'shock') {
    ctx.strokeStyle = INK; ctx.lineWidth = hr * 0.07;
    const pulse = 1 + 0.08 * Math.sin(t * 20);
    for (let i = 0; i < 7; i++) {
      const ang = -Math.PI / 2 + (i - 3) * 0.33;
      const r0 = hr * 1.45 * pulse, r1 = hr * 1.8 * pulse;
      ctx.beginPath(); ctx.moveTo(hx + Math.cos(ang) * r0, hy + Math.sin(ang) * r0 * 1.05);
      ctx.lineTo(hx + Math.cos(ang) * r1, hy + Math.sin(ang) * r1 * 1.05); ctx.stroke();
    }
  } else if (kind === 'dizzy') {
    const rr = hr * 0.95, cy = hy - hr * 1.05;
    if (q > 0) { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ellipse(ctx, hx, cy, rr, rr * 0.28); ctx.stroke(); }
    const items = [];
    for (let i = 0; i < 5; i++) {
      const ang = t * 3 + i * TAU / 5;
      items.push({ x: hx + Math.cos(ang) * rr, y: cy + Math.sin(ang) * rr * 0.28, z: Math.sin(ang), i });
    }
    items.sort((p1, p2) => p1.z - p2.z);
    for (const it of items) {
      const sc = 0.75 + 0.25 * it.z;
      star5(ctx, it.x, it.y, hr * 0.15 * sc, t * 4 + it.i, it.i % 2 ? '#ffe066' : '#ffb84d');
    }
  } else if (kind === 'love') {
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.5 + i / 3) % 1, x = hx + hr * (1.1 + Math.sin(ph * 6 + i) * 0.2), y = hy - hr * (0.2 + ph * 1.6), s = hr * 0.14 * bump(ph);
      ctx.beginPath(); ctx.moveTo(x, y + s);
      ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.7, y - s * 1.4, x, y - s * 0.5);
      ctx.bezierCurveTo(x + s * 0.7, y - s * 1.4, x + s * 1.6, y - s * 0.2, x, y + s);
      ctx.fillStyle = '#ff5f8f'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    }
  } else if (kind === 'smug') {
    const ph = (t * 0.7) % 1;
    sparkle(ctx, hx + hr * 1.15, hy - hr * 0.9, hr * 0.22 * bump(ph), '#ffffff');
    sparkle(ctx, hx + hr * 1.45, hy - hr * 0.45, hr * 0.12 * bump((ph + 0.4) % 1), '#fff2a8');
  }
  ctx.restore();
}

/** Impact burst used for 'hit'. */
export function impact(ctx, x, y, r, k) {
  if (k <= 0.02) return;
  ctx.save(); ctx.globalAlpha *= clamp(k * 1.4);
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16, rr = i % 2 ? r * 0.45 : r * (0.9 + (i % 4 === 0 ? 0.25 : 0));
    const px = x + Math.cos(a) * rr * (0.6 + 0.4 * k), py = y + Math.sin(a) * rr * (0.6 + 0.4 * k);
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fillStyle = '#fff3a0'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ff7a2a'; ctx.stroke();
  ctx.restore();
}

/** Motion/speed lines behind something moving horizontally. */
export function speedLines(ctx, x, y, h, dir, k, color = 'rgba(255,255,255,0.7)') {
  if (k <= 0.02) return;
  ctx.save(); ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineWidth = 4 * k;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const yy = y - h * (0.15 + i * 0.17), len = 40 + (i % 2) * 30;
    ctx.moveTo(x - dir * 20, yy); ctx.lineTo(x - dir * (20 + len * k), yy);
  }
  ctx.stroke(); ctx.restore();
}

/**
 * Inner edge band (rim light or core shadow) for a shape. build() must create the path
 * (beginPath included). The band appears on the side OPPOSITE to the (ox, oy) shift:
 * shift (+,+) -> band at the upper-left (rim light); shift (-,-) -> lower-right (shadow).
 */
export function band(ctx, build, color, lw, ox, oy, alpha = 1) {
  ctx.save();
  build(); ctx.clip();
  ctx.translate(ox, oy); build();
  ctx.globalAlpha *= alpha; ctx.lineWidth = lw; ctx.strokeStyle = color; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.restore();
}

export { TAU, clamp, lerp, smooth, easeOut, easeInOut, easeOutBack, bump, rgba };

// ------------------------------------------------------------------ cached textures
const PATTERNS = new Map();
/**
 * Cached repeating pattern (fabric prints, sequins...). The tile is painted once at
 * `res`x resolution by paint(ctx2, w, h) in tile units; returns a CanvasPattern or a fallback colour.
 */
export function pattern(ctx, key, w, h, paint, fallback = '#888', res = 2) {
  let p = PATTERNS.get(key);
  if (p === undefined) {
    p = null;
    try {
      const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w * res, h * res) : document.createElement('canvas');
      c.width = w * res; c.height = h * res;
      const g = c.getContext('2d');
      g.scale(res, res);
      paint(g, w, h);
      p = ctx.createPattern(c, 'repeat');
      if (p && p.setTransform && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix().scale(1 / res));
    } catch (e) { p = null; }
    PATTERNS.set(key, p);
  }
  return p || fallback;
}
