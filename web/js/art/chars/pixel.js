// Pixel Pete - the gamer kid (scene: gameroom).
// Original design: black spiky hair with electric-blue tips, oversized headset
// with colour-cycling LED rings and mic boom, purple hoodie with neon trim and
// a glowing X/O chest logo, braces, rolled jeans, chunky neon sneakers and a
// gamepad whose buttons light up as he mashes them.
import {
  rig, makePoses, makeFaces, rootXform, upperXform, headXform, floorShadow, twoSeg, hand, face, flush,
  dizzy, impact, burst, sparkles, legs, shape, inside, INK, shade, rgba, ellipse, circle, clamp, TAU, limb,
} from './_kitA.js';
import { blob, curve, volume, glow } from '../kit.js';

const SKIN = '#c98a5e';
const HOOD = '#5a3fae';
const NEON = '#22e6ff';
const PINK = '#ff3fb4';
const HAIR = '#16131f';
const JEANS = '#365a8c';
const PAD = '#3b3f4f';

const DIMS = { shX: 44, shY: -214, hipX: 20, hipY: -128, headY: -292, L1: 52, L2: 48, thigh: 60, shin: 56, footX: 26 };
const G = 'grip';
const BOTH = [-16, 62];
const CFG = {
  dims: DIMS,
  poses: makePoses({
    idle: { lh: BOTH, lt: G, rh: BOTH, rt: G, tilt: 0.06, hdy: 3 },
    think: { lh: [-24, 70], lt: G },
    happy: { lh: [52, 26], lt: G },
    sad: { lh: [2, 96], lt: G },
    angry: { lh: [-16, 54], lt: G, rh: [-16, 54], rt: G, lean: 0.06, hdy: 6 },
    taunt: { lh: BOTH, lt: G, rh: [80, -20], rt: 'point' },
    surprised: { lt: G },
    win: { lh: [56, -92], lt: G, rh: [60, -90], rt: 'fist' },
    lose: { lt: G },
  }),
  faces: makeFaces({
    idle: { mouth: 'smile', lid: 0.1, lookDown: 0.4, blush: 0.2 },
    taunt: { mouth: 'tongue', eyes: 'wink' },
    happy: { mouth: 'grin' },
  }),
};

const HEAD_PTS = [[-56, -8], [-52, -42], [-30, -62], [0, -66], [30, -62], [52, -42], [56, -8], [50, 24], [32, 48], [0, 58], [-32, 48], [-50, 24]];
const FACE = {
  eyeX: 22, eyeY: -2, eyeR: 13, eyeRy: 15, browY: -26, browW: 24, browThick: 7, browColor: HAIR,
  mouthY: 34, mouthW: 30, skin: SKIN, irisColor: '#8a5a24', cheekX: 34, cheekY: 20, cheekR: 13,
  sweatX: 48, sweatY: -30, veinX: 34, veinY: -40, blushColor: '#ff5a6a', mouthOpts: { braces: true },
};

const ledColor = (t, k = 0) => {
  const h = ((t * 0.25 + k) % 1) * 3;
  const cols = [NEON, PINK, '#9dff3a'];
  return cols[Math.floor(h) % 3];
};

// ------------------------------------------------------------------ parts

function sneaker(ctx, x, y, sd, t, q) {
  ctx.save(); ctx.translate(x, y);
  const b = () => {
    ctx.beginPath(); ctx.moveTo(-sd * 15, -2); ctx.quadraticCurveTo(-sd * 18, -22, -sd * 6, -24);
    ctx.quadraticCurveTo(sd * 8, -26, sd * 14, -16); ctx.quadraticCurveTo(sd * 30, -12, sd * 31, -3);
    ctx.lineTo(sd * 30, 0); ctx.lineTo(-sd * 15, 0); ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, -26, 0, 0);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#cfd6e2');
  shape(ctx, b, g, { lw: 3 });
  // glowing sole
  ctx.beginPath(); ctx.roundRect(sd > 0 ? -16 : -31, -7, 47, 8, 4);
  ctx.fillStyle = ledColor(t, sd * 0.2); ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  // swoosh stripe + laces + heel tab
  ctx.beginPath(); ctx.moveTo(-sd * 12, -10); ctx.quadraticCurveTo(sd * 6, -10, sd * 22, -16);
  ctx.lineWidth = 4; ctx.strokeStyle = PINK; ctx.stroke();
  if (q > 0) {
    ctx.beginPath(); for (let i = 0; i < 3; i++) { const lx = sd * (2 + i * 4); ctx.moveTo(lx - 3, -22 + i * 2); ctx.lineTo(lx + 3, -20 + i * 2); }
    ctx.lineWidth = 2; ctx.strokeStyle = '#555c6e'; ctx.stroke();
  }
  ctx.beginPath(); ctx.roundRect(-sd * 17 - 3, -24, 6, 12, 2); ctx.fillStyle = NEON; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

function xoLogo(ctx, x, y, s, a) {
  ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
  ctx.globalAlpha *= 0.35 + a * 0.65;
  ctx.beginPath(); ctx.moveTo(-s, -s); ctx.lineTo(-s * 0.2, s * 0.0 + -s * 0.2); ctx.moveTo(-s * 0.2, -s); ctx.lineTo(-s, -s * 0.2);
  ctx.lineWidth = 3.5; ctx.strokeStyle = NEON; ctx.stroke();
  circle(ctx, s * 0.45, s * 0.35, s * 0.45); ctx.strokeStyle = PINK; ctx.stroke();
  ctx.restore();
}

function drawHoodie(ctx, R) {
  const { shY, hipY, q, t } = R;
  // hood bunched behind the neck
  const hood = () => blob(ctx, [[-40, shY - 2], [-34, shY - 22], [0, shY - 28], [34, shY - 22], [40, shY - 2], [0, shY + 8]], 0.6);
  shape(ctx, hood, shade(HOOD, -0.2), { lw: 3.2 });
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-20, shY - 10);
    ctx.quadraticCurveTo(-36, shY - 8, -54, shY + 4);
    ctx.quadraticCurveTo(-62, shY + 44, -52, hipY + 2);
    ctx.lineTo(-52, hipY + 20); ctx.quadraticCurveTo(0, hipY + 26, 52, hipY + 20);
    ctx.lineTo(52, hipY + 2);
    ctx.quadraticCurveTo(62, shY + 44, 54, shY + 4);
    ctx.quadraticCurveTo(36, shY - 8, 20, shY - 10);
    ctx.quadraticCurveTo(0, shY + 4, -20, shY - 10);
    ctx.closePath();
  };
  const g = ctx.createRadialGradient(-20, shY + 30, 8, 0, shY + 40, 100);
  g.addColorStop(0, shade(HOOD, 0.28)); g.addColorStop(0.5, HOOD); g.addColorStop(1, shade(HOOD, -0.45));
  shape(ctx, body, g, { q, rim: rgba(NEON, 0.55), rimW: 4, lw: 3.6 });
  inside(ctx, body, () => {
    // rib waistband
    ctx.fillStyle = shade(HOOD, -0.25); ctx.fillRect(-60, hipY + 6, 120, 20);
    if (q > 0) {
      ctx.beginPath(); for (let x = -50; x <= 50; x += 5) { ctx.moveTo(x, hipY + 8); ctx.lineTo(x, hipY + 24); }
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.stroke();
      ctx.strokeStyle = rgba(shade(HOOD, -0.6), 0.5); ctx.lineWidth = 2;
      for (const sd of [-1, 1]) { curve(ctx, [[sd * 50, shY + 30], [sd * 42, shY + 46], [sd * 46, hipY - 6]]); ctx.stroke(); }
    }
    ctx.fillStyle = rgba(NEON, 0.9); ctx.fillRect(-60, hipY + 5, 120, 2.5);
  });
  // kangaroo pocket
  const pk = () => {
    ctx.beginPath(); ctx.moveTo(-30, hipY - 24); ctx.lineTo(30, hipY - 24); ctx.lineTo(40, hipY + 4); ctx.lineTo(-40, hipY + 4); ctx.closePath();
  };
  shape(ctx, pk, shade(HOOD, -0.08), { lw: 2.6 });
  ctx.beginPath(); ctx.moveTo(-30, hipY - 24); ctx.lineTo(-40, hipY + 4); ctx.moveTo(30, hipY - 24); ctx.lineTo(40, hipY + 4);
  ctx.lineWidth = 2.5; ctx.strokeStyle = NEON; ctx.stroke();
  // glowing chest logo
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  if (q > 0) glow(ctx, 30, shY + 32, 24, NEON, 0.25 + pulse * 0.2);
  xoLogo(ctx, 30, shY + 32, 9, pulse);
  // drawstrings with glowing tips
  const sw = Math.sin(t * 2.2) * 2;
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sd * 9, shY - 2); ctx.quadraticCurveTo(sd * 10 + sw, shY + 16, sd * 9 + sw * 1.4, shY + 28);
    ctx.lineWidth = 3; ctx.strokeStyle = '#f0f0ff'; ctx.stroke();
    ctx.beginPath(); ctx.roundRect(sd * 9 + sw * 1.4 - 2.5, shY + 27, 5, 8, 2); ctx.fillStyle = ledColor(t, sd * 0.3); ctx.fill();
    ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
  }
}

function drawHair(ctx, R, back) {
  const { t, f, q } = R;
  const wide = f.wide || 0;
  const droop = R.s.mood === 'sad' || R.s.mood === 'lose' || R.s.action === 'defeat' ? 1 : 0;
  const tips = [[-58, -20], [-72, -50], [-54, -60], [-60, -92], [-34, -78], [-26, -112], [-8, -86], [8, -120], [18, -88], [40, -110], [40, -78], [70, -88], [56, -56], [74, -42], [58, -18]];
  ctx.save();
  const sp = () => {
    ctx.beginPath(); ctx.moveTo(-56, -6);
    tips.forEach(([x, y], i) => {
      const tip = i % 2 === 1;
      const k = tip ? 1 + wide * 0.18 - droop * 0.12 : 1;
      const sway = tip ? Math.sin(t * 2.4 + i) * 2 : 0;
      ctx.lineTo(x * (tip ? 1 : 1) + sway + (tip ? droop * x * 0.08 : 0), y * k + (tip ? droop * 10 : 0));
    });
    ctx.lineTo(56, -6); ctx.quadraticCurveTo(0, -40, -56, -6); ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, -120, 0, -20);
  g.addColorStop(0, NEON); g.addColorStop(0.28, '#2a6cf0'); g.addColorStop(0.5, HAIR); g.addColorStop(1, HAIR);
  shape(ctx, sp, g, { q, rim: rgba('#9feaff', 0.6), rimW: 3, lw: 3.6 });
  if (q > 0) {
    inside(ctx, sp, () => {
      ctx.strokeStyle = 'rgba(160,200,255,0.4)'; ctx.lineWidth = 2;
      curve(ctx, [[-40, -50], [-10, -72], [24, -70]]); ctx.stroke();
    });
  }
  ctx.restore();
  // fringe over the forehead
  const fr = () => {
    ctx.beginPath(); ctx.moveTo(-54, -24);
    ctx.quadraticCurveTo(-30, -66, 20, -62); ctx.quadraticCurveTo(48, -58, 54, -28);
    ctx.lineTo(40, -40); ctx.lineTo(34, -22); ctx.lineTo(20, -40); ctx.lineTo(8, -24); ctx.lineTo(-4, -42);
    ctx.lineTo(-18, -28); ctx.lineTo(-26, -44); ctx.lineTo(-42, -30); ctx.closePath();
  };
  shape(ctx, fr, HAIR, { lw: 3 });
  if (q > 0) { ctx.beginPath(); ctx.moveTo(-30, -50); ctx.quadraticCurveTo(-6, -60, 20, -56); ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(120,150,255,0.5)'; ctx.stroke(); }
}

function drawHeadset(ctx, R) {
  const { t, q } = R;
  // band
  ctx.beginPath(); ctx.moveTo(-60, -10); ctx.bezierCurveTo(-66, -96, 66, -96, 60, -10);
  ctx.lineWidth = 15; ctx.strokeStyle = INK; ctx.stroke();
  ctx.lineWidth = 9; ctx.strokeStyle = '#2b2f3c'; ctx.stroke();
  ctx.lineWidth = 2.5; ctx.strokeStyle = NEON; ctx.stroke();
  // mic boom (left cup -> mouth)
  ctx.beginPath(); ctx.moveTo(-58, 12); ctx.quadraticCurveTo(-50, 44, -22, 44);
  ctx.lineWidth = 6.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#3a3f4f'; ctx.stroke();
  ellipse(ctx, -18, 44, 7, 6); ctx.fillStyle = '#1e2029'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, -16, 41, 1.6); ctx.fillStyle = (Math.floor(t * 2) % 2) ? '#ff3344' : '#661018'; ctx.fill();
  for (const sd of [-1, 1]) {
    const cx = sd * 60, cy = 2;
    const cup = () => { ctx.beginPath(); ctx.roundRect(cx - 15, cy - 24, 30, 48, 14); };
    const cg = ctx.createLinearGradient(cx - 15, 0, cx + 15, 0);
    cg.addColorStop(0, '#5a6074'); cg.addColorStop(0.5, PAD); cg.addColorStop(1, '#16181f');
    shape(ctx, cup, cg, { lw: 3.4 });
    const col = ledColor(t, sd > 0 ? 0.5 : 0);
    if (q > 0) glow(ctx, cx + sd * 4, cy, 28, col, 0.35);
    ellipse(ctx, cx + sd * 4, cy, 9, 16); ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ellipse(ctx, cx + sd * 4, cy, 11.5, 18.5); ctx.stroke();
    // blinking status dots
    for (let i = 0; i < 3; i++) {
      const on = (Math.floor(t * 4) + i) % 3 === 0;
      circle(ctx, cx + sd * 4, cy - 8 + i * 8, 1.8); ctx.fillStyle = on ? '#ffffff' : rgba(col, 0.5); ctx.fill();
    }
  }
}

function drawHead(ctx, R) {
  const { q, f } = R;
  const head = () => blob(ctx, HEAD_PTS, 0.55);
  // ears (hidden mostly by cups)
  shape(ctx, head, volume(ctx, -14, -14, 76, SKIN, 0.22, 0.3), { q, rim: rgba('#ffd2a8', 0.65), rimW: 4, lw: 3.8 });
  inside(ctx, head, () => flush(ctx, -50, 10, f.flush));
  face(ctx, R, FACE);
  const nx = R.look.x * 6;
  // small nose
  ctx.beginPath(); ctx.moveTo(nx - 5, 16); ctx.quadraticCurveTo(nx, 21, nx + 5, 16);
  ctx.lineWidth = 2.6; ctx.strokeStyle = rgba('#5a2a14', 0.85); ctx.stroke();
  ellipse(ctx, nx - 1, 11, 3, 2.2); ctx.fillStyle = 'rgba(255,230,200,0.6)'; ctx.fill();
  // freckle-like beauty spots
  if (q > 1) {
    ctx.beginPath();
    for (const [x, y] of [[-30, 12], [-36, 16], [-26, 17], [30, 12], [36, 16], [26, 17]]) { ctx.moveTo(x + nx + 1.4, y); ctx.arc(x + nx, y, 1.4, 0, TAU); }
    ctx.fillStyle = 'rgba(90,40,20,0.45)'; ctx.fill();
  }
  drawHair(ctx, R);
  drawHeadset(ctx, R);
}

function drawPad(ctx, R, x, y, sc = 1) {
  const { t, q, s } = R;
  const mash = s.mood === 'idle' || s.mood === 'angry' || s.mood === 'taunt' ? (s.mood === 'angry' ? 2.5 : 1) : 0;
  const tilt = Math.sin(t * 1.5) * 0.04 + (s.mood === 'angry' ? Math.sin(t * 30) * 0.05 : 0);
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(sc, sc);
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-18, -12); ctx.lineTo(18, -12);
    ctx.bezierCurveTo(32, -14, 38, 2, 34, 16); ctx.bezierCurveTo(32, 24, 24, 24, 18, 14);
    ctx.lineTo(-18, 14); ctx.bezierCurveTo(-24, 24, -32, 24, -34, 16); ctx.bezierCurveTo(-38, 2, -32, -14, -18, -12);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, -14, 0, 22);
  g.addColorStop(0, '#6a7088'); g.addColorStop(0.5, PAD); g.addColorStop(1, '#1c1e26');
  shape(ctx, body, g, { lw: 3.2 });
  // d-pad
  ctx.fillStyle = '#1a1c24';
  ctx.fillRect(-25, -2.5, 13, 5); ctx.fillRect(-21, -6.5, 5, 13);
  // sticks
  for (const [sx, sy] of [[-10, 8], [10, 8]]) {
    circle(ctx, sx, sy, 5); ctx.fillStyle = '#20222c'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    circle(ctx, sx + Math.sin(t * 5 + sx) * 1.5 * mash, sy - 1, 3); ctx.fillStyle = '#4a4f62'; ctx.fill();
  }
  // face buttons light up when pressed
  const btn = [[20, -6, '#3ad06a'], [26, 0, '#ff4a5a'], [14, 0, '#3aa0ff'], [20, 6, '#ffd23a']];
  btn.forEach(([bx, by, c], i) => {
    const on = mash && ((Math.floor(t * 6 * mash) + i * 3) % 5 === 0);
    if (on && q > 0) glow(ctx, bx, by, 10, c, 0.8);
    circle(ctx, bx, by + (on ? 0.8 : 0), 3.2); ctx.fillStyle = on ? shade(c, 0.5) : c; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
  });
  // light bar
  ctx.beginPath(); ctx.roundRect(-8, -11, 16, 3, 1.5); ctx.fillStyle = ledColor(t); ctx.fill();
  ctx.restore();
}

function drawArm(ctx, R, sd) {
  const sh = sd < 0 ? R.ls : R.rs, el = sd < 0 ? R.le : R.re, w = sd < 0 ? R.lh : R.rh, ang = sd < 0 ? R.lang : R.rang;
  const type = sd < 0 ? G : R.rt;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  twoSeg(ctx, sh, el, [w[0] - ca * 3, w[1] - sa * 3], { color: HOOD, w0: 30, w1: 25, w2: 23, q: R.q, rim: rgba(NEON, 0.55), light: 0.25, dark: 0.4 });
  // ribbed cuff with neon line
  ctx.save(); ctx.translate(w[0] - ca * 4, w[1] - sa * 4); ctx.rotate(ang);
  ctx.beginPath(); ctx.roundRect(-5, -12.5, 9, 25, 3); ctx.fillStyle = shade(HOOD, -0.2); ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = NEON; ctx.fillRect(-1, -12, 2, 24);
  ctx.restore();
  if (sd > 0) hand(ctx, w[0], w[1], ang, type, sd, { skin: SKIN, q: R.q, size: 1.05 });
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const R = rig(s, CFG);
  R.lt = G;
  const { q, t } = R;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  floorShadow(ctx, R, 80);
  rootXform(ctx, R);
  legs(ctx, R, {
    color: JEANS, w: [30, 25, 24], ankle: 24, q, pelvisDrop: 26, shoe: (c, x, y, sd) => sneaker(c, x, y, sd, t, q),
    detail: (c, h, k, a, sd) => {
      // rolled cuffs + seam
      c.beginPath(); c.roundRect(a[0] - 14, a[1] - 9, 28, 10, 3); c.fillStyle = '#6f93c4'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke();
      if (q > 0) { c.beginPath(); c.moveTo(h[0] + sd * 10, h[1] + 4); c.quadraticCurveTo(k[0] + sd * 9, k[1], a[0] + sd * 8, a[1] - 10); c.setLineDash([3, 3]); c.lineWidth = 1.2; c.strokeStyle = '#e0b060'; c.stroke(); c.setLineDash([]); }
    },
  });
  ctx.save();
  upperXform(ctx, R);
  const nk = () => { ctx.beginPath(); ctx.roundRect(-13, R.headY + 40, 26, R.shY - R.headY - 34, 8); };
  shape(ctx, nk, shade(SKIN, -0.15), { lw: 3 });
  drawHoodie(ctx, R);
  ctx.save(); headXform(ctx, R); drawHead(ctx, R); ctx.restore();
  drawArm(ctx, R, -1);
  const lh = R.lh, rh = R.rh;
  const both = clamp((90 - Math.hypot(rh[0] - lh[0], rh[1] - lh[1])) / 30);
  if (both > 0.5) {
    hand(ctx, lh[0], lh[1], R.lang, G, -1, { skin: SKIN, q: R.q, size: 1.05 });
    drawArm(ctx, R, 1);
    drawPad(ctx, R, (lh[0] + rh[0]) / 2, (lh[1] + rh[1]) / 2 + 10, 1.2);
    // thumbs over the pad
    for (const [p, sd] of [[lh, -1], [rh, 1]]) { ellipse(ctx, p[0] - sd * 6, p[1] + 2, 6, 4.5, sd * 0.5); ctx.fillStyle = SKIN; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); }
  } else {
    drawPad(ctx, R, lh[0] + 22, lh[1] + 6, 1);
    hand(ctx, lh[0], lh[1], R.lang, G, -1, { skin: SKIN, q: R.q, size: 1.05 });
    drawArm(ctx, R, 1);
  }
  const hx = R.headX, hy = R.headY;
  dizzy(ctx, hx, hy - 110, 66, 14, t, R.fx.dizzy);
  impact(ctx, hx + 70, hy - 14, 26, R.fx.impact);
  burst(ctx, R.rh[0] + 20, R.rh[1], 50, R.fx.burst, t, '#b6f6ff');
  if (q > 0) sparkles(ctx, 0, R.shY - 40, 130, 110, t, R.fx.sparkle, '#c8f8ff');
  ctx.restore();
  ctx.restore();
}

export default {
  id: 'pixel',
  name: { en: 'Pixel Pete', sv: 'Pixel Pete' },
  title: { en: 'The Game Room Prodigy', sv: 'Spelrummets underbarn' },
  bio: {
    en: 'Pixel Pete has finished every game in the arcade twice, once with his eyes closed. Tic-tac-toe is his favourite retro classic, and he is hunting for the perfect score.',
    sv: 'Pixel Pete har klarat alla spel i spelhallen två gånger, en gång med slutna ögon. Luffarschack är hans favoritklassiker, och han jagar det perfekta resultatet.',
  },
  lines: {
    greet: {
      en: ['Yo! Ready, Player Two?', "Sup! Let's speedrun this.", 'A new challenger approaches!', 'Hold on, let me pause my other game.', 'GG in advance... for me!'],
      sv: ['Tja! Redo, spelare två?', 'Läget! Vi speedrunnar det här.', 'En ny utmanare närmar sig!', 'Vänta, jag ska bara pausa mitt andra spel.', 'GG i förväg... till mig!'],
    },
    taunt: {
      en: ['Combo x3! Easy mode!', 'Did you even read the tutorial?', 'Pro gamer move!', 'That was a critical hit!', 'New high score incoming!'],
      sv: ['Kombo x3! Lätt läge!', 'Läste du ens tutorialen?', 'Proffsdrag!', 'Det där var en kritisk träff!', 'Nytt rekord på väg!'],
    },
    worried: {
      en: ['Lag! That was lag!', 'Wait, is that a cheat code?', 'Uh-oh, low health!', 'No way! Nerf that move!', 'My controller is sticky, I swear!'],
      sv: ['Lagg! Det där var lagg!', 'Vänta, är det där en fuskkod?', 'Oj, nästan ingen hälsa kvar!', 'Nej! Nerfa det draget!', 'Min handkontroll är kladdig, jag lovar!'],
    },
    lose: {
      en: ['Game over... GG!', "Okay, okay, you're the final boss.", 'Rage quit? Nah. GG, well played.', 'I need to grind more levels.', 'Achievement unlocked: beat Pixel Pete!'],
      sv: ['Game over... GG!', 'Okej, okej, du är slutbossen.', 'Ragequitta? Nä. GG, bra spelat.', 'Jag måste grinda fler nivåer.', 'Prestation upplåst: slog Pixel Pete!'],
    },
    win: {
      en: ['Victory! Put my name on the top ten!', 'Insert coin to continue!', 'Respawn and try again!', 'GG! You almost had me. Almost.', 'Flawless victory! Well... nearly.'],
      sv: ['Seger! Skriv in mitt namn på topplistan!', 'Stoppa i ett mynt för att fortsätta!', 'Respawna och försök igen!', 'GG! Du hade mig nästan. Nästan.', 'Felfri seger! Nåja... nästan.'],
    },
  },
  color: '#00c8ff',
  boss: false,
  height: 405,
  width: 280,
  head: { x: 0, y: -300, r: 70 },
  draw,
};
