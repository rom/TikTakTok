// Granny Rosa - the gardening grandmother (scene: garden).
// Original design: wide woven straw hat with flowers, round gold glasses,
// grey set curls and a side bun, lavender flower dress, sage apron with seed
// packets, yellow wellies and a teal watering can that sprinkles when happy.
import {
  rig, makePoses, makeFaces, rootXform, upperXform, headXform, floorShadow, twoSeg, hand, face, flush,
  dizzy, impact, burst, sparkles, legs, shape, inside, INK, shade, rgba, ellipse, circle, clamp, TAU,
} from './_kitA.js';
import { blob, curve, volume } from '../kit.js';

const SKIN = '#f7cfb4';
const DRESS = '#9a82c9';
const APRON = '#86ad72';
const HAIRC = '#d9d6dc';
const STRAW = '#e8c46e';
const STOCK = '#e9c3a8';
const BOOT = '#f3c331';
const CAN = '#2fa39b';

const DIMS = { shX: 52, shY: -232, hipX: 24, hipY: -140, headY: -300, L1: 56, L2: 52, thigh: 64, shin: 62, footX: 29 };
const G = 'grip';
const CFG = {
  dims: DIMS,
  poses: makePoses({
    idle: { lh: [8, 96], lt: G, rh: [-34, 72], rt: 'rest' },
    think: { lh: [4, 98], lt: G },
    happy: { lt: G, lh: [60, 10] },
    sad: { lt: G },
    angry: { lt: G, lh: [-4, 76] },
    taunt: { lt: G, lh: [-4, 76] },
    surprised: { lt: G, lh: [40, -30] },
    win: { lt: G, lh: [64, -84] },
    lose: { lt: G, lh: [26, 70], rh: [8, -92], crouch: 0.25 },
  }),
  faces: makeFaces({
    idle: { blush: 0.65, lid: 0.15 },
    think: { blush: 0.45 },
    sad: { blush: 0.4 },
    surprised: { blush: 0.5 },
  }),
};

const HEAD_PTS = [[-48, -20], [-44, -46], [-24, -58], [0, -60], [24, -58], [44, -46], [48, -20], [47, 10], [37, 35], [17, 50], [0, 52], [-17, 50], [-37, 35], [-47, 10]];
const FACE = {
  eyeX: 19, eyeY: -1, eyeR: 9, eyeRy: 10.5, browY: -19, browW: 18, browThick: 4.5, browColor: '#9c97a4',
  mouthY: 31, mouthW: 24, skin: SKIN, irisColor: '#4f86b8', lash: true, cheekX: 31, cheekY: 18, cheekR: 15,
  sweatX: 46, sweatY: -16, veinX: 32, veinY: -20, blushColor: '#ff5f7a', mouthOpts: { inside: '#6a2030' },
};

// ------------------------------------------------------------------ parts

function boot(ctx, x, y, sd) {
  ctx.save(); ctx.translate(x, y);
  const b = () => {
    ctx.beginPath();
    ctx.moveTo(-sd * 15, -46); ctx.lineTo(sd * 14, -46);
    ctx.quadraticCurveTo(sd * 15, -20, sd * 16, -14);
    ctx.quadraticCurveTo(sd * 30, -12, sd * 31, -3); ctx.lineTo(sd * 30, 0); ctx.lineTo(-sd * 16, 0);
    ctx.quadraticCurveTo(-sd * 17, -24, -sd * 15, -46); ctx.closePath();
  };
  const g = ctx.createLinearGradient(-sd * 16, 0, sd * 22, 0);
  g.addColorStop(0, shade(BOOT, 0.35)); g.addColorStop(0.45, BOOT); g.addColorStop(1, shade(BOOT, -0.35));
  shape(ctx, b, g, { lw: 3 });
  ctx.fillStyle = '#5a4a2a'; ctx.beginPath(); ctx.moveTo(-sd * 16, -5); ctx.lineTo(sd * 31, -5); ctx.lineTo(sd * 30, 0); ctx.lineTo(-sd * 16, 0); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  // top rim
  ellipse(ctx, 0, -46, 16, 4); ctx.fillStyle = shade(BOOT, -0.25); ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke();
  ellipse(ctx, -sd * 7, -30, 2.5, 10); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
  // little daisy sticker
  ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5, px = sd * 4 + Math.cos(a) * 3.2, py = -26 + Math.sin(a) * 3.2; ctx.moveTo(px + 2.2, py); ctx.arc(px, py, 2.2, 0, TAU); }
  ctx.fillStyle = '#fff'; ctx.fill();
  circle(ctx, sd * 4, -26, 1.8); ctx.fillStyle = '#ff9f1a'; ctx.fill();
  ctx.restore();
}

function flower(ctx, x, y, r, petals, color, center, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < petals; i++) {
    const a = rot + (i * TAU) / petals, px = x + Math.cos(a) * r * 0.62, py = y + Math.sin(a) * r * 0.62;
    ctx.moveTo(px + Math.cos(a) * r * 0.55, py + Math.sin(a) * r * 0.55);
    ctx.ellipse(px, py, r * 0.55, r * 0.32, a, 0, TAU);
  }
  ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = color; ctx.fill();
  circle(ctx, x, y, r * 0.34); ctx.fillStyle = center; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
}

function drawDress(ctx, R) {
  const { shY, hipY, q } = R;
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-20, shY - 10);
    ctx.quadraticCurveTo(-40, shY - 6, -60, shY + 6);
    ctx.quadraticCurveTo(-76, shY + 56, -64, hipY - 8);
    ctx.quadraticCurveTo(-74, hipY + 30, -82, hipY + 74);
    ctx.quadraticCurveTo(0, hipY + 88, 82, hipY + 74);
    ctx.quadraticCurveTo(74, hipY + 30, 64, hipY - 8);
    ctx.quadraticCurveTo(76, shY + 56, 60, shY + 6);
    ctx.quadraticCurveTo(40, shY - 6, 20, shY - 10);
    ctx.quadraticCurveTo(0, shY + 6, -20, shY - 10);
    ctx.closePath();
  };
  const g = ctx.createRadialGradient(-24, shY + 50, 10, 0, hipY, 140);
  g.addColorStop(0, shade(DRESS, 0.25)); g.addColorStop(0.5, DRESS); g.addColorStop(1, shade(DRESS, -0.45));
  shape(ctx, body, g, { q, rim: rgba('#f4e2ff', 0.6), rimW: 4, lw: 3.6 });
  if (q > 0) {
    inside(ctx, body, () => {
      // tiny flower print (batched into two paths)
      const dots = (pred, color) => {
        ctx.beginPath();
        for (let row = 0; row < 11; row++) {
          if (!pred(row)) continue;
          for (let col = -5; col <= 5; col++) {
            const x = col * 16 + (row % 2) * 8, y = shY + row * 18;
            ctx.moveTo(x + 3, y); ctx.arc(x, y, 3, 0, TAU);
          }
        }
        ctx.fillStyle = color; ctx.fill();
      };
      dots((r) => r % 3 === 0, 'rgba(255,255,255,0.75)');
      dots((r) => r % 3 !== 0, 'rgba(255,190,220,0.8)');
      // skirt folds
      ctx.strokeStyle = rgba(shade(DRESS, -0.6), 0.5); ctx.lineWidth = 2;
      for (const x of [-60, -40, 40, 60]) { curve(ctx, [[x * 0.8, hipY + 20], [x * 0.95, hipY + 50], [x * 1.08, hipY + 78]]); ctx.stroke(); }
    });
    // lace hem
    const hemPts = [];
    for (let i = 0; i < 14; i++) { const u = i / 13; hemPts.push([-80 + u * 160, hipY + 77 + Math.sin(u * Math.PI) * 9]); }
    ctx.beginPath(); for (const [x, y] of hemPts) { ctx.moveTo(x + 6, y); ctx.arc(x, y, 6, 0, TAU); }
    ctx.fillStyle = '#fbf6ff'; ctx.fill();
    ctx.beginPath(); for (const [x, y] of hemPts) { ctx.moveTo(x + 5.6, y + 2); ctx.arc(x, y, 6, 0.1, Math.PI - 0.1); }
    ctx.lineWidth = 1.2; ctx.strokeStyle = rgba(INK, 0.6); ctx.stroke();
    ctx.beginPath(); for (const [x, y] of hemPts) { ctx.moveTo(x + 1.4, y + 1); ctx.arc(x, y + 1, 1.4, 0, TAU); }
    ctx.fillStyle = rgba(DRESS, 0.6); ctx.fill();
  }
}

function drawApron(ctx, R) {
  const { shY, hipY, q, t } = R;
  // straps
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sd * 28, shY + 16); ctx.lineTo(sd * 40, shY - 4);
    ctx.lineWidth = 11; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 6.5; ctx.strokeStyle = shade(APRON, -0.1); ctx.stroke();
  }
  const bib = () => {
    ctx.beginPath();
    ctx.moveTo(-30, shY + 14); ctx.quadraticCurveTo(0, shY + 18, 30, shY + 14);
    ctx.lineTo(36, hipY - 8);
    ctx.quadraticCurveTo(58, hipY + 24, 54, hipY + 64);
    ctx.quadraticCurveTo(0, hipY + 76, -54, hipY + 64);
    ctx.quadraticCurveTo(-58, hipY + 24, -36, hipY - 8);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(-50, 0, 54, 0);
  g.addColorStop(0, shade(APRON, 0.25)); g.addColorStop(0.5, APRON); g.addColorStop(1, shade(APRON, -0.3));
  shape(ctx, bib, g, { lw: 3.2 });
  if (q > 0) {
    // gingham hint + stitching
    inside(ctx, bib, () => {
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      for (let x = -60; x < 60; x += 12) ctx.fillRect(x, shY, 6, 220);
      for (let y = shY; y < hipY + 80; y += 12) ctx.fillRect(-60, y, 120, 6);
    });
    ctx.setLineDash([3.5, 3.5]); ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(255,255,240,0.8)';
    ctx.beginPath(); ctx.moveTo(-26, shY + 20); ctx.quadraticCurveTo(0, shY + 24, 26, shY + 20); ctx.lineTo(31, hipY - 8);
    ctx.moveTo(-26, shY + 20); ctx.lineTo(-31, hipY - 8);
    ctx.moveTo(-50, hipY + 58); ctx.quadraticCurveTo(0, hipY + 69, 50, hipY + 58); ctx.stroke(); ctx.setLineDash([]);
  }
  // waist tie + bow
  ctx.beginPath(); ctx.roundRect(-62, hipY - 14, 124, 11, 4);
  ctx.fillStyle = shade(APRON, -0.12); ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  const bx = 52, by = hipY - 8, sw = Math.sin(t * 2) * 0.1;
  for (const a of [-0.5 + sw, 0.6 + sw]) {
    ctx.save(); ctx.translate(bx, by); ctx.rotate(a);
    ellipse(ctx, 12, 0, 12, 6); ctx.fillStyle = shade(APRON, -0.05); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 4, by + 16, bx + 10 + sw * 20, by + 30);
  ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 12, by + 12, bx + 22 + sw * 20, by + 22);
  ctx.lineWidth = 5; ctx.strokeStyle = shade(APRON, -0.12); ctx.stroke();
  circle(ctx, bx, by, 5); ctx.fillStyle = shade(APRON, -0.2); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  // seed packets peeking from the pocket
  const py = hipY + 18;
  const packs = [[-20, '#e5533d', '#ffdd55', -0.18], [-4, '#ffcf33', '#7a4a1c', 0.06], [12, '#8f5bd6', '#ffffff', 0.2]];
  for (const [x, c, ic, a] of packs) {
    ctx.save(); ctx.translate(x, py + 4); ctx.rotate(a);
    ctx.beginPath(); ctx.roundRect(-8, -24, 16, 26, 2); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = c; ctx.fillRect(-6.5, -18, 13, 14);
    flower(ctx, 0, -11, 5, 6, ic, '#3a2a10', 0);
    ctx.restore();
  }
  // trowel handle
  ctx.save(); ctx.translate(28, py + 2); ctx.rotate(0.35);
  ctx.beginPath(); ctx.roundRect(-4, -26, 8, 24, 4); ctx.fillStyle = '#b5652b'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  // pocket
  const pocket = () => { ctx.beginPath(); ctx.moveTo(-34, py); ctx.lineTo(38, py); ctx.lineTo(36, py + 30); ctx.quadraticCurveTo(0, py + 38, -32, py + 30); ctx.closePath(); };
  shape(ctx, pocket, shade(APRON, -0.08), { lw: 2.6 });
  if (q > 0) {
    ctx.setLineDash([3, 3]); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,240,0.85)';
    ctx.beginPath(); ctx.moveTo(-30, py + 4); ctx.lineTo(34, py + 4); ctx.moveTo(2, py + 4); ctx.lineTo(2, py + 33); ctx.stroke(); ctx.setLineDash([]);
  }
  // pearl necklace
  const pearls = [];
  for (let i = 0; i < 11; i++) { const u = i / 10 - 0.5; pearls.push([u * 38, shY - 6 + (1 - (u * 2) ** 2) * 11]); }
  ctx.beginPath(); for (const [x, y] of pearls) { ctx.moveTo(x + 3.2, y); ctx.arc(x, y, 3.2, 0, TAU); }
  ctx.fillStyle = '#efe7dc'; ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = rgba(INK, 0.7); ctx.stroke();
  ctx.beginPath(); for (const [x, y] of pearls) { ctx.moveTo(x - 0.4, y - 1.2); ctx.arc(x - 1.2, y - 1.2, 1.1, 0, TAU); }
  ctx.fillStyle = '#ffffff'; ctx.fill();
}

let curlGrad = null, curlCtx = null;
function curl(ctx, x, y, r, q) {
  if (curlCtx !== ctx) { curlCtx = ctx; curlGrad = volume(ctx, 0, 0, 12, HAIRC, 0.4, 0.35); }
  ctx.save(); ctx.translate(x, y);
  circle(ctx, 0, 0, r); ctx.fillStyle = curlGrad; ctx.fill(); ctx.restore();
  circle(ctx, x, y, r);
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) { ctx.beginPath(); ctx.arc(x + 1, y + 1, r * 0.5, 0.5, 4.2); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(110,100,120,0.7)'; ctx.stroke(); }
}

function drawHat(ctx, R) {
  const { t, q, f } = R;
  const sway = Math.sin(t * 1.3) * 0.03 + (f.wide || 0) * -0.06;
  const lift = (f.wide || 0) * 10;
  ctx.save(); ctx.translate(0, -44 - lift); ctx.rotate(-0.08 + sway);
  // brim
  const brim = () => ellipse(ctx, 0, 0, 100, 21);
  const bg = ctx.createRadialGradient(-20, -6, 10, 0, 0, 100);
  bg.addColorStop(0, shade(STRAW, 0.35)); bg.addColorStop(0.6, STRAW); bg.addColorStop(1, shade(STRAW, -0.35));
  shape(ctx, brim, bg, { lw: 3.6, q, rim: rgba('#fff6d0', 0.7), rimW: 3 });
  if (q > 0) {
    ctx.lineWidth = 1.1; ctx.strokeStyle = rgba('#8a6520', 0.6);
    ctx.beginPath(); for (let i = 1; i < 6; i++) { ctx.moveTo(100 - i * 9, 0); ctx.ellipse(0, 0, 100 - i * 9, 21 - i * 1.9, 0, 0, TAU); } ctx.stroke();
    if (q > 1) {
      ctx.beginPath();
      for (let i = 0; i < 36; i++) { const a = (i * TAU) / 36; ctx.moveTo(Math.cos(a) * 60, Math.sin(a) * 12.6); ctx.lineTo(Math.cos(a) * 98, Math.sin(a) * 20.5); }
      ctx.strokeStyle = rgba('#9a7428', 0.35); ctx.stroke();
    }
    ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.strokeStyle = rgba('#7a5518', 0.6);
    ctx.beginPath(); ctx.ellipse(0, 0, 96, 19.5, 0, 0, Math.PI); ctx.stroke(); ctx.setLineDash([]);
  }
  // crown
  const crown = () => {
    ctx.beginPath(); ctx.moveTo(-46, 2); ctx.quadraticCurveTo(-50, -44, -2, -48); ctx.quadraticCurveTo(48, -46, 46, 2);
    ctx.quadraticCurveTo(0, 12, -46, 2); ctx.closePath();
  };
  const cg = ctx.createLinearGradient(-46, 0, 46, 0);
  cg.addColorStop(0, shade(STRAW, 0.3)); cg.addColorStop(0.55, STRAW); cg.addColorStop(1, shade(STRAW, -0.35));
  shape(ctx, crown, cg, { lw: 3.4, q, rim: rgba('#fff6d0', 0.6), rimW: 3 });
  if (q > 0) {
    inside(ctx, crown, () => {
      ctx.lineWidth = 1.1; ctx.strokeStyle = rgba('#8a6520', 0.55);
      ctx.beginPath(); for (let y = -42; y < 10; y += 6) { ctx.moveTo(-50, y); ctx.quadraticCurveTo(0, y + 6, 50, y); } ctx.stroke();
      if (q > 1) {
        ctx.strokeStyle = rgba('#8a6520', 0.3); ctx.beginPath();
        for (let x = -44; x < 46; x += 7) { ctx.moveTo(x, -50); ctx.lineTo(x * 1.05, 10); }
        ctx.stroke();
      }
    });
  }
  // ribbon band
  const band = () => { ctx.beginPath(); ctx.moveTo(-47, -6); ctx.quadraticCurveTo(0, 4, 47, -6); ctx.lineTo(46, 4); ctx.quadraticCurveTo(0, 14, -46, 4); ctx.closePath(); };
  shape(ctx, band, '#e85d8f', { lw: 2.6 });
  // ribbon tails flutter
  const fl = Math.sin(t * 3) * 4;
  for (const [dx, len] of [[0, 34], [9, 28]]) {
    ctx.beginPath(); ctx.moveTo(-46, 0);
    ctx.quadraticCurveTo(-74 - dx, 10 + fl, -88 - dx - fl * 0.4, len);
    ctx.lineTo(-80 - dx - fl * 0.4, len + 3); ctx.quadraticCurveTo(-68 - dx, 16 + fl, -44, 6); ctx.closePath();
    ctx.fillStyle = '#d94a7e'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  }
  // flowers + leaves
  const bob = Math.sin(t * 2.2) * 1.5;
  for (const [x, y, a] of [[10, -2, -0.4], [46, -6, 0.5], [28, 6, 1.2]]) {
    ctx.save(); ctx.translate(x, y + bob * 0.5); ctx.rotate(a);
    ellipse(ctx, 12, 0, 12, 5); ctx.fillStyle = '#4f9a3f'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(22, 0); ctx.lineWidth = 0.9; ctx.strokeStyle = '#2f6a25'; ctx.stroke();
    ctx.restore();
  }
  flower(ctx, 18, -6 + bob, 13, 8, '#ffffff', '#ffc62e', t * 0.2);
  // rose
  const rx = 38, ry = -1 + bob * 0.7;
  circle(ctx, rx, ry, 11); ctx.fillStyle = volume(ctx, rx, ry, 11, '#e2334f', 0.3, 0.4); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ctx.beginPath(); for (let i = 0; i < 22; i++) { const a = i * 0.65, rr = 1 + i * 0.38; i ? ctx.lineTo(rx + Math.cos(a) * rr, ry + Math.sin(a) * rr) : ctx.moveTo(rx, ry); }
    ctx.lineWidth = 1.3; ctx.strokeStyle = '#8a0f25'; ctx.stroke();
  }
  flower(ctx, 0, 4 + bob * 0.4, 7, 5, '#7fb8ff', '#ffffff', 0.3);
  ctx.restore();
}

function drawHead(ctx, R) {
  const { q, f, t } = R;
  const sh = R.look.x * 6;
  // side bun (behind)
  const bx = 46, by = 18;
  circle(ctx, bx, by, 17); ctx.fillStyle = volume(ctx, bx, by, 17, HAIRC, 0.35, 0.35); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) { ctx.beginPath(); ctx.arc(bx + 1, by, 10, 0.2, 4.5); ctx.arc(bx + 2, by - 1, 5, 4.5, 0.2, true); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(110,100,120,0.7)'; ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(bx + 6, by - 18); ctx.lineTo(bx + 18, by - 26); ctx.lineWidth = 2.5; ctx.strokeStyle = '#c99a2e'; ctx.stroke();
  // ears with pearl earrings
  for (const sd of [-1, 1]) {
    const ex = sd * 47 - sh * 0.3;
    shape(ctx, () => ellipse(ctx, ex, 4, 8.5, 12.5, sd * 0.15), volume(ctx, ex, 4, 12, SKIN, 0.15, 0.3), { lw: 2.8 });
    const sw = Math.sin(t * 2.4 + sd) * 1.5;
    circle(ctx, ex + sw * 0.3, 19 + Math.abs(sw) * 0.2, 4); ctx.fillStyle = volume(ctx, ex, 19, 4, '#f6f1ea', 0.5, 0.3); ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke();
  }
  const head = () => blob(ctx, HEAD_PTS, 0.55);
  shape(ctx, head, volume(ctx, -12, -12, 70, SKIN, 0.2, 0.3), { q, rim: rgba('#fff0d8', 0.8), rimW: 4, lw: 3.8 });
  inside(ctx, head, () => flush(ctx, -50, 10, f.flush));
  // wrinkles: crow's feet + smile lines
  if (q > 0) {
    ctx.lineWidth = 1.3; ctx.strokeStyle = rgba('#b06a5a', 0.55);
    for (const sd of [-1, 1]) {
      const x = sd * 35 + sh;
      ctx.beginPath(); ctx.moveTo(x, -6); ctx.lineTo(x + sd * 6, -9); ctx.moveTo(x + sd, -1); ctx.lineTo(x + sd * 7, -1); ctx.moveTo(x, 4); ctx.lineTo(x + sd * 6, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sd * 16 + sh, 20); ctx.quadraticCurveTo(sd * 22 + sh, 28, sd * 18 + sh, 38); ctx.stroke();
    }
  }
  face(ctx, R, FACE);
  // button nose
  const nx = sh * 0.9;
  circle(ctx, nx, 15, 7.5); ctx.fillStyle = volume(ctx, nx, 15, 7.5, '#f4b2a0', 0.3, 0.25); ctx.fill();
  ctx.beginPath(); ctx.arc(nx, 15, 7.5, 0.3, Math.PI - 0.3); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, nx - 2.5, 12, 2.4, 1.8); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  // round glasses
  const gy = FACE.eyeY + R.look.y * 2;
  for (const sd of [-1, 1]) {
    const gx = sd * 19 + sh;
    circle(ctx, gx, gy, 15.5); ctx.fillStyle = 'rgba(200,230,255,0.13)'; ctx.fill();
    ctx.lineWidth = 3.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#d7a537'; ctx.stroke();
    if (q > 0) { ctx.beginPath(); ctx.arc(gx, gy, 11.5, -2.5, -1.7); ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(gx + sd * 15.5, gy - 2); ctx.lineTo(sd * 46, gy - 6); ctx.lineWidth = 2.4; ctx.strokeStyle = '#b98b2a'; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(sh - 4, gy - 3); ctx.quadraticCurveTo(sh, gy - 8, sh + 4, gy - 3); ctx.lineWidth = 2.6; ctx.strokeStyle = '#b98b2a'; ctx.stroke();
  // set curls
  for (const sd of [-1, 1]) {
    curl(ctx, sd * 48, -26, 12, q);
    curl(ctx, sd * 50, -8, 11, q);
  }
  for (let i = -2; i <= 2; i++) curl(ctx, i * 17 + sh * 0.3, -36 + Math.abs(i) * 2, 12, q);
  drawHat(ctx, R);
}

function drawCan(ctx, R, x, y) {
  const { t, s, q } = R;
  const pour = s.mood === 'win' || s.mood === 'happy' || s.action === 'cheer' ? 1 : 0;
  const tilt = pour ? -0.55 + Math.sin(t * 4) * 0.08 : Math.sin(t * 1.6) * 0.05 + (R.lh[0] - R.ls[0]) * -0.002;
  ctx.save(); ctx.translate(x, y + 6); ctx.rotate(tilt);
  // spout (pointing outward = -x)
  ctx.beginPath(); ctx.moveTo(-18, 34); ctx.lineTo(-56, 6); ctx.lineTo(-52, 1); ctx.lineTo(-14, 24); ctx.closePath();
  ctx.fillStyle = shade(CAN, -0.1); ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.save(); ctx.translate(-56, 2); ctx.rotate(-0.65);
  ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(3, 0); ctx.lineTo(9, -10); ctx.lineTo(-9, -10); ctx.closePath();
  ctx.fillStyle = '#c9d6da'; ctx.fill(); ctx.stroke();
  ctx.restore();
  // handle arch
  ctx.beginPath(); ctx.moveTo(-12, 14); ctx.quadraticCurveTo(0, -12, 18, 14);
  ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = shade(CAN, 0.1); ctx.stroke();
  // body
  const body = () => { ctx.beginPath(); ctx.roundRect(-20, 12, 44, 40, 9); };
  const g = ctx.createLinearGradient(-20, 0, 24, 0);
  g.addColorStop(0, shade(CAN, 0.45)); g.addColorStop(0.35, CAN); g.addColorStop(1, shade(CAN, -0.45));
  shape(ctx, body, g, { lw: 3 });
  ellipse(ctx, 2, 13, 22, 4); ctx.fillStyle = shade(CAN, -0.2); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  if (q > 0) {
    flower(ctx, 4, 32, 7, 5, '#ffe36b', '#e8603c', 0.4);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(-15, 18, 4, 28);
  }
  ctx.restore();
  if (pour && q > 0) {
    // sprinkle drops from the rose
    const sx = x - 56 * Math.cos(tilt) + 2 * Math.sin(tilt), sy = y + 6 - 56 * Math.sin(tilt) + 2;
    for (let i = 0; i < 9; i++) {
      const ph = (t * 1.8 + i / 9) % 1;
      const dx = sx - 8 - ph * (20 + (i % 3) * 10), dy = sy + 10 + ph * ph * 90;
      ellipse(ctx, dx, dy, 2.2, 3.6); ctx.fillStyle = rgba('#7fd0ff', 1 - ph); ctx.fill();
    }
  }
}

function drawArm(ctx, R, sd) {
  const sh = sd < 0 ? R.ls : R.rs, el = sd < 0 ? R.le : R.re, w = sd < 0 ? R.lh : R.rh, ang = sd < 0 ? R.lang : R.rang;
  const type = sd < 0 ? G : R.rt;
  twoSeg(ctx, sh, el, w, { color: SKIN, w0: 28, w1: 22, w2: 18, q: R.q, rim: rgba('#fff0d8', 0.7), fold: false, light: 0.15, dark: 0.25 });
  // puff sleeve with lace cuff
  const ua = Math.atan2(el[1] - sh[1], el[0] - sh[0]);
  const px = sh[0] + Math.cos(ua) * 16, py = sh[1] + Math.sin(ua) * 16;
  const puff = () => ellipse(ctx, px, py, 26, 20, ua);
  shape(ctx, puff, volume(ctx, px, py, 26, DRESS, 0.3, 0.4), { lw: 3.2, q: R.q, rim: rgba('#f4e2ff', 0.6), rimW: 3 });
  if (R.q > 0) {
    ctx.save(); ctx.translate(px, py); ctx.rotate(ua);
    ctx.strokeStyle = rgba(shade(DRESS, -0.6), 0.55); ctx.lineWidth = 1.6;
    for (const k of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(-14, k * 0.8); ctx.quadraticCurveTo(0, k * 1.4, 14, k); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 20, 0, -0.9, 0.9); ctx.lineWidth = 4; ctx.strokeStyle = '#fbf6ff'; ctx.stroke();
    ctx.restore();
  }
  if (sd < 0) drawCan(ctx, R, w[0], w[1] + 12);
  hand(ctx, w[0], w[1], ang, type, sd, { skin: SKIN, q: R.q, size: 1.08 });
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const R = rig(s, CFG);
  R.lt = G;
  const { q, t } = R;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  floorShadow(ctx, R, 92);
  rootXform(ctx, R);
  legs(ctx, R, { color: STOCK, w: [30, 22, 19], ankle: 20, q: 0, pelvisDrop: 26, shoe: boot });
  ctx.save();
  upperXform(ctx, R);
  drawDress(ctx, R);
  drawApron(ctx, R);
  ctx.save(); headXform(ctx, R); drawHead(ctx, R); ctx.restore();
  drawArm(ctx, R, -1);
  drawArm(ctx, R, 1);
  const hx = R.headX, hy = R.headY;
  dizzy(ctx, hx, hy - 96, 70, 14, t, R.fx.dizzy);
  impact(ctx, hx + 64, hy - 10, 26, R.fx.impact);
  burst(ctx, R.rh[0] + 20, R.rh[1], 50, R.fx.burst, t, '#ffd6ea');
  if (q > 0) sparkles(ctx, 0, R.shY - 40, 130, 110, t, R.fx.sparkle, '#ffe0f0');
  ctx.restore();
  ctx.restore();
}

export default {
  id: 'rosa',
  name: { en: 'Granny Rosa', sv: 'Mormor Rosa' },
  title: { en: 'The Green-Thumbed Granny', sv: 'Mormor med gröna fingrar' },
  bio: {
    en: 'Granny Rosa has grown prize-winning roses for fifty summers and knows every worm in the garden by name. She plays tic-tac-toe in the flower beds with a watering can, and she has never lost a cup of tea over it.',
    sv: 'Mormor Rosa har odlat prisbelönta rosor i femtio somrar och kan namnet på varenda mask i trädgården. Hon spelar luffarschack i rabatterna med vattenkannan i handen – och har aldrig spillt en kopp te för det.',
  },
  lines: {
    greet: {
      en: ['Hello, dearie! Mind the tulips.', 'Come in, come in, the kettle is on!', "My, haven't you grown! Shall we play?", 'Wipe your feet and pick a square, sweetheart.', 'A lovely day for a little game!'],
      sv: ['Hej, lilla vän! Akta tulpanerna.', 'Kom in, kom in, kaffet är på!', 'Oj, vad du har växt! Ska vi spela?', 'Torka av fötterna och välj en ruta, hjärtat.', 'En härlig dag för ett litet parti!'],
    },
    taunt: {
      en: ['Ooh, that one bloomed nicely!', 'Granny still has a few tricks, dear.', "Weeded you right out, didn't I?", 'Patience, petal. Patience wins.', 'Another one for the garden show!'],
      sv: ['Oj, det där slog ut fint!', 'Mormor har fortfarande några trick, du.', 'Där rensade jag bort dig, va?', 'Tålamod, blomman. Tålamod vinner.', 'En till till trädgårdsutställningen!'],
    },
    worried: {
      en: ['Oh my stars!', 'Goodness, where are my glasses?', "Well, I never! You're quick!", 'Oh dear, oh dear, oh dear...', 'That caught me like a frost in May!'],
      sv: ['Du milde tid!', 'Kära nån, var är mina glasögon?', 'Ja, jag har aldrig! Du är snabb!', 'Oj då, oj då, oj då...', 'Det där kom som frost i maj!'],
    },
    lose: {
      en: ['Well done, dearie! Have a cookie.', 'You beat me fair and square, petal.', 'My roses are wilting... but I am proud of you!', 'Oh my, I need a little sit-down.', 'You have a real green thumb for this!'],
      sv: ['Bra gjort, lilla vän! Ta en kaka.', 'Du slog mig ärligt och rättvist, blomman.', 'Mina rosor vissnar... men jag är stolt över dig!', 'Oj, nu behöver jag sätta mig en stund.', 'Du har verkligen gröna fingrar för det här!'],
    },
    win: {
      en: ["Don't be glum, dearie, have some jam!", 'Granny wins! Now eat your vegetables.', "Practice makes perfect, sweetheart.", 'Better luck next harvest!', 'There, there. Come back for tea.'],
      sv: ['Var inte ledsen, lilla vän, ta lite sylt!', 'Mormor vinner! Ät nu upp grönsakerna.', 'Övning ger färdighet, hjärtat.', 'Bättre lycka nästa skörd!', 'Såja, såja. Kom tillbaka på fika.'],
    },
  },
  color: '#e0578a',
  boss: false,
  height: 400,
  width: 300,
  head: { x: 0, y: -305, r: 60 },
  draw,
};
