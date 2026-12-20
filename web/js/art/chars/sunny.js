// Sunny Sal — laid-back beach surfer (scene: beach).
import {
  TAU, clamp, lerp, shade, mix, rgba, ellipse, circle, blob, curve, limb, volume, vgrad,
  contactShadow, eye, brow, mouth, noise1,
} from '../kit.js';
import {
  INK, rigPose, armPts, armDir, seg, segGrad, limb2, tube, pattern, hand, styledEye, emote, impact, sparkle, band, ik, knee, env,
} from './_kitB.js';

const SKIN = '#e5a877';
const SKIN_D = '#b8754c';
const HAIR = '#f3d27a';
const HAIR_D = '#c99a3c';
const SHIRT = '#ff7a59';
const TANK = '#f4fbff';
const SHORTS = '#1f8fb5';
const BOARD = '#2ec4c6';

const HIP_Y = -150;
const SH_X = 45, SH_Y = -104; // shoulders relative to the hip pivot
const L1 = 56, L2 = 52;

// ------------------------------------------------------------------ poses
const MOODS = {
  idle: (t) => {
    const r = ik(1, SH_X, SH_Y, 40 + Math.sin(t * 1.1) * 2, -2, L1, L2, 1);
    return { rot: Math.sin(t * 1.1) * 0.025, ht: Math.sin(t * 0.9) * 0.05,
      la: 0.22 + Math.sin(t * 1.1) * 0.03, le: 0.12, ra: r.a, re: r.e, rh: 'fist', gp: 1 };
  },
  think: (t) => {
    const r = ik(1, SH_X, SH_Y, 14, -138, L1, L2, -1);
    const l = ik(-1, -SH_X, SH_Y, 24, -62, L1, L2, -1);
    return { rot: -0.03, ht: -0.12 + Math.sin(t * 0.8) * 0.03, ra: r.a, re: r.e, rh: 'fist', la: l.a, le: l.e, lh: 'open',
      br: 0.3, bt: -0.25, lid: 0.3, mouth: 'flat', emote: 'think', gp: 1, eyeUp: 1 };
  },
  happy: (t) => ({
    y: -Math.abs(Math.sin(t * 5.5)) * 9, rot: Math.sin(t * 5.5) * 0.03, ht: Math.sin(t * 5.5) * 0.06,
    la: 0.5, le: 0.5, ra: 2.35, re: 0.4 + Math.sin(t * 11) * 0.35, rh: 'open',
    br: 0.6, mouth: 'grin', eyes: 'happy', emote: 'sparkle', gp: 1,
  }),
  sad: (t) => ({
    y: 4, hy: 8, ht: 0.14 + Math.sin(t * 0.7) * 0.03, rot: -0.02,
    la: 0.04, le: 0.02, ra: 0.06, re: 0.02, br: 0.35, bt: -0.42, lid: 0.42, mouth: 'frown', emote: 'sweat', gp: 1, eyeDown: 1,
  }),
  angry: (t) => {
    const r = ik(1, SH_X, SH_Y, 64, 2, L1, L2, 1);
    const l = ik(-1, -SH_X, SH_Y, -64, 2, L1, L2, 1);
    return { x: Math.sin(t * 40) * 1.6, rot: 0.04, hy: 4, ht: -0.04, ra: r.a, re: r.e, la: l.a, le: l.e, lh: 'fist', rh: 'fist',
      br: -0.7, bt: 0.45, lid: 0.25, mouth: 'teeth', emote: 'angry', gp: 1, st: 8, flush: 1 };
  },
  taunt: (t) => {
    const l = ik(-1, -SH_X, SH_Y, -58, 0, L1, L2, 1);
    return { rot: -0.06 + Math.sin(t * 2) * 0.02, ht: 0.12, la: l.a, le: l.e, lh: 'fist',
      ra: 1.2, re: 1.25 + Math.sin(t * 6) * 0.25, rh: 'point', br: 0.5, bt: 0.2, lid: 0.3, mouth: 'smirk', emote: 'smug', gp: 0 };
  },
  surprised: (t) => ({
    y: -6, hy: -6, ht: -0.04 + Math.sin(t * 9) * 0.02, la: 1.15, le: 0.75, ra: 1.15, re: 0.75,
    br: 1, bt: -0.1, lid: 0, mouth: 'o', eyes: 'wide', emote: 'shock', gp: -1, hairUp: 1,
  }),
  win: (t) => ({
    y: -Math.abs(Math.sin(t * 4.5)) * 18, ht: Math.sin(t * 4.5) * 0.08,
    la: 2.7 + Math.sin(t * 9) * 0.12, le: 0.2, ra: 2.7 - Math.sin(t * 9) * 0.12, re: 0.2, lh: 'fist', rh: 'fist',
    br: 0.8, mouth: 'grin', mo: 0.4, eyes: 'happy', emote: 'sparkle', gp: 0,
  }),
  lose: (t) => ({
    y: 16, hy: 14, ht: 0.22 + Math.sin(t * 1.3) * 0.04, rot: 0.03, kl: 0.4, kr: 0.4,
    la: 0.02, le: -0.05, ra: 0.03, re: -0.05, br: 0.3, bt: -0.5, lid: 0.55, mouth: 'wail', mo: 0.3, emote: 'tears', gp: 1, eyeDown: 1, kin: 1,
  }),
};
const BASE = { gp: 1, hairUp: 0, eyeUp: 0, eyeDown: 0, flush: 0 };

// ------------------------------------------------------------------ pieces
function drawBoard(ctx, s, p) {
  const atk = p.atkK || 0;
  ctx.save();
  // board leans behind the character on the left; during an attack it pops up and spins
  const bx = p.x - 112 + atk * -10, by = Math.min(0, p.y) - 6 - atk * 40;
  ctx.translate(bx, by);
  ctx.rotate(0.16 + Math.sin(s.t * 0.7) * 0.01 - atk * 0.5);
  const L = 330, W = 34;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(W * 1.05, -10, W * 1.15, -L * 0.55, 0, -L);
    ctx.bezierCurveTo(-W * 1.15, -L * 0.55, -W * 1.05, -10, 0, 0);
    ctx.closePath();
  };
  outline();
  const g = ctx.createLinearGradient(-W, 0, W, 0);
  g.addColorStop(0, shade(BOARD, -0.3)); g.addColorStop(0.3, shade(BOARD, 0.25)); g.addColorStop(0.55, BOARD); g.addColorStop(1, shade(BOARD, -0.35));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // centre stringer + racing stripes
  ctx.fillStyle = '#fff6e3'; ctx.fillRect(-W, -L * 0.62, W * 2, 26);
  ctx.fillStyle = '#ff7a59'; ctx.fillRect(-W, -L * 0.62 + 8, W * 2, 10);
  ctx.strokeStyle = 'rgba(120,70,30,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -L + 4); ctx.stroke();
  // sun logo
  circle(ctx, 0, -L * 0.33, 15); ctx.fillStyle = '#ffd54a'; ctx.fill();
  ctx.strokeStyle = '#ff9a3c'; ctx.lineWidth = 3;
  for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + s.t * 0.3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 19, -L * 0.33 + Math.sin(a) * 19); ctx.lineTo(Math.cos(a) * 25, -L * 0.33 + Math.sin(a) * 25); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, -L * 0.33 + 2, 8, 0.2, Math.PI - 0.2); ctx.lineWidth = 2.5; ctx.strokeStyle = '#b35a1f'; ctx.stroke();
  // wax specks
  if (s.quality > 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 26; i++) { const yy = -30 - ((i * 53) % 230), xx = ((i * 37) % 40) - 20; ctx.fillRect(xx, yy, 2, 2); }
  }
  // rail highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-W * 0.55, -30); ctx.quadraticCurveTo(-W * 0.95, -L * 0.5, -W * 0.25, -L * 0.88); ctx.stroke();
  ctx.restore();
  outline(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  // leash cord
  ctx.strokeStyle = '#1b2b3a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(2, -8); ctx.bezierCurveTo(26, 0, 30, -26, 44, -6); ctx.stroke();
  ctx.restore();
}

function drawWave(ctx, s, k, front) {
  if (k <= 0.01) return;
  ctx.save();
  const t = s.t, h = 260 * k, x0 = -230;
  if (!front) {
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(x0 + 20, -h * 0.6, x0 + 60, -h, x0 + 150, -h * 1.02);
    ctx.bezierCurveTo(x0 + 230, -h * 1.0, x0 + 260, -h * 0.8, x0 + 230, -h * 0.62);
    ctx.bezierCurveTo(x0 + 200, -h * 0.78, x0 + 150, -h * 0.7, x0 + 150, -h * 0.4);
    ctx.bezierCurveTo(x0 + 150, -h * 0.15, x0 + 230, 0, x0 + 330, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -h, 0, 0);
    g.addColorStop(0, '#8ff0ff'); g.addColorStop(0.4, '#25b6d8'); g.addColorStop(1, '#0d6ea0');
    ctx.fillStyle = g; ctx.globalAlpha *= clamp(k * 1.3); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#0a4f78'; ctx.stroke();
    // foam lip
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 9; i++) {
      const u = i / 8, fx = x0 + 70 + u * 175, fy = -h * (0.98 + Math.sin(u * 3) * 0.05) + Math.sin(t * 9 + i) * 3;
      circle(ctx, fx, fy, 10 + (i % 3) * 3); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x0 + 160, -h * 0.55, 30 + i * 16, Math.PI * 0.9, Math.PI * 1.5); ctx.stroke(); }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 14; i++) {
      const ph = (t * 1.3 + i * 0.13) % 1;
      const fx = -150 + i * 22 + Math.sin(i * 7) * 10, fy = -10 - ph * 90 * k - (i % 3) * 8;
      circle(ctx, fx, fy, (5 + (i % 4) * 2) * (1 - ph) * k); ctx.fill();
    }
  }
  ctx.restore();
}

function drawLeg(ctx, hx, hy, fx, fy, side, p, s) {
  const kn = knee(hx, hy, fx, fy, 76, 76, side, (side < 0 ? p.kl : p.kr) * 18);
  if (p.kin) { const mx = (hx + fx) / 2; kn.x = mx + (kn.x - mx) * (1 - 1.15 * p.kin); }
  limb2(ctx, hx, hy, kn.x, kn.y, fx, fy - 6, 30, 22, 16);
  ctx.fillStyle = segGrad(ctx, hx, hy, fx, fy, 14, SKIN); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // knee + calf shading
  ctx.strokeStyle = rgba(SKIN_D, 0.75); ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(kn.x - side * 1, kn.y + 3, 6, 0.4, Math.PI - 0.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(lerp(kn.x, fx, 0.25) + side * 7, lerp(kn.y, fy, 0.25)); ctx.quadraticCurveTo(lerp(kn.x, fx, 0.45) + side * 10, lerp(kn.y, fy, 0.45), lerp(kn.x, fx, 0.7) + side * 6, lerp(kn.y, fy, 0.7)); ctx.stroke();
  return kn;
}

function drawFoot(ctx, fx, fy, side, s) {
  // flip-flop sole
  ctx.save(); ctx.translate(fx, fy);
  ellipse(ctx, side * 4, 0, 24, 7.5); ctx.fillStyle = '#ffcf3a'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, side * 4, 2.5, 22, 4.5); ctx.fillStyle = '#e04f7a'; ctx.fill();
  // foot
  ctx.beginPath();
  ctx.moveTo(-10 + side * 2, -14);
  ctx.quadraticCurveTo(-16 + side * 4, -4, -14 + side * 6, -2);
  ctx.lineTo(18 * (side > 0 ? 1 : 0.6) + side * 8, -2);
  ctx.quadraticCurveTo(side * 22 + 2, -7, 10 + side * 2, -14);
  ctx.closePath();
  ctx.fillStyle = SKIN; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
  // toes
  ctx.lineWidth = 1.5; ctx.beginPath();
  for (let i = 0; i < 4; i++) { const tx = side * 4 + (i - 1.5) * 7; ctx.moveTo(tx, -2); ctx.lineTo(tx, -6); }
  ctx.stroke();
  // strap
  ctx.strokeStyle = '#e04f7a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-12 + side * 3, -7); ctx.lineTo(side * 4, -3); ctx.lineTo(12 + side * 3, -8); ctx.stroke();
  ctx.restore();
}

function hibiscus(ctx, x, y, r, rot, col) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = col;
  for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ellipse(ctx, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.55, r * 0.42, a); ctx.fill(); }
  ctx.strokeStyle = 'rgba(120,20,40,0.45)'; ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); ctx.stroke(); }
  circle(ctx, 0, 0, r * 0.22); ctx.fillStyle = '#ffe14d'; ctx.fill();
  ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 0.55, -r * 0.5); ctx.stroke();
  ctx.restore();
}
function leaf(ctx, x, y, r, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * 0.5, -r * 0.4, r, 0); ctx.quadraticCurveTo(r * 0.5, r * 0.4, 0, 0);
  ctx.fillStyle = '#2f9e5a'; ctx.fill();
  ctx.restore();
}

function drawTorso(ctx, s, p) {
  const q = s.quality;
  const br = s.breath * 1.2;
  // tank top / chest
  const chest = () => {
    ctx.beginPath();
    ctx.moveTo(-40, 4);
    ctx.bezierCurveTo(-44, -40, -50, -70, -44, SH_Y + 2 - br);
    ctx.quadraticCurveTo(0, SH_Y - 12 - br, 44, SH_Y + 2 - br);
    ctx.bezierCurveTo(50, -70, 44, -40, 40, 4);
    ctx.closePath();
  };
  chest();
  ctx.fillStyle = vgrad(ctx, SH_Y, 0, [[0, '#ffffff'], [1, '#d9e8f2']]); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  // tank neckline & stripes
  ctx.save(); chest(); ctx.clip();
  ctx.fillStyle = '#56c2e6';
  for (let i = 0; i < 3; i++) ctx.fillRect(-50, -40 + i * 14, 100, 5);
  ctx.beginPath(); ctx.moveTo(-18, SH_Y - 4 - br); ctx.quadraticCurveTo(0, SH_Y + 22 - br, 18, SH_Y - 4 - br); ctx.closePath();
  ctx.fillStyle = SKIN; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
  band(ctx, chest, 'rgba(40,60,90,0.25)', 16, -8, 0);

  // shell necklace on the collar bone
  const nk = (u) => [lerp(-17, 17, u), SH_Y - 2 - br + Math.sin(u * Math.PI) * 24];
  ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 1.6;
  curve(ctx, [nk(0), nk(0.25), nk(0.5), nk(0.75), nk(1)]); ctx.stroke();
  for (let i = 1; i < 8; i++) {
    if (i === 4) continue;
    const [x, y] = nk(i / 8);
    ellipse(ctx, x, y + 1, 3.2, 2.6); ctx.fillStyle = i % 2 ? '#fff4e0' : '#f6c9a8'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke();
  }
  // pendant shell (swings)
  {
    const [x, y] = nk(0.5); const sw = Math.sin(s.t * 2.1) * 0.15 - p.rot * 1.5;
    ctx.save(); ctx.translate(x, y); ctx.rotate(sw);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-7, 6); ctx.quadraticCurveTo(0, 18, 7, 6); ctx.closePath();
    ctx.fillStyle = '#ffd8c2'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.strokeStyle = 'rgba(160,90,60,0.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-3, 12); ctx.moveTo(0, 2); ctx.lineTo(0, 14); ctx.moveTo(0, 2); ctx.lineTo(3, 12); ctx.stroke();
    ctx.restore();
  }

  // open Hawaiian shirt panels
  const flap = Math.sin(s.t * 2.3) * 3;
  for (const side of [-1, 1]) {
    const panel = () => {
      ctx.beginPath();
      ctx.moveTo(side * 18, SH_Y - 6 - br);
      ctx.lineTo(side * 47, SH_Y - br);
      ctx.bezierCurveTo(side * 53, -72, side * 48, -30, side * 46 + flap * side * 0.3, 10);
      ctx.quadraticCurveTo(side * 34, 14 + flap * 0.5, side * 21 + flap, 10);
      ctx.bezierCurveTo(side * 22, -20, side * 25, -60, side * 18, SH_Y + 26 - br);
      ctx.closePath();
    };
    panel();
    ctx.fillStyle = hgradSide(ctx, side);
    ctx.fill();
    if (q > 0) { panel(); ctx.fillStyle = shirtPrint(ctx); ctx.fill(); }
    band(ctx, panel, 'rgba(110,20,20,0.35)', 10, side > 0 ? -5 : 5, -2);
    panel(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
    // collar lapel
    ctx.beginPath();
    ctx.moveTo(side * 16, SH_Y - 8 - br); ctx.lineTo(side * 34, SH_Y - 6 - br); ctx.lineTo(side * 24, SH_Y + 24 - br); ctx.closePath();
    ctx.fillStyle = shade(SHIRT, -0.12); ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
    // buttons / stitch line
    ctx.fillStyle = '#fff8ec';
    if (side < 0) for (let i = 0; i < 3; i++) { circle(ctx, -24, -54 + i * 22, 2.6); ctx.fill(); ctx.lineWidth = 1; ctx.stroke(); }
  }
}
function shirtPrint(ctx) {
  return pattern(ctx, 'sunny-hibiscus', 64, 64, (g) => {
    for (const [x, y, r, rot] of [[14, 12, 13, 0.4], [46, 44, 12, 1.6]]) {
      for (const dx of [-64, 0, 64]) for (const dy of [-64, 0, 64]) {
        leaf(g, x + dx + 4, y + dy + 6, 20, rot + 1.2);
        leaf(g, x + dx - 3, y + dy + 3, 17, rot + 2.9);
      }
    }
    for (const [x, y, r, rot, c] of [[14, 12, 11, 0.4, '#ffe9d9'], [46, 44, 10, 1.6, '#ffd23f'], [50, 8, 5, 0, '#fff4ea'], [12, 46, 5, 1, '#fff4ea']]) {
      for (const dx of [-64, 0, 64]) for (const dy of [-64, 0, 64]) hibiscus(g, x + dx, y + dy, r, rot, c);
    }
  }, 'rgba(0,0,0,0)');
}
function hgradSide(ctx, side) {
  const g = ctx.createLinearGradient(side * 18, 0, side * 52, 0);
  g.addColorStop(0, shade(SHIRT, 0.12)); g.addColorStop(0.7, SHIRT); g.addColorStop(1, shade(SHIRT, -0.25));
  return g;
}

function drawShorts(ctx, hx, hy, kL, kR, p, s) {
  const hem = (side, kn) => {
    const jx = hx + side * 20, jy = hy;
    const dx = kn.x - jx, dy = kn.y - jy, l = Math.hypot(dx, dy) || 1;
    const cx = jx + dx * 0.86, cy = jy + dy * 0.86, nx = -dy / l, ny = dx / l;
    const o = 23, i = 20;
    return side < 0
      ? { ox: cx + nx * o, oy: cy + ny * o, ix: cx - nx * i, iy: cy - ny * i, cx, cy }
      : { ox: cx - nx * o, oy: cy - ny * o, ix: cx + nx * i, iy: cy + ny * i, cx, cy };
  };
  const L = hem(-1, kL), R = hem(1, kR);
  const crY = hy + 30 + Math.min(L.cy, R.cy) * 0 ;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(hx - 43, hy - 14);
    ctx.quadraticCurveTo(hx - 50, hy + 20, L.ox, L.oy);
    ctx.quadraticCurveTo(L.cx, L.cy + 5, L.ix, L.iy);
    ctx.quadraticCurveTo(hx - 4, crY, hx, crY - 4);
    ctx.quadraticCurveTo(hx + 4, crY, R.ix, R.iy);
    ctx.quadraticCurveTo(R.cx, R.cy + 5, R.ox, R.oy);
    ctx.quadraticCurveTo(hx + 50, hy + 20, hx + 43, hy - 14);
    ctx.closePath();
  };
  shape();
  const g = ctx.createLinearGradient(hx - 50, 0, hx + 50, 0);
  g.addColorStop(0, shade(SHORTS, 0.15)); g.addColorStop(0.5, SHORTS); g.addColorStop(1, shade(SHORTS, -0.3));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); shape(); ctx.clip();
  // hem stripes
  ctx.lineCap = 'butt';
  for (const H of [L, R]) {
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(lerp(H.ox, H.cx, -0.2), lerp(H.oy, H.cy, -0.2) - 9); ctx.lineTo(lerp(H.ix, H.cx, -0.2), lerp(H.iy, H.cy, -0.2) - 9); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(H.ox, H.oy - 16); ctx.lineTo(H.ix, H.iy - 16); ctx.stroke();
  }
  if (s.quality > 0) {
    // palm-leaf print on the side panels
    ctx.strokeStyle = 'rgba(190,240,255,0.55)'; ctx.lineWidth = 2.2;
    for (const [side, H] of [[-1, L], [1, R]]) {
      const bx = lerp(hx + side * 40, H.ox, 0.4), by = lerp(hy, H.oy, 0.4);
      for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.5; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + Math.cos(a) * 8, by + Math.sin(a) * 8 - 3, bx + Math.cos(a) * 15, by + Math.sin(a) * 15); ctx.stroke(); }
    }
    // crotch folds
    ctx.strokeStyle = 'rgba(10,40,70,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx - 10, crY - 14); ctx.quadraticCurveTo(hx - 3, crY - 8, hx - 1, crY - 2);
    ctx.moveTo(hx + 12, crY - 12); ctx.quadraticCurveTo(hx + 4, crY - 8, hx + 1, crY - 2); ctx.stroke();
  }
  ctx.restore();
  band(ctx, shape, 'rgba(5,30,60,0.35)', 12, -6, -3);
  shape(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // waistband
  ctx.beginPath();
  ctx.moveTo(hx - 43, hy - 16); ctx.quadraticCurveTo(hx, hy - 20, hx + 43, hy - 16);
  ctx.lineTo(hx + 44, hy - 4); ctx.quadraticCurveTo(hx, hy + 1, hx - 44, hy - 4); ctx.closePath();
  ctx.fillStyle = shade(SHORTS, -0.18); ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  // fly seam + drawstring
  ctx.strokeStyle = 'rgba(10,40,70,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(hx + 2, hy - 2); ctx.quadraticCurveTo(hx + 8, hy + 12, hx + 1, crY - 6); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  const sw = Math.sin(s.t * 2.4) * 3 + p.rot * 30;
  ctx.beginPath(); ctx.moveTo(hx - 3, hy - 6); ctx.quadraticCurveTo(hx - 7 + sw, hy + 6, hx - 9 + sw, hy + 16);
  ctx.moveTo(hx + 3, hy - 6); ctx.quadraticCurveTo(hx + 6 + sw, hy + 5, hx + 5 + sw, hy + 14); ctx.stroke();
}

function drawArm(ctx, side, a, e, kind, s) {
  const P = armPts(side * SH_X, SH_Y - s.breath * 1.2, side, a, e, L1, L2);
  limb2(ctx, P.sx, P.sy, P.ex, P.ey, P.hx, P.hy, 24, 19, 15);
  ctx.fillStyle = segGrad(ctx, P.sx, P.sy, P.hx, P.hy, 12, SKIN); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  hand(ctx, P.hx, P.hy, 13, armDir(side, P.f), kind, SKIN, INK);
  // short sleeve
  const mx = lerp(P.sx, P.ex, 0.55), my = lerp(P.sy, P.ey, 0.55);
  const sg = segGrad(ctx, P.sx, P.sy, mx, my, 18, SHIRT, 0.15, 0.3);
  seg(ctx, P.sx, P.sy - 2, mx, my, 33, 31, sg, INK, 3.2);
  if (s.quality > 0) { tube(ctx, P.sx, P.sy - 2, mx, my, 33, 31); ctx.fillStyle = shirtPrint(ctx); ctx.fill(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke(); }
  // sleeve hem
  ctx.strokeStyle = rgba('#7a1f12', 0.5); ctx.lineWidth = 2;
  const ddx = mx - P.sx, ddy = my - P.sy, dl = Math.hypot(ddx, ddy) || 1;
  ctx.beginPath(); ctx.moveTo(mx - ddy / dl * 14 - ddx / dl * 5, my + ddx / dl * 14 - ddy / dl * 5); ctx.lineTo(mx + ddy / dl * 14 - ddx / dl * 5, my - ddx / dl * 14 - ddy / dl * 5); ctx.stroke();
  return P;
}

function drawHead(ctx, s, p) {
  const q = s.quality, lx = s.look.x, ly = s.look.y;
  const fx = lx * 5, fy = ly * 3;
  const sway = Math.sin(s.t * 1.6) * 3;
  const up = p.hairUp;
  // back hair mass
  const sw = (k) => Math.sin(s.t * 1.6 + k) * 3;
  const backHair = () => {
    blob(ctx, [[-40, -82 - up * 10], [-62, -52 - up * 8], [-68, -14], [-70 + sw(0), 24], [-66 + sw(0.5), 50], [-76 + sw(1), 70], [-54 + sw(1), 62],
      [-44 + sw(1.3), 76], [-30, 50], [30, 50], [44 + sw(1.3), 76], [54 + sw(1), 62], [76 + sw(1), 70], [66 + sw(0.5), 50], [70 + sw(0), 24],
      [68, -14], [62, -52 - up * 8], [40, -82 - up * 10], [0, -94 - up * 14]], 0.55);
  };
  backHair();
  ctx.fillStyle = vgrad(ctx, -90, 76, [[0, HAIR], [0.6, shade(HAIR, -0.08)], [1, HAIR_D]]); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ctx.strokeStyle = 'rgba(255,248,215,0.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 62, -20); ctx.quadraticCurveTo(side * 70 + sw(0), 20, side * 62 + sw(1), 56); ctx.stroke();
    }
    ctx.strokeStyle = rgba(HAIR_D, 0.8); ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 56, 0); ctx.quadraticCurveTo(side * 62 + sw(0.3), 34, side * 50 + sw(1), 62); ctx.stroke();
    }
  }
  // ears
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 51 + fx * 0.3, 6, 9, 13); ctx.fillStyle = SKIN; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(side * 51, 6, 5, side > 0 ? -1.2 : 1.9, side > 0 ? 1.2 : 4.4); ctx.lineWidth = 1.5; ctx.stroke();
  }
  // face
  const face = () => {
    ctx.beginPath();
    ctx.moveTo(-50, -18);
    ctx.bezierCurveTo(-54, 20, -38, 50, 0, 54);
    ctx.bezierCurveTo(38, 50, 54, 20, 50, -18);
    ctx.bezierCurveTo(48, -60, -48, -60, -50, -18);
    ctx.closePath();
  };
  face();
  ctx.fillStyle = volume(ctx, -6, -6, 62, SKIN, 0.22, 0.25); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  band(ctx, face, rgba(SKIN_D, 0.45), 12, -7, -4);
  if (q > 1) band(ctx, face, 'rgba(255,240,220,0.55)', 5, 3, 3);
  // anger flush
  if (p.flush > 0.01) {
    ctx.save(); face(); ctx.clip();
    ctx.fillStyle = vgrad(ctx, -60, 10, [[0, rgba('#e8202a', 0.45 * p.flush)], [1, rgba('#e8202a', 0)]]);
    ctx.fillRect(-60, -60, 120, 70); ctx.restore();
  }
  // cheeks & freckles
  ellipse(ctx, -30 + fx, 22 + fy, 11, 7); ctx.fillStyle = 'rgba(255,110,90,0.35)'; ctx.fill();
  ellipse(ctx, 30 + fx, 22 + fy, 11, 7); ctx.fill();
  if (q > 0) {
    ctx.fillStyle = 'rgba(150,80,40,0.55)';
    for (const [x, y] of [[-34, 14], [-28, 18], [-38, 20], [-24, 12], [28, 14], [34, 19], [24, 18], [38, 13]]) { circle(ctx, x + fx, y + fy, 1.4); ctx.fill(); }
  }
  // eyes
  const eyeY = -4 + fy, eyeX = 20;
  const look = { x: lx + (p.lookX || 0) * 0.6, y: ly - (p.eyeUp || 0) * 0.7 + (p.eyeDown || 0) * 0.5 };
  for (const side of [-1, 1]) {
    styledEye(ctx, side * eyeX + fx, eyeY, 11.5, p.eyes, side, {
      r: 11.5, iris: 0.62, irisColor: '#3aa0d8', look, blink: s.blink, lidTop: p.lid,
      lidAngle: p.bt * 0.5 * -side, skin: SKIN, squint: p.sqz, ink: INK,
    }, eye, s.t);
    brow(ctx, side * eyeX + fx, eyeY - 20, 22, p.br, p.bt, side, HAIR_D, 5);
  }
  // nose
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx * 1.2 - 2, 8 + fy); ctx.quadraticCurveTo(fx * 1.2 + 6, 16 + fy, fx * 1.2 - 2, 19 + fy); ctx.stroke();
  ellipse(ctx, fx * 1.2 - 3, 12 + fy, 2.5, 3); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
  // mouth
  mouth(ctx, fx * 1.1, 33 + fy, 26, p.mouth, clamp(p.mo + s.talk), { ink: INK, inside: '#6a1a24' });
  // side locks framing the face
  for (const side of [-1, 1]) {
    const w2 = sw(side + 2);
    ctx.beginPath();
    ctx.moveTo(side * 42, -44);
    ctx.bezierCurveTo(side * 62, -20, side * 66 + w2, 10, side * 58 + w2, 40);
    ctx.quadraticCurveTo(side * 54 + w2, 26, side * 50, 22);
    ctx.bezierCurveTo(side * 54, 4, side * 50, -16, side * 34, -38);
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, -44, 40, [[0, shade(HAIR, 0.15)], [1, HAIR_D]]); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  }
  // sunglasses
  drawShades(ctx, s, p, fx, fy);
  // front bangs: wavy locks
  const bang = (x0, w, len, curl, ph) => {
    const sw2 = Math.sin(s.t * 1.8 + ph) * 2.5;
    ctx.beginPath();
    ctx.moveTo(x0 - w, -58 - up * 6);
    ctx.bezierCurveTo(x0 - w * 0.6, -40, x0 + curl + sw2 - w * 0.3, -40 + len * 0.6, x0 + curl * 1.4 + sw2, -42 + len);
    ctx.bezierCurveTo(x0 + curl + w * 0.4 + sw2, -42 + len * 0.55, x0 + w * 0.8, -46, x0 + w, -60 - up * 6);
    ctx.closePath();
  };
  const locks = [[-34, 18, 22, -10, 0], [-14, 16, 26, -6, 1], [6, 16, 20, 4, 2], [26, 16, 24, 10, 3], [44, 12, 30, 8, 4]];
  for (const L of locks) {
    bang(...L);
    ctx.fillStyle = vgrad(ctx, -64, -20, [[0, shade(HAIR, 0.3)], [1, HAIR]]); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  }
  // hair top mass
  blob(ctx, [[-56, -26], [-58, -60 - up * 6], [-30, -86 - up * 12], [8, -92 - up * 14], [44, -80 - up * 10], [60, -46], [52, -38], [30, -56], [0, -60], [-30, -56], [-50, -34]], 0.6);
  ctx.fillStyle = vgrad(ctx, -92, -30, [[0, shade(HAIR, 0.35)], [0.6, HAIR], [1, shade(HAIR, -0.1)]]); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ctx.strokeStyle = rgba(HAIR_D, 0.7); ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const x = -44 + i * 17; ctx.beginPath(); ctx.moveTo(x, -80 + Math.abs(i - 2.5) * 5); ctx.quadraticCurveTo(x + 10, -70, x + 6, -56); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-36, -74); ctx.quadraticCurveTo(-10, -88, 18, -84); ctx.stroke();
  }
  // glasses pushed up sit on top of the hair
  if (p.gp > 0.5) drawShades(ctx, s, p, fx, fy, true);
}

function drawShades(ctx, s, p, fx, fy, onTop = false) {
  const gp = p.gp; // 1 = up on head, 0 = on the eyes, -1 = slid down the nose
  if (onTop !== (gp > 0.5)) return;
  const y = gp >= 0 ? lerp(-4, -60, gp) : lerp(-4, 14, -gp);
  const sc = gp > 0.5 ? lerp(1, 0.9, (gp - 0.5) * 2) : 1;
  ctx.save();
  ctx.translate(fx * 0.9, y + fy * (1 - Math.max(0, gp)));
  ctx.scale(sc, sc * (gp > 0.5 ? 0.75 : 1));
  const lens = (side) => {
    ctx.beginPath();
    ctx.moveTo(side * 6, -9);
    ctx.lineTo(side * 36, -11);
    ctx.quadraticCurveTo(side * 38, 8, side * 26, 12);
    ctx.quadraticCurveTo(side * 10, 14, side * 7, 2);
    ctx.closePath();
  };
  for (const side of [-1, 1]) {
    lens(side);
    const g = ctx.createLinearGradient(0, -12, 0, 13);
    g.addColorStop(0, '#2c1a6e'); g.addColorStop(0.45, '#d14fbf'); g.addColorStop(0.55, '#ff9a3c'); g.addColorStop(1, '#ffd54a');
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#151021'; ctx.stroke();
    // mirror glint
    ctx.save(); lens(side); ctx.clip();
    const gl = ((s.t * 0.35) % 1.6) - 0.3;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.moveTo(side * (6 + gl * 40), -12); ctx.lineTo(side * (16 + gl * 40), -12); ctx.lineTo(side * (4 + gl * 40), 14); ctx.lineTo(side * (-6 + gl * 40), 14); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ellipse(ctx, side * 14, -5, 5, 2.5, -0.3); ctx.fill();
    ctx.restore();
  }
  // bridge + temples
  ctx.strokeStyle = '#151021'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-7, -6); ctx.quadraticCurveTo(0, -11, 7, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-36, -9); ctx.lineTo(-50, -6); ctx.moveTo(36, -9); ctx.lineTo(50, -6); ctx.stroke();
  if (p.mood === 'win' || p.mood === 'taunt') sparkle(ctx, 30, -10, 9 + 4 * Math.sin(s.t * 6), '#ffffff');
  ctx.restore();
}

// ------------------------------------------------------------------ draw
function draw(ctx, s) {
  const p = rigPose(s, MOODS, BASE);
  p.mood = s.mood;
  const q = s.quality;
  ctx.save();
  if (p.alpha !== undefined) ctx.globalAlpha *= p.alpha;
  const airborne = Math.min(0, p.y);
  contactShadow(ctx, p.x * 0.8, 0, 120 * (1 + airborne / 400), 18, 0.35 * (1 + airborne / 250));

  if (s.action === 'attack') drawWave(ctx, s, p.atkK || 0, false);
  drawBoard(ctx, s, p);

  const hx = p.x, hy = HIP_Y + p.y + p.sq * 30;
  const footY = Math.min(0, p.y * 0.95);
  const fL = { x: p.x * 0.85 - 30 - p.st, y: footY - p.kl * 22 * (p.y < -5 ? 1 : 0) };
  const fR = { x: p.x * 0.85 + 30 + p.st, y: footY - p.kr * 22 * (p.y < -5 ? 1 : 0) };
  // legs
  const kL = drawLeg(ctx, hx - 20, hy, fL.x, fL.y, -1, p, s);
  const kR = drawLeg(ctx, hx + 20, hy, fR.x, fR.y, 1, p, s);
  drawFoot(ctx, fL.x, fL.y, -1, s);
  drawFoot(ctx, fR.x, fR.y, 1, s);
  drawShorts(ctx, hx, hy, kL, kR, p, s);

  // upper body (pivot at the hip)
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.rot);
  ctx.scale(1 + p.sq * 0.4, 1 - p.sq + s.breath * 0.006);
  drawTorso(ctx, s, p);
  // neck
  ctx.save();
  ctx.beginPath(); ctx.moveTo(-12, SH_Y + 2); ctx.lineTo(-12, SH_Y - 18); ctx.lineTo(12, SH_Y - 18); ctx.lineTo(12, SH_Y + 2); ctx.closePath();
  ctx.fillStyle = shade(SKIN, -0.12); ctx.fill();
  ctx.restore();
  // arms
  const lA = drawArm(ctx, -1, p.la, p.le, p.lh, s);
  // head
  ctx.save();
  ctx.translate(p.hx + s.look.x * 2, SH_Y - 14 + p.hy - s.breath * 1.5);
  ctx.rotate(p.ht + s.look.x * 0.05);
  ctx.translate(0, -58);
  drawHead(ctx, s, p);
  emote(ctx, p.emote, 0, 0, 58, s.t, p.emoteA, q);
  ctx.restore();
  const rA = drawArm(ctx, 1, p.ra, p.re, p.rh, s);
  ctx.restore();

  if (s.action === 'attack') drawWave(ctx, s, p.atkK || 0, true);
  if (p.hitK) impact(ctx, p.x + 60, -300, 40, p.hitK);
  ctx.restore();
}

export default {
  id: 'sunny',
  name: { en: 'Sunny Sal', sv: 'Soliga Sal' },
  title: { en: 'The Beach Surfer', sv: 'Strandens surfare' },
  bio: {
    en: 'Sunny Sal has caught every wave on the coast and now wants to catch your Xs and Os too. Totally relaxed, totally competitive, and never without sunglasses.',
    sv: 'Soliga Sal har surfat varenda våg längs kusten och vill nu fånga dina kryss och ringar också. Totalt avslappnad, totalt tävlingsinriktad och aldrig utan solglasögon.',
  },
  lines: {
    greet: {
      en: ['Aloha, dude! Ready to ride?', 'Surf\'s up — and so is the board!', 'Grab a towel, this could get wild!', 'Sun, sand and tic-tac-toe. Perfect day!', 'Hang loose, friend!'],
      sv: ['Aloha, polarn! Redo att surfa?', 'Vågorna är perfekta — och brädet också!', 'Ta en handduk, det här kan bli vilt!', 'Sol, sand och tre-i-rad. Perfekt dag!', 'Ta det lugnt, kompis!'],
    },
    taunt: {
      en: ['Totally tubular move!', 'Wipeout incoming — for you!', 'Gnarly! Did you see that?', 'Ride the wave, brah!', 'Too smooth, too cool.'],
      sv: ['Helt tubulärt drag!', 'Här kommer en vurpa — för dig!', 'Grymt! Såg du det där?', 'Följ med vågen, kompis!', 'För smidigt, för coolt.'],
    },
    worried: {
      en: ['Whoa, whoa — riptide!', 'Uh-oh, that\'s a big wave…', 'Okay, okay, I see you!', 'My sunscreen is melting!', 'Not cool, dude… not cool.'],
      sv: ['Oj, oj — ström i vattnet!', 'Hoppsan, det där är en stor våg…', 'Okej, okej, jag ser dig!', 'Min solkräm smälter!', 'Inte coolt, kompis… inte coolt.'],
    },
    lose: {
      en: ['Total wipeout…', 'Sand in my shades. You win!', 'The ocean humbled me today.', 'Respect, dude. Respect.', 'Back to surf school for me!'],
      sv: ['Total vurpa…', 'Sand i solglasögonen. Du vann!', 'Havet satte mig på plats idag.', 'Respekt, kompis. Respekt.', 'Tillbaka till surfskolan för mig!'],
    },
    win: {
      en: ['Cowabunga! I win!', 'Hang ten — I\'m the champ!', 'Better luck next tide!', 'Shaka, brah! Thanks for the waves!', 'Endless summer, baby!'],
      sv: ['Yippie! Jag vann!', 'Tio tår på brädet — jag är mästare!', 'Bättre lycka nästa tidvatten!', 'Shaka, kompis! Tack för vågorna!', 'Evig sommar, älskling!'],
    },
  },
  color: '#ff7a59',
  boss: false,
  height: 400,
  width: 300,
  head: { x: 0, y: -330, r: 62 },
  draw,
};
