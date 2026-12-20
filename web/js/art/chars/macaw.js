// Major Macaw — jungle explorer parrot (scene: jungle).
import {
  TAU, clamp, lerp, shade, rgba, ellipse, circle, blob, curve, volume, vgrad, contactShadow, eye, brow,
} from '../kit.js';
import {
  INK, rigPose, armPts, armDir, seg, segGrad, limb2, tube, styledEye, emote, impact, sparkle, band, ik, knee, pattern,
} from './_kitB.js';

const RED = '#e0262e';
const RED_D = '#9e1220';
const YEL = '#ffc21a';
const BLUE = '#1f6fd6';
const BLUE_D = '#123f8c';
const GREEN = '#2bb673';
const FACE = '#fbf6ef';
const BEAK = '#f1e6cf';
const VEST = '#c6a466';
const HELMET = '#efe2c0';
const LEG = '#8d8f9a';

const PIV_Y = -80; // upper-body pivot (hip)
const SH_X = 46, SH_Y = -126;
const L1 = 48, L2 = 46;

// ------------------------------------------------------------------ poses
const MOODS = {
  idle: (t) => {
    const l = ik(-1, -SH_X, SH_Y, -46, -54, L1, L2, 1);
    return { la: l.a, le: l.e, lh: 'hold', map: 0, ra: 0.5 + Math.sin(t * 0.8) * 0.08, re: 0.6 + Math.sin(t * 1.6) * 0.15, rh: 'open',
      hx: Math.sin(t * 2.4) > 0.6 ? 4 : 0, ht: Math.sin(t * 0.7) * 0.05, crest: 0.35 + Math.sin(t * 1.3) * 0.05, mouth: 'smile' };
  },
  think: (t) => {
    const l = ik(-1, -SH_X, SH_Y, -40, -96, L1, L2, 1), r = ik(1, SH_X, SH_Y, 40, -96, L1, L2, 1);
    return { la: l.a, le: l.e, ra: r.a, re: r.e, lh: 'hold', rh: 'hold', map: 1, ht: 0.22 + Math.sin(t * 0.9) * 0.04, hy: 4,
      crest: 0.5, br: 0.4, bt: -0.2, lid: 0.25, squintR: 1, mouth: 'flat', emote: 'think', eyeDown: 0.8 };
  },
  happy: (t) => ({
    y: -Math.abs(Math.sin(t * 7)) * 10, la: 1.7 + Math.sin(t * 14) * 0.5, le: 0.5, ra: 1.7 + Math.sin(t * 14) * 0.5, re: 0.5,
    lh: 'open', rh: 'open', crest: 1, br: 0.6, mouth: 'grin', eyes: 'happy', emote: 'sparkle', ht: Math.sin(t * 7) * 0.08,
  }),
  sad: (t) => ({
    y: 4, hy: 8, ht: 0.12, la: 0.12, le: 0.05, ra: 0.12, re: 0.05, lh: 'fist', rh: 'fist', crest: -0.6,
    br: 0.3, bt: -0.42, lid: 0.45, mouth: 'frown', emote: 'sweat', eyeDown: 1, tailDroop: 1,
  }),
  angry: (t) => {
    const r = ik(1, SH_X, SH_Y, 62, -60, L1, L2, 1), l = ik(-1, -SH_X, SH_Y, -62, -60, L1, L2, 1);
    return { x: Math.sin(t * 36) * 1.6, rot: 0.05, ra: r.a, re: r.e, la: l.a, le: l.e, rh: 'fist', lh: 'fist', st: 6,
      crest: 1.3, ruffle: 1, br: -0.75, bt: 0.45, lid: 0.25, mouth: 'teeth', emote: 'angry', flush: 1 };
  },
  taunt: (t) => {
    const l = ik(-1, -SH_X, SH_Y, -40, -30, L1, L2, 1);
    return { rot: -0.06, ht: -0.12, hy: -4, la: l.a, le: l.e, lh: 'fist', ra: 2.1, re: 0.25 + Math.sin(t * 9) * 0.25, rh: 'point',
      crest: 0.8, br: 0.6, bt: 0.2, lid: 0.35, mouth: 'smirk', emote: 'smug' };
  },
  surprised: (t) => ({
    y: -8, hy: -8, la: 2.3, le: 0.4, ra: 2.3, re: 0.4, lh: 'open', rh: 'open', crest: 1.5, ruffle: 0.6,
    br: 1, mouth: 'o', eyes: 'wide', emote: 'shock', monoDrop: 1, mapDrop: 1,
  }),
  win: (t) => ({
    y: -Math.abs(Math.sin(t * 5)) * 22, la: 2.6 + Math.sin(t * 16) * 0.35, le: 0.3, ra: 2.6 + Math.sin(t * 16) * 0.35, re: 0.3,
    lh: 'open', rh: 'open', crest: 1.3, br: 0.8, mouth: 'grin', mo: 0.4, eyes: 'happy', emote: 'sparkle', ht: Math.sin(t * 5) * 0.08,
  }),
  lose: (t) => ({
    y: 14, hy: 14, ht: 0.22 + Math.sin(t * 1.3) * 0.04, kl: 0.4, kr: 0.4, la: 0.06, le: 0, ra: 0.06, re: 0, lh: 'fist', rh: 'fist',
    crest: -0.9, helmetSlip: 1, br: 0.3, bt: -0.5, lid: 0.55, mouth: 'wail', mo: 0.3, emote: 'tears', eyeDown: 1, tailDroop: 1, mapDrop: 1,
  }),
};
const BASE = { crest: 0.3, ruffle: 0, map: 0, mapDrop: 0, monoDrop: 0, helmetSlip: 0, squintR: 0, eyeDown: 0, tailDroop: 0, flush: 0 };

// ------------------------------------------------------------------ textures
function featherTex(ctx) {
  return pattern(ctx, 'macaw-scales', 22, 16, (g) => {
    g.strokeStyle = 'rgba(110,0,20,0.28)'; g.lineWidth = 1.5;
    for (const [ox, oy] of [[0, 0], [11, 8], [22, 0], [0, 16], [22, 16], [-11, 8], [11, -8], [33, 8]]) {
      g.beginPath(); g.arc(ox, oy, 9, 0.35, Math.PI - 0.35); g.stroke();
    }
    g.strokeStyle = 'rgba(255,190,170,0.25)'; g.lineWidth = 1;
    for (const [ox, oy] of [[0, 0], [11, 8], [22, 0], [0, 16], [22, 16]]) { g.beginPath(); g.arc(ox, oy - 2, 6, 0.8, Math.PI - 0.8); g.stroke(); }
  }, 'rgba(0,0,0,0)');
}

// ------------------------------------------------------------------ pieces
// feather gradients live in the feather's local frame, so they can be cached and reused
const GRADS = new Map();
let QUAL = 2; // quality of the frame being drawn (set in draw)
function featherGrad(ctx, len, base, tip, mid) {
  const key = (len | 0) + base + tip + mid;
  let g = GRADS.get(key);
  if (!g) {
    g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, base); g.addColorStop(mid, base); g.addColorStop(Math.min(1, mid + 0.3), tip); g.addColorStop(1, shade(tip, -0.15));
    if (GRADS.size > 400) GRADS.clear();
    GRADS.set(key, g);
  }
  return g;
}

function feather(ctx, x, y, len, w, ang, base, tip, ink = INK, lw = 2, mid = 0.5) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(0, -w * 0.3);
  ctx.quadraticCurveTo(len * 0.5, -w, len, 0);
  ctx.quadraticCurveTo(len * 0.5, w, 0, w * 0.3);
  ctx.closePath();
  ctx.fillStyle = featherGrad(ctx, len, base, tip, mid); ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.stroke();
  if (QUAL > 0) { ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(len * 0.9, 0); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.stroke(); }
  ctx.restore();
}

function drawTail(ctx, s, p, px, py) {
  const sw = Math.sin(s.t * 1.4) * 0.04;
  const droop = p.tailDroop * 0.12;
  for (const [ang, len, w] of [[2.42 + droop, 128, 16], [2.2 + droop, 150, 17], [1.98 + droop * 0.5, 168, 18]]) {
    feather(ctx, px - 10, py, len, w, ang + sw, RED, BLUE, INK, 2.5, 0.45);
  }
}

function drawLeg(ctx, hx, hy, fx, fy, side, p) {
  const kn = knee(hx, hy, fx, fy, 38, 36, side, (side < 0 ? p.kl : p.kr) * 10);
  limb2(ctx, hx, hy, kn.x, kn.y, fx, fy - 6, 14, 11, 10);
  ctx.fillStyle = segGrad(ctx, hx, hy, fx, fy, 8, LEG); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = 'rgba(40,40,50,0.45)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); for (let i = 1; i < 5; i++) { const u = i / 5; const x = lerp(kn.x, fx, u), y = lerp(kn.y, fy - 6, u); ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y - 1); } ctx.stroke();
  // zygodactyl foot: two toes forward-out, one back
  ctx.save(); ctx.translate(fx, fy);
  for (const [a, l] of [[side * 0.5, 18], [side * -0.35, 18], [side * 2.6, 12]]) {
    const ex = Math.sin(a) * l * 1.2, ey = -2 + Math.abs(Math.cos(a)) * 1.5;
    seg(ctx, 0, -5, ex, ey, 8, 6, LEG, INK, 2);
    ctx.beginPath(); ctx.moveTo(ex, ey - 2); ctx.quadraticCurveTo(ex + Math.sign(ex) * 5, ey, ex + Math.sign(ex) * 3, ey + 3); ctx.lineWidth = 2.5; ctx.strokeStyle = '#2a2a2a'; ctx.stroke();
  }
  ctx.restore();
}

function drawBody(ctx, s, p) {
  const q = s.quality, br = s.breath * 1.5;
  const body = () => blob(ctx, [[0, SH_Y - 36 - br], [30, SH_Y - 30 - br], [50, SH_Y + 6], [62, -64], [60, -22], [44, 8], [0, 20],
    [-44, 8], [-60, -22], [-62, -64], [-50, SH_Y + 6], [-30, SH_Y - 30 - br]], 0.55);
  body();
  ctx.fillStyle = volume(ctx, -10, -80, 110, '#ea3a34', 0.3, 0.4); ctx.fill();
  if (q > 0) { ctx.fillStyle = featherTex(ctx); ctx.fill(); }
  // ruffled feathers when agitated
  if (p.ruffle > 0.05) {
    ctx.fillStyle = RED; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1, y = -100 + (i >> 1) * 26, j = Math.sin(s.t * 30 + i) * 2;
      ctx.beginPath(); ctx.moveTo(side * 56, y - 8); ctx.lineTo(side * (64 + 12 * p.ruffle) + j, y); ctx.lineTo(side * 56, y + 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  // explorer vest, clipped to the body silhouette
  ctx.save(); body(); ctx.clip();
  for (const side of [-1, 1]) {
    const panel = () => {
      ctx.beginPath();
      ctx.moveTo(side * 16, SH_Y - 40);
      ctx.quadraticCurveTo(side * 12, -70, side * 24, -6);
      ctx.lineTo(side * 40, -2); ctx.lineTo(side * 54, -10); ctx.lineTo(side * 80, -12);
      ctx.lineTo(side * 80, SH_Y - 60); ctx.closePath();
    };
    panel();
    const g = ctx.createLinearGradient(side * 10, 0, side * 64, 0);
    g.addColorStop(0, shade(VEST, 0.18)); g.addColorStop(0.55, VEST); g.addColorStop(1, shade(VEST, -0.35));
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    if (q > 0) {
      ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(90,60,20,0.75)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(side * 21, SH_Y - 20); ctx.quadraticCurveTo(side * 17, -70, side * 28, -12); ctx.lineTo(side * 54, -16); ctx.stroke(); ctx.setLineDash([]);
    }
    // big lower pocket with flap + button
    const px = side * 40, py = -40;
    ctx.beginPath(); ctx.rect(px - 12, py - 10, 24, 26); ctx.fillStyle = shade(VEST, -0.06); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px - 13, py - 12); ctx.lineTo(px + 13, py - 12); ctx.lineTo(px + 13, py - 2); ctx.lineTo(px, py + 3); ctx.lineTo(px - 13, py - 2); ctx.closePath();
    ctx.fillStyle = shade(VEST, -0.18); ctx.fill(); ctx.stroke();
    circle(ctx, px, py - 2, 2.4); ctx.fillStyle = '#6b4a22'; ctx.fill();
    // cartridge loops on the chest
    ctx.fillStyle = shade(VEST, -0.28);
    for (let i = 0; i < 3; i++) { ctx.fillRect(side * (30 + i * 7) - 1.5, SH_Y + 10 + i * 2, 3, 13); }
    // shoulder shadow
  }
  ctx.restore();
  band(ctx, body, 'rgba(60,0,10,0.35)', 16, -8, -4);
  body(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // compass on the vest (needle spins when dizzy)
  {
    const cx = -34, cy = -80;
    ctx.strokeStyle = '#7a5a1a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx, cy - 12); ctx.quadraticCurveTo(-24, SH_Y + 10, -20, SH_Y - 20); ctx.stroke();
    circle(ctx, cx, cy, 11); ctx.fillStyle = volume(ctx, cx, cy, 11, '#d9a63a', 0.4, 0.4); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    circle(ctx, cx, cy, 7.5); ctx.fillStyle = '#fbf3dc'; ctx.fill();
    const na = s.action === 'defeat' || p.emote === 'dizzy' ? s.t * 12 : Math.sin(s.t * 1.3) * 0.4 + 0.3;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(na);
    ctx.beginPath(); ctx.moveTo(0, -6.5); ctx.lineTo(2, 0); ctx.lineTo(-2, 0); ctx.closePath(); ctx.fillStyle = '#d81e2a'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 6.5); ctx.lineTo(2, 0); ctx.lineTo(-2, 0); ctx.closePath(); ctx.fillStyle = '#334'; ctx.fill();
    ctx.restore();
    ellipse(ctx, cx - 3, cy - 4, 3, 1.5, -0.5); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  }
  // belt
  ctx.beginPath(); ctx.moveTo(-54, -16); ctx.quadraticCurveTo(0, -4, 54, -16); ctx.lineTo(52, -5); ctx.quadraticCurveTo(0, 7, -52, -5); ctx.closePath();
  ctx.fillStyle = '#5b3a1e'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.rect(-8, -11, 16, 13); ctx.fillStyle = '#e0b84a'; ctx.fill(); ctx.stroke();
}

function wingFeathers(ctx, P, side, kind, s) {
  const dir = armDir(side, P.f);
  const spread = kind === 'open' ? 0.24 : kind === 'point' ? 0.1 : 0.08;
  const n = 5;
  for (let i = n - 1; i >= 0; i--) {
    const off = (i - (n - 1) / 2) * spread * side;
    let len = 62 - Math.abs(i - 1) * 5;
    if (kind === 'point' && i === 1) len = 76;
    if (kind === 'fist' || kind === 'hold') len *= 0.72;
    const col = i % 2 ? BLUE : shade(BLUE, 0.12);
    feather(ctx, P.hx - Math.cos(dir) * 10, P.hy - Math.sin(dir) * 10, len, 11, dir + off, YEL, col, INK, 2, 0.08);
  }
}

function drawWing(ctx, side, a, e, kind, s, p) {
  const P = armPts(side * SH_X, SH_Y - s.breath * 1.5, side, a, e, L1, L2);
  wingFeathers(ctx, P, side, kind, s);
  // trailing secondary feathers hang from the arm (gives the limb a wing silhouette)
  {
    const segs = [[P.sx, P.sy, P.ex, P.ey], [P.ex, P.ey, P.hx, P.hy]];
    const items = [];
    segs.forEach(([x0, y0, x1, y1], k) => {
      const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
      let nx = -dy / l, ny = dx / l;
      if (ny < 0 || (Math.abs(ny) < 0.2 && nx * side < 0)) { nx = -nx; ny = -ny; }
      const ang = Math.atan2(ny + dy / l * 0.6, nx + dx / l * 0.6);
      for (let i = QUAL > 0 ? 0 : 1; i < 3; i++) {
        const u = 0.25 + i * 0.3, len = (k ? 40 : 26) + i * 5;
        items.push([lerp(x0, x1, u), lerp(y0, y1, u), len, ang, k ? (i === 2 ? BLUE : shade(BLUE, 0.15)) : (i === 2 ? YEL : RED)]);
      }
    });
    for (let i = items.length - 1; i >= 0; i--) { const [x, y, len, ang, c] = items[i]; feather(ctx, x, y, len, 11, ang, i < 3 ? RED : YEL, c, INK, 2, i < 3 ? 0.5 : 0.15); }
  }
  limb2(ctx, P.sx, P.sy, P.ex, P.ey, P.hx, P.hy, 34, 26, 20);
  ctx.fillStyle = segGrad(ctx, P.sx, P.sy, P.hx, P.hy, 18, RED, 0.2, 0.3); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // yellow covert band + blue secondaries along the forearm
  const dx = P.hx - P.ex, dy = P.hy - P.ey, l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l * side, ny = dx / l * side;
  if (s.quality > 0) {
    for (let i = 0; i < 4; i++) {
      const u = 0.1 + i * 0.25, x = lerp(P.ex, P.hx, u), y = lerp(P.ey, P.hy, u);
      ellipse(ctx, x + nx * 4, y + ny * 4, 9, 6, Math.atan2(dy, dx)); ctx.fillStyle = YEL; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const u = 0.35 + i * 0.12, x = lerp(P.sx, P.ex, u), y = lerp(P.sy, P.ey, u);
      ctx.strokeStyle = 'rgba(90,0,10,0.45)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 9, Math.atan2(P.ey - P.sy, P.ex - P.sx) - 1.2, Math.atan2(P.ey - P.sy, P.ex - P.sx) + 1.2); ctx.stroke();
    }
  }
  return P;
}

function drawMap(ctx, s, p, L, R) {
  if (p.mapDrop > 0.5) return;
  if (p.map > 0.5) {
    // unrolled map between both wings
    const x0 = L.hx, x1 = R.hx, y0 = Math.min(L.hy, R.hy) - 34, y1 = Math.max(L.hy, R.hy) + 22;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, y0 + 6, x1, y0); ctx.lineTo(x1, y1); ctx.quadraticCurveTo((x0 + x1) / 2, y1 + 6, x0, y1); ctx.closePath();
    ctx.fillStyle = vgrad(ctx, y0, y1, [[0, '#f7e7bf'], [1, '#e2c88c']]); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    // map art: river, dotted trail, X marks the spot
    ctx.strokeStyle = '#5fa8d3'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0 + 6, y0 + 14); ctx.bezierCurveTo(x0 + 30, y0 + 30, x1 - 40, y0 + 8, x1 - 8, y1 - 16); ctx.stroke();
    ctx.setLineDash([4, 4]); ctx.strokeStyle = '#a04020'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0 + 10, y1 - 10); ctx.quadraticCurveTo((x0 + x1) / 2, y0 + 10, x1 - 22, y0 + 18); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#d01818'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x1 - 28, y0 + 12); ctx.lineTo(x1 - 16, y0 + 24); ctx.moveTo(x1 - 16, y0 + 12); ctx.lineTo(x1 - 28, y0 + 24); ctx.stroke();
    ctx.fillStyle = '#3d8a3d';
    for (let i = 0; i < 4; i++) { const tx = x0 + 14 + i * 12, ty = y0 + 30 + (i % 2) * 6; ctx.beginPath(); ctx.moveTo(tx, ty - 6); ctx.lineTo(tx + 4, ty + 2); ctx.lineTo(tx - 4, ty + 2); ctx.closePath(); ctx.fill(); }
    // rolled ends
    for (const x of [x0, x1]) { ellipse(ctx, x, (y0 + y1) / 2, 6, (y1 - y0) / 2 + 3); ctx.fillStyle = '#e8d29e'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); }
    ctx.restore();
  } else {
    // rolled map tucked in the left wing
    ctx.save(); ctx.translate(L.hx, L.hy); ctx.rotate(-0.9);
    ctx.beginPath(); ctx.rect(-36, -7, 72, 14);
    ctx.fillStyle = vgrad(ctx, -7, 7, [[0, '#f9ecc8'], [1, '#d8b878']]); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    ellipse(ctx, 36, 0, 4, 7); ctx.fillStyle = '#e8d29e'; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#b0302a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(-6, 7); ctx.stroke();
    ctx.restore();
  }
}

function drawHelmet(ctx, s, p) {
  ctx.save();
  ctx.translate(p.helmetSlip * 4, -40 + p.helmetSlip * 18);
  ctx.rotate(0.08 + p.helmetSlip * 0.2 + (p.crest > 1.2 ? Math.sin(s.moodT * 14) * 0.04 : 0));
  ctx.translate(0, -(p.crest > 1.2 ? (p.crest - 1.2) * 30 : 0));
  // brim
  ellipse(ctx, 0, 2, 74, 14);
  ctx.fillStyle = vgrad(ctx, -12, 16, [[0, shade(HELMET, 0.1)], [1, shade(HELMET, -0.3)]]); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  // dome
  ctx.beginPath(); ctx.moveTo(-52, 0); ctx.bezierCurveTo(-54, -50, -26, -66, 0, -66); ctx.bezierCurveTo(26, -66, 54, -50, 52, 0); ctx.quadraticCurveTo(0, 8, -52, 0); ctx.closePath();
  ctx.fillStyle = volume(ctx, -10, -36, 64, HELMET, 0.35, 0.3); ctx.fill(); ctx.stroke();
  // panel seams
  ctx.strokeStyle = 'rgba(120,100,60,0.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, -66); ctx.lineTo(0, -6); ctx.moveTo(-26, -60); ctx.quadraticCurveTo(-34, -30, -30, -6); ctx.moveTo(26, -60); ctx.quadraticCurveTo(34, -30, 30, -6); ctx.stroke();
  // pugaree band
  ctx.beginPath(); ctx.moveTo(-52, -2); ctx.quadraticCurveTo(0, 6, 52, -2); ctx.lineTo(51, -14); ctx.quadraticCurveTo(0, -6, -51, -14); ctx.closePath();
  ctx.fillStyle = '#7a5a2a'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  // top vent knob
  ellipse(ctx, 0, -66, 7, 4); ctx.fillStyle = shade(HELMET, -0.15); ctx.fill(); ctx.stroke();
  // jaunty feather in the band
  feather(ctx, 40, -10, 46, 7, -1.1 + Math.sin(s.t * 2) * 0.06, YEL, GREEN, INK, 1.5);
  ctx.restore();
}

function drawCrest(ctx, s, p) {
  const c = p.crest;
  const wob = Math.sin(s.t * 2.2) * 0.05;
  for (const [x, a0, len] of [[-22, -0.9, 40], [-8, -0.35, 50], [10, 0.25, 46], [24, 0.8, 38]]) {
    const ang = -Math.PI / 2 + a0 * (0.6 + Math.max(0, c) * 0.4) + wob + (c < 0 ? -c * Math.sign(a0) * 1.0 : 0);
    const l = len * (0.6 + Math.max(0, c) * 0.4) * (c < 0 ? 1 + c * 0.6 : 1);
    feather(ctx, x * 1.2, -92, l + 18, 12, ang, RED, c > 1 ? '#ff6a3a' : RED_D, INK, 2.2, 0.6);
  }
}

function drawBeak(ctx, s, p) {
  const open = clamp(s.talk * 0.8 + p.mo + ({ grin: 0.75, wail: 0.7, teeth: 0.9, o: 0.6, open: 0.6 }[p.mouth] || 0));
  const ang = open * 0.5;
  const corner = { smile: 4, grin: 6, frown: -5, wail: -4, smirk: 0, flat: 0, teeth: -2, o: 0 }[p.mouth] || 0;
  // lower mandible (black) rotates open
  ctx.save(); ctx.translate(0, 18);
  ctx.save(); ctx.rotate(0); ctx.translate(0, open * 10);
  ctx.beginPath(); ctx.moveTo(-17, -2); ctx.quadraticCurveTo(-14, 22 + open * 4, 0, 26 + open * 6); ctx.quadraticCurveTo(14, 22 + open * 4, 17, -2); ctx.quadraticCurveTo(0, 4, -17, -2); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, -2, 30, [[0, '#3b3b44'], [1, '#121216']]); ctx.fill(); ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  if (open > 0.1) {
    ctx.beginPath(); ctx.ellipse(0, 6 + open * 6, 12, 4 + open * 9, 0, 0, TAU); ctx.fillStyle = '#4a1a22'; ctx.fill();
    ellipse(ctx, 0, 8 + open * 10, 7, 3 + open * 4); ctx.fillStyle = '#5c5560'; ctx.fill();
  }
  ctx.restore();
  // upper beak (ivory hook)
  ctx.beginPath();
  ctx.moveTo(-20, 2);
  ctx.bezierCurveTo(-20, -14, 20, -14, 20, 2);
  ctx.bezierCurveTo(20, 18, 12, 34, 2, 44 - open * 4);
  ctx.quadraticCurveTo(-2, 46 - open * 4, -4, 40 - open * 4);
  ctx.quadraticCurveTo(-2, 34, -6, 26);
  ctx.bezierCurveTo(-12, 22, -20, 14, -20, 2);
  ctx.closePath();
  ctx.fillStyle = volume(ctx, -6, 0, 40, BEAK, 0.4, 0.3); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = '#2a2224'; ctx.beginPath(); ctx.moveTo(6, 34); ctx.quadraticCurveTo(4, 42, 2, 44 - open * 4); ctx.quadraticCurveTo(0, 40, 2, 34); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-12, -2); ctx.quadraticCurveTo(-8, -8, 2, -8); ctx.stroke();
  ellipse(ctx, -6, 0, 2, 1.5); ctx.fillStyle = '#5a4a40'; ctx.fill(); ellipse(ctx, 6, 0, 2, 1.5); ctx.fill();
  // gape corners show the expression
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  for (const sd of [-1, 1]) {
    const c = p.mouth === 'smirk' ? (sd > 0 ? 6 : -1) : corner;
    ctx.beginPath(); ctx.moveTo(sd * 18, 10); ctx.quadraticCurveTo(sd * 24, 10 - c * 0.3, sd * 26, 10 - c); ctx.stroke();
  }
}

function drawHead(ctx, s, p) {
  const q = s.quality, lx = s.look.x, ly = s.look.y;
  const fx = lx * 5, fy = ly * 3;
  // head
  const head = () => { ellipse(ctx, 0, -2, 56, 58); };
  head();
  ctx.fillStyle = volume(ctx, -8, -12, 62, RED, 0.25, 0.35); ctx.fill();
  if (q > 0) { ctx.fillStyle = featherTex(ctx); ctx.fill(); }
  if (q > 1) band(ctx, head, 'rgba(255,220,200,0.5)', 5, 3, 3);
  head(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  // bare white face patches with fine feather lines (a macaw trademark)
  for (const side of [-1, 1]) {
    const patch = () => {
      ctx.beginPath();
      ctx.moveTo(side * 8 + fx, -22 + fy);
      ctx.bezierCurveTo(side * 30 + fx, -30 + fy, side * 50 + fx, -16 + fy, side * 48 + fx, 8 + fy);
      ctx.bezierCurveTo(side * 46 + fx, 30 + fy, side * 26 + fx, 36 + fy, side * 12 + fx, 22 + fy);
      ctx.closePath();
    };
    patch();
    ctx.fillStyle = FACE; ctx.fill();
    if (p.flush > 0.01) { ctx.fillStyle = rgba('#ff6d8a', 0.55 * p.flush); ctx.fill(); }
    ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    if (q > 0) {
      ctx.strokeStyle = 'rgba(40,20,20,0.55)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { const yy = 10 + i * 6 + fy; ctx.moveTo(side * (18 + i * 2) + fx, yy); ctx.quadraticCurveTo(side * (30 + i) + fx, yy + 3, side * (40 - i * 2) + fx, yy - 2); }
      ctx.stroke();
    }
  }
  // eyes
  const eyeY = -6 + fy, eyeX = 26;
  const look = { x: lx + (p.lookX || 0) * 0.6, y: ly + (p.eyeDown || 0) * 0.5 };
  for (const side of [-1, 1]) {
    styledEye(ctx, side * eyeX + fx, eyeY, 11, p.eyes, side, {
      r: 11, iris: 0.72, irisColor: '#f5c518', look, blink: s.blink, lidTop: p.lid + (side > 0 ? p.squintR * 0.25 : 0),
      lidAngle: p.bt * 0.5 * -side, skin: FACE, squint: p.sqz, ink: INK, pupil: 0.5,
    }, eye, s.t);
    brow(ctx, side * eyeX + fx, eyeY - 19, 22, p.br, p.bt, side, RED_D, 5);
  }
  // monocle on the right eye (pops out when surprised)
  const mx = eyeX + fx, my = eyeY;
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 1.5;
  let ox = mx, oy = my;
  if (p.monoDrop > 0.5) { ox = mx + 14 + Math.sin(s.t * 6) * 4; oy = my + 70 + Math.cos(s.t * 6) * 3; }
  ctx.beginPath(); ctx.moveTo(ox + 15, oy + 4); ctx.quadraticCurveTo(ox + 30, oy + 50, ox + 18, oy + 92); ctx.stroke();
  circle(ctx, ox, oy, 15);
  ctx.fillStyle = 'rgba(200,235,255,0.22)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#d4a52a'; ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = INK; circle(ctx, ox, oy, 17); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(ox, oy, 10, -2.4, -1.6); ctx.stroke();
  // beak
  ctx.save(); ctx.translate(fx * 1.3, 2 + fy); drawBeak(ctx, s, p); ctx.restore();
  // crest feathers burst up behind the helmet dome
  ctx.save(); ctx.translate(p.helmetSlip * 4, p.helmetSlip * 18 - (p.crest > 1.2 ? (p.crest - 1.2) * 30 : 0)); drawCrest(ctx, s, p); ctx.restore();
  drawHelmet(ctx, s, p);
}

function drawGust(ctx, s, k) {
  if (k <= 0.01) return;
  ctx.save(); ctx.globalAlpha *= clamp(k * 1.4);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const y = -300 + i * 50, ph = (s.t * 2 + i * 0.3) % 1;
    ctx.beginPath(); ctx.moveTo(70 + ph * 60, y); ctx.quadraticCurveTo(130 + ph * 60, y - 14, 170 + ph * 60, y + 4); ctx.stroke();
  }
  const cols = [RED, BLUE, YEL, GREEN];
  for (let i = 0; i < 10; i++) {
    const ph = (s.t * 0.9 + i * 0.1) % 1;
    feather(ctx, 40 + ph * 160 + (i % 3) * 10, -330 + i * 26 + Math.sin(s.t * 4 + i) * 10, 22, 6, s.t * 3 + i, cols[i % 4], shade(cols[i % 4], -0.3), INK, 1.5);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ draw
function draw(ctx, s) {
  const p = rigPose(s, MOODS, BASE);
  const q = s.quality;
  QUAL = q;
  ctx.save();
  if (p.alpha !== undefined) ctx.globalAlpha *= p.alpha;
  const air = Math.min(0, p.y);
  contactShadow(ctx, p.x * 0.8, 0, 120 * (1 + air / 400), 18, 0.35 * (1 + air / 250));

  const hx = p.x, hy = PIV_Y + p.y + p.sq * 20;
  const footY = Math.min(0, p.y * 0.95);
  const fL = { x: p.x * 0.85 - 26 - p.st, y: footY - (p.y < -5 ? p.kl * 12 : 0) };
  const fR = { x: p.x * 0.85 + 26 + p.st, y: footY - (p.y < -5 ? p.kr * 12 : 0) };
  // tail feathers fan out behind the legs
  drawTail(ctx, s, p, hx, hy + 6);
  drawLeg(ctx, hx - 22, hy + 6, fL.x, fL.y, -1, p);
  drawLeg(ctx, hx + 22, hy + 6, fR.x, fR.y, 1, p);
  if (p.mapDrop > 0.5) {
    // dropped map on the floor
    ctx.save(); ctx.translate(hx - 70, -6); ctx.rotate(-0.15);
    ctx.beginPath(); ctx.rect(-28, -6, 56, 12); ctx.fillStyle = '#efdcaa'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
  }

  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(p.rot); ctx.scale(1 + p.sq * 0.4, 1 - p.sq + s.breath * 0.006);
  drawBody(ctx, s, p);
  const L = drawWing(ctx, -1, p.la, p.le, p.lh, s, p);
  const R0 = armPts(SH_X, SH_Y - s.breath * 1.5, 1, p.ra, p.re, L1, L2);
  if (p.map <= 0.5) drawMap(ctx, s, p, L, R0);
  // head
  ctx.save();
  ctx.translate(p.hx + s.look.x * 2, SH_Y - 30 + p.hy - s.breath * 1.5);
  ctx.rotate(p.ht + s.look.x * 0.06);
  ctx.translate(0, -56);
  drawHead(ctx, s, p);
  emote(ctx, p.emote, 0, -10, 60, s.t, p.emoteA, q);
  ctx.restore();
  const R = drawWing(ctx, 1, p.ra, p.re, p.rh, s, p);
  if (p.map > 0.5) drawMap(ctx, s, p, L, R);
  ctx.restore();

  if (s.action === 'attack') drawGust(ctx, s, p.atkK || 0);
  if (p.hitK) impact(ctx, p.x + 60, -300, 40, p.hitK);
  ctx.restore();
}

export default {
  id: 'macaw',
  name: { en: 'Major Macaw', sv: 'Major Ara' },
  title: { en: 'The Jungle Explorer', sv: 'Djungelns upptäcktsresande' },
  bio: {
    en: 'Major Macaw has charted every river, ruin and banana grove in the jungle — mostly by squawking at them. Armed with a monocle, a compass and an unshakeable belief that X marks the spot.',
    sv: 'Major Ara har kartlagt varje flod, ruin och bananlund i djungeln — mest genom att skräna åt dem. Utrustad med monokel, kompass och en orubblig tro på att kryss markerar platsen.',
  },
  lines: {
    greet: {
      en: ['Squawk! Welcome to the expedition!', 'Tally-ho! Another explorer!', 'Mind the vines, old chap!', 'Major Macaw, reporting for duty!', 'Polly wants a challenge!'],
      sv: ['Kraa! Välkommen till expeditionen!', 'Hej och hå! En till upptäcktsresande!', 'Akta lianerna, gamle gosse!', 'Major Ara, anmäler sig till tjänst!', 'Polly vill ha en utmaning!'],
    },
    taunt: {
      en: ['X marks the spot — my spot!', 'Brilliant navigation, if I say so!', 'Squawk! Didn\'t see that coming?', 'Charted and conquered!', 'A feather in my helmet!'],
      sv: ['Kryss markerar platsen — min plats!', 'Briljant navigering, om jag får säga det!', 'Kraa! Det såg du inte komma?', 'Kartlagt och erövrat!', 'En fjäder i min hjälm!'],
    },
    worried: {
      en: ['Good heavens, quicksand!', 'My compass is spinning!', 'Feathers ruffled — I\'m fine!', 'That wasn\'t on the map…', 'Squawk?! Retreat! No — hold!'],
      sv: ['Du milde, kvicksand!', 'Min kompass snurrar!', 'Burriga fjädrar — jag mår bra!', 'Det där stod inte på kartan…', 'Kraa?! Reträtt! Nej — stå kvar!'],
    },
    lose: {
      en: ['Lost my bearings… and the game.', 'Well flown, explorer. Well flown.', 'I shall update my maps accordingly.', 'Squawk… defeated.', 'Even a Major must salute you!'],
      sv: ['Tappade kursen… och spelet.', 'Väl flugit, upptäckare. Väl flugit.', 'Jag får uppdatera mina kartor.', 'Kraa… besegrad.', 'Även en Major måste göra honnör för dig!'],
    },
    win: {
      en: ['Expedition successful! Squawk!', 'Victory, by my feathers!', 'Pip pip, cheerio!', 'Another treasure for the Major!', 'Better luck on the next safari!'],
      sv: ['Expeditionen lyckades! Kraa!', 'Seger, vid mina fjädrar!', 'Pip pip, hej på dig!', 'Ännu en skatt till Majoren!', 'Bättre lycka på nästa safari!'],
    },
  },
  color: '#e0262e',
  boss: false,
  height: 400,
  width: 300,
  head: { x: 0, y: -296, r: 62 },
  draw,
};
