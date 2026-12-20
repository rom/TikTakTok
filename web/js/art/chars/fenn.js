// Fenn the Fox — forest ranger (scene: woods).
import {
  TAU, clamp, lerp, shade, rgba, ellipse, circle, blob, curve, volume, vgrad, contactShadow, eye, brow, mouth,
} from '../kit.js';
import {
  INK, rigPose, armPts, armDir, seg, segGrad, limb2, tube, hand, styledEye, emote, impact, sparkle, band, ik, knee, pattern,
} from './_kitB.js';

const FUR = '#e2762c';
const FUR_D = '#a94a17';
const CREAM = '#fff3e2';
const PAW = '#3a2521';
const SHIRT = '#5e8c3c';
const KHAKI = '#c9b07a';
const HAT = '#b88a4c';
const BOOT = '#6b3f22';

const HIP_Y = -145;
const SH_X = 44, SH_Y = -100;
const L1 = 54, L2 = 52;

// ------------------------------------------------------------------ poses
const thumbs = () => {
  const r = ik(1, SH_X, SH_Y, 30, -6, L1, L2, 1), l = ik(-1, -SH_X, SH_Y, -30, -6, L1, L2, 1);
  return { ra: r.a, re: r.e, la: l.a, le: l.e, rh: 'fist', lh: 'fist' };
};
const MOODS = {
  idle: (t) => Object.assign(thumbs(), {
    rot: Math.sin(t * 0.9) * 0.015, ht: Math.sin(t * 0.7) * 0.05,
    tail: 0.15 + Math.sin(t * 1.4) * 0.12, tailPuff: 0, earUp: 0.6, earRot: Math.sin(t * 0.5) > 0.9 ? 0.25 : 0,
  }),
  think: (t) => {
    const r = ik(1, SH_X, SH_Y, 32, -176, L1, L2, 1), l = ik(-1, -SH_X, SH_Y, -32, -176, L1, L2, 1);
    return { ra: r.a, re: r.e, la: l.a, le: l.e, rh: 'hold', lh: 'hold', bin: 1, ht: Math.sin(t * 0.6) * 0.12, hx: Math.sin(t * 0.6) * 4,
      tail: 0.3 + Math.sin(t * 0.7) * 0.2, earUp: 0.8, earRot: 0.15 * Math.sin(t * 1.1), br: 0.3, bt: -0.15, mouth: 'flat', emote: 'think' };
  },
  happy: (t) => ({
    y: -Math.abs(Math.sin(t * 6)) * 8, ht: Math.sin(t * 6) * 0.05,
    la: 0.4, le: 0.5, ra: 2.4, re: 0.4 + Math.sin(t * 12) * 0.35, rh: 'open', lh: 'open',
    tail: Math.sin(t * 12) * 0.45 + 0.3, earUp: 1, br: 0.6, mouth: 'grin', eyes: 'happy', emote: 'sparkle',
  }),
  sad: (t) => ({
    y: 4, hy: 8, ht: 0.12, la: 0.05, le: 0.04, ra: 0.06, re: 0.04, tail: -0.7 + Math.sin(t * 0.6) * 0.04,
    earUp: 0.1, earRot: 0.9, br: 0.35, bt: -0.42, lid: 0.42, mouth: 'frown', emote: 'sweat', eyeDown: 1,
  }),
  angry: (t) => {
    const r = ik(1, SH_X, SH_Y, 62, -40, L1, L2, 1), l = ik(-1, -SH_X, SH_Y, -62, -40, L1, L2, 1);
    return { x: Math.sin(t * 38) * 1.5, rot: 0.05, hy: 3, ra: r.a, re: r.e, la: l.a, le: l.e, rh: 'fist', lh: 'fist', st: 8,
      tail: 0.55 + Math.sin(t * 20) * 0.05, tailPuff: 1, earUp: 0.3, earRot: 1.05, br: -0.75, bt: 0.45, lid: 0.25, mouth: 'teeth', emote: 'angry', flush: 1 };
  },
  taunt: (t) => {
    const r = ik(1, SH_X, SH_Y, 74, -206, L1, L2, 1), l = ik(-1, -SH_X, SH_Y, -30, -6, L1, L2, 1);
    return { rot: -0.05, ht: 0.14 + Math.sin(t * 2) * 0.03, ra: r.a, re: r.e, rh: 'hold', la: l.a, le: l.e, lh: 'fist',
      tail: 0.5 + Math.sin(t * 4) * 0.35, earUp: 0.8, earRot: 0.1, br: 0.5, bt: 0.15, lid: 0.25, mouth: 'smirk', wink: 1, emote: 'smug', hatTip: 1 };
  },
  surprised: (t) => ({
    y: -6, hy: -8, la: 1.2, le: 0.7, ra: 1.2, re: 0.7, tail: 1.1, tailPuff: 0.8, earUp: 1.4, hatY: 1,
    br: 1, mouth: 'o', eyes: 'wide', emote: 'shock',
  }),
  win: (t) => ({
    y: -Math.abs(Math.sin(t * 4.5)) * 18, ht: Math.sin(t * 4.5) * 0.08,
    la: 2.7 + Math.sin(t * 9) * 0.12, le: 0.2, ra: 2.6, re: 0.25, lh: 'fist', rh: 'hold', hatHand: 1,
    tail: Math.sin(t * 9) * 0.5 + 0.5, earUp: 1, br: 0.8, mouth: 'grin', mo: 0.4, eyes: 'happy', emote: 'sparkle',
  }),
  lose: (t) => ({
    y: 16, hy: 14, ht: 0.22 + Math.sin(t * 1.3) * 0.04, kl: 0.4, kr: 0.4, kin: 1,
    la: 0.02, le: -0.05, ra: 0.03, re: -0.05, tail: -0.95, earUp: 0, earRot: 1.2, hatSlip: 1,
    br: 0.3, bt: -0.5, lid: 0.55, mouth: 'wail', mo: 0.3, emote: 'tears', eyeDown: 1,
  }),
};
const BASE = { tail: 0.2, tailPuff: 0, earUp: 0.6, earRot: 0, bin: 0, wink: 0, hatTip: 0, hatY: 0, hatSlip: 0, hatHand: 0, eyeDown: 0, flush: 0 };

// ------------------------------------------------------------------ pieces
function drawTail(ctx, s, p, hx, hy) {
  const q = s.quality;
  ctx.save();
  ctx.translate(hx - 18, hy + 8);
  // tail angle: -1 drooped on the floor .. 1 raised high
  const swish = p.tail + (p.atkK || 0) * Math.sin(s.t * 20) * 0.8;
  ctx.rotate(-0.12 + swish * 0.85);
  const puff = 0.8 + p.tailPuff * 0.18;
  ctx.scale(puff, puff);
  const w = Math.sin(s.t * 2.2) * 6;
  const outline = () => blob(ctx, [
    [0, -12], [-36, -30], [-84, -44 + w * 0.3], [-134, -50 + w], [-172, -40 + w * 1.4], [-190, -16 + w * 1.5], [-178, 10 + w * 1.2],
    [-140, 34 + w * 0.8], [-90, 42], [-40, 28], [0, 12],
  ], 0.6);
  outline();
  const g = ctx.createLinearGradient(0, -30, 0, 40);
  g.addColorStop(0, shade(FUR, 0.18)); g.addColorStop(0.6, FUR); g.addColorStop(1, FUR_D);
  ctx.fillStyle = g; ctx.fill();
  // white tip
  ctx.save(); outline(); ctx.clip();
  blob(ctx, [[-140, -60], [-200, -30 + w], [-196, 30 + w], [-136, 50], [-150, 0]], 0.6);
  ctx.fillStyle = CREAM; ctx.fill();
  if (q > 0) {
    ctx.strokeStyle = rgba(FUR_D, 0.55); ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const y0 = -20 + i * 11; ctx.beginPath(); ctx.moveTo(-14 - i * 4, y0 * 0.7); ctx.quadraticCurveTo(-70, y0 - 6, -118 + i * 6, y0 - 4 + w * 0.6); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,235,200,0.55)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-30, -22); ctx.quadraticCurveTo(-80, -40, -128, -40 + w); ctx.stroke();
  }
  ctx.restore();
  outline(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // fur tufts along the edge
  if (q > 0) {
    ctx.fillStyle = CREAM; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    for (const [x, y, a] of [[-186, -6 + w * 1.4, 2.9], [-172, 14 + w * 1.2, 2.3], [-180, -32 + w * 1.4, -2.5], [-150, 30 + w, 1.9]]) {
      ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); ctx.lineTo(x + 4, y + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLeg(ctx, hx, hy, fx, fy, side, p) {
  const kn = knee(hx, hy, fx, fy, 74, 72, side, (side < 0 ? p.kl : p.kr) * 18);
  if (p.kin) { const mx = (hx + fx) / 2; kn.x = mx + (kn.x - mx) * (1 - 1.15 * p.kin); }
  limb2(ctx, hx, hy, kn.x, kn.y, fx, fy - 26, 36, 30, 28);
  ctx.fillStyle = segGrad(ctx, hx, hy, fx, fy, 18, KHAKI, 0.18, 0.28); ctx.fill();
  ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // crease + cargo pocket
  ctx.strokeStyle = rgba('#6d5a30', 0.7); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(kn.x - 8, kn.y - 3); ctx.quadraticCurveTo(kn.x, kn.y + 4, kn.x + 8, kn.y - 3); ctx.stroke();
  const px = lerp(hx, kn.x, 0.55) + side * 8, py = lerp(hy, kn.y, 0.55);
  ctx.fillStyle = shade(KHAKI, -0.06);
  ctx.beginPath(); ctx.rect(px - 8, py - 10, 16, 20); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px - 9, py - 10); ctx.lineTo(px + 9, py - 10); ctx.lineTo(px + 9, py - 4); ctx.lineTo(px - 9, py - 4); ctx.closePath();
  ctx.fillStyle = shade(KHAKI, -0.15); ctx.fill(); ctx.stroke();
  return kn;
}

function drawBoot(ctx, fx, fy, side) {
  ctx.save(); ctx.translate(fx, fy);
  // sole
  ctx.beginPath(); ctx.moveTo(-18 + side * 4, -6); ctx.lineTo(24 * (side > 0 ? 1 : 0.55) + side * 6, -6);
  ctx.quadraticCurveTo(side * 30 + 4, 0, side * 20 + 2, 2); ctx.lineTo(-18 + side * 2, 2); ctx.closePath();
  ctx.fillStyle = '#2b1a12'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  // upper
  ctx.beginPath();
  ctx.moveTo(-15, -36); ctx.lineTo(15, -36); ctx.lineTo(16, -18);
  ctx.quadraticCurveTo(side * 24 + 6, -18, side * 24 + 4, -6); ctx.lineTo(-17 + side * 2, -6); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, -36, -6, [[0, shade(BOOT, 0.15)], [1, shade(BOOT, -0.25)]]); ctx.fill(); ctx.stroke();
  // laces + cuff
  ctx.strokeStyle = '#f2d9a0'; ctx.lineWidth = 1.8;
  ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(-6, -32 + i * 7); ctx.lineTo(6, -28 + i * 7); ctx.moveTo(6, -32 + i * 7); ctx.lineTo(-6, -28 + i * 7); } ctx.stroke();
  ctx.fillStyle = shade(BOOT, -0.3); ctx.fillRect(-16, -40, 32, 6); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(-16, -40, 32, 6);
  ellipse(ctx, side * 14, -12, 6, 3); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
  ctx.restore();
}

function shirtTex(ctx) {
  return pattern(ctx, 'fenn-twill', 12, 12, (g) => {
    g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 1.5;
    for (let i = -12; i < 24; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 12, 12); g.stroke(); }
  }, 'rgba(0,0,0,0)');
}

function drawTorso(ctx, s, p) {
  const q = s.quality, br = s.breath * 1.2;
  const shirt = () => {
    ctx.beginPath();
    ctx.moveTo(-40, 4);
    ctx.bezierCurveTo(-46, -36, -52, -70, -45, SH_Y + 2 - br);
    ctx.quadraticCurveTo(0, SH_Y - 14 - br, 45, SH_Y + 2 - br);
    ctx.bezierCurveTo(52, -70, 46, -36, 40, 4);
    ctx.closePath();
  };
  shirt();
  const g = ctx.createLinearGradient(-50, 0, 50, 0);
  g.addColorStop(0, shade(SHIRT, 0.15)); g.addColorStop(0.5, SHIRT); g.addColorStop(1, shade(SHIRT, -0.25));
  ctx.fillStyle = g; ctx.fill();
  if (q > 0) { ctx.fillStyle = shirtTex(ctx); ctx.fill(); }
  band(ctx, shirt, 'rgba(10,30,5,0.35)', 14, -7, -2);
  shirt(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  // chest fur in the V of the collar
  ctx.beginPath(); ctx.moveTo(-17, SH_Y - 6 - br); ctx.quadraticCurveTo(0, SH_Y + 32 - br, 17, SH_Y - 6 - br); ctx.closePath();
  ctx.fillStyle = CREAM; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
  if (q > 0) { ctx.strokeStyle = rgba('#c9a882', 0.9); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-5, SH_Y + 6); ctx.lineTo(-2, SH_Y + 12); ctx.moveTo(5, SH_Y + 8); ctx.lineTo(2, SH_Y + 14); ctx.stroke(); }
  // placket + buttons
  ctx.strokeStyle = rgba('#1e3a10', 0.7); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, SH_Y + 26 - br); ctx.lineTo(0, 2); ctx.stroke();
  ctx.fillStyle = '#e9dcb8';
  for (let i = 0; i < 3; i++) { circle(ctx, 3, -66 + i * 24, 2.8); ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke(); }
  // pockets with flaps
  for (const side of [-1, 1]) {
    const px = side * 24, py = -70;
    ctx.beginPath(); ctx.rect(px - 13, py - 6, 26, 28); ctx.fillStyle = shade(SHIRT, -0.05); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px - 14, py - 8); ctx.lineTo(px + 14, py - 8); ctx.lineTo(px + 14, py + 2); ctx.lineTo(px, py + 7); ctx.lineTo(px - 14, py + 2); ctx.closePath();
    ctx.fillStyle = shade(SHIRT, -0.15); ctx.fill(); ctx.stroke();
    circle(ctx, px, py + 2, 2.2); ctx.fillStyle = '#e9dcb8'; ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
    if (q > 0) { ctx.setLineDash([2, 3]); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.rect(px - 10, py + 6, 20, 13); ctx.stroke(); ctx.setLineDash([]); }
  }
  // pencil in the right pocket
  ctx.save(); ctx.translate(30, -80); ctx.rotate(0.2);
  ctx.fillStyle = '#ffcc33'; ctx.fillRect(-2.5, -14, 5, 14); ctx.fillStyle = '#ff8fa3'; ctx.fillRect(-2.5, -18, 5, 4);
  ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.strokeRect(-2.5, -18, 5, 18); ctx.restore();
  // ranger badge (gold shield) on the left pocket flap
  ctx.save(); ctx.translate(-24, -88);
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(9, -7); ctx.lineTo(8, 4); ctx.quadraticCurveTo(4, 10, 0, 12); ctx.quadraticCurveTo(-4, 10, -8, 4); ctx.lineTo(-9, -7); ctx.closePath();
  const bg = ctx.createLinearGradient(-9, -11, 9, 12); bg.addColorStop(0, '#fff2a8'); bg.addColorStop(0.5, '#f0b52a'); bg.addColorStop(1, '#a8711a');
  ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  // tiny pine tree on the badge
  ctx.fillStyle = '#2f5a1e'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(5, 4); ctx.lineTo(-5, 4); ctx.closePath(); ctx.fill();
  const gl = (s.t * 0.5) % 2; if (gl < 0.3) sparkle(ctx, 5, -6, 7 * Math.sin(gl / 0.3 * Math.PI), '#ffffff');
  ctx.restore();
  // collar
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 12, SH_Y - 10 - br); ctx.lineTo(side * 36, SH_Y - 6 - br); ctx.lineTo(side * 22, SH_Y + 20 - br); ctx.closePath();
    ctx.fillStyle = shade(SHIRT, 0.08); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  }
  // belt
  ctx.beginPath(); ctx.moveTo(-41, -8); ctx.quadraticCurveTo(0, -12, 41, -8); ctx.lineTo(42, 6); ctx.quadraticCurveTo(0, 2, -42, 6); ctx.closePath();
  ctx.fillStyle = '#5a3a20'; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath(); ctx.rect(-9, -10, 18, 15); ctx.fillStyle = '#d9b13b'; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(-5, -6, 10, 7); ctx.fillStyle = '#5a3a20'; ctx.fill();
}

function drawBinoculars(ctx, s, p, x, y, sc, ang) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.rect(side * 11 - 8, -12, 16, 24);
    ctx.fillStyle = hgradB(ctx); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    ellipse(ctx, side * 11, 12, 9, 4); ctx.fillStyle = '#20263a'; ctx.fill(); ctx.stroke();
    ellipse(ctx, side * 11, 12, 6, 2.5); ctx.fillStyle = '#7fd0ff'; ctx.fill();
    ellipse(ctx, side * 11 - 2, 11.5, 2, 1); ctx.fillStyle = '#fff'; ctx.fill();
  }
  ctx.beginPath(); ctx.rect(-4, -6, 8, 10); ctx.fillStyle = '#3a3f4a'; ctx.fill(); ctx.stroke();
  circle(ctx, 0, -2, 3); ctx.fillStyle = '#c0c4cc'; ctx.fill(); ctx.stroke();
  ctx.restore();
}
function hgradB(ctx) {
  const g = ctx.createLinearGradient(-20, 0, 20, 0);
  g.addColorStop(0, '#4b5260'); g.addColorStop(0.35, '#2a2f3a'); g.addColorStop(1, '#14171e');
  return g;
}

function drawArm(ctx, side, a, e, kind, s) {
  const P = armPts(side * SH_X, SH_Y - s.breath * 1.2, side, a, e, L1, L2);
  limb2(ctx, P.sx, P.sy, P.ex, P.ey, P.hx, P.hy, 24, 19, 16);
  const g = ctx.createLinearGradient(P.ex, P.ey, P.hx, P.hy);
  g.addColorStop(0, FUR); g.addColorStop(0.55, FUR); g.addColorStop(0.9, PAW); g.addColorStop(1, PAW);
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  hand(ctx, P.hx, P.hy, 12.5, armDir(side, P.f), kind, PAW, INK);
  // rolled short sleeve
  const mx = lerp(P.sx, P.ex, 0.62), my = lerp(P.sy, P.ey, 0.62);
  seg(ctx, P.sx, P.sy - 2, mx, my, 33, 30, segGrad(ctx, P.sx, P.sy, mx, my, 16, SHIRT, 0.15, 0.3), INK, 3);
  const cx = lerp(P.sx, P.ex, 0.6), cy = lerp(P.sy, P.ey, 0.6);
  seg(ctx, cx, cy, lerp(P.sx, P.ex, 0.72), lerp(P.sy, P.ey, 0.72), 32, 31, shade(SHIRT, 0.1), INK, 2.5);
  // shoulder patch
  if (s.quality > 0) {
    const px = lerp(P.sx, P.ex, 0.3), py = lerp(P.sy, P.ey, 0.3);
    ellipse(ctx, px, py, 7, 8); ctx.fillStyle = '#e9dcb8'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#2f5a1e'; ctx.beginPath(); ctx.moveTo(px, py - 5); ctx.lineTo(px + 4, py + 4); ctx.lineTo(px - 4, py + 4); ctx.closePath(); ctx.fill();
  }
  return P;
}

function ear(ctx, side, p, s) {
  const twitch = Math.max(0, Math.sin(s.t * 0.9 + side) - 0.92) * 4;
  ctx.save();
  ctx.translate(side * 38, -34);
  ctx.rotate(side * (0.5 + p.earRot * 0.8 + twitch * 0.3 - (p.earUp - 0.6) * 0.3));
  const h = 74 + p.earUp * 16;
  ctx.beginPath(); ctx.moveTo(-24, 8); ctx.quadraticCurveTo(-22, -h * 0.6, side * 3, -h); ctx.quadraticCurveTo(24, -h * 0.55, 25, 8); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, -h, 8, [[0, PAW], [0.28, FUR_D], [0.45, FUR], [1, FUR]]); ctx.fill();
  ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-14, 6); ctx.quadraticCurveTo(-12, -h * 0.45, side * 2, -h * 0.74); ctx.quadraticCurveTo(14, -h * 0.4, 15, 6); ctx.closePath();
  ctx.fillStyle = '#fbd9c4'; ctx.fill();
  if (s.quality > 0) {
    ctx.strokeStyle = CREAM; ctx.lineWidth = 2.5;
    ctx.beginPath(); for (let i = 0; i < 4; i++) { const yy = -4 - i * 9; ctx.moveTo(-9 + i, yy); ctx.lineTo(-2 + i, yy - 10); ctx.moveTo(10 - i, yy); ctx.lineTo(3 - i, yy - 10); } ctx.stroke();
  }
  ctx.restore();
}

function drawHat(ctx, s, p) {
  ctx.save();
  const lift = p.hatY * 30 + Math.max(0, Math.sin(s.moodT * 9)) * p.hatY * 8;
  ctx.translate(p.hatSlip * 6, -52 - lift + p.hatSlip * 16);
  ctx.rotate(-0.06 - p.hatTip * 0.18 + p.hatSlip * 0.25 + Math.sin(s.t * 1.1) * 0.01);
  // brim
  ellipse(ctx, 0, 0, 82, 15);
  ctx.fillStyle = vgrad(ctx, -15, 15, [[0, shade(HAT, 0.2)], [1, shade(HAT, -0.25)]]); ctx.fill();
  ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = rgba('#5b3c18', 0.6); ctx.lineWidth = 1.5; ellipse(ctx, 0, 0, 74, 12); ctx.stroke();
  ctx.restore();
  return lift;
}
function drawHatCrown(ctx, s, p, lift) {
  ctx.save();
  ctx.translate(p.hatSlip * 6, -52 - lift + p.hatSlip * 16);
  ctx.rotate(-0.06 - p.hatTip * 0.18 + p.hatSlip * 0.25 + Math.sin(s.t * 1.1) * 0.01);
  // campaign hat crown with the four pinches (Montana peak)
  ctx.beginPath();
  ctx.moveTo(-40, -2);
  ctx.bezierCurveTo(-44, -30, -34, -52, -18, -60);
  ctx.quadraticCurveTo(-10, -52, 0, -64);
  ctx.quadraticCurveTo(10, -52, 18, -60);
  ctx.bezierCurveTo(34, -52, 44, -30, 40, -2);
  ctx.quadraticCurveTo(0, 6, -40, -2);
  ctx.closePath();
  const g = ctx.createLinearGradient(-40, 0, 40, 0);
  g.addColorStop(0, shade(HAT, 0.25)); g.addColorStop(0.5, HAT); g.addColorStop(1, shade(HAT, -0.3));
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = rgba('#5b3c18', 0.7); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-14, -54); ctx.quadraticCurveTo(-8, -30, -16, -12); ctx.moveTo(14, -54); ctx.quadraticCurveTo(8, -30, 16, -12); ctx.moveTo(0, -60); ctx.lineTo(0, -40); ctx.stroke();
  // band with acorn pin
  ctx.beginPath(); ctx.moveTo(-41, -4); ctx.quadraticCurveTo(0, 4, 41, -4); ctx.lineTo(40, -14); ctx.quadraticCurveTo(0, -6, -40, -14); ctx.closePath();
  ctx.fillStyle = '#4a2c14'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, 26, -8, 5, 6); ctx.fillStyle = '#a0642a'; ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
  ellipse(ctx, 26, -13, 6, 3); ctx.fillStyle = '#6b4220'; ctx.fill(); ctx.stroke();
  ctx.restore();
}

function foxMouth(ctx, x, y, shape, open) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
  // philtrum
  ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x, y - 4); ctx.stroke();
  const openShape = (w, h, up) => {
    ctx.beginPath(); ctx.moveTo(x - w, y - 4 - up); ctx.quadraticCurveTo(x, y + 2, x + w, y - 4 - up);
    ctx.quadraticCurveTo(x + w * 0.6, y + h, x, y + h); ctx.quadraticCurveTo(x - w * 0.6, y + h, x - w, y - 4 - up); ctx.closePath();
    ctx.fillStyle = '#5a1a20'; ctx.fill();
    ctx.save(); ctx.clip(); ellipse(ctx, x, y + h, w * 0.6, h * 0.5); ctx.fillStyle = '#ef7c8a'; ctx.fill(); ctx.restore();
    ctx.stroke();
    // little fangs
    ctx.fillStyle = '#fffaf0'; ctx.lineWidth = 1.5;
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + sd * w * 0.55, y - 2 - up * 0.6); ctx.lineTo(x + sd * w * 0.38, y + 6); ctx.lineTo(x + sd * w * 0.25, y - 1 - up * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  };
  if (shape === 'grin') openShape(17, 18 + open * 6, 4);
  else if (shape === 'wail') openShape(14, 16 + open * 8, -4);
  else if (shape === 'teeth') { openShape(16, 10 + open * 6, 2); }
  else if (shape === 'o') { ellipse(ctx, x, y + 6, 7, 9 + open * 4); ctx.fillStyle = '#5a1a20'; ctx.fill(); ctx.stroke(); }
  else if (open > 0.15) openShape(13, 8 + open * 12, 1);
  else if (shape === 'frown') { ctx.beginPath(); ctx.moveTo(x - 14, y + 6); ctx.quadraticCurveTo(x - 7, y - 4, x, y - 4); ctx.quadraticCurveTo(x + 7, y - 4, x + 14, y + 6); ctx.stroke(); }
  else if (shape === 'flat') { ctx.beginPath(); ctx.moveTo(x - 12, y - 2); ctx.quadraticCurveTo(x, y - 6, x + 12, y - 2); ctx.stroke(); }
  else if (shape === 'smirk') { ctx.beginPath(); ctx.moveTo(x - 12, y - 3); ctx.quadraticCurveTo(x - 5, y + 2, x, y - 4); ctx.quadraticCurveTo(x + 8, y + 3, x + 16, y - 10); ctx.stroke(); }
  else { // 'w' smile
    ctx.beginPath(); ctx.moveTo(x - 16, y - 7); ctx.quadraticCurveTo(x - 8, y + 5, x, y - 4); ctx.quadraticCurveTo(x + 8, y + 5, x + 16, y - 7); ctx.stroke();
  }
  ctx.restore();
}

function drawHead(ctx, s, p) {
  const q = s.quality, lx = s.look.x, ly = s.look.y;
  const fx = lx * 5, fy = ly * 3;
  ear(ctx, -1, p, s); ear(ctx, 1, p, s);
  // head shape: rounded top, fluffy cheek tufts
  const head = () => {
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.bezierCurveTo(36, -56, 54, -32, 54, -6);
    ctx.lineTo(70, 12); ctx.lineTo(56, 16); ctx.lineTo(66, 30); ctx.lineTo(46, 30);
    ctx.bezierCurveTo(36, 46, 16, 54, 0, 56);
    ctx.bezierCurveTo(-16, 54, -36, 46, -46, 30);
    ctx.lineTo(-66, 30); ctx.lineTo(-56, 16); ctx.lineTo(-70, 12); ctx.lineTo(-54, -6);
    ctx.bezierCurveTo(-54, -32, -36, -56, 0, -56);
    ctx.closePath();
  };
  head();
  ctx.fillStyle = volume(ctx, -8, -14, 70, FUR, 0.2, 0.3); ctx.fill();
  // white cheeks + muzzle
  ctx.save(); head(); ctx.clip();
  ctx.beginPath();
  ctx.moveTo(-74, 6);
  ctx.quadraticCurveTo(-40, 0, -22 + fx, 10 + fy);
  ctx.quadraticCurveTo(-12 + fx, -4 + fy, fx, -2 + fy);
  ctx.quadraticCurveTo(12 + fx, -4 + fy, 22 + fx, 10 + fy);
  ctx.quadraticCurveTo(40, 0, 74, 6);
  ctx.lineTo(74, 70); ctx.lineTo(-74, 70); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, 0, 60, [[0, '#ffffff'], [1, '#f1dcc4']]); ctx.fill();
  // forehead blaze
  ctx.beginPath(); ctx.moveTo(-8 + fx, -50); ctx.quadraticCurveTo(fx, -10 + fy, 8 + fx, -50); ctx.closePath();
  ctx.fillStyle = rgba(shade(FUR, 0.3), 0.8); ctx.fill();
  if (p.flush > 0.01) { ctx.fillStyle = vgrad(ctx, -60, 0, [[0, rgba('#d01818', 0.45 * p.flush)], [1, rgba('#d01818', 0)]]); ctx.fillRect(-70, -60, 140, 60); }
  ctx.restore();
  band(ctx, head, rgba(FUR_D, 0.55), 12, -7, -5);
  if (q > 1) band(ctx, head, 'rgba(255,240,220,0.55)', 5, 3, 3);
  head(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // eyes (amber, almond)
  const eyeY = -8 + fy, eyeX = 23;
  const look = { x: lx + (p.lookX || 0) * 0.6, y: ly + (p.eyeDown || 0) * 0.5 };
  if (p.bin < 0.5) {
    for (const side of [-1, 1]) {
      const style = p.wink && side > 0 && p.eyes === 'normal' ? 'happy' : p.eyes;
      styledEye(ctx, side * eyeX + fx, eyeY, 12, style, side, {
        r: 12, iris: 0.66, irisColor: '#e0a020', look, blink: s.blink, lidTop: p.lid + 0.08,
        lidAngle: p.bt * 0.5 * -side - side * 0.12, skin: FUR, squint: p.sqz, ink: INK, pupil: 0.45,
      }, eye, s.t);
      // dark eye-liner flick
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(side * (eyeX + 11) + fx, eyeY - 2); ctx.lineTo(side * (eyeX + 18) + fx, eyeY - 8); ctx.stroke();
    }
  }
  for (const side of [-1, 1]) brow(ctx, side * 23 + fx, eyeY - 21 - (p.bin > 0.5 ? 6 : 0), 20, p.br, p.bt, side, shade(FUR_D, -0.2), 5);
  // muzzle bridge + nose
  ctx.strokeStyle = rgba('#c9a882', 0.9); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-6 + fx, 4 + fy); ctx.quadraticCurveTo(fx, 2 + fy, 6 + fx, 4 + fy); ctx.stroke();
  const nx = fx * 1.3, ny = 16 + fy;
  ctx.beginPath(); ctx.moveTo(nx - 10, ny - 4); ctx.quadraticCurveTo(nx, ny - 9, nx + 10, ny - 4); ctx.quadraticCurveTo(nx + 8, ny + 6, nx, ny + 8); ctx.quadraticCurveTo(nx - 8, ny + 6, nx - 10, ny - 4); ctx.closePath();
  ctx.fillStyle = '#1d1416'; ctx.fill();
  ellipse(ctx, nx - 3, ny - 3, 3.5, 2); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  foxMouth(ctx, nx, ny + 20, p.mouth, clamp(p.mo + s.talk));
  // whiskers (twitch)
  if (q > 0) {
    const tw = Math.sin(s.t * 3) * 0.05;
    ctx.strokeStyle = 'rgba(40,25,20,0.7)'; ctx.lineWidth = 1.3;
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const a = side * (0.15 - i * 0.18 + tw);
      ctx.beginPath(); ctx.moveTo(nx + side * 14, ny + 10 + i * 4); ctx.lineTo(nx + side * 14 + side * Math.cos(a) * 34, ny + 10 + i * 4 + Math.sin(a) * 34 * side); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(60,30,20,0.6)';
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { circle(ctx, nx + side * (12 + i * 5), ny + 9 + (i % 2) * 4, 1.2); ctx.fill(); }
  }
  // blush
  ellipse(ctx, -34 + fx, 18 + fy, 9, 5); ctx.fillStyle = 'rgba(255,120,120,0.3)'; ctx.fill();
  ellipse(ctx, 34 + fx, 18 + fy, 9, 5); ctx.fill();
  if (p.hatHand < 0.5) { const lift = drawHat(ctx, s, p); drawHatCrown(ctx, s, p, lift); }
}

// leaf whirlwind for the attack flourish
function drawLeafStorm(ctx, s, k, front) {
  if (k <= 0.01) return;
  const cols = ['#e0762b', '#f2b134', '#8fb339', '#c2410c'];
  for (let i = 0; i < 18; i++) {
    const a = s.t * 5 + i * 0.7, r = 90 + (i % 5) * 22;
    const z = Math.sin(a);
    if ((z > 0) !== front) continue;
    const x = Math.cos(a) * r * k, y = -170 - (i % 6) * 34 + Math.sin(a * 0.5) * 20;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a * 2 + i);
    ctx.globalAlpha *= clamp(k * 1.5);
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(7, 0, 0, 9); ctx.quadraticCurveTo(-7, 0, 0, -9);
    ctx.fillStyle = cols[i % 4]; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
}

// ------------------------------------------------------------------ draw
function draw(ctx, s) {
  const p = rigPose(s, MOODS, BASE);
  const q = s.quality;
  ctx.save();
  if (p.alpha !== undefined) ctx.globalAlpha *= p.alpha;
  const air = Math.min(0, p.y);
  contactShadow(ctx, p.x * 0.8 - 30, 0, 140 * (1 + air / 400), 18, 0.35 * (1 + air / 250));
  if (s.action === 'attack') drawLeafStorm(ctx, s, p.atkK || 0, false);

  const hx = p.x, hy = HIP_Y + p.y + p.sq * 30;
  const footY = Math.min(0, p.y * 0.95);
  const fL = { x: p.x * 0.85 - 28 - p.st, y: footY - (p.y < -5 ? p.kl * 22 : 0) };
  const fR = { x: p.x * 0.85 + 28 + p.st, y: footY - (p.y < -5 ? p.kr * 22 : 0) };
  drawTail(ctx, s, p, hx, hy);
  drawLeg(ctx, hx - 19, hy, fL.x, fL.y, -1, p);
  drawLeg(ctx, hx + 19, hy, fR.x, fR.y, 1, p);
  drawBoot(ctx, fL.x, fL.y, -1);
  drawBoot(ctx, fR.x, fR.y, 1);

  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(p.rot); ctx.scale(1 + p.sq * 0.4, 1 - p.sq + s.breath * 0.006);
  // trousers top / seat
  ctx.beginPath(); ctx.moveTo(-42, -4); ctx.lineTo(42, -4); ctx.quadraticCurveTo(46, 16, 34, 26); ctx.lineTo(-34, 26); ctx.quadraticCurveTo(-46, 16, -42, -4); ctx.closePath();
  ctx.fillStyle = KHAKI; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  drawTorso(ctx, s, p);
  // binoculars on the chest (or raised to the eyes when p.bin)
  const headY = SH_Y - 12 + p.hy - s.breath * 1.5;
  const binY = lerp(SH_Y + 38, headY - 54 - 8, p.bin);
  if (p.bin < 0.5) {
    ctx.strokeStyle = '#3b2616'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-14, SH_Y - 4); ctx.lineTo(-10, binY - 10); ctx.moveTo(14, SH_Y - 4); ctx.lineTo(10, binY - 10); ctx.stroke();
    drawBinoculars(ctx, s, p, 0, binY, 0.95, Math.sin(s.t * 1.7) * 0.05 - p.rot);
  }
  drawArm(ctx, -1, p.la, p.le, p.lh, s);
  ctx.save();
  ctx.translate(p.hx + s.look.x * 2, headY);
  ctx.rotate(p.ht + s.look.x * 0.05);
  ctx.translate(0, -54);
  drawHead(ctx, s, p);
  emote(ctx, p.emote, 0, -6, 60, s.t, p.emoteA, q);
  ctx.restore();
  if (p.bin >= 0.5) {
    ctx.strokeStyle = '#3b2616'; ctx.lineWidth = 3;
    drawBinoculars(ctx, s, p, p.hx, binY + 6, 1.25, Math.PI);
  }
  const R = drawArm(ctx, 1, p.ra, p.re, p.rh, s);
  if (p.hatHand > 0.5) { ctx.save(); ctx.translate(R.hx, R.hy - 8); ctx.rotate(Math.sin(s.t * 9) * 0.3); ctx.translate(0, 50); drawHatCrown(ctx, s, Object.assign({}, p, { hatY: 0, hatSlip: 0 }), 0); ctx.restore(); }
  ctx.restore();

  if (s.action === 'attack') drawLeafStorm(ctx, s, p.atkK || 0, true);
  if (p.hitK) impact(ctx, p.x + 60, -290, 40, p.hitK);
  ctx.restore();
}

export default {
  id: 'fenn',
  name: { en: 'Fenn the Fox', sv: 'Räven Fenn' },
  title: { en: 'The Forest Ranger', sv: 'Skogvaktaren' },
  bio: {
    en: 'Fenn keeps watch over every trail, tree and toadstool in the woods. Sharp ears, sharper eyes, and a tail that gives away exactly what Fenn is thinking.',
    sv: 'Fenn vakar över varje stig, träd och flugsvamp i skogen. Vassa öron, ännu vassare ögon och en svans som avslöjar precis vad Fenn tänker.',
  },
  lines: {
    greet: {
      en: ['Welcome to the woods, hiker!', 'Mind the trail markers — and my Xs!', 'Fresh pine air and a fresh game!', 'Ranger Fenn, at your service.', 'Tracks say you came to play!'],
      sv: ['Välkommen till skogen, vandrare!', 'Akta stigmarkeringarna — och mina kryss!', 'Frisk tallluft och ett nytt parti!', 'Skogvaktare Fenn, till er tjänst.', 'Spåren säger att du kom för att spela!'],
    },
    taunt: {
      en: ['Outfoxed you!', 'Sly move, if I say so myself.', 'I spotted that a mile away.', 'Clever as a fox — literally!', 'You\'re barking up the wrong tree!'],
      sv: ['Där blev du lurad av en räv!', 'Listigt drag, om jag får säga det själv.', 'Det såg jag på en kilometers håll.', 'Slug som en räv — bokstavligen!', 'Du skäller under fel träd!'],
    },
    worried: {
      en: ['My ears are tingling… trouble!', 'Hmm, fresh tracks. Yours.', 'That move ruffled my fur!', 'Uh-oh, wrong trail!', 'Steady, Fenn, steady…'],
      sv: ['Det pirrar i öronen… fara!', 'Hmm, färska spår. Dina.', 'Det draget burrade upp min päls!', 'Oj då, fel stig!', 'Lugn, Fenn, lugn…'],
    },
    lose: {
      en: ['Well… I\'m lost in my own forest.', 'You out-foxed the fox!', 'Hat off to you, hiker.', 'Time for a long nap in the den.', 'Fair and square. Good tracking!'],
      sv: ['Tja… jag har gått vilse i min egen skog.', 'Du lurade räven!', 'Hatten av för dig, vandrare.', 'Dags för en lång tupplur i lyan.', 'Ärligt och rättvist. Bra spårat!'],
    },
    win: {
      en: ['Forest wins again!', 'Better luck on the next trail!', 'Never challenge a fox in the woods!', 'Tail up — victory!', 'Stay safe out there, hiker!'],
      sv: ['Skogen vinner igen!', 'Bättre lycka på nästa stig!', 'Utmana aldrig en räv i skogen!', 'Svansen upp — seger!', 'Var försiktig där ute, vandrare!'],
    },
  },
  color: '#e2762c',
  boss: false,
  height: 410,
  width: 320,
  head: { x: 0, y: -312, r: 64 },
  draw,
};
