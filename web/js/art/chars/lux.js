// Lady Lux — glamorous lounge diva (scene: lounge).
import {
  TAU, clamp, lerp, shade, mix, rgba, ellipse, circle, blob, curve, volume, vgrad, contactShadow, eye, brow, mouth,
} from '../kit.js';
import {
  INK, rigPose, armPts, armDir, seg, segGrad, limb2, tube, hand, styledEye, emote, impact, sparkle, band, ik, pattern,
} from './_kitB.js';

const SKIN = '#9a6142';
const SKIN_D = '#6e3f28';
const GOWN = '#7a1fa0';
const GOWN_D = '#3e0b57';
const GLOVE = '#1d1726';
const HAIR = '#1c1424';
const HAIR_HI = '#6a4fb0';
const BOA = '#ff8ccc';
const GOLD = '#f2c14e';
const LIP = '#c2185b';

const HIP_Y = -168;
const SH_X = 40, SH_Y = -100;
const L1 = 56, L2 = 54;

// ------------------------------------------------------------------ poses
const onHip = (side) => ik(side, side * SH_X, SH_Y, side * 36, -10, L1, L2, 1);
const MOODS = {
  idle: (t) => {
    const l = onHip(-1);
    const r = ik(1, SH_X, SH_Y, 74 + Math.sin(t * 5) * 4, -104, L1, L2, 1);
    return { la: l.a, le: l.e, lh: 'open', ra: r.a, re: r.e, rh: 'hold', fan: 1, fanA: -0.6 + Math.sin(t * 5) * 0.25,
      rot: Math.sin(t * 0.9) * 0.03, hip: Math.sin(t * 0.9), ht: -0.06 + Math.sin(t * 0.9) * 0.04, lid: 0.3, mouth: 'smile' };
  },
  think: (t) => {
    const l = ik(-1, -SH_X, SH_Y, -6, -136, L1, L2, -1);
    const r = ik(1, SH_X, SH_Y, 30, -40, L1, L2, -1);
    return { la: l.a, le: l.e, lh: 'point', ra: r.a, re: r.e, rh: 'hold', fan: 0, fanA: 0.4, ht: -0.16 + Math.sin(t * 0.8) * 0.03,
      rot: -0.03, hip: -0.6, lid: 0.3, br: 0.45, bt: -0.15, mouth: 'flat', emote: 'think', eyeUp: 1 };
  },
  happy: (t) => ({
    y: -Math.abs(Math.sin(t * 5)) * 6, la: 1.2 + Math.sin(t * 10) * 0.2, le: 1.0, ra: 2.3, re: 0.4 + Math.sin(t * 10) * 0.3, lh: 'open', rh: 'hold', fan: 1, fanA: -1.2 + Math.sin(t * 10) * 0.3,
    ht: Math.sin(t * 5) * 0.06 - 0.08, hip: Math.sin(t * 5), br: 0.6, mouth: 'grin', eyes: 'happy', emote: 'sparkle',
  }),
  sad: (t) => {
    const r = ik(1, SH_X, SH_Y, 18, -200, L1, L2, 1);
    return { ra: r.a, re: r.e, rh: 'open', la: 0.1, le: 0.1, lh: 'hold', fan: 0, fanA: 1.6, ht: -0.22, hy: -2, rot: -0.07,
      hip: -1, br: 0.3, bt: -0.45, lid: 0.85, mouth: 'frown', emote: 'sweat', swoon: 1 };
  },
  angry: (t) => {
    const l = onHip(-1), r = onHip(1);
    return { x: Math.sin(t * 36) * 1.5, la: l.a, le: l.e, ra: r.a, re: r.e, lh: 'fist', rh: 'hold', fan: 0, fanA: -0.4, rot: 0.05, hy: 3,
      br: -0.75, bt: 0.45, lid: 0.25, mouth: 'teeth', emote: 'angry', flush: 1, stomp: Math.max(0, Math.sin(t * 9)) };
  },
  taunt: (t) => {
    const r = ik(1, SH_X, SH_Y, 12, -132, L1, L2, 1), l = onHip(-1);
    return { ra: r.a, re: r.e, rh: 'hold', fan: 1, fanA: -0.1 + Math.sin(t * 12) * 0.08, fanFace: 1, la: l.a, le: l.e, lh: 'open',
      rot: -0.06, ht: -0.14 + Math.sin(t * 9) * 0.03, hip: 1, br: 0.55, bt: 0.2, lid: 0.45, mouth: 'smirk', emote: 'smug' };
  },
  surprised: (t) => {
    const l = ik(-1, -SH_X, SH_Y, -42, -150, L1, L2, 1), r = ik(1, SH_X, SH_Y, 42, -150, L1, L2, 1);
    return { y: -6, hy: -6, la: l.a, le: l.e, ra: r.a, re: r.e, lh: 'open', rh: 'hold', fan: 0, fanA: 0.6,
      br: 1, mouth: 'o', eyes: 'wide', emote: 'shock', hairBounce: 1 };
  },
  win: (t) => {
    const l = onHip(-1);
    return { y: -Math.abs(Math.sin(t * 4)) * 10, la: l.a, le: l.e, lh: 'open', ra: 2.75, re: 0.1 + Math.sin(t * 8) * 0.15, rh: 'hold', fan: 1, fanA: -1.6 + Math.sin(t * 8) * 0.3,
      ht: -0.2, hip: Math.sin(t * 4), br: 0.8, mouth: 'grin', mo: 0.3, eyes: 'happy', emote: 'love' };
  },
  lose: (t) => {
    const r = ik(1, SH_X, SH_Y, 14, -202, L1, L2, 1);
    return { y: 14, hy: 12, ht: 0.18 + Math.sin(t * 1.3) * 0.04, rot: 0.04, ra: r.a, re: r.e, rh: 'open', la: 0.04, le: 0, lh: 'hold', fan: 0, fanA: 1.8,
      br: 0.3, bt: -0.5, lid: 0.6, mouth: 'wail', mo: 0.3, emote: 'tears', mascara: 1, eyeDown: 1 };
  },
};
const BASE = { fan: 0, fanA: 0, fanFace: 0, hip: 0, swoon: 0, flush: 0, stomp: 0, hairBounce: 0, mascara: 0, eyeUp: 0, eyeDown: 0 };

// ------------------------------------------------------------------ textures
function sequins(ctx) {
  return pattern(ctx, 'lux-sequins', 18, 16, (g) => {
    for (const [x, y] of [[0, 0], [9, 8], [18, 0], [0, 16], [18, 16]]) {
      const gr = g.createRadialGradient(x - 1.5, y - 1.5, 0.2, x, y, 4.2);
      gr.addColorStop(0, 'rgba(255,230,255,0.55)'); gr.addColorStop(0.5, 'rgba(200,120,240,0.25)'); gr.addColorStop(1, 'rgba(40,0,60,0.25)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, 4.2, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(30,0,40,0.25)'; g.lineWidth = 0.7; g.stroke();
    }
  }, 'rgba(0,0,0,0)');
}

// ------------------------------------------------------------------ pieces
function drawGown(ctx, s, p, hx, hy) {
  const q = s.quality, t = s.t;
  const footY = Math.min(0, p.y * 0.95);
  const sway = Math.sin(t * 1.8) * 4 + p.hip * 6;
  const c = Math.cos(p.rot), sn = Math.sin(p.rot);
  const W = (x, y) => [hx + x * c - y * sn, hy + x * sn + y * c]; // waist points follow the upper-body lean
  const [wlx, wly] = W(-30, -14), [wrx, wry] = W(30, -14);
  const kneeY = lerp(hy, footY, 0.62);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(wlx, wly);
    ctx.bezierCurveTo(hx - 46 - p.hip * 6, hy + 18, hx - 44, hy + 50, hx - 30 + sway * 0.3, kneeY);
    ctx.bezierCurveTo(hx - 34 + sway * 0.5, kneeY + 30, hx - 70 + sway, footY - 20, hx - 92 + sway, footY - 2);
    // ruffled hem
    const n = 7;
    for (let i = 0; i < n; i++) {
      const x0 = hx - 92 + sway + (i / n) * 184, x1 = hx - 92 + sway + ((i + 1) / n) * 184;
      const wv = Math.sin(t * 3 + i * 1.3) * 3;
      ctx.quadraticCurveTo((x0 + x1) / 2, footY + 8 + wv, x1, footY - 2 + (i === n - 1 ? 0 : Math.sin(t * 3 + i) * 2));
    }
    ctx.bezierCurveTo(hx + 70 + sway, footY - 20, hx + 34 + sway * 0.5, kneeY + 30, hx + 30 + sway * 0.3, kneeY);
    ctx.bezierCurveTo(hx + 44, hy + 50, hx + 46 - p.hip * 6, hy + 18, wrx, wry);
    ctx.closePath();
  };
  // shoes peeking out under the hem
  for (const side of [-1, 1]) {
    const fx = hx + side * 16 + (side > 0 ? p.stomp * 4 : 0), fy = footY - (side > 0 ? p.stomp * 8 : 0);
    ctx.beginPath(); ctx.moveTo(fx - 12, fy - 2); ctx.quadraticCurveTo(fx, fy - 12, fx + 14, fy - 4); ctx.lineTo(fx + 14, fy); ctx.lineTo(fx - 12, fy); ctx.closePath();
    ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  }
  shape();
  const g = ctx.createLinearGradient(hx - 90, 0, hx + 90, 0);
  g.addColorStop(0, shade(GOWN, 0.1)); g.addColorStop(0.35, shade(GOWN, 0.3)); g.addColorStop(0.6, GOWN); g.addColorStop(1, GOWN_D);
  ctx.fillStyle = g; ctx.fill();
  if (q > 0) { ctx.fillStyle = sequins(ctx); ctx.fill(); }
  ctx.save(); shape(); ctx.clip();
  // flowing fold lines
  ctx.strokeStyle = rgba(GOWN_D, 0.55); ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const k of [-0.6, -0.2, 0.25, 0.65]) {
    ctx.beginPath(); ctx.moveTo(hx + k * 30, kneeY - 10); ctx.quadraticCurveTo(hx + k * 40 + sway * 0.5, kneeY + 40, hx + k * 86 + sway, footY); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,200,255,0.35)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(hx - 16, hy + 20); ctx.quadraticCurveTo(hx - 22, kneeY, hx - 40 + sway, footY - 10); ctx.stroke();
  // hem shadow
  ctx.fillStyle = 'rgba(30,0,40,0.35)'; ctx.fillRect(hx - 120, footY - 14, 240, 20);
  ctx.restore();
  shape(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // twinkling sequin glints
  if (q > 0) {
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.7 + i * 0.37) % 1;
      const gx = hx + Math.sin(i * 7.3) * 50 * (0.4 + (i % 3) * 0.3), gy = lerp(hy + 10, footY - 10, ((i * 0.618) % 1));
      sparkle(ctx, gx, gy, 7 * Math.sin(ph * Math.PI), '#fff4ff', 0.9);
    }
  }
}

function drawBodice(ctx, s, p) {
  const br = s.breath * 1.2;
  // bare shoulders / collarbone
  ctx.beginPath(); ctx.moveTo(-38, SH_Y + 2 - br); ctx.quadraticCurveTo(0, SH_Y - 12 - br, 38, SH_Y + 2 - br); ctx.lineTo(34, -40); ctx.lineTo(-34, -40); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, SH_Y - 10, -40, [[0, shade(SKIN, 0.1)], [1, SKIN]]); ctx.fill(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = rgba(SKIN_D, 0.7); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-24, SH_Y + 6 - br); ctx.quadraticCurveTo(-12, SH_Y + 10 - br, -4, SH_Y + 6 - br); ctx.moveTo(24, SH_Y + 6 - br); ctx.quadraticCurveTo(12, SH_Y + 10 - br, 4, SH_Y + 6 - br); ctx.stroke();
  // sweetheart bodice
  const bod = () => {
    ctx.beginPath();
    ctx.moveTo(-36, -64 - br * 0.5);
    ctx.quadraticCurveTo(-22, -80 - br, -8, -70 - br * 0.6);
    ctx.quadraticCurveTo(0, -64, 8, -70 - br * 0.6);
    ctx.quadraticCurveTo(22, -80 - br, 36, -64 - br * 0.5);
    ctx.bezierCurveTo(36, -44, 26, -24, 30, -4);
    ctx.quadraticCurveTo(0, 4, -30, -4);
    ctx.bezierCurveTo(-26, -24, -36, -44, -36, -64 - br * 0.5);
    ctx.closePath();
  };
  bod();
  const g = ctx.createLinearGradient(-36, 0, 36, 0);
  g.addColorStop(0, shade(GOWN, 0.15)); g.addColorStop(0.4, shade(GOWN, 0.3)); g.addColorStop(1, GOWN_D);
  ctx.fillStyle = g; ctx.fill();
  if (s.quality > 0) { ctx.fillStyle = sequins(ctx); ctx.fill(); }
  bod(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
  // jewelled waist band
  ctx.beginPath(); ctx.moveTo(-30, -12); ctx.quadraticCurveTo(0, -4, 30, -12); ctx.lineTo(30, -4); ctx.quadraticCurveTo(0, 4, -30, -4); ctx.closePath();
  ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); ctx.translate(0, -6); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#8ef0ff'; ctx.fillRect(-5, -5, 10, 10); ctx.strokeRect(-5, -5, 10, 10); ctx.restore();
  sparkle(ctx, 3, -10, 6 * (0.5 + 0.5 * Math.sin(s.t * 4)), '#ffffff');
}

function drawPearls(ctx, s, p) {
  const br = s.breath * 1.2;
  const sw = Math.sin(s.t * 1.7) * 0.06 - p.rot * 0.8;
  for (const [drop, n, r] of [[16, 13, 3.2], [28, 17, 3.6]]) {
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const x = lerp(-20, 20, u), y = SH_Y - 2 - br + Math.sin(u * Math.PI) * drop;
      const xx = x + Math.sin(u * Math.PI) * sw * drop * 2;
      circle(ctx, xx, y, r);
      ctx.fillStyle = volume(ctx, xx, y, r, '#f6f1ea', 0.6, 0.25); ctx.fill();
      ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(40,20,40,0.6)'; ctx.stroke();
    }
  }
}

function drawFan(ctx, x, y, ang, open, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const spread = open ? 1.2 : 0.08, R = 54, n = 9;
  // leaves
  ctx.beginPath(); ctx.moveTo(0, 0);
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 - spread / 2 + spread * i / n; ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
  ctx.closePath();
  const g = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R);
  g.addColorStop(0, '#2a0f3a'); g.addColorStop(0.5, '#5a1e7a'); g.addColorStop(1, '#c77dff');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  if (open) {
    ctx.strokeStyle = 'rgba(255,210,120,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 1; i < n; i++) { const a = -Math.PI / 2 - spread / 2 + spread * i / n; ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.lineTo(Math.cos(a) * R * 0.96, Math.sin(a) * R * 0.96); }
    ctx.stroke();
    // feather trim on the rim
    ctx.fillStyle = BOA;
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 - spread / 2 + spread * i / n; circle(ctx, Math.cos(a) * R, Math.sin(a) * R, 6); ctx.fill(); }
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R * 0.62, -Math.PI / 2 - spread / 2, -Math.PI / 2 + spread / 2); ctx.stroke();
  }
  circle(ctx, 0, 0, 4); ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

function drawArm(ctx, side, a, e, kind, s) {
  const P = armPts(side * SH_X, SH_Y - s.breath * 1.2, side, a, e, L1, L2);
  limb2(ctx, P.sx, P.sy, P.ex, P.ey, P.hx, P.hy, 20, 15, 13);
  ctx.fillStyle = segGrad(ctx, P.sx, P.sy, P.hx, P.hy, 10, SKIN); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // opera glove from above the elbow
  const gx = lerp(P.sx, P.ex, 0.5), gy = lerp(P.sy, P.ey, 0.5);
  limb2(ctx, gx, gy, P.ex, P.ey, P.hx, P.hy, 19, 16, 14);
  ctx.fillStyle = segGrad(ctx, gx, gy, P.hx, P.hy, 9, GLOVE, 0.35, 0.2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(lerp(P.ex, P.hx, 0.15) - 3, lerp(P.ey, P.hy, 0.15)); ctx.lineTo(lerp(P.ex, P.hx, 0.7) - 3, lerp(P.ey, P.hy, 0.7)); ctx.stroke();
  // bracelet
  const bx = lerp(P.ex, P.hx, 0.82), by = lerp(P.ey, P.hy, 0.82);
  ellipse(ctx, bx, by, 9, 4, Math.atan2(P.hy - P.ey, P.hx - P.ex) + Math.PI / 2); ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke();
  hand(ctx, P.hx, P.hy, 11, armDir(side, P.f), kind, GLOVE, INK, true);
  return P;
}

function drawBoa(ctx, s, p, L, R) {
  // fluffy boa draped behind the neck and looping over both elbows
  const t = s.t, q = s.quality;
  const pts = [
    [L.ex, L.ey + 12], [lerp(L.ex, -SH_X, 0.5) - 10, lerp(L.ey, SH_Y, 0.5) + 30], [-SH_X + 4, SH_Y + 8],
    [0, SH_Y - 6], [SH_X - 4, SH_Y + 8], [lerp(R.ex, SH_X, 0.5) + 10, lerp(R.ey, SH_Y, 0.5) + 30], [R.ex, R.ey + 12],
  ];
  const tailL = [L.ex - 6 + Math.sin(t * 2) * 5, L.ey + 46], tailR = [R.ex + 6 + Math.sin(t * 2 + 1) * 5, R.ey + 46];
  const path = [tailL, ...pts, tailR];
  // sample along the curve and stamp fluffy tufts
  const samples = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, y0] = path[i], [x1, y1] = path[i + 1];
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / (q > 1 ? 8 : 12)));
    for (let k = 0; k < n; k++) samples.push([lerp(x0, x1, k / n), lerp(y0, y1, k / n), i * 10 + k, (i === 0 ? k / n : i === path.length - 2 ? 1 - k / n : 1)]);
  }
  ctx.save();
  ctx.lineCap = 'round';
  // dark under-layer = soft outline
  for (const [x, y, k, w] of samples) { circle(ctx, x + Math.sin(t * 4 + k) * 1.5, y, 4 + 8 * w); ctx.fillStyle = '#8a2c63'; ctx.fill(); }
  for (const [x, y, k, w] of samples) { circle(ctx, x + Math.sin(t * 4 + k) * 1.5, y - 1, 2.5 + 7 * w); ctx.fillStyle = BOA; ctx.fill(); }
  if (q > 0) {
    // wispy feather barbs
    ctx.lineWidth = 2;
    for (const [x, y, k, w] of samples) {
      for (let j = 0; j < 3; j++) {
        const a = k * 2.4 + j * 2.1 + Math.sin(t * 3 + k + j) * 0.3, r0 = 4 * w, r1 = (9 + (j % 2) * 4) * w + 3;
        const xx = x + Math.sin(t * 4 + k) * 1.5;
        ctx.strokeStyle = j === 0 ? '#ffd6ee' : j === 1 ? shade(BOA, -0.15) : '#ffb3dd';
        ctx.beginPath(); ctx.moveTo(xx + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(xx + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function lips(ctx, x, y, w, shape, open, s) {
  if (shape === 'smile' && open < 0.15) {
    ctx.save(); ctx.lineJoin = 'round';
    // closed glamorous smile: full lips with cupid's bow
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y - 2);
    ctx.quadraticCurveTo(x - w * 0.25, y - 8, x, y - 4);
    ctx.quadraticCurveTo(x + w * 0.25, y - 8, x + w / 2, y - 2);
    ctx.quadraticCurveTo(x, y + 11, x - w / 2, y - 2);
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, y - 8, y + 10, [[0, shade(LIP, -0.1)], [1, shade(LIP, 0.15)]]); ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - w / 2, y - 2); ctx.quadraticCurveTo(x, y + 4, x + w / 2, y - 2); ctx.lineWidth = 1.8; ctx.stroke();
    ellipse(ctx, x + 3, y + 4, 4, 1.6); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
    ctx.restore();
    return;
  }
  mouth(ctx, x, y, w, shape, open, { ink: INK, inside: '#5a1028', tongue: '#e0607a' });
  // lipstick over the outline
  ctx.save(); ctx.strokeStyle = LIP; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.globalAlpha *= 0.85;
  if (shape === 'smirk') { ctx.beginPath(); ctx.moveTo(x - w / 2, y + w * 0.04); ctx.quadraticCurveTo(x + w * 0.1, y + w * 0.12, x + w / 2, y - w * 0.14); ctx.stroke(); }
  else if (shape === 'flat' && open < 0.15) { ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.stroke(); }
  else if (shape === 'frown' && open < 0.15) { ctx.beginPath(); ctx.moveTo(x - w / 2, y + w * 0.12); ctx.quadraticCurveTo(x, y - w * 0.14, x + w / 2, y + w * 0.12); ctx.stroke(); }
  ctx.restore();
}

function drawHead(ctx, s, p, front) {
  const q = s.quality, lx = s.look.x, ly = s.look.y;
  const fx = lx * 4, fy = ly * 3;
  const bounce = p.hairBounce * Math.sin(s.moodT * 16) * Math.exp(-s.moodT * 3) * 8;
  const sw = (k) => Math.sin(s.t * 1.3 + k) * 3;
  if (!front) {
    // big voluminous back hair
    blob(ctx, [[0, -84 - bounce], [42, -78], [70, -46], [78, -6], [72, 32 + sw(1)], [80, 60 + sw(2)], [56, 72], [30, 50], [-30, 50], [-58, 72], [-82, 58 + sw(3)],
      [-74, 30 + sw(4)], [-80, -8], [-72, -48], [-44, -80]], 0.6);
    ctx.fillStyle = vgrad(ctx, -84, 72, [[0, shade(HAIR, 0.12)], [1, HAIR]]); ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    if (q > 0) {
      ctx.strokeStyle = rgba(HAIR_HI, 0.55); ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(side * (60 + i * 4), 20 + i * 16 + sw(i), 12, side > 0 ? -1.2 : 1.9, side > 0 ? 1.2 : 4.4); ctx.stroke();
      }
    }
    return;
  }
  // neck
  ctx.beginPath(); ctx.moveTo(-12, 40); ctx.lineTo(-13, 66); ctx.lineTo(13, 66); ctx.lineTo(12, 40); ctx.closePath();
  ctx.fillStyle = shade(SKIN, -0.15); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  // earrings (pearl drops swing)
  for (const side of [-1, 1]) {
    const swing = Math.sin(s.t * 2.6 + side) * 0.25 - p.rot * 1.5 - p.ht * 0.8 + bounce * 0.03;
    ctx.save(); ctx.translate(side * 45, 10); ctx.rotate(swing);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 16); ctx.stroke();
    circle(ctx, 0, 0, 3); ctx.fillStyle = GOLD; ctx.fill();
    ellipse(ctx, 0, 22, 6, 8); ctx.fillStyle = volume(ctx, 0, 22, 8, '#f8f3ec', 0.6, 0.3); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }
  // face
  const face = () => {
    ctx.beginPath();
    ctx.moveTo(-44, -14);
    ctx.bezierCurveTo(-46, 18, -28, 46, 0, 50);
    ctx.bezierCurveTo(28, 46, 46, 18, 44, -14);
    ctx.bezierCurveTo(42, -56, -42, -56, -44, -14);
    ctx.closePath();
  };
  face();
  ctx.fillStyle = volume(ctx, -6, -6, 56, SKIN, 0.22, 0.25); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  band(ctx, face, rgba(SKIN_D, 0.5), 10, -6, -4);
  if (q > 1) band(ctx, face, 'rgba(255,240,220,0.55)', 5, 3, 3);
  if (p.flush > 0.01) {
    ctx.save(); face(); ctx.clip();
    ctx.fillStyle = vgrad(ctx, -50, 10, [[0, rgba('#e0202a', 0.4 * p.flush)], [1, rgba('#e0202a', 0)]]); ctx.fillRect(-50, -56, 100, 66); ctx.restore();
  }
  // cheeks
  ellipse(ctx, -27 + fx, 16 + fy, 10, 6); ctx.fillStyle = 'rgba(255,90,140,0.32)'; ctx.fill();
  ellipse(ctx, 27 + fx, 16 + fy, 10, 6); ctx.fill();
  // eyes with eyeshadow + lashes
  const eyeY = -6 + fy, eyeX = 18;
  const look = { x: lx + (p.lookX || 0) * 0.6, y: ly - p.eyeUp * 0.7 + p.eyeDown * 0.5 };
  for (const side of [-1, 1]) {
    if (p.eyes === 'normal' || p.eyes === 'wide') {
      ellipse(ctx, side * eyeX + fx, eyeY - 6, 15, 11); ctx.fillStyle = 'rgba(150,60,200,0.45)'; ctx.fill();
    }
    styledEye(ctx, side * eyeX + fx, eyeY, 10.5, p.eyes, side, {
      r: 10.5, iris: 0.66, irisColor: '#7b4a2a', look, blink: s.blink, lidTop: p.lid, lidAngle: p.bt * 0.5 * -side,
      skin: '#8a4fa8', squint: p.sqz, ink: INK, lash: true,
    }, eye, s.t);
    // winged liner
    if (p.eyes === 'normal' || p.eyes === 'wide') {
      ctx.fillStyle = INK; ctx.beginPath();
      ctx.moveTo(side * (eyeX + 9) + fx, eyeY - 4); ctx.lineTo(side * (eyeX + 19) + fx, eyeY - 10); ctx.lineTo(side * (eyeX + 10) + fx, eyeY - 1); ctx.closePath(); ctx.fill();
    }
    brow(ctx, side * eyeX + fx, eyeY - 20, 20, p.br + 0.2, p.bt, side, HAIR, 3.5);
    if (p.mascara > 0.01) {
      ctx.strokeStyle = 'rgba(30,20,50,0.6)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(side * eyeX + fx - 3, eyeY + 10); ctx.quadraticCurveTo(side * eyeX + fx - 6, eyeY + 22, side * eyeX + fx - 2, eyeY + 32 + Math.sin(s.t * 2) * 2); ctx.stroke();
    }
  }
  // nose
  ctx.strokeStyle = rgba(SKIN_D, 0.9); ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx * 1.2 + 1, 4 + fy); ctx.quadraticCurveTo(fx * 1.2 + 5, 14 + fy, fx * 1.2 - 2, 16 + fy); ctx.stroke();
  // beauty mark
  circle(ctx, 20 + fx, 24 + fy, 2); ctx.fillStyle = '#2a1214'; ctx.fill();
  lips(ctx, fx * 1.1, 30 + fy, 22, p.mouth, clamp(p.mo + s.talk), s);
  // front hair: glamorous side-swept wave
  ctx.save(); ctx.translate(0, -bounce * 0.5);
  blob(ctx, [[-48, -10], [-56, -40], [-36, -66], [0, -74], [36, -68], [58, -42], [52, -4], [44, -26], [30, -42], [10, -38], [-6, -50], [-22, -34], [-34, -22]], 0.55);
  ctx.fillStyle = vgrad(ctx, -74, -10, [[0, shade(HAIR, 0.2)], [1, HAIR]]); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ctx.strokeStyle = rgba(HAIR_HI, 0.75); ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-36, -52); ctx.quadraticCurveTo(-6, -70, 30, -58); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-40, -36); ctx.quadraticCurveTo(-16, -56, 12, -48); ctx.stroke();
  }
  // jewelled hair clip
  ctx.save(); ctx.translate(-38, -44); ctx.rotate(-0.5);
  ellipse(ctx, 0, 0, 10, 6); ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, 0, 0, 3.5); ctx.fillStyle = '#8ef0ff'; ctx.fill();
  ctx.restore();
  sparkle(ctx, -36, -48, 7 * (0.5 + 0.5 * Math.sin(s.t * 3)), '#ffffff');
  ctx.restore();
}

function drawGlamStorm(ctx, s, k) {
  if (k <= 0.01) return;
  ctx.save(); ctx.globalAlpha *= clamp(k * 1.3);
  for (let i = 0; i < 16; i++) {
    const ph = (s.t * 0.8 + i * 0.0625) % 1;
    const ang = -1.2 + (i % 8) * 0.18, r = 60 + ph * 190;
    const x = 40 + Math.cos(ang) * r, y = -280 + Math.sin(ang) * r * 0.6;
    if (i % 3 === 0) {
      const sz = 9 * (1 - ph * 0.5);
      ctx.beginPath(); ctx.moveTo(x, y + sz); ctx.bezierCurveTo(x - sz * 1.6, y - sz * 0.2, x - sz * 0.7, y - sz * 1.4, x, y - sz * 0.5);
      ctx.bezierCurveTo(x + sz * 0.7, y - sz * 1.4, x + sz * 1.6, y - sz * 0.2, x, y + sz);
      ctx.fillStyle = '#ff5fa2'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    } else sparkle(ctx, x, y, 12 * (1 - ph * 0.6), i % 2 ? '#fff2a8' : '#ffffff');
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
  contactShadow(ctx, p.x * 0.8, 0, 120 * (1 + air / 400), 18, 0.35 * (1 + air / 250));
  const hx = p.x, hy = HIP_Y + p.y * (p.y > 0 ? 0.6 : 1) + p.sq * 30;
  const headY = SH_Y - 14 + p.hy - s.breath * 1.5;

  // back hair first (behind everything of the upper body)
  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(p.rot); ctx.scale(1 + p.sq * 0.4, 1 - p.sq);
  ctx.save(); ctx.translate(p.hx + s.look.x * 2, headY); ctx.rotate(p.ht + s.look.x * 0.05); ctx.translate(0, -54); drawHead(ctx, s, p, false); ctx.restore();
  ctx.restore();

  drawGown(ctx, s, p, hx, hy);

  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(p.rot); ctx.scale(1 + p.sq * 0.4, 1 - p.sq + s.breath * 0.006);
  drawBodice(ctx, s, p);
  drawPearls(ctx, s, p);
  const L0 = armPts(-SH_X, SH_Y - s.breath * 1.2, -1, p.la, p.le, L1, L2);
  const R0 = armPts(SH_X, SH_Y - s.breath * 1.2, 1, p.ra, p.re, L1, L2);
  drawBoa(ctx, s, p, L0, R0);
  // head
  ctx.save();
  ctx.translate(p.hx + s.look.x * 2, headY);
  ctx.rotate(p.ht + s.look.x * 0.05);
  ctx.translate(0, -54);
  drawHead(ctx, s, p, true);
  emote(ctx, p.emote, 0, -6, 58, s.t, p.emoteA, q);
  ctx.restore();
  const L = drawArm(ctx, -1, p.la, p.le, p.lh, s);
  // fan in the right hand
  const R = armPts(SH_X, SH_Y - s.breath * 1.2, 1, p.ra, p.re, L1, L2);
  const atk = p.atkK || 0;
  drawArm(ctx, 1, p.ra, p.re, p.rh, s);
  drawFan(ctx, R.hx, R.hy, armDir(1, R.f) + Math.PI / 2 + p.fanA + atk * Math.sin(s.t * 14) * 0.6, p.fan > 0.5 || atk > 0.3, s);
  ctx.restore();

  if (s.action === 'attack') drawGlamStorm(ctx, s, atk);
  if (p.hitK) impact(ctx, p.x + 60, -300, 40, p.hitK);
  ctx.restore();
}

export default {
  id: 'lux',
  name: { en: 'Lady Lux', sv: 'Lady Lux' },
  title: { en: 'The Lounge Diva', sv: 'Loungens diva' },
  bio: {
    en: 'Lady Lux sings to sold-out lounges every night and never misses a note — or a winning line. Pearls, sequins and a fan for every occasion, darling.',
    sv: 'Lady Lux sjunger för fulla lounger varje kväll och missar aldrig en ton — eller en vinstrad. Pärlor, paljetter och en solfjäder för varje tillfälle, älskling.',
  },
  lines: {
    greet: {
      en: ['Well hello, darling!', 'Dim the lights — the show begins!', 'Shall we dance across the board?', 'A pleasure, sweetie. Truly.', 'Front row seats, just for you!'],
      sv: ['Nämen hej, älskling!', 'Dämpa ljuset — showen börjar!', 'Ska vi dansa över brädet?', 'Ett nöje, sötnos. Verkligen.', 'Första parkett, bara för dig!'],
    },
    taunt: {
      en: ['Ohoho! Encore!', 'Simply fabulous, if I may say.', 'Was that your best, darling?', 'Applause, applause!', 'Sparkle like me, sweetie!'],
      sv: ['Ohoho! Dakapo!', 'Helt enkelt fabulöst, om jag får säga.', 'Var det ditt bästa, älskling?', 'Applåder, applåder!', 'Gnistra som jag, sötnos!'],
    },
    worried: {
      en: ['Oh my pearls!', 'Darling, that was rude!', 'My mascara can\'t take this!', 'Someone fetch my fan!', 'This is NOT in the script!'],
      sv: ['Åh, mina pärlor!', 'Älskling, det där var oförskämt!', 'Min mascara klarar inte det här!', 'Någon hämta min solfjäder!', 'Det här står INTE i manuset!'],
    },
    lose: {
      en: ['The curtain falls… on me.', 'Bravo, darling. Bravo.', 'I simply must lie down.', 'You stole the show!', 'Even divas take a bow.'],
      sv: ['Ridån går ner… över mig.', 'Bravo, älskling. Bravo.', 'Jag måste helt enkelt lägga mig ner.', 'Du stal showen!', 'Även divor bugar sig.'],
    },
    win: {
      en: ['And that\'s a standing ovation!', 'Kisses, darling — better luck next show!', 'Fabulous, as always!', 'The diva wins again!', 'Thank you, thank you, you\'re too kind!'],
      sv: ['Och det blev stående ovationer!', 'Puss, älskling — bättre lycka nästa föreställning!', 'Fabulöst, som alltid!', 'Divan vinner igen!', 'Tack, tack, ni är för snälla!'],
    },
  },
  color: '#9c27b0',
  boss: false,
  height: 405,
  width: 300,
  head: { x: 0, y: -336, r: 62 },
  draw,
};
