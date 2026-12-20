// Conductor Clockwork — railway stationmaster (scene: station).
import {
  TAU, clamp, lerp, shade, rgba, ellipse, circle, blob, curve, roundRect, volume, vgrad, contactShadow, eye, mouth, glow,
} from '../kit.js';
import {
  INK, rigPose, armPts, armDir, seg, segGrad, limb2, tube, hand, styledEye, emote, impact, sparkle, band, ik, knee, pattern,
} from './_kitB.js';

const SKIN = '#f1c3a1';
const SKIN_D = '#c98d6b';
const NAVY = '#24345e';
const NAVY_D = '#141d38';
const BRASS = '#e8b84a';
const WHITE_H = '#eef0f4';
const HAIR = '#d9dbe2';
const RED = '#c0392b';

const HIP_Y = -142;
const SH_X = 50, SH_Y = -108;
const L1 = 54, L2 = 52;

// ------------------------------------------------------------------ poses
const lantern = (t, sw = 0.1) => ({ la: 0.22 + Math.sin(t * 1.4) * sw * 0.5, le: 0.05, lh: 'hold' });
const watchHold = (x, y) => { const r = ik(1, SH_X, SH_Y, x, y, L1, L2, 1); return { ra: r.a, re: r.e, rh: 'hold', watch: 1 }; };
const MOODS = {
  idle: (t) => Object.assign(lantern(t), watchHold(34, -62), {
    rot: Math.sin(t * 0.8) * 0.015, ht: Math.sin(t * 0.6) * 0.04, mustache: 0.2, mouth: 'smile', glanceWatch: Math.sin(t * 0.5) > 0.7 ? 1 : 0,
  }),
  think: (t) => Object.assign(lantern(t), watchHold(22, -122), {
    ht: 0.1, hy: 4, br: 0.4, bt: -0.15, browL: 0.8, lid: 0.3, mouth: 'flat', mustache: -0.1 + Math.sin(t * 6) * 0.15, emote: 'think', lookWatch: 1,
  }),
  happy: (t) => ({
    y: -Math.abs(Math.sin(t * 5)) * 7, la: 2.3 + Math.sin(t * 10) * 0.35, le: 0.2, lh: 'hold', ra: 0.9, re: 1.4, rh: 'open',
    belly: Math.sin(t * 10), br: 0.6, mouth: 'grin', eyes: 'happy', mustache: 0.9, emote: 'sparkle', ht: Math.sin(t * 5) * 0.05,
  }),
  sad: (t) => Object.assign(lantern(t, 0.02), {
    y: 4, hy: 10, ht: 0.12, ra: 0.06, re: 0.05, rh: 'open', capTip: 0.6, br: 0.3, bt: -0.42, lid: 0.45, mouth: 'frown', mustache: -0.9, emote: 'sweat', eyeDown: 1,
  }),
  angry: (t) => {
    const r = ik(1, SH_X, SH_Y, 74, -170 + Math.sin(t * 16) * 8, L1, L2, 1);
    return Object.assign(lantern(t, 0.3), { x: Math.sin(t * 38) * 1.5, rot: 0.04, hy: 3, ra: r.a, re: r.e, rh: 'fist', br: -0.8, bt: 0.45, lid: 0.25,
      mouth: 'teeth', mustache: 0.4 + Math.sin(t * 20) * 0.3, emote: 'angry', flush: 1, st: 6 });
  },
  taunt: (t) => {
    const r = ik(1, SH_X, SH_Y, 8, -138, L1, L2, 1);
    return Object.assign(lantern(t, 0.4), { la: 1.5 + Math.sin(t * 6) * 0.3, le: 0.6, ra: r.a, re: r.e, rh: 'hold', whistle: 1, puff: 0.6 + 0.4 * Math.abs(Math.sin(t * 7)),
      ht: -0.08, rot: -0.04, br: 0.6, bt: 0.2, lid: 0.35, mouth: 'o', mustache: 0.6, emote: '' });
  },
  surprised: (t) => ({
    y: -6, hy: -8, la: 1.3, le: 0.5, lh: 'hold', ra: 1.3, re: 0.7, rh: 'open', capPop: 1, br: 1, mouth: 'o', eyes: 'wide', mustache: 1.2, emote: 'shock', watchDrop: 1,
  }),
  win: (t) => ({
    y: -Math.abs(Math.sin(t * 4.5)) * 14, la: 2.6 + Math.sin(t * 9) * 0.15, le: 0.2, lh: 'hold', ra: 2.55, re: 0.3, rh: 'hold', capInHand: 1,
    belly: Math.sin(t * 9), br: 0.8, mouth: 'grin', mo: 0.3, eyes: 'happy', mustache: 1, emote: 'sparkle', ht: Math.sin(t * 4.5) * 0.06,
  }),
  lose: (t) => Object.assign(lantern(t, 0.02), {
    y: 16, hy: 14, ht: 0.22 + Math.sin(t * 1.3) * 0.04, kl: 0.4, kr: 0.4, kin: 1, la: 0.04, ra: 0.04, re: -0.05, rh: 'open',
    capTip: 1, br: 0.3, bt: -0.5, lid: 0.55, mouth: 'wail', mo: 0.3, mustache: -1.1, emote: 'tears', eyeDown: 1, lanternOff: 1,
  }),
};
const BASE = { watch: 0, watchDrop: 0, whistle: 0, puff: 0, capTip: 0, capPop: 0, capInHand: 0, mustache: 0, belly: 0, browL: 0, flush: 0,
  eyeDown: 0, lookWatch: 0, glanceWatch: 0, lanternOff: 0 };

// ------------------------------------------------------------------ textures
function serge(ctx) {
  return pattern(ctx, 'cond-serge', 10, 10, (g) => {
    g.strokeStyle = 'rgba(255,255,255,0.045)'; g.lineWidth = 1.2;
    for (let i = -10; i < 20; i += 3.3) { g.beginPath(); g.moveTo(i, 10); g.lineTo(i + 10, 0); g.stroke(); }
  }, 'rgba(0,0,0,0)');
}

// ------------------------------------------------------------------ pieces
function drawLeg(ctx, hx, hy, fx, fy, side, p) {
  const kn = knee(hx, hy, fx, fy, 72, 70, side, (side < 0 ? p.kl : p.kr) * 18);
  if (p.kin) { const mx = (hx + fx) / 2; kn.x = mx + (kn.x - mx) * (1 - 1.15 * p.kin); }
  limb2(ctx, hx, hy, kn.x, kn.y, fx, fy - 12, 38, 32, 30);
  ctx.fillStyle = segGrad(ctx, hx, hy, fx, fy, 18, NAVY, 0.18, 0.3); ctx.fill();
  ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // gold side stripe
  ctx.strokeStyle = BRASS; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hx + side * 15, hy + 10); ctx.quadraticCurveTo(kn.x + side * 14, kn.y, fx + side * 13, fy - 14); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(kn.x - 9, kn.y + 2); ctx.quadraticCurveTo(kn.x, kn.y + 7, kn.x + 9, kn.y + 2); ctx.stroke();
  return kn;
}

function drawShoe(ctx, fx, fy, side) {
  ctx.save(); ctx.translate(fx, fy);
  ctx.beginPath();
  ctx.moveTo(-18, -14); ctx.lineTo(14, -14);
  ctx.quadraticCurveTo(side * 30 + 4, -12, side * 30 + 2, -2); ctx.lineTo(side * 30 + 2, 1); ctx.lineTo(-19, 1); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, -14, 2, [[0, '#3a3a44'], [1, '#0d0d12']]); ctx.fill(); ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, side * 18, -8, 7, 3, side * -0.2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
  ctx.fillStyle = '#5b3a22'; ctx.fillRect(-19, -1, side > 0 ? 50 : 22, 3);
  ctx.restore();
}

function drawCoat(ctx, s, p) {
  const q = s.quality, br = s.breath * 1.3, bel = p.belly * 3;
  const coat = () => {
    ctx.beginPath();
    ctx.moveTo(-50, SH_Y + 2 - br);
    ctx.quadraticCurveTo(0, SH_Y - 12 - br, 50, SH_Y + 2 - br);
    ctx.bezierCurveTo(60, -70, 66 + bel, -30, 58, 4);
    ctx.lineTo(60, 48); ctx.quadraticCurveTo(30, 54, 4, 46);
    ctx.lineTo(-4, 46); ctx.quadraticCurveTo(-30, 54, -60, 48);
    ctx.lineTo(-58, 4);
    ctx.bezierCurveTo(-66 - bel, -30, -60, -70, -50, SH_Y + 2 - br);
    ctx.closePath();
  };
  coat();
  ctx.fillStyle = volume(ctx, -14, -60, 110, NAVY, 0.22, 0.45); ctx.fill();
  if (q > 0) { ctx.fillStyle = serge(ctx); ctx.fill(); }
  band(ctx, coat, 'rgba(0,0,10,0.4)', 18, -9, -3);
  band(ctx, coat, 'rgba(160,190,255,0.35)', 5, 3, 2);
  coat(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // coat skirt split + side folds
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, 46); ctx.moveTo(-40, 14); ctx.quadraticCurveTo(-44, 30, -42, 48); ctx.moveTo(40, 14); ctx.quadraticCurveTo(44, 30, 42, 48); ctx.stroke();
  // double-breasted front: lapel line + two rows of brass buttons
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-20, SH_Y + 14 - br); ctx.quadraticCurveTo(14, -50, 12, 8); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    for (const x of [-20, 22]) {
      const y = -80 + i * 22, bx = x + (i === 0 ? (x < 0 ? 2 : -2) : 0) + bel * (x > 0 ? 0.3 : -0.3);
      circle(ctx, bx, y, 4.6); ctx.fillStyle = volume(ctx, bx, y, 4.6, BRASS, 0.5, 0.35); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
      if (q > 0) { circle(ctx, bx - 1.3, y - 1.3, 1.2); ctx.fillStyle = '#fff8d8'; ctx.fill(); }
    }
  }
  // belt
  ctx.beginPath(); ctx.moveTo(-60, -4); ctx.quadraticCurveTo(0, 4, 60, -4); ctx.lineTo(60, 8); ctx.quadraticCurveTo(0, 16, -60, 8); ctx.closePath();
  ctx.fillStyle = '#121212'; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
  roundRect(ctx, -10, -2, 20, 15, 3); ctx.fillStyle = volume(ctx, 0, 5, 12, BRASS, 0.4, 0.3); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  // high collar with gold trim + red neckerchief
  ctx.beginPath(); ctx.moveTo(-24, SH_Y - 6 - br); ctx.lineTo(-20, SH_Y + 14 - br); ctx.lineTo(0, SH_Y + 6 - br); ctx.lineTo(20, SH_Y + 14 - br); ctx.lineTo(24, SH_Y - 6 - br); ctx.quadraticCurveTo(0, SH_Y - 16 - br, -24, SH_Y - 6 - br);
  ctx.fillStyle = NAVY_D; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = BRASS; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-22, SH_Y - 3 - br); ctx.lineTo(-19, SH_Y + 10 - br); ctx.moveTo(22, SH_Y - 3 - br); ctx.lineTo(19, SH_Y + 10 - br); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, SH_Y + 4 - br); ctx.lineTo(8, SH_Y + 4 - br); ctx.lineTo(0, SH_Y + 20 - br); ctx.closePath();
  ctx.fillStyle = RED; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
}

function drawEpaulette(ctx, side, s, p) {
  ctx.save(); ctx.translate(side * (SH_X - 4), SH_Y - s.breath * 1.3 + 2);
  ellipse(ctx, 0, 0, 20, 9, side * 0.12);
  ctx.fillStyle = volume(ctx, 0, 0, 20, BRASS, 0.4, 0.35); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  // swinging fringe
  const sw = Math.sin(s.t * 2.5 + side) * 2 - p.rot * 20;
  ctx.strokeStyle = BRASS; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 7; i++) { const x = -15 + i * 5; ctx.moveTo(x, 6); ctx.lineTo(x + sw, 18 + (i % 2) * 2); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(80,50,0,0.6)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 5, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}

function drawArm(ctx, side, a, e, kind, s) {
  const P = armPts(side * SH_X, SH_Y - s.breath * 1.3, side, a, e, L1, L2);
  limb2(ctx, P.sx, P.sy, P.ex, P.ey, P.hx, P.hy, 30, 25, 22);
  ctx.fillStyle = segGrad(ctx, P.sx, P.sy, P.hx, P.hy, 16, NAVY, 0.2, 0.3); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // cuff with gold rings
  const cx = lerp(P.ex, P.hx, 0.82), cy = lerp(P.ey, P.hy, 0.82);
  seg(ctx, lerp(P.ex, P.hx, 0.72), lerp(P.ey, P.hy, 0.72), cx, cy, 24, 24, NAVY_D, INK, 2.5);
  ctx.strokeStyle = BRASS; ctx.lineWidth = 2;
  const dx = P.hx - P.ex, dy = P.hy - P.ey, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  for (const u of [0.76, 0.8]) { const x = lerp(P.ex, P.hx, u), y = lerp(P.ey, P.hy, u); ctx.beginPath(); ctx.moveTo(x - nx * 11, y - ny * 11); ctx.lineTo(x + nx * 11, y + ny * 11); ctx.stroke(); }
  hand(ctx, P.hx, P.hy, 12.5, armDir(side, P.f), kind, '#f6f6f6', INK, true);
  return P;
}

function drawLantern(ctx, s, p, x, y, swing) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(swing);
  const on = 1 - p.lanternOff;
  const flare = (p.atkK || 0);
  if (on > 0.01 && s.quality > 0) glow(ctx, 0, 34, 70 + flare * 80, '#ffcc55', 0.35 * on + flare * 0.3);
  // handle
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 6, 12, Math.PI, 0); ctx.stroke();
  // top cap
  ctx.beginPath(); ctx.moveTo(-14, 10); ctx.lineTo(14, 10); ctx.lineTo(10, 2); ctx.lineTo(-10, 2); ctx.closePath();
  ctx.fillStyle = '#2b2f3a'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  // glass with flame
  roundRect(ctx, -13, 10, 26, 36, 5);
  const g = ctx.createLinearGradient(0, 10, 0, 46);
  g.addColorStop(0, on ? '#fff3c4' : '#7a6a50'); g.addColorStop(1, on ? '#ff8f2a' : '#4a3a2a');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
  if (on > 0.01) {
    const fl = 1 + Math.sin(s.t * 17) * 0.12 + Math.sin(s.t * 23) * 0.08;
    ctx.beginPath(); ctx.moveTo(0, 22 - 8 * fl); ctx.quadraticCurveTo(6, 32, 0, 38); ctx.quadraticCurveTo(-6, 32, 0, 22 - 8 * fl);
    ctx.fillStyle = '#ffffff'; ctx.fill();
  }
  // red signal half
  ctx.save(); roundRect(ctx, -13, 10, 26, 36, 5); ctx.clip();
  ctx.fillStyle = 'rgba(220,30,30,0.35)'; ctx.fillRect(4, 10, 10, 36); ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-5, 10); ctx.lineTo(-5, 46); ctx.moveTo(5, 10); ctx.lineTo(5, 46); ctx.stroke();
  // base
  ctx.beginPath(); ctx.rect(-15, 46, 30, 7); ctx.fillStyle = '#2b2f3a'; ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawWatch(ctx, s, p, x, y, sc) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  circle(ctx, 0, 0, 14);
  ctx.fillStyle = volume(ctx, 0, 0, 14, BRASS, 0.5, 0.35); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, 0, 0, 10.5); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); ctx.lineTo(Math.cos(a) * 9.8, Math.sin(a) * 9.8); } ctx.stroke();
  // ticking hands (the second hand jumps once a second)
  const tick = Math.floor(s.t) + easeTick(s.t - Math.floor(s.t));
  const sa = tick * TAU / 60 - Math.PI / 2, ma = s.t * TAU / 600 - Math.PI / 2;
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ma) * 6, Math.sin(ma) * 6); ctx.stroke();
  ctx.strokeStyle = RED; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(sa) * 9, Math.sin(sa) * 9); ctx.stroke();
  circle(ctx, 0, 0, 1.6); ctx.fillStyle = INK; ctx.fill();
  // crown
  ctx.beginPath(); ctx.rect(-3, -19, 6, 5); ctx.fillStyle = BRASS; ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
  ellipse(ctx, -5, -6, 4, 2, -0.6); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
  ctx.restore();
}
const easeTick = (f) => (f < 0.12 ? Math.sin((f / 0.12) * Math.PI / 2) : 1);

function drawCap(ctx, s, p, inHand = false) {
  ctx.save();
  if (!inHand) {
    const pop = p.capPop * (16 + Math.abs(Math.sin(s.moodT * 10)) * 10 * Math.exp(-s.moodT * 2));
    ctx.translate(0, -44 - pop + p.capTip * 10);
    ctx.rotate(-0.05 + p.capTip * 0.12);
  }
  // crown (flat-topped, slightly wider at the top)
  ctx.beginPath();
  ctx.moveTo(-48, 2); ctx.lineTo(-56, -30); ctx.quadraticCurveTo(0, -46, 56, -30); ctx.lineTo(48, 2); ctx.quadraticCurveTo(0, 10, -48, 2); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, -42, 6, [[0, shade(NAVY, 0.2)], [1, NAVY_D]]); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, 0, -36, 56, 9); ctx.fillStyle = shade(NAVY, 0.15); ctx.fill(); ctx.stroke();
  // band with gold braid
  ctx.beginPath(); ctx.moveTo(-49, -2); ctx.quadraticCurveTo(0, 6, 49, -2); ctx.lineTo(50, -14); ctx.quadraticCurveTo(0, -6, -50, -14); ctx.closePath();
  ctx.fillStyle = '#0d1226'; ctx.fill(); ctx.stroke();
  ctx.strokeStyle = BRASS; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-48, -6); ctx.quadraticCurveTo(0, 2, 48, -6); ctx.stroke();
  // winged-wheel badge
  ctx.save(); ctx.translate(0, -18);
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sd * 6, 0); ctx.quadraticCurveTo(sd * 18, -10, sd * 24, -4); ctx.quadraticCurveTo(sd * 16, -2, sd * 20, 2); ctx.quadraticCurveTo(sd * 12, 2, sd * 6, 4); ctx.closePath();
    ctx.fillStyle = BRASS; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
  }
  circle(ctx, 0, 0, 8); ctx.fillStyle = volume(ctx, 0, 0, 8, BRASS, 0.5, 0.3); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + s.t * 0.5; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 6, Math.sin(a) * 6); } ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
  // glossy visor
  ctx.beginPath(); ctx.moveTo(-46, 0); ctx.quadraticCurveTo(0, 22, 46, 0); ctx.quadraticCurveTo(0, 10, -46, 0); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, 0, 16, [[0, '#30303a'], [1, '#050508']]); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-26, 7); ctx.quadraticCurveTo(-6, 12, 12, 10); ctx.stroke();
  sparkle(ctx, 4, -18, 5 * (0.5 + 0.5 * Math.sin(s.t * 2)), '#ffffff');
  ctx.restore();
}

function drawMoustache(ctx, s, p, x, y, open) {
  const m = p.mustache; // -1 droop .. 1 curled up
  const tw = Math.sin(s.t * 2.2) * 0.06;
  ctx.save(); ctx.translate(x, y - open * 3);
  for (const side of [-1, 1]) {
    ctx.save(); ctx.scale(side, 1); ctx.rotate(-m * 0.18 + tw * side);
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.bezierCurveTo(12, -12, 30, -10, 40, -2 - m * 8);
    ctx.bezierCurveTo(48, -6 - m * 16, 54, -16 - m * 12, 48, -22 - m * 10);
    ctx.bezierCurveTo(56, -14 - m * 10, 54, 2 - m * 6, 42, 8 - m * 4);
    ctx.bezierCurveTo(30, 14, 12, 12, 0, 6);
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, -14, 12, [[0, '#ffffff'], [1, '#b9bcc8']]); ctx.fill();
    ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();
    if (s.quality > 0) {
      ctx.strokeStyle = 'rgba(120,124,140,0.8)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(8 + i * 8, -2 + i); ctx.quadraticCurveTo(14 + i * 8, 4, 18 + i * 8, 8); } ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawHead(ctx, s, p, bald) {
  const q = s.quality, lx = s.look.x, ly = s.look.y;
  const fx = lx * 4, fy = ly * 3;
  // ears
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 49, 2, 9, 13); ctx.fillStyle = SKIN; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(side * 49, 2, 5, side > 0 ? -1.2 : 1.9, side > 0 ? 1.2 : 4.4); ctx.lineWidth = 1.5; ctx.stroke();
  }
  const face = () => {
    ctx.beginPath();
    ctx.moveTo(-46, -16);
    ctx.bezierCurveTo(-50, 24, -32, 50, 0, 52);
    ctx.bezierCurveTo(32, 50, 50, 24, 46, -16);
    ctx.bezierCurveTo(44, -60, -44, -60, -46, -16);
    ctx.closePath();
  };
  face();
  ctx.fillStyle = volume(ctx, -6, -6, 60, SKIN, 0.22, 0.25); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  band(ctx, face, rgba(SKIN_D, 0.45), 12, -7, -4);
  if (q > 1) band(ctx, face, 'rgba(255,240,220,0.55)', 5, 3, 3);
  if (p.flush > 0.01) {
    ctx.save(); face(); ctx.clip();
    ctx.fillStyle = vgrad(ctx, -56, 20, [[0, rgba('#e02020', 0.55 * p.flush)], [1, rgba('#e02020', 0.1 * p.flush)]]); ctx.fillRect(-50, -60, 100, 90); ctx.restore();
  }
  if (bald) {
    ctx.strokeStyle = HAIR; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, -50); ctx.quadraticCurveTo(-2, -62, 6, -64); ctx.moveTo(4, -50); ctx.quadraticCurveTo(8, -60, 14, -58); ctx.stroke();
    ellipse(ctx, -14, -38, 10, 5, -0.4); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
  }
  // mutton-chop sideburns
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 40, -26);
    ctx.bezierCurveTo(side * 54, -6, side * 56, 22, side * 42, 40);
    ctx.quadraticCurveTo(side * 30, 44, side * 20, 30);
    ctx.bezierCurveTo(side * 30, 22, side * 34, 0, side * 32, -22);
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, -26, 44, [[0, '#f4f5f8'], [1, '#aeb2c0']]); ctx.fill(); ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();
    if (q > 0) {
      ctx.strokeStyle = 'rgba(120,124,140,0.7)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(side * (36 + i * 3), -10 + i * 10); ctx.lineTo(side * (42 + i * 2), -2 + i * 10); } ctx.stroke();
    }
  }
  // eyes
  const eyeY = -6 + fy, eyeX = 18;
  const look = p.lookWatch ? { x: 0.3, y: 0.9 } : { x: lx + (p.lookX || 0) * 0.6 + p.glanceWatch * 0.4, y: ly + p.eyeDown * 0.5 + p.glanceWatch * 0.8 };
  for (const side of [-1, 1]) {
    styledEye(ctx, side * eyeX + fx, eyeY, 9.5, p.eyes, side, {
      r: 9.5, iris: 0.66, irisColor: '#4b6fa8', look, blink: s.blink, lidTop: p.lid + 0.1, lidAngle: p.bt * 0.5 * -side, skin: SKIN, squint: p.sqz, ink: INK,
    }, eye, s.t);
    // bushy brows
    const raise = p.br + (side < 0 ? p.browL * 0.5 : 0);
    ctx.save(); ctx.translate(side * eyeX + fx, eyeY - 18 - raise * 6); ctx.rotate(p.bt * -side * 0.9);
    ctx.beginPath(); ctx.moveTo(-14, 4); ctx.quadraticCurveTo(-10, -8, 2, -8); ctx.quadraticCurveTo(14, -8, 17, 0); ctx.lineTo(12, -1); ctx.lineTo(14, 4); ctx.quadraticCurveTo(0, 0, -14, 4); ctx.closePath();
    ctx.fillStyle = HAIR; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }
  // nose (big, rosy)
  ellipse(ctx, fx * 1.2, 12 + fy, 11, 9); ctx.fillStyle = volume(ctx, fx * 1.2, 12 + fy, 11, '#f0a08a', 0.35, 0.2); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, fx * 1.2 - 3, 9 + fy, 3, 2); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
  // cheeks
  ellipse(ctx, -27 + fx, 16 + fy, 9, 6); ctx.fillStyle = 'rgba(255,100,90,0.35)'; ctx.fill();
  ellipse(ctx, 27 + fx, 16 + fy, 9, 6); ctx.fill();
  // mouth below the moustache
  const open = clamp(p.mo + s.talk);
  if (p.whistle > 0.5) {
    // puffed cheeks + whistle
    const pf = p.puff;
    for (const side of [-1, 1]) { ellipse(ctx, side * 22 + fx, 26 + fy, 12 + pf * 5, 10 + pf * 4); ctx.fillStyle = volume(ctx, side * 22 + fx, 24 + fy, 14, '#f5b49a', 0.3, 0.2); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); }
  } else {
    mouth(ctx, fx, 36 + fy, 22, p.mouth, open, { ink: INK, inside: '#6a1a24' });
  }
  drawMoustache(ctx, s, p, fx, 26 + fy, open * (p.whistle > 0.5 ? 0 : 1));
}

function drawSteam(ctx, s, k, x, y, dir) {
  if (k <= 0.01) return;
  ctx.save(); ctx.globalAlpha *= clamp(k);
  for (let i = 0; i < 6; i++) {
    const ph = (s.t * 1.4 + i / 6) % 1;
    const px = x + dir * ph * 110, py = y - ph * 50 + Math.sin(i * 2 + s.t * 3) * 6, r = 6 + ph * 18;
    circle(ctx, px, py, r); ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - ph)})`; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const ga0 = ctx.globalAlpha;
  for (let i = 0; i < 3; i++) {
    const ph = (s.t * 2 + i / 3) % 1, r = 20 + ph * 50;
    ctx.globalAlpha = ga0 * clamp(k) * (1 - ph);
    ctx.beginPath(); ctx.arc(x, y, r, dir > 0 ? -0.6 : Math.PI - 0.6, dir > 0 ? 0.6 : Math.PI + 0.6); ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ draw
function draw(ctx, s) {
  const p = rigPose(s, MOODS, BASE);
  const q = s.quality;
  ctx.save();
  if (p.alpha !== undefined) ctx.globalAlpha *= p.alpha;
  const air = Math.min(0, p.y);
  contactShadow(ctx, p.x * 0.8 - 10, 0, 130 * (1 + air / 400), 18, 0.35 * (1 + air / 250));

  const hx = p.x, hy = HIP_Y + p.y + p.sq * 30;
  const footY = Math.min(0, p.y * 0.95);
  const fL = { x: p.x * 0.85 - 30 - p.st, y: footY - (p.y < -5 ? p.kl * 20 : 0) };
  const fR = { x: p.x * 0.85 + 30 + p.st, y: footY - (p.y < -5 ? p.kr * 20 : 0) };
  drawLeg(ctx, hx - 22, hy, fL.x, fL.y, -1, p);
  drawLeg(ctx, hx + 22, hy, fR.x, fR.y, 1, p);
  drawShoe(ctx, fL.x, fL.y, -1);
  drawShoe(ctx, fR.x, fR.y, 1);

  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(p.rot); ctx.scale(1 + p.sq * 0.4, 1 - p.sq + s.breath * 0.006);
  drawCoat(ctx, s, p);
  // whistle on its chain around the neck (when not in use)
  const R = armPts(SH_X, SH_Y - s.breath * 1.3, 1, p.ra, p.re, L1, L2);
  const L = armPts(-SH_X, SH_Y - s.breath * 1.3, -1, p.la, p.le, L1, L2);
  if (p.whistle < 0.5) {
    ctx.strokeStyle = BRASS; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-14, SH_Y + 2); ctx.quadraticCurveTo(-24, -70, -30, -60); ctx.stroke();
    ctx.save(); ctx.translate(-30, -58); ctx.rotate(0.5 + Math.sin(s.t * 1.8) * 0.1);
    roundRect(ctx, -4, 0, 8, 18, 3); ctx.fillStyle = volume(ctx, 0, 8, 10, BRASS, 0.5, 0.3); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }
  // pocket-watch chain from the waistcoat to the watch
  const watchInHand = p.watch > 0.5 && p.watchDrop < 0.5;
  const wx = watchInHand ? R.hx - 4 : 10 + Math.sin(s.t * 3) * 3, wy = watchInHand ? R.hy - 14 : 30 + Math.abs(Math.sin(s.t * 3)) * 4;
  ctx.strokeStyle = BRASS; ctx.lineWidth = 2; ctx.setLineDash([3, 2]);
  ctx.beginPath(); ctx.moveTo(-20, -36); ctx.quadraticCurveTo((wx - 20) / 2, Math.max(-20, wy) + 20, wx, wy - 12); ctx.stroke(); ctx.setLineDash([]);
  drawEpaulette(ctx, -1, s, p);
  // lantern hangs from the left hand
  const lSwing = Math.sin(s.t * 1.9) * 0.18 - (p.la - 0.2) * 0.3 + (p.atkK || 0) * Math.sin(s.t * 12) * 0.4;
  drawLantern(ctx, s, p, L.hx, L.hy + 4, lSwing);
  drawArm(ctx, -1, p.la, p.le, p.lh, s);
  // head
  ctx.save();
  ctx.translate(p.hx + s.look.x * 2, SH_Y - 14 + p.hy - s.breath * 1.5);
  ctx.rotate(p.ht + s.look.x * 0.05);
  ctx.translate(0, -56);
  drawHead(ctx, s, p, p.capInHand > 0.5);
  if (p.capInHand < 0.5) drawCap(ctx, s, p);
  if (p.whistle > 0.5) {
    // whistle in the mouth, blowing
    ctx.save(); ctx.translate(s.look.x * 4, 36); ctx.rotate(0.15);
    roundRect(ctx, -6, -4, 30, 11, 4); ctx.fillStyle = volume(ctx, 8, 0, 18, BRASS, 0.5, 0.3); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    circle(ctx, 20, 1.5, 6); ctx.fill(); ctx.stroke();
    ctx.restore();
    drawSteam(ctx, s, 1, 40, 30, 1);
  }
  emote(ctx, p.emote, 0, -8, 58, s.t, p.emoteA, q);
  ctx.restore();
  drawEpaulette(ctx, 1, s, p);
  drawArm(ctx, 1, p.ra, p.re, p.rh, s);
  if (watchInHand || p.watchDrop > 0.5) drawWatch(ctx, s, p, wx, wy, watchInHand ? 1.05 : 0.9);
  if (p.capInHand > 0.5) { ctx.save(); ctx.translate(R.hx, R.hy - 10); ctx.rotate(Math.sin(s.t * 9) * 0.35 - 0.2); ctx.scale(0.9, 0.9); drawCap(ctx, s, p, true); ctx.restore(); }
  ctx.restore();

  if (s.action === 'attack') {
    const k = p.atkK || 0;
    drawSteam(ctx, s, k, hx + 50, -300, 1);
    drawSteam(ctx, s, k * 0.8, hx - 50, -310, -1);
  }
  if (p.hitK) impact(ctx, p.x + 60, -300, 40, p.hitK);
  ctx.restore();
}

export default {
  id: 'conductor',
  name: { en: 'Conductor Clockwork', sv: 'Konduktör Klockverk' },
  title: { en: 'The Stationmaster', sv: 'Stationsinspektoren' },
  bio: {
    en: 'Conductor Clockwork has not let a single train leave late in forty years, and does not intend to start now. Every move is timed to the second on a trusty brass pocket watch.',
    sv: 'Konduktör Klockverk har inte låtit ett enda tåg gå försenat på fyrtio år och tänker inte börja nu. Varje drag är tajmat på sekunden med ett pålitligt fickur i mässing.',
  },
  lines: {
    greet: {
      en: ['All aboard! Next stop: victory!', 'Right on time — splendid!', 'Tickets, please! Ah, a challenger.', 'Mind the gap, young traveller!', 'Platform 3, game departing now!'],
      sv: ['Alla ombord! Nästa hållplats: seger!', 'Precis i tid — utmärkt!', 'Biljetter, tack! Aha, en utmanare.', 'Se upp för glappet, unga resenär!', 'Spår 3, partiet avgår nu!'],
    },
    taunt: {
      en: ['Toot toot! Full steam ahead!', 'Precisely on schedule!', 'You\'ve missed your train!', 'Clickety-clack, I\'m on track!', 'Punctual as ever!'],
      sv: ['Tut tut! Full fart framåt!', 'Exakt enligt tidtabellen!', 'Du har missat ditt tåg!', 'Dunk-dunk, jag är på rätt spår!', 'Punktlig som alltid!'],
    },
    worried: {
      en: ['Delays on the line!', 'Great steaming boilers!', 'That\'s not in the timetable!', 'Signal failure! Signal failure!', 'Hold the train, hold the train!'],
      sv: ['Förseningar på linjen!', 'Kokande ångpannor!', 'Det står inte i tidtabellen!', 'Signalfel! Signalfel!', 'Stoppa tåget, stoppa tåget!'],
    },
    lose: {
      en: ['Derailed… utterly derailed.', 'End of the line for me.', 'You arrived first. Well done!', 'Even my watch didn\'t see that coming.', 'I\'ll have to revise the timetable.'],
      sv: ['Urspårad… helt urspårad.', 'Slutstation för mig.', 'Du kom fram först. Bra gjort!', 'Inte ens mitt fickur såg det komma.', 'Jag får revidera tidtabellen.'],
    },
    win: {
      en: ['Departure on time — victory!', 'The 4:15 to Winsville has left!', 'Toot toot! Better luck next train!', 'Precision wins the day!', 'All change! Game over!'],
      sv: ['Avgång i tid — seger!', 'Tåget till Segerstad har gått!', 'Tut tut! Bättre lycka nästa tåg!', 'Precision vinner dagen!', 'Alla byter! Spelet är slut!'],
    },
  },
  color: '#24345e',
  boss: false,
  height: 400,
  width: 300,
  head: { x: 0, y: -320, r: 62 },
  draw,
};
