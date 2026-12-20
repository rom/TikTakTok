// Vinnie Velvet - the jazz club crooner (scene: club).
// Original design: glossy pompadour, burgundy velvet tuxedo with black satin
// shawl lapels, bow tie, red rose boutonniere and a vintage gold microphone.
import {
  rig, makePoses, makeFaces, rootXform, upperXform, headXform, floorShadow, twoSeg, cuff, hand, face, flush,
  dizzy, impact, burst, sparkles, note, legs, shape, inside, line, INK, shade, rgba, ellipse, circle, clamp, TAU,
} from './_kitA.js';
import { blob, curve, volume } from '../kit.js';

const SKIN = '#e9b089';
const VEL = '#8d1a3d';
const SATIN = '#1d1622';
const HAIR = '#191426';
const SHIRT = '#f6f2ea';
const GOLD = '#e3b23c';
const PANTS = '#1f1a26';

const DIMS = { shX: 50, shY: -246, hipX: 21, hipY: -146, headY: -318, L1: 62, L2: 58, thigh: 69, shin: 66, footX: 27 };
const G = 'grip';
const CFG = {
  dims: DIMS,
  poses: makePoses({
    idle: { lh: [-18, 48], lt: G, rh: [18, 108] },
    think: { lh: [-40, 80], lt: G },
    happy: { lh: [58, 30], lt: G, rh: [64, 40] },
    sad: { lt: G },
    angry: { lt: G, rh: [34, -54] },
    taunt: { lt: G, lh: [-6, 82], rh: [88, -16], rt: 'point', tilt: 0.16 },
    surprised: { lt: G },
    win: { lt: G, lh: [50, -100], rh: [70, -70], rt: 'open' },
    lose: { lt: G },
  }),
  faces: makeFaces({
    idle: { lid: 0.28, mouth: 'smile' },
    win: { mouth: 'open', eyes: 'happy' },
  }),
};

const HEAD_PTS = [[-50, -12], [-48, -42], [-30, -58], [0, -62], [30, -58], [48, -42], [50, -12], [45, 22], [28, 47], [0, 56], [-28, 47], [-45, 22]];
const FACE = {
  eyeX: 20, eyeY: -6, eyeR: 10.5, eyeRy: 12.5, browY: -25, browW: 23, browThick: 6.5, browColor: HAIR,
  mouthY: 35, mouthW: 27, skin: SKIN, irisColor: '#6b3f1d', cheekX: 33, cheekY: 17, cheekR: 12,
  sweatX: 47, sweatY: -30, veinX: 33, veinY: -40, blushColor: '#ff6f6f',
};

// ------------------------------------------------------------------ parts

function drawShoe(ctx, x, y, sd) {
  ctx.save(); ctx.translate(x, y);
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-sd * 13, -2); ctx.quadraticCurveTo(-sd * 15, -15, -sd * 4, -17);
    ctx.quadraticCurveTo(sd * 14, -18, sd * 27, -8); ctx.quadraticCurveTo(sd * 32, -3, sd * 27, 0);
    ctx.lineTo(-sd * 12, 0); ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, -18, 0, 0);
  g.addColorStop(0, '#3a3348'); g.addColorStop(0.5, '#141018'); g.addColorStop(1, '#050307');
  shape(ctx, body, g, { lw: 3 });
  ctx.beginPath(); ctx.moveTo(-sd * 12, -1); ctx.lineTo(sd * 27, -1); ctx.lineWidth = 3; ctx.strokeStyle = '#4a4050'; ctx.stroke();
  ellipse(ctx, sd * 14, -11, 8, 2.2, sd * 0.25); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
  ellipse(ctx, -sd * 6, -13, 3.5, 1.5, 0); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
  ctx.restore();
}

function drawJacket(ctx, R) {
  const { shY, hipY, q, t } = R;
  const by = hipY - 16; // button
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-15, shY - 13);
    ctx.quadraticCurveTo(-36, shY - 10, -63, shY + 2);
    ctx.quadraticCurveTo(-72, shY + 50, -47, hipY - 30);
    ctx.quadraticCurveTo(-40, hipY - 6, -50, hipY + 22);
    ctx.quadraticCurveTo(-26, hipY + 30, -5, hipY + 26);
    ctx.lineTo(0, by + 6);
    ctx.lineTo(5, hipY + 26);
    ctx.quadraticCurveTo(26, hipY + 30, 50, hipY + 22);
    ctx.quadraticCurveTo(40, hipY - 6, 47, hipY - 30);
    ctx.quadraticCurveTo(72, shY + 50, 63, shY + 2);
    ctx.quadraticCurveTo(36, shY - 10, 15, shY - 13);
    ctx.closePath();
  };
  const g = ctx.createRadialGradient(-22, shY + 40, 6, 0, shY + 55, 110);
  g.addColorStop(0, shade(VEL, 0.28)); g.addColorStop(0.45, VEL); g.addColorStop(1, shade(VEL, -0.55));
  shape(ctx, body, g, { q, rim: rgba('#ff9db8', 0.55), rimW: 4, lw: 3.6 });
  if (q > 0) {
    inside(ctx, body, () => {
      // velvet sheen bands
      const sg = ctx.createRadialGradient(-30, shY + 30, 0, -30, shY + 30, 40);
      sg.addColorStop(0, 'rgba(255,170,200,0.28)'); sg.addColorStop(1, 'rgba(255,170,200,0)');
      ctx.fillStyle = sg; ctx.fillRect(-80, shY - 20, 100, 110);
      const sg2 = ctx.createRadialGradient(38, hipY - 10, 0, 38, hipY - 10, 30);
      sg2.addColorStop(0, 'rgba(255,150,190,0.18)'); sg2.addColorStop(1, 'rgba(255,150,190,0)');
      ctx.fillStyle = sg2; ctx.fillRect(0, hipY - 50, 80, 80);
      // waist folds
      ctx.strokeStyle = rgba(shade(VEL, -0.7), 0.6); ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (const sd of [-1, 1]) {
        curve(ctx, [[sd * 44, hipY - 40], [sd * 34, hipY - 26], [sd * 30, hipY - 8]]); ctx.stroke();
        curve(ctx, [[sd * 50, hipY - 18], [sd * 40, hipY - 4], [sd * 40, hipY + 14]]); ctx.stroke();
      }
      // hem stitch
      ctx.setLineDash([3, 4]); ctx.strokeStyle = rgba('#ff9ab4', 0.35); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-46, hipY + 17); ctx.quadraticCurveTo(-26, hipY + 24, -7, hipY + 21);
      ctx.moveTo(46, hipY + 17); ctx.quadraticCurveTo(26, hipY + 24, 7, hipY + 21); ctx.stroke();
      ctx.setLineDash([]);
    });
  }
  // shirt front
  const shirt = () => {
    ctx.beginPath(); ctx.moveTo(-15, shY - 12); ctx.lineTo(15, shY - 12); ctx.lineTo(1, by); ctx.lineTo(-1, by); ctx.closePath();
  };
  const sg = ctx.createLinearGradient(-15, 0, 15, 0);
  sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.7, SHIRT); sg.addColorStop(1, '#d8d0c6');
  shape(ctx, shirt, sg, { lw: 2.4 });
  if (q > 0) {
    ctx.strokeStyle = 'rgba(150,140,130,0.6)'; ctx.lineWidth = 1;
    for (const dx of [-5, 5]) { ctx.beginPath(); ctx.moveTo(dx, shY - 2); ctx.lineTo(dx * 0.2, by - 6); ctx.stroke(); }
  }
  for (let i = 0; i < 3; i++) { circle(ctx, 0, shY + 14 + i * 18, 2.6); ctx.fillStyle = SATIN; ctx.fill(); }
  // shawl lapels
  for (const sd of [-1, 1]) {
    const lap = () => {
      ctx.beginPath();
      ctx.moveTo(sd * 15, shY - 13);
      ctx.quadraticCurveTo(sd * 44, shY + 22, sd * 2, by + 2);
      ctx.lineTo(sd * 1, by - 2);
      ctx.lineTo(sd * 13, shY - 8);
      ctx.closePath();
    };
    const lg = ctx.createLinearGradient(sd * 2, shY, sd * 38, shY + 40);
    lg.addColorStop(0, '#4a3c56'); lg.addColorStop(0.35, SATIN); lg.addColorStop(0.7, '#3a2f44'); lg.addColorStop(1, '#0e0a12');
    shape(ctx, lap, lg, { lw: 2.8 });
    if (q > 0) {
      ctx.beginPath(); ctx.moveTo(sd * 18, shY - 6); ctx.quadraticCurveTo(sd * 34, shY + 22, sd * 10, by - 14);
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(200,190,230,0.35)'; ctx.stroke();
    }
  }
  // button
  circle(ctx, 0, by + 2, 4.5); ctx.fillStyle = '#2b2233'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, -1.3, by + 0.8, 1.4); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
  // breast pocket + gold pocket square (viewer right)
  ctx.beginPath(); ctx.moveTo(24, shY + 40); ctx.lineTo(46, shY + 37);
  ctx.lineWidth = 2.4; ctx.strokeStyle = shade(VEL, -0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(25, shY + 40); ctx.lineTo(29, shY + 29); ctx.lineTo(33, shY + 36); ctx.lineTo(38, shY + 26); ctx.lineTo(42, shY + 35); ctx.lineTo(45, shY + 37); ctx.closePath();
  ctx.fillStyle = ctx.createLinearGradient(25, shY + 26, 45, shY + 40);
  ctx.fillStyle.addColorStop(0, '#fff0a8'); ctx.fillStyle.addColorStop(1, GOLD);
  ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  // rose boutonniere (viewer left lapel)
  const rx = -27, ry = shY + 14 + Math.sin(t * 1.7) * 0.6;
  ctx.beginPath(); ctx.moveTo(rx + 2, ry + 6); ctx.quadraticCurveTo(rx - 10, ry + 14, rx - 14, ry + 8); ctx.quadraticCurveTo(rx - 6, ry + 4, rx + 2, ry + 6);
  ctx.fillStyle = '#3f8f3a'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, rx, ry, 8); ctx.fillStyle = volume(ctx, rx, ry, 8, '#d81b3c', 0.3, 0.4); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  if (q > 0) {
    ctx.beginPath();
    for (let i = 0; i < 18; i++) { const a = i * 0.7, rr = 1 + i * 0.32; const px = rx + Math.cos(a) * rr, py = ry + Math.sin(a) * rr; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.lineWidth = 1.3; ctx.strokeStyle = '#7a0a20'; ctx.stroke();
  }
  // wing collar + bow tie
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sd * 3, shY - 16); ctx.lineTo(sd * 15, shY - 13); ctx.lineTo(sd * 9, shY - 6); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  }
  const bw = 1 + Math.sin(t * 1.7) * 0.03;
  for (const sd of [-1, 1]) {
    const tie = () => {
      ctx.beginPath(); ctx.moveTo(0, shY - 10);
      ctx.quadraticCurveTo(sd * 10 * bw, shY - 22, sd * 20 * bw, shY - 18);
      ctx.quadraticCurveTo(sd * 23 * bw, shY - 9, sd * 20 * bw, shY - 1);
      ctx.quadraticCurveTo(sd * 10 * bw, shY + 2, 0, shY - 10); ctx.closePath();
    };
    const tg = ctx.createLinearGradient(0, shY - 20, 0, shY);
    tg.addColorStop(0, '#463a52'); tg.addColorStop(1, '#09060c');
    shape(ctx, tie, tg, { lw: 2.4 });
    if (q > 0) { ctx.beginPath(); ctx.moveTo(sd * 5, shY - 13); ctx.lineTo(sd * 14, shY - 15); ctx.moveTo(sd * 5, shY - 8); ctx.lineTo(sd * 14, shY - 5); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.stroke(); }
  }
  ellipse(ctx, 0, shY - 10, 5, 6); ctx.fillStyle = '#2c2236'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
}

function drawHair(ctx, R) {
  const { t, f, q } = R;
  const puff = 1 + (f.wide || 0) * 0.14;
  const droop = R.s.mood === 'lose' || R.s.mood === 'sad' || R.s.action === 'defeat' ? 1 : 0;
  // sideburns
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sd * 50, -30); ctx.lineTo(sd * 44, -30); ctx.quadraticCurveTo(sd * 43, -8, sd * 46, 6); ctx.lineTo(sd * 50, 2); ctx.closePath();
    ctx.fillStyle = HAIR; ctx.fill();
  }
  ctx.save();
  ctx.translate(0, -46); ctx.scale(1, puff); ctx.translate(0, 46);
  const bounce = Math.sin(t * 1.7 + 0.5) * 1.2;
  const pomp = () => blob(ctx, [[-52, -16], [-54, -50], [-38, -82], [-6, -100 + bounce], [32, -102 + bounce], [60, -88 + bounce], [68, -66], [57, -50], [42, -54], [24, -46], [0, -44], [-26, -38], [-44, -26]], 0.5);
  const g = ctx.createLinearGradient(0, -104, 0, -30);
  g.addColorStop(0, '#3b3558'); g.addColorStop(0.35, HAIR); g.addColorStop(1, '#0b0812');
  shape(ctx, pomp, g, { q, rim: rgba('#8fa2ff', 0.55), rimW: 3.5, lw: 3.6 });
  if (q > 0) {
    inside(ctx, pomp, () => {
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(160,175,255,0.55)'; ctx.lineWidth = 5;
      curve(ctx, [[-40, -64], [-20, -86], [12, -94], [44, -86]]); ctx.stroke();
      ctx.strokeStyle = 'rgba(220,228,255,0.8)'; ctx.lineWidth = 2.2;
      curve(ctx, [[-30, -72], [-8, -88], [22, -92]]); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) { curve(ctx, [[-46 + i * 6, -30 - i * 2], [-36 + i * 10, -62 - i * 4], [-4 + i * 14, -80 - i * 3], [36 + i * 6, -76 + i * 2]]); ctx.stroke(); }
    });
  }
  ctx.restore();
  // signature loose curl
  const sw = Math.sin(t * 2.2) * 3 + droop * 6;
  ctx.beginPath(); ctx.moveTo(18, -48);
  ctx.bezierCurveTo(8 + sw * 0.3, -40, 4 + sw, -34 + droop * 6, 12 + sw, -28 + droop * 8);
  ctx.bezierCurveTo(18 + sw, -24 + droop * 8, 20 + sw, -32 + droop * 8, 14 + sw * 0.8, -34 + droop * 6);
  ctx.lineWidth = 4; ctx.strokeStyle = HAIR; ctx.lineCap = 'round'; ctx.stroke();
}

function drawHead(ctx, R) {
  const { q, f } = R;
  const sh = R.look.x * 6;
  // ears
  for (const sd of [-1, 1]) {
    const ex = sd * 49 - sh * 0.3;
    const ear = () => ellipse(ctx, ex, 0, 9.5, 14, sd * 0.15);
    shape(ctx, ear, volume(ctx, ex, 0, 14, SKIN, 0.15, 0.3), { lw: 3 });
    ctx.beginPath(); ctx.arc(ex + sd * 1, 0, 6, -1.2, 1.2); ctx.lineWidth = 1.8; ctx.strokeStyle = rgba('#8a4a3a', 0.7); ctx.stroke();
  }
  const head = () => blob(ctx, HEAD_PTS, 0.55);
  shape(ctx, head, volume(ctx, -12, -14, 72, SKIN, 0.2, 0.32), { q, rim: rgba('#ffd9a8', 0.7), rimW: 4, lw: 3.8 });
  inside(ctx, head, () => {
    if (q > 0) {
      // five o'clock shadow on the jaw + hair shadow on forehead
      const jg = ctx.createLinearGradient(0, 18, 0, 58);
      jg.addColorStop(0, 'rgba(70,60,110,0)'); jg.addColorStop(1, 'rgba(70,60,110,0.22)');
      ctx.fillStyle = jg; ctx.fillRect(-60, 18, 120, 45);
      const fg = ctx.createLinearGradient(0, -48, 0, -26);
      fg.addColorStop(0, 'rgba(90,40,30,0.35)'); fg.addColorStop(1, 'rgba(90,40,30,0)');
      ctx.fillStyle = fg; ctx.fillRect(-60, -50, 120, 26);
    }
    flush(ctx, -50, 10, f.flush);
  });
  // chin dimple
  ctx.beginPath(); ctx.moveTo(sh * 0.6 - 3, 51); ctx.quadraticCurveTo(sh * 0.6, 48, sh * 0.6 + 3, 51);
  ctx.lineWidth = 1.6; ctx.strokeStyle = rgba('#7a3a2a', 0.6); ctx.stroke();
  face(ctx, R, FACE);
  // nose
  const nx = sh * 0.9;
  ctx.beginPath(); ctx.moveTo(nx + 3, -2); ctx.quadraticCurveTo(nx + 7, 8, nx + 8, 13);
  ctx.lineWidth = 2; ctx.strokeStyle = rgba('#8a4632', 0.55); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(nx - 8, 13); ctx.quadraticCurveTo(nx - 11, 21, nx - 3, 21); ctx.quadraticCurveTo(nx, 23, nx + 3, 21); ctx.quadraticCurveTo(nx + 11, 21, nx + 8, 13);
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, nx - 2, 12, 3, 2.2); ctx.fillStyle = 'rgba(255,240,220,0.7)'; ctx.fill();
  // pencil moustache (lifts with smiles)
  const up = f.mouth === 'grin' || f.mouth === 'smile' || f.mouth === 'smirk' ? 2 : f.mouth === 'frown' || f.mouth === 'wail' ? -2 : 0;
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(nx + sd * 2, 26); ctx.quadraticCurveTo(nx + sd * 12, 24 - up * 0.3, nx + sd * 19, 28 - up * 1.5);
    ctx.lineWidth = 3.2; ctx.strokeStyle = HAIR; ctx.lineCap = 'round'; ctx.stroke();
  }
  drawHair(ctx, R);
}

function drawMic(ctx, R, x, y, ang) {
  // shaft perpendicular to the forearm, biased upward
  let a1 = ang - Math.PI / 2, a2 = ang + Math.PI / 2;
  let d = Math.sin(a1) < Math.sin(a2) ? a1 : a2;
  if (Math.abs(Math.sin(a1) - Math.sin(a2)) < 0.3) d = Math.cos(a1) < Math.cos(a2) ? a1 : a2;
  const up = -Math.PI / 2;
  let diff = ((up - d + Math.PI * 3) % TAU) - Math.PI;
  d += diff * 0.35;
  const hx = x + Math.cos(ang) * 10, hy = y + Math.sin(ang) * 10;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(d + Math.PI / 2);
  // handle (along -y is the head)
  const handle = () => { ctx.beginPath(); ctx.moveTo(-5, -18); ctx.lineTo(5, -18); ctx.lineTo(3.5, 24); ctx.quadraticCurveTo(0, 28, -3.5, 24); ctx.closePath(); };
  const hg = ctx.createLinearGradient(-6, 0, 6, 0);
  hg.addColorStop(0, '#fff1b0'); hg.addColorStop(0.4, GOLD); hg.addColorStop(1, '#8a5a10');
  shape(ctx, handle, hg, { lw: 2.4 });
  // head: classic capsule grille
  const head = () => { ctx.beginPath(); ctx.roundRect(-12, -50, 24, 34, 11); };
  shape(ctx, head, hg, { lw: 2.6 });
  inside(ctx, head, () => {
    const mg = ctx.createLinearGradient(-12, 0, 12, 0);
    mg.addColorStop(0, '#e8e8f0'); mg.addColorStop(0.45, '#a8a8b8'); mg.addColorStop(1, '#505060');
    ctx.fillStyle = mg; ctx.fillRect(-9, -47, 18, 26);
    if (R.q > 0) {
      ctx.strokeStyle = 'rgba(30,30,40,0.45)'; ctx.lineWidth = 0.9;
      ctx.beginPath(); for (let i = 0; i < 7; i++) { ctx.moveTo(-9, -45 + i * 4); ctx.lineTo(9, -45 + i * 4); } ctx.stroke();
      ctx.beginPath(); for (let i = 0; i < 5; i++) { ctx.moveTo(-8 + i * 4, -47); ctx.lineTo(-8 + i * 4, -21); } ctx.stroke();
    }
  });
  ctx.beginPath(); ctx.roundRect(-13, -36, 26, 5, 2); ctx.fillStyle = hg; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, -5, -42, 2.5, 5); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
  ctx.restore();
  return [hx + Math.cos(d) * 40, hy + Math.sin(d) * 40];
}

function drawArm(ctx, R, sd) {
  const sh = sd < 0 ? R.ls : R.rs, el = sd < 0 ? R.le : R.re, w = sd < 0 ? R.lh : R.rh, ang = sd < 0 ? R.lang : R.rang;
  const type = sd < 0 ? 'grip' : R.rt;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const sleeveEnd = [w[0] - ca * 7, w[1] - sa * 7];
  twoSeg(ctx, sh, el, sleeveEnd, { color: VEL, w0: 33, w1: 27, w2: 24, q: R.q, rim: rgba('#ff9db8', 0.5), light: 0.25, dark: 0.45 });
  cuff(ctx, el, [w[0] + ca * 1, w[1] + sa * 1], 20, 9, SHIRT);
  ctx.save(); ctx.translate(w[0] - ca * 4, w[1] - sa * 4);
  circle(ctx, 0, 0, 2.6); ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  let micTop = null;
  if (sd < 0) micTop = drawMic(ctx, R, w[0], w[1], ang);
  hand(ctx, w[0] + ca * 1, w[1] + sa * 1, ang, type, sd, { skin: SKIN, q: R.q });
  if (sd > 0 && R.q > 0 && (type === 'rest' || type === 'open' || type === 'point')) {
    // gold pinky ring
    ctx.save(); ctx.translate(w[0] + ca * 14, w[1] + sa * 14); circle(ctx, 0, 0, 2.2); ctx.fillStyle = GOLD; ctx.fill(); ctx.restore();
  }
  return micTop;
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const R = rig(s, CFG);
  R.lt = 'grip';
  const { q, t } = R;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  floorShadow(ctx, R, 88);
  rootXform(ctx, R);
  legs(ctx, R, {
    color: PANTS, w: [32, 25, 21], ankle: 15, q, pelvisDrop: 30, shoe: drawShoe,
    detail: q > 0 ? (c, h, k, a, sd) => {
      // satin side stripe
      c.beginPath(); c.moveTo(h[0] + sd * 13, h[1]); c.quadraticCurveTo(k[0] + sd * 12, k[1], a[0] + sd * 9, a[1]);
      c.lineWidth = 3; c.strokeStyle = 'rgba(120,105,150,0.65)'; c.stroke();
    } : null,
  });
  ctx.save();
  upperXform(ctx, R);
  // neck
  const nk = () => { ctx.beginPath(); ctx.roundRect(-14, R.headY + 30, 28, R.shY - R.headY - 26, 8); };
  shape(ctx, nk, shade(SKIN, -0.12), { lw: 3 });
  drawJacket(ctx, R);
  ctx.save(); headXform(ctx, R); drawHead(ctx, R); ctx.restore();
  const micTop = drawArm(ctx, R, -1);
  drawArm(ctx, R, 1);
  // fx
  const hx = R.headX, hy = R.headY;
  if (micTop && q > 0 && (s.mood === 'idle' || s.mood === 'happy' || s.mood === 'win')) {
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.35 + i / 3) % 1;
      note(ctx, micTop[0] - 10 - ph * 30 + Math.sin(ph * 8 + i) * 8, micTop[1] - ph * 90, 0.8 + i * 0.1, Math.sin(ph * 6) * 0.3,
        i % 2 ? GOLD : '#ff5d8f', Math.min(1, (1 - ph) * 2.5) * (s.mood === 'idle' ? 0.6 : 1));
    }
  }
  dizzy(ctx, hx, hy - 92, 62, 14, t, R.fx.dizzy);
  impact(ctx, hx + 66, hy - 20, 26, R.fx.impact);
  burst(ctx, R.rh[0] + 20, R.rh[1], 50, R.fx.burst, t, '#ffd0e4');
  if (q > 0) sparkles(ctx, 0, R.shY - 40, 130, 110, t, R.fx.sparkle, '#ffe7a0');
  ctx.restore();
  ctx.restore();
}

export default {
  id: 'vinnie',
  name: { en: 'Vinnie Velvet', sv: 'Vinnie Velvet' },
  title: { en: 'The Jazz Club Crooner', sv: 'Jazzklubbens crooner' },
  bio: {
    en: 'Vinnie has crooned at the Blue Velvet Club every night for twenty years and never once missed a note. Between sets he plays tic-tac-toe, and he plays it with style.',
    sv: 'Vinnie har sjungit på Blue Velvet Club varje kväll i tjugo år utan att missa en enda ton. Mellan seten spelar han luffarschack – och han gör det med stil.',
  },
  lines: {
    greet: {
      en: ['Evening, darling. Care for a duet?', 'Welcome to the velvet side of the board!', 'Grab a seat, the show is about to start.', 'Ooh, a new fan? I mean... a new rival!', "Let's make some smooth moves, baby."],
      sv: ['God afton, älskling. Tar vi en duett?', 'Välkommen till brädets sammetssida!', 'Slå dig ner, showen ska just börja.', 'Åh, ett nytt fan? Jag menar... en ny rival!', 'Nu kör vi mjuka drag, baby.'],
    },
    taunt: {
      en: ['Smooth as velvet, baby!', 'And the crowd goes wild!', 'That move? Pure jazz.', 'Hit it, boys - encore!', 'Did somebody say standing ovation?'],
      sv: ['Len som sammet, baby!', 'Och publiken jublar!', 'Det draget? Ren jazz.', 'Spela upp, grabbar – extranummer!', 'Sa någon stående ovationer?'],
    },
    worried: {
      en: ['Whoa, you hit a high note there...', "Hey, that's my spotlight!", "Easy now, don't steal the show.", "Uh-oh, I think I'm off key.", 'Was that in the script?'],
      sv: ['Oj, där tog du en riktigt hög ton...', 'Hallå, det där är min strålkastare!', 'Lugn nu, stjäl inte showen.', 'Oj då, jag tror jag sjunger falskt.', 'Stod det där i manuset?'],
    },
    lose: {
      en: ['The curtain falls... bravo, friend.', 'You out-crooned the crooner!', 'Encore? Not for me tonight.', 'Consider my mic... dropped.', 'Take a bow, you earned it.'],
      sv: ['Ridån går ner... bravo, kompis.', 'Du sjöng ut själva croonern!', 'Extranummer? Inte för mig i kväll.', 'Min mikrofon... är tappad.', 'Ta en bugning, du har förtjänat det.'],
    },
    win: {
      en: ["That's a wrap, darling!", "Thank you, thank you, you're too kind!", 'Another sold-out show for Vinnie!', 'Better luck at the next gig!', "Don't cry - hum along instead!"],
      sv: ['Tack för i kväll, älskling!', 'Tack, tack, ni är för snälla!', 'Ännu en utsåld show för Vinnie!', 'Bättre lycka på nästa spelning!', 'Gråt inte – nynna med i stället!'],
    },
  },
  color: '#b0174a',
  boss: false,
  height: 410,
  width: 300,
  head: { x: 0, y: -322, r: 62 },
  draw,
};
