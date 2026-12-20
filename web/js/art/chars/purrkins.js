// Professor Purrkins - an upright tabby cat scholar (scene: livingroom).
// Original design: orange tabby with forehead "M" marking, half-moon spectacles
// on a chain, green cable-knit cardigan with suede elbow patches, bow tie,
// tweed trousers, plush slippers, swishing striped tail, expressive ears and a
// red ball of yarn.
import {
  rig, makePoses, makeFaces, rootXform, upperXform, headXform, floorShadow, twoSeg, hand, face, flush,
  dizzy, impact, burst, sparkles, legs, shape, inside, INK, shade, rgba, ellipse, circle, clamp, lerp, TAU, limb,
} from './_kitA.js';
import { blob, curve, volume } from '../kit.js';

const FUR = '#e39a52';
const STRIPE = '#a4561f';
const CREAM = '#fbefdc';
const KNIT = '#4f7d55';
const PATCH = '#8a5a36';
const TWEED = '#7b6550';
const SLIP = '#8e2f45';
const YARN = '#d8343f';
const PINKN = '#f08a9a';

const EAR = { idle: 0, think: 0.1, happy: -0.05, sad: 0.65, angry: 1.1, taunt: 0.15, surprised: -0.25, win: -0.1, lose: 0.85 };
const faceOver = {
  idle: { lid: 0.2, blush: 0.15 },
  think: { lid: 0.3 },
  happy: { blush: 0.5 },
  surprised: { pupil: 1.6 },
  angry: { pupil: 0.5 },
};
for (const m of Object.keys(EAR)) faceOver[m] = { ...(faceOver[m] || {}), ear: EAR[m] };

const DIMS = { shX: 46, shY: -240, hipX: 20, hipY: -142, headY: -312, L1: 58, L2: 54, thigh: 66, shin: 62, footX: 26 };
const G = 'grip';
const CFG = {
  dims: DIMS,
  poses: makePoses({
    idle: { lh: [-14, 60], lt: G, rh: [-6, 84], rt: 'fist', tilt: -0.05 },
    think: { lh: [-40, 66], lt: G, rh: [-26, -62], rt: 'point', tilt: -0.08 },
    happy: { lt: G, lh: [56, 24] },
    sad: { lt: G },
    angry: { lt: G, lh: [-6, 82] },
    taunt: { lt: G, lh: [-6, 82] },
    surprised: { lt: G },
    win: { lt: G },
    lose: { lt: G },
  }),
  faces: makeFaces(faceOver),
};

const HEAD_PTS = [[-56, 4], [-52, -30], [-36, -52], [0, -58], [36, -52], [52, -30], [56, 4], [64, 16], [52, 24], [56, 32], [36, 44], [0, 52], [-36, 44], [-56, 32], [-52, 24], [-64, 16]];
const FACE = {
  eyeX: 22, eyeY: -10, eyeR: 13, eyeRy: 14.5, browY: -33, browW: 18, browThick: 4.5, browColor: STRIPE,
  mouthY: 30, mouthW: 20, skin: FUR, irisColor: '#7cc23a', slit: true, iris: 0.78, cheekX: 34, cheekY: 12, cheekR: 12,
  sweatX: 48, sweatY: -36, veinX: 30, veinY: -44, blushColor: '#ff7a8a', mouthOpts: { inside: '#5a1a2a' },
};

// ------------------------------------------------------------------ parts

function drawTail(ctx, R) {
  const { t, s, f, q } = R;
  const angry = s.mood === 'angry' ? 1 : 0, sur = s.mood === 'surprised' ? 1 : 0;
  const sad = s.mood === 'sad' || s.mood === 'lose' || s.action === 'defeat' ? 1 : 0;
  const sp = 1.4 + angry * 3.5;
  const amp = 1 + angry * 0.8;
  const puff = 1 + sur * 0.6 + angry * 0.2;
  const pts = [];
  const N = 9;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const sw = Math.sin(t * sp - u * 2.6) * 26 * u * amp;
    let x = 30 + u * 70 + sw * 0.5, y = R.hipY + 10 - u * (sad ? -40 : 130) + sw * 0.3;
    if (sur) { x = lerp(x, 40 + u * 20, 0.7); y = lerp(y, R.hipY - u * 170, 0.7); }
    if (sad) x += u * u * 20;
    pts.push([x + (u > 0.6 ? Math.sin(t * sp * 1.3) * 10 * (u - 0.6) * amp : 0), y]);
  }
  // build a tapered ribbon
  const left = [], right = [];
  for (let i = 0; i <= N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const w = (15 - i * 0.6) * puff;
    left.push([pts[i][0] - (dy / l) * w, pts[i][1] + (dx / l) * w]);
    right.push([pts[i][0] + (dy / l) * w, pts[i][1] - (dx / l) * w]);
  }
  const path = () => {
    ctx.beginPath(); ctx.moveTo(left[0][0], left[0][1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(left[i][0], left[i][1]);
    const tip = pts[N];
    ctx.quadraticCurveTo(tip[0] + (tip[0] - pts[N - 1][0]) * 1.6, tip[1] + (tip[1] - pts[N - 1][1]) * 1.6, right[N][0], right[N][1]);
    for (let i = N - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(pts[0][0] - 20, 0, pts[N][0] + 20, 0);
  g.addColorStop(0, shade(FUR, -0.15)); g.addColorStop(1, FUR);
  shape(ctx, path, g, { lw: 3.4 });
  inside(ctx, path, () => {
    ctx.lineCap = 'butt';
    for (let i = 2; i <= N; i += 2) {
      ctx.beginPath(); ctx.moveTo(left[i][0], left[i][1]); ctx.lineTo(right[i][0], right[i][1]);
      ctx.lineWidth = 7; ctx.strokeStyle = STRIPE; ctx.stroke();
    }
    const tip = pts[N];
    circle(ctx, tip[0], tip[1], 14 * puff); ctx.fillStyle = STRIPE; ctx.fill();
    if (q > 0 && (sur || angry)) {
      ctx.beginPath();
      for (let i = 1; i <= N; i++) { ctx.moveTo(left[i][0], left[i][1]); ctx.lineTo(left[i][0] - 5, left[i][1] + 3); ctx.moveTo(right[i][0], right[i][1]); ctx.lineTo(right[i][0] + 5, right[i][1] - 2); }
      ctx.lineWidth = 2; ctx.strokeStyle = shade(FUR, -0.4); ctx.stroke();
    }
  });
}

function slipper(ctx, x, y, sd, t) {
  ctx.save(); ctx.translate(x, y);
  const b = () => {
    ctx.beginPath(); ctx.moveTo(-sd * 15, 0); ctx.quadraticCurveTo(-sd * 18, -18, -sd * 2, -19);
    ctx.quadraticCurveTo(sd * 22, -20, sd * 30, -6); ctx.quadraticCurveTo(sd * 32, 0, sd * 26, 0); ctx.closePath();
  };
  shape(ctx, b, volume(ctx, sd * 4, -10, 34, SLIP, 0.3, 0.4), { lw: 3 });
  ctx.beginPath(); ctx.moveTo(-sd * 15, -3); ctx.lineTo(sd * 28, -3); ctx.lineWidth = 4; ctx.strokeStyle = CREAM; ctx.stroke();
  // fluffy pompom
  const bob = Math.sin(t * 3 + sd) * 0.8;
  circle(ctx, sd * 16, -18 + bob, 8); ctx.fillStyle = volume(ctx, sd * 16, -18, 8, CREAM, 0.3, 0.25); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

function drawBody(ctx, R) {
  const { shY, hipY, q, t } = R;
  // shirt
  const shirt = () => { ctx.beginPath(); ctx.moveTo(-18, shY - 12); ctx.lineTo(18, shY - 12); ctx.lineTo(14, hipY); ctx.lineTo(-14, hipY); ctx.closePath(); };
  shape(ctx, shirt, CREAM, { lw: 2.6 });
  // cardigan halves
  for (const sd of [-1, 1]) {
    const half = () => {
      ctx.beginPath();
      ctx.moveTo(sd * 14, shY - 12);
      ctx.quadraticCurveTo(sd * 34, shY - 10, sd * 56, shY + 2);
      ctx.quadraticCurveTo(sd * 64, shY + 50, sd * 50, hipY - 14);
      ctx.quadraticCurveTo(sd * 52, hipY + 6, sd * 54, hipY + 22);
      ctx.quadraticCurveTo(sd * 26, hipY + 28, sd * 3, hipY + 24);
      ctx.lineTo(sd * 3, hipY - 30);
      ctx.quadraticCurveTo(sd * 8, shY + 30, sd * 14, shY - 12);
      ctx.closePath();
    };
    const g = ctx.createLinearGradient(sd * 2, 0, sd * 60, 0);
    g.addColorStop(0, sd < 0 ? shade(KNIT, 0.1) : shade(KNIT, -0.05)); g.addColorStop(0.5, KNIT); g.addColorStop(1, sd < 0 ? shade(KNIT, 0.15) : shade(KNIT, -0.45));
    shape(ctx, half, g, { lw: 3.4, q, rim: sd > 0 ? rgba('#d8ffb0', 0.45) : null, rimW: 3 });
    if (q > 0) {
      inside(ctx, half, () => {
        // cable knit columns
        ctx.strokeStyle = rgba(shade(KNIT, -0.55), 0.6); ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (const cx of [sd * 18, sd * 36]) {
          for (let y = shY; y < hipY + 26; y += 8) { ctx.moveTo(cx - 4, y); ctx.lineTo(cx, y + 4); ctx.lineTo(cx + 4, y); }
        }
        ctx.stroke();
        ctx.strokeStyle = rgba(shade(KNIT, 0.4), 0.35);
        ctx.beginPath(); for (const cx of [sd * 27, sd * 45]) { ctx.moveTo(cx, shY + 4); ctx.lineTo(cx, hipY + 24); } ctx.stroke();
        // rib hem
        ctx.fillStyle = shade(KNIT, -0.2); ctx.fillRect(-70, hipY + 10, 140, 20);
        ctx.beginPath(); for (let x = -60; x <= 60; x += 4) { ctx.moveTo(x, hipY + 11); ctx.lineTo(x, hipY + 28); }
        ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.stroke();
      });
      // button band edge
      ctx.beginPath(); ctx.moveTo(sd * 13, shY - 10); ctx.quadraticCurveTo(sd * 7, shY + 30, sd * 3.5, hipY - 30); ctx.lineTo(sd * 3.5, hipY + 22);
      ctx.lineWidth = 5; ctx.strokeStyle = shade(KNIT, -0.25); ctx.stroke();
    }
    // pocket
    const pk = () => { ctx.beginPath(); ctx.roundRect(sd > 0 ? 18 : -44, hipY - 22, 26, 24, 4); };
    shape(ctx, pk, shade(KNIT, -0.1), { lw: 2.4 });
  }
  // buttons (wooden toggles)
  for (let i = 0; i < 3; i++) {
    const y = shY + 50 + i * 24;
    ellipse(ctx, -5, y, 4.5, 4); ctx.fillStyle = volume(ctx, -5, y, 4.5, '#a8743c', 0.3, 0.3); ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  }
  // pocket hanky
  ctx.beginPath(); ctx.moveTo(22, hipY - 22); ctx.lineTo(27, hipY - 31); ctx.lineTo(32, hipY - 24); ctx.lineTo(37, hipY - 30); ctx.lineTo(40, hipY - 22); ctx.closePath();
  ctx.fillStyle = '#f2d24a'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  // collar + bow tie
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sd * 3, shY - 15); ctx.lineTo(sd * 18, shY - 12); ctx.lineTo(sd * 10, shY - 2); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  }
  const bw = 1 + Math.sin(t * 1.7) * 0.04;
  for (const sd of [-1, 1]) {
    const tie = () => {
      ctx.beginPath(); ctx.moveTo(0, shY - 6);
      ctx.quadraticCurveTo(sd * 9 * bw, shY - 17, sd * 17 * bw, shY - 14);
      ctx.quadraticCurveTo(sd * 19 * bw, shY - 6, sd * 17 * bw, shY + 2);
      ctx.quadraticCurveTo(sd * 9 * bw, shY + 4, 0, shY - 6); ctx.closePath();
    };
    shape(ctx, tie, '#7a1f3a', { lw: 2.2 });
  }
  if (q > 0) {
    ctx.beginPath();
    for (const [x, y] of [[-12, shY - 10], [-9, shY - 3], [10, shY - 10], [12, shY - 3]]) { ctx.moveTo(x + 1.3, y); ctx.arc(x, y, 1.3, 0, TAU); }
    ctx.fillStyle = '#f2d24a'; ctx.fill();
  }
  ellipse(ctx, 0, shY - 6, 4.5, 5); ctx.fillStyle = '#5e1529'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
}

function drawEars(ctx, R) {
  const { f, t, q } = R;
  const e = f.ear || 0;
  const twitch = Math.max(0, Math.sin(t * 0.9) - 0.94) * 6;
  for (const sd of [-1, 1]) {
    const flat = clamp(e, -0.3, 1.2);
    ctx.save();
    ctx.translate(sd * 34, -44 + Math.max(0, flat) * 8);
    ctx.rotate(sd * (0.18 + flat * 0.95 + (sd > 0 ? twitch * 0.1 : 0)));
    const h = 50 * (1 - Math.max(0, flat) * 0.25) * (1 - Math.min(0, flat) * 0.6);
    const ear = () => { ctx.beginPath(); ctx.moveTo(-22, 6); ctx.quadraticCurveTo(-12, -h * 0.6, sd * 2, -h); ctx.quadraticCurveTo(14, -h * 0.5, 22, 6); ctx.closePath(); };
    shape(ctx, ear, volume(ctx, -4, -h * 0.4, h, FUR, 0.25, 0.3), { lw: 3.4 });
    const inner = () => { ctx.beginPath(); ctx.moveTo(-13, 2); ctx.quadraticCurveTo(-6, -h * 0.5, sd * 1.5, -h * 0.8); ctx.quadraticCurveTo(9, -h * 0.4, 13, 2); ctx.closePath(); };
    const ig = ctx.createLinearGradient(0, -h, 0, 4); ig.addColorStop(0, '#f7b3bd'); ig.addColorStop(1, '#e07a8a');
    inner(); ctx.fillStyle = ig; ctx.fill();
    if (q > 0) {
      ctx.beginPath(); for (let i = 0; i < 4; i++) { const x = -6 + i * 4; ctx.moveTo(x, 2); ctx.quadraticCurveTo(x + 1, -h * 0.25, x + (i - 1.5) * 2, -h * 0.42); }
      ctx.lineWidth = 1.6; ctx.strokeStyle = CREAM; ctx.stroke();
    }
    // tip tuft
    ctx.beginPath(); ctx.moveTo(sd * 2, -h); ctx.lineTo(sd * 4, -h - 8); ctx.lineWidth = 2.4; ctx.strokeStyle = STRIPE; ctx.stroke();
    ctx.restore();
  }
}

function drawHead(ctx, R) {
  const { q, f, t } = R;
  const sh = R.look.x * 6;
  drawEars(ctx, R);
  const head = () => blob(ctx, HEAD_PTS, 0.4);
  shape(ctx, head, volume(ctx, -12, -16, 80, FUR, 0.22, 0.32), { q, rim: rgba('#ffe0b0', 0.75), rimW: 4, lw: 3.8 });
  inside(ctx, head, () => {
    // tabby markings
    ctx.fillStyle = STRIPE;
    ctx.beginPath();
    ctx.moveTo(-14 + sh * 0.5, -56); ctx.lineTo(-10 + sh * 0.5, -36); ctx.lineTo(-6 + sh * 0.5, -56); ctx.closePath();
    ctx.moveTo(-3 + sh * 0.5, -58); ctx.lineTo(0 + sh * 0.5, -34); ctx.lineTo(3 + sh * 0.5, -58); ctx.closePath();
    ctx.moveTo(6 + sh * 0.5, -56); ctx.lineTo(10 + sh * 0.5, -36); ctx.lineTo(14 + sh * 0.5, -56); ctx.closePath();
    ctx.fill();
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      for (const [y, l] of [[2, 18], [12, 16], [22, 12]]) { ctx.moveTo(sd * 64, y); ctx.quadraticCurveTo(sd * (64 - l * 0.6), y - 2, sd * (64 - l), y + 3); }
      ctx.lineWidth = 4; ctx.strokeStyle = STRIPE; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sd * 30 + sh, -50); ctx.quadraticCurveTo(sd * 34 + sh, -40, sd * 44 + sh, -36); ctx.lineWidth = 3.5; ctx.stroke();
    }
    // white muzzle + chin
    const mg = ctx.createRadialGradient(sh, 26, 4, sh, 28, 40);
    mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.7, CREAM); mg.addColorStop(1, rgba(CREAM, 0));
    ctx.fillStyle = mg; ellipse(ctx, sh, 30, 40, 28); ctx.fill();
    flush(ctx, -55, 0, f.flush);
  });
  face(ctx, R, FACE);
  // muzzle puffs over the mouth corners
  for (const sd of [-1, 1]) {
    ellipse(ctx, sh + sd * 9, 21, 11, 8.5); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(sh + sd * 9, 21, 11, 8.5, 0, sd > 0 ? -0.4 : Math.PI * 0.4, sd > 0 ? Math.PI * 0.6 : Math.PI * 1.4);
    ctx.lineWidth = 2; ctx.strokeStyle = rgba(INK, 0.7); ctx.stroke();
    if (q > 0) {
      ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(sh + sd * (6 + i * 5), 19 + (i % 2) * 4 + 0.9); ctx.arc(sh + sd * (6 + i * 5), 19 + (i % 2) * 4, 0.9, 0, TAU); }
      ctx.fillStyle = rgba(STRIPE, 0.7); ctx.fill();
    }
  }
  // nose
  ctx.beginPath(); ctx.moveTo(sh - 7, 9); ctx.quadraticCurveTo(sh, 6, sh + 7, 9); ctx.quadraticCurveTo(sh + 2, 17, sh, 17); ctx.quadraticCurveTo(sh - 2, 17, sh - 7, 9);
  ctx.fillStyle = PINKN; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, sh - 2, 10, 2, 1.2); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  // whiskers
  const droop = R.s.mood === 'sad' || R.s.mood === 'lose' ? 8 : 0;
  const tw = Math.sin(t * 5) * 1.5 * (Math.sin(t * 0.7) > 0.5 ? 1 : 0);
  ctx.beginPath();
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y0 = 19 + i * 5, x0 = sh + sd * 16;
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + sd * 26, y0 - 6 + i * 4 + droop * 0.4, x0 + sd * 50, y0 - 10 + i * 9 + droop + tw);
    }
  }
  ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.stroke();
  ctx.lineWidth = 0.8; ctx.strokeStyle = rgba(INK, 0.5); ctx.stroke();
  // cheek fluff tufts
  if (q > 0) {
    ctx.beginPath();
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const y = 2 + i * 10; ctx.moveTo(sd * 54, y); ctx.lineTo(sd * 60, y + 4); }
    ctx.lineWidth = 1.5; ctx.strokeStyle = rgba(STRIPE, 0.8); ctx.stroke();
  }
  // half-moon spectacles (sitting low on the nose)
  const gy = FACE.eyeY + 9 + R.look.y * 2;
  for (const sd of [-1, 1]) {
    const gx = sd * 22 + sh;
    ctx.beginPath(); ctx.moveTo(gx - 15, gy); ctx.lineTo(gx + 15, gy); ctx.arc(gx, gy, 15, 0, Math.PI); ctx.closePath();
    ctx.fillStyle = 'rgba(210,240,255,0.22)'; ctx.fill();
    ctx.lineWidth = 3.8; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#d9a83a'; ctx.stroke();
    if (q > 0) { ctx.beginPath(); ctx.arc(gx, gy, 10.5, 0.4, 1.0); ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(gx + sd * 15, gy); ctx.lineTo(sd * 54, gy - 6); ctx.lineWidth = 2.2; ctx.strokeStyle = '#b5892a'; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(sh - 7, gy); ctx.quadraticCurveTo(sh, gy - 5, sh + 7, gy); ctx.lineWidth = 2.4; ctx.strokeStyle = '#b5892a'; ctx.stroke();
  // spectacle chain swinging under the chin
  const ch = Math.sin(t * 1.8) * 4;
  ctx.beginPath(); ctx.moveTo(-54, gy - 4); ctx.quadraticCurveTo(-30 + ch, 70 + ch * 0.5, 0 + ch, 72);
  ctx.quadraticCurveTo(30 + ch, 70 - ch * 0.5, 54, gy - 4);
  ctx.setLineDash([2.5, 2.5]); ctx.lineWidth = 2; ctx.strokeStyle = '#d9a83a'; ctx.stroke(); ctx.setLineDash([]);
}

function drawYarn(ctx, R, x, y) {
  const { t, q } = R;
  const r = 17;
  // loose strand dangling
  const sw = Math.sin(t * 2) * 10;
  ctx.beginPath(); ctx.moveTo(x + 6, y + r - 2); ctx.bezierCurveTo(x + 14 + sw * 0.3, y + 40, x - 10 + sw, y + 50, x + sw * 1.2, y + 72);
  ctx.lineWidth = 3.4; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = YARN; ctx.stroke();
  circle(ctx, x, y, r); ctx.fillStyle = volume(ctx, x, y, r, YARN, 0.3, 0.45); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ctx.save(); circle(ctx, x, y, r); ctx.clip();
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) { ctx.moveTo(x - r, y + i * 5 - 6); ctx.quadraticCurveTo(x, y + i * 5 + 6, x + r, y + i * 5 - 2); }
    for (let i = -2; i <= 2; i++) { ctx.moveTo(x + i * 6 - 4, y - r); ctx.quadraticCurveTo(x + i * 6 + 6, y, x + i * 6 - 2, y + r); }
    ctx.lineWidth = 1.3; ctx.strokeStyle = rgba(shade(YARN, -0.6), 0.6); ctx.stroke();
    ctx.restore();
    // knitting needles
    ctx.beginPath(); ctx.moveTo(x - 20, y - 22); ctx.lineTo(x + 14, y + 8); ctx.moveTo(x - 12, y - 26); ctx.lineTo(x + 18, y + 2);
    ctx.lineWidth = 3; ctx.strokeStyle = '#c9ccd6'; ctx.stroke();
    circle(ctx, x - 20, y - 22, 3); circle(ctx, x - 12, y - 26, 3); ctx.fillStyle = '#e0b040';
    circle(ctx, x - 20, y - 22, 3); ctx.fill(); circle(ctx, x - 12, y - 26, 3); ctx.fill();
  }
}

function drawArm(ctx, R, sd) {
  const sh = sd < 0 ? R.ls : R.rs, el = sd < 0 ? R.le : R.re, w = sd < 0 ? R.lh : R.rh, ang = sd < 0 ? R.lang : R.rang;
  const type = sd < 0 ? G : R.rt;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const end = [w[0] - ca * 4, w[1] - sa * 4];
  twoSeg(ctx, sh, el, end, { color: KNIT, w0: 31, w1: 27, w2: 24, q: R.q, rim: rgba('#d8ffb0', 0.4), light: 0.22, dark: 0.42 });
  // suede elbow patch
  const ua = Math.atan2(el[1] - sh[1], el[0] - sh[0]);
  ctx.save(); ctx.translate(el[0] - Math.cos(ua) * 4, el[1] - Math.sin(ua) * 4); ctx.rotate(ua);
  ellipse(ctx, 0, 0, 12, 9); ctx.fillStyle = volume(ctx, 0, 0, 12, PATCH, 0.2, 0.3); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  if (R.q > 0) { ellipse(ctx, 0, 0, 9, 6.5); ctx.setLineDash([2, 2]); ctx.lineWidth = 1.1; ctx.strokeStyle = '#e8c69a'; ctx.stroke(); ctx.setLineDash([]); }
  ctx.restore();
  // ribbed cuff
  ctx.save(); ctx.translate(w[0] - ca * 5, w[1] - sa * 5); ctx.rotate(ang);
  ctx.beginPath(); ctx.roundRect(-6, -13, 11, 26, 4); ctx.fillStyle = shade(KNIT, -0.2); ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  if (R.q > 0) { ctx.beginPath(); for (let k = -10; k <= 10; k += 4) { ctx.moveTo(-5, k); ctx.lineTo(4, k); } ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.stroke(); }
  ctx.restore();
  if (sd < 0) drawYarn(ctx, R, w[0] + ca * 12, w[1] + sa * 12 + 6);
  hand(ctx, w[0], w[1], ang, type, sd, { skin: FUR, q: R.q, paw: true, pad: PINKN, size: 1.05 });
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const R = rig(s, CFG);
  R.lt = G;
  const { q, t } = R;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  floorShadow(ctx, R, 90);
  rootXform(ctx, R);
  ctx.save(); upperXform(ctx, R); drawTail(ctx, R); ctx.restore();
  legs(ctx, R, {
    color: TWEED, w: [31, 25, 22], ankle: 14, q, pelvisDrop: 28, shoe: (c, x, y, sd) => slipper(c, x, y, sd, t),
    detail: q > 1 ? (c, h, k, a) => {
      // tweed flecks
      c.beginPath();
      for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6, x = lerp(h[0], a[0], u) + ((i * 7) % 5 - 2) * 2, y = lerp(h[1], a[1], u); c.moveTo(x - 3, y); c.lineTo(x + 3, y + 1); }
      c.lineWidth = 1.4; c.strokeStyle = 'rgba(230,200,160,0.45)'; c.stroke();
    } : null,
  });
  ctx.save();
  upperXform(ctx, R);
  const nk = () => { ctx.beginPath(); ctx.roundRect(-16, R.headY + 36, 32, R.shY - R.headY - 32, 8); };
  shape(ctx, nk, shade(FUR, -0.15), { lw: 3 });
  drawBody(ctx, R);
  ctx.save(); headXform(ctx, R); drawHead(ctx, R); ctx.restore();
  drawArm(ctx, R, -1);
  drawArm(ctx, R, 1);
  const hx = R.headX, hy = R.headY;
  dizzy(ctx, hx, hy - 96, 66, 14, t, R.fx.dizzy);
  impact(ctx, hx + 70, hy - 20, 26, R.fx.impact);
  burst(ctx, R.rh[0] + 20, R.rh[1], 50, R.fx.burst, t, '#ffe7c0');
  if (q > 0) sparkles(ctx, 0, R.shY - 40, 130, 110, t, R.fx.sparkle, '#fff1c8');
  ctx.restore();
  ctx.restore();
}

export default {
  id: 'purrkins',
  name: { en: 'Professor Purrkins', sv: 'Professor Purrkins' },
  title: { en: 'The Living-Room Scholar', sv: 'Vardagsrummets lärde' },
  bio: {
    en: 'Professor Purrkins taught strategy at the Feline Academy for thirty years before retiring to the comfiest armchair in the house. He still grades every move, usually with a raised eyebrow and a swish of his tail.',
    sv: 'Professor Purrkins undervisade i strategi vid Kattakademin i trettio år innan han drog sig tillbaka till husets skönaste fåtölj. Han betygsätter fortfarande varje drag, oftast med höjt ögonbryn och en svepning med svansen.',
  },
  lines: {
    greet: {
      en: ['Ah, a visitor. Do sit, mind the yarn.', 'Welcome to my study. Shall we purr-ceed?', "Splendid! A pupil for today's lesson.", 'Good day. I have prepared a little puzzle.', 'Pull up a cushion, dear student.'],
      sv: ['Ah, en besökare. Sitt ner, akta garnet.', 'Välkommen till mitt arbetsrum. Ska vi spinna vidare?', 'Utmärkt! En elev till dagens lektion.', 'God dag. Jag har förberett en liten gåta.', 'Ta en kudde, kära elev.'],
    },
    taunt: {
      en: ['Elementary, my dear player.', 'Purr-fectly calculated.', 'As I wrote in my thesis: never trust a corner.', 'Top marks for me, I am afraid.', 'Now that is the cat\'s whiskers!'],
      sv: ['Elementärt, min käre spelare.', 'Spinnande väl uträknat.', 'Som jag skrev i min avhandling: lita aldrig på ett hörn.', 'Högsta betyg till mig, är jag rädd.', 'Kattligt elegant, om jag får säga det själv!'],
    },
    worried: {
      en: ['Hsss! Most irregular!', 'My whiskers! That was clever.', 'Hmm, I may need to revise my notes.', 'My fur is standing on end, I must admit.', 'Now, now, let us not be hasty...'],
      sv: ['Fräs! Högst oregelbundet!', 'Mina morrhår! Det var listigt.', 'Hm, jag får nog revidera mina anteckningar.', 'Pälsen reser sig, det måste jag erkänna.', 'Nåja, nåja, låt oss inte förhasta oss...'],
    },
    lose: {
      en: ['Remarkable. You have out-clawed the professor.', 'I shall need all nine lives to beat you.', 'Class dismissed... you graduate with honours.', 'Fur-midable play, truly.', 'I will be in my basket, sulking.'],
      sv: ['Anmärkningsvärt. Du har klöst ut professorn.', 'Jag behöver alla nio liv för att slå dig.', 'Lektionen är slut... du tar examen med beröm.', 'Fantastiskt spelat, verkligen.', 'Jag ligger i min korg och surar.'],
    },
    win: {
      en: ['Detention! Only joking. Study harder.', 'The cat always lands on its feet.', 'Homework: three more games tonight.', 'A purr-fect result, if I may say so.', 'Do not despair, even I was a kitten once.'],
      sv: ['Kvarsittning! Skojar bara. Plugga mer.', 'Katten landar alltid på fötterna.', 'Läxa: tre partier till i kväll.', 'Ett spinnande fint resultat, om jag får säga det.', 'Misströsta inte, även jag var kattunge en gång.'],
    },
  },
  color: '#e08a3c',
  boss: false,
  height: 410,
  width: 300,
  head: { x: 0, y: -318, r: 64 },
  draw,
};
