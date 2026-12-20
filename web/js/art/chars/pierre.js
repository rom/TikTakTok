// Pierre Crème - the café barista (scene: cafe).
// Original design: tilted navy beret, waxed curled moustache, Breton striped
// shirt, red polka-dot neckerchief, leather barista apron, towel over the
// shoulder and a latte cup with animated steam.
import {
  rig, makePoses, makeFaces, rootXform, upperXform, headXform, floorShadow, twoSeg, cuff, hand, limb, face, flush,
  dizzy, impact, burst, sparkles, legs, shape, inside, INK, shade, rgba, ellipse, circle, TAU,
} from './_kitA.js';
import { blob, curve, volume } from '../kit.js';

const SKIN = '#f3c6a2';
const SHIRT = '#f7f5ef';
const NAVY = '#243561';
const APRON = '#7b4a2b';
const BERET = '#273452';
const HAIR = '#5a3420';
const PANTS = '#34343f';
const SCARF = '#d93a3a';

const DIMS = { shX: 46, shY: -248, hipX: 19, hipY: -150, headY: -322, L1: 62, L2: 58, thigh: 70, shin: 68, footX: 25 };
const CFG = {
  dims: DIMS,
  poses: makePoses({
    idle: { lh: [-12, 54], lt: 'rest', rh: [-6, 84], rt: 'fist', tilt: 0.06 },
    think: { lh: [-30, 46], lt: 'rest', rh: [-38, -40], rt: 'point', tilt: -0.1 },
    happy: { lh: [36, 0], lt: 'rest' },
    sad: { lh: [-14, 72], lt: 'rest' },
    angry: { lh: [-26, 46], lt: 'rest' },
    taunt: { lh: [-12, 54], lt: 'rest' },
    surprised: { lh: [32, -24], lt: 'rest' },
    win: { lh: [50, -94], lt: 'rest', rh: [66, -70], rt: 'open' },
    lose: { lh: [12, 92], lt: 'rest', rh: [12, -98] },
  }),
  faces: makeFaces({
    idle: { lid: 0.38, mouth: 'smile', blush: 0.2 },
    think: { mouth: 'side', lid: 0.4 },
  }),
};

const HEAD_PTS = [[-46, -14], [-44, -44], [-26, -60], [0, -64], [26, -60], [44, -44], [46, -14], [43, 18], [30, 44], [0, 56], [-30, 44], [-43, 18]];
const FACE = {
  eyeX: 19, eyeY: -8, eyeR: 10, eyeRy: 12, browY: -28, browW: 22, browThick: 7, browColor: HAIR,
  mouthY: 40, mouthW: 24, skin: SKIN, irisColor: '#4f8a4a', cheekX: 30, cheekY: 18, cheekR: 12,
  sweatX: 44, sweatY: -34, veinX: 30, veinY: -42, blushColor: '#ff6a6a',
};

// ------------------------------------------------------------------ parts

function shoe(ctx, x, y, sd) {
  ctx.save(); ctx.translate(x, y);
  const b = () => {
    ctx.beginPath(); ctx.moveTo(-sd * 12, 0); ctx.quadraticCurveTo(-sd * 14, -14, -sd * 2, -15);
    ctx.quadraticCurveTo(sd * 12, -16, sd * 24, -8); ctx.quadraticCurveTo(sd * 30, -3, sd * 26, 0); ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, -16, 0, 0);
  g.addColorStop(0, '#a86a3c'); g.addColorStop(0.6, '#6e3f1f'); g.addColorStop(1, '#3a200e');
  shape(ctx, b, g, { lw: 3 });
  ctx.fillStyle = '#2a170a'; ctx.fillRect(-sd * 12 - (sd > 0 ? 0 : 38), -3, 38, 3);
  ctx.beginPath(); ctx.moveTo(sd * 2, -13); ctx.lineTo(sd * 10, -12); ctx.moveTo(sd * 3, -10); ctx.lineTo(sd * 11, -9);
  ctx.lineWidth = 1.4; ctx.strokeStyle = '#f0d8b0'; ctx.stroke();
  ellipse(ctx, sd * 16, -9, 5, 1.8, sd * 0.3); ctx.fillStyle = 'rgba(255,230,200,0.6)'; ctx.fill();
  ctx.restore();
}

function stripes(ctx, y0, y1, gap, w) {
  ctx.fillStyle = NAVY;
  for (let y = y0; y < y1; y += gap) ctx.fillRect(-120, y, 240, w);
}

function drawTorso(ctx, R) {
  const { shY, hipY, q, t } = R;
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-14, shY - 12);
    ctx.quadraticCurveTo(-34, shY - 8, -56, shY + 2);
    ctx.quadraticCurveTo(-60, shY + 50, -42, hipY - 20);
    ctx.lineTo(-44, hipY + 16); ctx.quadraticCurveTo(0, hipY + 24, 44, hipY + 16);
    ctx.lineTo(42, hipY - 20);
    ctx.quadraticCurveTo(60, shY + 50, 56, shY + 2);
    ctx.quadraticCurveTo(34, shY - 8, 14, shY - 12);
    ctx.closePath();
  };
  shape(ctx, body, SHIRT, { lw: 3.4 });
  inside(ctx, body, () => {
    stripes(ctx, shY + 2, hipY + 30, 13, 6);
    const sg = ctx.createLinearGradient(-60, 0, 60, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0.2)'); sg.addColorStop(0.5, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(20,20,60,0.35)');
    ctx.fillStyle = sg; ctx.fillRect(-60, shY - 20, 120, hipY - shY + 50);
  });
  // apron neck strap
  ctx.beginPath(); ctx.moveTo(-24, shY + 16); ctx.quadraticCurveTo(-18, shY - 14, 0, shY - 14); ctx.quadraticCurveTo(18, shY - 14, 24, shY + 16);
  ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 4.5; ctx.strokeStyle = '#4e2c16'; ctx.stroke();
  // apron
  const ap = () => {
    ctx.beginPath();
    ctx.moveTo(-28, shY + 14); ctx.lineTo(28, shY + 14);
    ctx.quadraticCurveTo(30, hipY - 30, 44, hipY - 14);
    ctx.lineTo(48, hipY + 66); ctx.quadraticCurveTo(0, hipY + 72, -48, hipY + 66);
    ctx.lineTo(-44, hipY - 14); ctx.quadraticCurveTo(-30, hipY - 30, -28, shY + 14);
    ctx.closePath();
  };
  const ag = ctx.createLinearGradient(-48, 0, 48, 0);
  ag.addColorStop(0, shade(APRON, 0.3)); ag.addColorStop(0.45, APRON); ag.addColorStop(1, shade(APRON, -0.4));
  shape(ctx, ap, ag, { lw: 3.4, q, rim: rgba('#ffcf9a', 0.45), rimW: 3 });
  if (q > 0) {
    inside(ctx, ap, () => {
      // leather grain + folds
      ctx.strokeStyle = rgba(shade(APRON, -0.6), 0.5); ctx.lineWidth = 2;
      for (const x of [-24, 18]) { curve(ctx, [[x, hipY + 10], [x + 4, hipY + 36], [x + 2, hipY + 68]]); ctx.stroke(); }
      const hg = ctx.createRadialGradient(-14, shY + 40, 0, -14, shY + 40, 40);
      hg.addColorStop(0, 'rgba(255,220,180,0.22)'); hg.addColorStop(1, 'rgba(255,220,180,0)');
      ctx.fillStyle = hg; ctx.fillRect(-60, shY, 100, 90);
    });
    ctx.setLineDash([4, 3]); ctx.lineWidth = 1.4; ctx.strokeStyle = '#e8b878';
    ctx.beginPath(); ctx.moveTo(-23, shY + 19); ctx.lineTo(23, shY + 19); ctx.moveTo(-42, hipY + 60); ctx.quadraticCurveTo(0, hipY + 66, 42, hipY + 60); ctx.stroke();
    ctx.setLineDash([]);
  }
  // waist strings
  ctx.beginPath(); ctx.moveTo(-44, hipY - 14); ctx.lineTo(-52, hipY - 12); ctx.moveTo(44, hipY - 14); ctx.lineTo(52, hipY - 12);
  ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = '#4e2c16'; ctx.stroke();
  // chest pocket with pen + thermometer
  const py = shY + 44;
  ctx.save(); ctx.translate(-12, py); ctx.rotate(-0.12);
  ctx.beginPath(); ctx.roundRect(-2.5, -20, 5, 22, 2); ctx.fillStyle = '#2b2b33'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = '#d4af37'; ctx.fillRect(-2.5, -20, 5, 3);
  ctx.restore();
  ctx.save(); ctx.translate(-2, py); ctx.rotate(0.1);
  ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -24); ctx.lineWidth = 2.2; ctx.strokeStyle = '#c0c4cc'; ctx.stroke();
  circle(ctx, 0, -26, 5); ctx.fillStyle = '#e9edf2'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(2.5, -28.5); ctx.strokeStyle = '#d33'; ctx.stroke();
  ctx.restore();
  const pocket = () => { ctx.beginPath(); ctx.roundRect(-22, py, 30, 24, 3); };
  shape(ctx, pocket, shade(APRON, -0.12), { lw: 2.4 });
  if (q > 0) {
    ctx.setLineDash([3, 3]); ctx.lineWidth = 1.2; ctx.strokeStyle = '#e8b878';
    ctx.beginPath(); ctx.roundRect(-19, py + 3, 24, 18, 2); ctx.stroke(); ctx.setLineDash([]);
  }
  for (const x of [-22, 8]) { circle(ctx, x + (x < 0 ? 2 : -2), py + 2, 2); ctx.fillStyle = '#d9a93a'; ctx.fill(); }
  // coffee bean logo
  ellipse(ctx, 6, hipY + 30, 9, 12, 0.4); ctx.fillStyle = '#5a3018'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = '#e8b878'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1, hipY + 21); ctx.quadraticCurveTo(10, hipY + 30, 11, hipY + 39); ctx.stroke();
  // neckerchief
  const fl = Math.sin(t * 2.6) * 2;
  const knot = () => {
    ctx.beginPath(); ctx.moveTo(-16, shY - 14); ctx.quadraticCurveTo(0, shY - 4, 16, shY - 14);
    ctx.lineTo(10, shY + 2); ctx.quadraticCurveTo(0, shY + 6, -10, shY + 2); ctx.closePath();
  };
  shape(ctx, knot, SCARF, { lw: 2.6 });
  for (const sd of [-1, 1]) {
    const tail = () => {
      ctx.beginPath(); ctx.moveTo(sd * 2, shY + 2);
      ctx.quadraticCurveTo(sd * 12 + fl, shY + 14, sd * 16 + fl, shY + 26); ctx.lineTo(sd * 6 + fl, shY + 24);
      ctx.quadraticCurveTo(sd * 3, shY + 12, -sd * 2, shY + 4); ctx.closePath();
    };
    shape(ctx, tail, shade(SCARF, -0.1), { lw: 2.4 });
  }
  ellipse(ctx, 0, shY + 1, 6, 5); ctx.fillStyle = shade(SCARF, -0.15); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ctx.beginPath();
    for (const [x, y] of [[-10, shY - 8], [9, shY - 7], [-1, shY - 2], [7, shY + 16], [-9, shY + 14]]) { ctx.moveTo(x + 1.5, y); ctx.arc(x, y, 1.5, 0, TAU); }
    ctx.fillStyle = '#fff'; ctx.fill();
  }
}

function drawTowel(ctx, R) {
  const { shY, q, t } = R;
  const sw = Math.sin(t * 1.7) * 1.5;
  const tw = () => {
    ctx.beginPath();
    ctx.moveTo(22, shY - 10); ctx.quadraticCurveTo(38, shY - 16, 50, shY - 8);
    ctx.quadraticCurveTo(48 + sw, shY + 30, 46 + sw, shY + 56);
    ctx.lineTo(28 + sw, shY + 58); ctx.quadraticCurveTo(30, shY + 24, 22, shY - 10); ctx.closePath();
  };
  const g = ctx.createLinearGradient(24, 0, 50, 0);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#eef0f4'); g.addColorStop(1, '#b8bfcc');
  shape(ctx, tw, g, { lw: 3 });
  inside(ctx, tw, () => {
    ctx.fillStyle = '#4b77c9';
    ctx.save(); ctx.translate(0, shY + 46); ctx.rotate(-0.03); ctx.fillRect(20, 0, 40, 4); ctx.fillRect(20, 7, 40, 2); ctx.restore();
    if (q > 0) { ctx.strokeStyle = 'rgba(120,130,150,0.5)'; ctx.lineWidth = 1.4; curve(ctx, [[36, shY - 4], [40, shY + 26], [38 + sw, shY + 52]]); ctx.stroke(); }
  });
  if (q > 0) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const x = 30 + sw + i * 3.2; ctx.moveTo(x, shY + 57); ctx.lineTo(x + 0.5, shY + 63); }
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#c8ccd6'; ctx.stroke();
  }
}

function drawMoustache(ctx, R, nx) {
  const { f, t } = R;
  const up = f.mouth === 'grin' || f.mouth === 'smirk' || f.eyes === 'happy' ? 1 : f.mouth === 'frown' || f.mouth === 'wail' ? -1 : 0;
  const tw = Math.sin(t * 3.1) * (R.s.mood === 'think' ? 2.5 : 0.8) + (f.mouth === 'o' ? 3 : 0);
  for (const sd of [-1, 1]) {
    const m = () => {
      ctx.beginPath();
      ctx.moveTo(nx, 26);
      ctx.bezierCurveTo(nx + sd * 10, 20, nx + sd * 24, 24, nx + sd * 30, 30 - up * 6 - tw * 0.4);
      // curl
      const cx = nx + sd * 34, cy = 22 - up * 10 - tw * 0.5 + (up < 0 ? 16 : 0);
      ctx.bezierCurveTo(nx + sd * 36, 34 - up * 8, cx + sd * 6, cy + 2, cx, cy - 2);
      ctx.bezierCurveTo(cx - sd * 4, cy - 4, cx - sd * 6, cy + 2, cx - sd * 2, cy + 4);
      ctx.bezierCurveTo(nx + sd * 26, 38 - up * 6, nx + sd * 12, 36, nx, 32);
      ctx.closePath();
    };
    const g = ctx.createLinearGradient(0, 20, 0, 38);
    g.addColorStop(0, shade(HAIR, 0.3)); g.addColorStop(1, shade(HAIR, -0.35));
    shape(ctx, m, g, { lw: 2.6 });
    if (R.q > 0) { ctx.beginPath(); ctx.moveTo(nx + sd * 6, 26); ctx.quadraticCurveTo(nx + sd * 16, 24, nx + sd * 24, 28 - up * 4); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,220,180,0.45)'; ctx.stroke(); }
  }
}

function drawBeret(ctx, R) {
  const { t, q, f } = R;
  const lift = (f.wide || 0) * 12;
  ctx.save(); ctx.translate(4, -52 - lift); ctx.rotate(0.16 + Math.sin(t * 1.3) * 0.02 - (f.wide || 0) * 0.15);
  const b = () => {
    ctx.beginPath(); ctx.moveTo(-50, 8);
    ctx.bezierCurveTo(-66, -14, -30, -36, 8, -34);
    ctx.bezierCurveTo(50, -32, 74, -10, 58, 6);
    ctx.quadraticCurveTo(4, 20, -50, 8); ctx.closePath();
  };
  shape(ctx, b, volume(ctx, -6, -18, 70, BERET, 0.25, 0.45), { lw: 3.6, q, rim: rgba('#9fb4ff', 0.5), rimW: 3 });
  if (q > 0) {
    inside(ctx, b, () => {
      ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1;
      ctx.beginPath(); for (let i = -60; i < 70; i += 4) { ctx.moveTo(i, -40); ctx.lineTo(i + 10, 20); } ctx.stroke();
    });
  }
  // band
  ctx.beginPath(); ctx.moveTo(-48, 6); ctx.quadraticCurveTo(4, 18, 56, 5);
  ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = shade(BERET, -0.35); ctx.stroke();
  // stalk
  ctx.beginPath(); ctx.moveTo(8, -33); ctx.quadraticCurveTo(10, -42, 16 + Math.sin(t * 2) * 1.5, -44);
  ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = BERET; ctx.stroke();
  ctx.restore();
}

function drawHead(ctx, R) {
  const { q, f } = R;
  const sh = R.look.x * 6;
  // hair tufts at the sides (behind)
  for (const sd of [-1, 1]) {
    const hr = () => blob(ctx, [[sd * 38, -46], [sd * 52, -36], [sd * 50, -14], [sd * 44, -6], [sd * 40, -24]], 0.6);
    shape(ctx, hr, HAIR, { lw: 3 });
  }
  for (const sd of [-1, 1]) {
    const ex = sd * 45 - sh * 0.3;
    shape(ctx, () => ellipse(ctx, ex, 0, 8.5, 13, sd * 0.15), volume(ctx, ex, 0, 12, SKIN, 0.15, 0.3), { lw: 2.8 });
    ctx.beginPath(); ctx.arc(ex + sd, 0, 5, -1.2, 1.2); ctx.lineWidth = 1.6; ctx.strokeStyle = rgba('#a0503c', 0.6); ctx.stroke();
  }
  const head = () => blob(ctx, HEAD_PTS, 0.55);
  shape(ctx, head, volume(ctx, -12, -14, 70, SKIN, 0.2, 0.3), { q, rim: rgba('#ffe2c0', 0.7), rimW: 4, lw: 3.8 });
  inside(ctx, head, () => {
    flush(ctx, -50, 10, f.flush);
    ctx.fillStyle = 'rgba(120,60,30,0.25)'; ctx.fillRect(-60, -64, 120, 14);
  });
  face(ctx, R, FACE);
  // long rosy nose
  const nx = sh * 1.1;
  const nose = () => {
    ctx.beginPath(); ctx.moveTo(nx - 3, -6);
    ctx.quadraticCurveTo(nx - 6, 8, nx - 10, 16);
    ctx.quadraticCurveTo(nx - 12, 26, nx, 25);
    ctx.quadraticCurveTo(nx + 12, 26, nx + 10, 16);
    ctx.quadraticCurveTo(nx + 6, 8, nx + 3, -6);
  };
  nose(); ctx.fillStyle = volume(ctx, nx - 3, 14, 16, '#f0957a', 0.35, 0.25); ctx.fill();
  ctx.beginPath(); ctx.moveTo(nx - 5, 4); ctx.quadraticCurveTo(nx - 6, 10, nx - 10, 16); ctx.quadraticCurveTo(nx - 12, 26, nx, 25); ctx.quadraticCurveTo(nx + 12, 26, nx + 10, 16);
  ctx.quadraticCurveTo(nx + 6, 8, nx + 3, -4);
  ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, nx - 3, 14, 3, 4); ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fill();
  drawMoustache(ctx, R, nx);
  // chin tuft
  ctx.beginPath(); ctx.moveTo(sh - 4, 50); ctx.lineTo(sh, 57); ctx.lineTo(sh + 4, 50); ctx.closePath();
  ctx.fillStyle = HAIR; ctx.fill();
  drawBeret(ctx, R);
}

function drawCup(ctx, R, x, y) {
  const { t, q, s } = R;
  const wob = s.action === 'hit' ? Math.sin(t * 40) * 0.2 : Math.sin(t * 1.7) * 0.03;
  ctx.save(); ctx.translate(x, y - 8); ctx.rotate(wob);
  // saucer
  ellipse(ctx, 0, 0, 24, 6); ctx.fillStyle = '#f4f2ee'; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, 0, -1, 14, 3); ctx.fillStyle = '#dcd8d0'; ctx.fill();
  // cup
  const cup = () => { ctx.beginPath(); ctx.moveTo(-15, -26); ctx.lineTo(15, -26); ctx.quadraticCurveTo(15, -2, 0, -2); ctx.quadraticCurveTo(-15, -2, -15, -26); ctx.closePath(); };
  // handle
  ctx.beginPath(); ctx.arc(16, -17, 6.5, -1.4, 1.4); ctx.lineWidth = 6.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#f4f2ee'; ctx.stroke();
  const cg = ctx.createLinearGradient(-15, 0, 15, 0);
  cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.5, '#f2efe8'); cg.addColorStop(1, '#b9b2a6');
  shape(ctx, cup, cg, { lw: 2.6 });
  ctx.beginPath(); ctx.moveTo(-14, -17); ctx.lineTo(14, -17); ctx.lineWidth = 3; ctx.strokeStyle = SCARF; ctx.stroke();
  ellipse(ctx, 0, -26, 15, 4.2); ctx.fillStyle = '#8a5530'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    // latte heart
    ctx.beginPath(); ctx.moveTo(0, -23.5); ctx.bezierCurveTo(-8, -26, -5, -29.5, 0, -27.5); ctx.bezierCurveTo(5, -29.5, 8, -26, 0, -23.5);
    ctx.fillStyle = '#f6e6cf'; ctx.fill();
  }
  ctx.restore();
  // steam wisps
  if (q > 0) {
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.6 + i / 3) % 1;
      const bx = x - 7 + i * 7, by = y - 40 - ph * 30;
      ctx.beginPath();
      for (let k = 0; k <= 8; k++) {
        const u = k / 8, yy = by - u * 34, xx = bx + Math.sin(u * 5 + t * 3 + i * 2) * (3 + u * 4);
        k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
      }
      ctx.lineWidth = 4.5 - ph * 2; ctx.strokeStyle = `rgba(255,255,255,${0.55 * Math.sin(ph * Math.PI)})`; ctx.stroke();
    }
    ctx.restore();
  }
}

function drawArm(ctx, R, sd) {
  const sh = sd < 0 ? R.ls : R.rs, el = sd < 0 ? R.le : R.re, w = sd < 0 ? R.lh : R.rh, ang = sd < 0 ? R.lang : R.rang;
  const type = sd < 0 ? 'rest' : R.rt;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  // rolled-up striped sleeve to the elbow, bare forearm
  twoSeg(ctx, sh, el, w, { color: SKIN, w0: 30, w1: 22, w2: 18, q: R.q, rim: rgba('#ffe2c0', 0.7), fold: false, light: 0.15, dark: 0.25 });
  const ua = Math.atan2(el[1] - sh[1], el[0] - sh[0]);
  const ex = el[0] + Math.cos(ua) * 4, ey = el[1] + Math.sin(ua) * 4;
  const sleeve = () => limb(ctx, sh[0], sh[1], ex, ey, 34, 29, 0);
  shape(ctx, sleeve, SHIRT, { lw: 3.2 });
  inside(ctx, sleeve, () => {
    ctx.save(); ctx.translate(sh[0], sh[1]); ctx.rotate(ua);
    ctx.fillStyle = NAVY; for (let k = 4; k < 60; k += 11) ctx.fillRect(k, -20, 5, 40);
    const g = ctx.createLinearGradient(0, -18, 0, 18);
    g.addColorStop(0, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(10,10,40,0.35)');
    ctx.fillStyle = g; ctx.fillRect(-20, -20, 90, 40);
    ctx.restore();
  });
  // rolled cuff
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(ua);
  ctx.beginPath(); ctx.roundRect(-6, -15, 11, 30, 4); ctx.fillStyle = SHIRT; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  if (sd < 0) {
    hand(ctx, w[0] + ca, w[1] + sa, ang, 'rest', sd, { skin: SKIN, q: R.q });
    drawCup(ctx, R, w[0] + ca * 6, w[1] + sa * 6);
  } else {
    hand(ctx, w[0] + ca, w[1] + sa, ang, type, sd, { skin: SKIN, q: R.q });
  }
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const R = rig(s, CFG);
  const { q, t } = R;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  floorShadow(ctx, R, 82);
  rootXform(ctx, R);
  legs(ctx, R, { color: PANTS, w: [30, 24, 21], ankle: 13, q, pelvisDrop: 28, shoe });
  ctx.save();
  upperXform(ctx, R);
  const nk = () => { ctx.beginPath(); ctx.roundRect(-13, R.headY + 30, 26, R.shY - R.headY - 26, 8); };
  shape(ctx, nk, shade(SKIN, -0.12), { lw: 3 });
  drawTorso(ctx, R);
  ctx.save(); headXform(ctx, R); drawHead(ctx, R); ctx.restore();
  drawTowel(ctx, R);
  drawArm(ctx, R, 1);
  drawArm(ctx, R, -1);
  const hx = R.headX, hy = R.headY;
  dizzy(ctx, hx, hy - 100, 62, 14, t, R.fx.dizzy);
  impact(ctx, hx + 62, hy - 16, 26, R.fx.impact);
  burst(ctx, R.rh[0] + 20, R.rh[1], 50, R.fx.burst, t, '#ffe6c4');
  if (q > 0) sparkles(ctx, 0, R.shY - 40, 130, 110, t, R.fx.sparkle, '#fff0d0');
  ctx.restore();
  ctx.restore();
}

export default {
  id: 'pierre',
  name: { en: 'Pierre Crème', sv: 'Pierre Crème' },
  title: { en: 'The Café Barista', sv: 'Kaféets barista' },
  bio: {
    en: 'Pierre Crème pulls the silkiest espresso in town and draws a latte heart in every cup. He believes a good game, like good coffee, should never be rushed.',
    sv: 'Pierre Crème drar stadens silkeslenaste espresso och ritar ett lattehjärta i varje kopp. Han anser att ett bra parti, precis som bra kaffe, aldrig ska stressas.',
  },
  lines: {
    greet: {
      en: ['Bonjour! One tic-tac-toe, extra foam?', 'Welcome to Café Crème, mon ami!', 'Ah, a guest! Sit, sit, the board is freshly brewed.', 'Pierre will brew you a game, très bien?', 'Ooh la la, a challenger!'],
      sv: ['Bonjour! Ett luffarschack, extra skum?', 'Välkommen till Café Crème, mon ami!', 'Ah, en gäst! Sitt, sitt, brädet är nybryggt.', 'Pierre brygger ett parti åt dig, très bien?', 'Ooh la la, en utmanare!'],
    },
    taunt: {
      en: ['Voilà! Perfectly brewed.', 'A little sugar, a little genius.', 'That move had... how you say... crema!', 'Magnifique, if I say so myself.', 'Smell that? Victory, freshly ground.'],
      sv: ['Voilà! Perfekt bryggt.', 'Lite socker, lite geni.', 'Det draget hade... hur säger man... crema!', 'Magnifique, om jag får säga det själv.', 'Känner du doften? Seger, nymalen.'],
    },
    worried: {
      en: ['Sacré bleu! My moustache!', 'Non, non, non! That was not on the menu!', 'Mon dieu, you are strong like espresso!', 'Wait, wait, I need a refill...', 'Ooh, that steamed my milk!'],
      sv: ['Sacré bleu! Min mustasch!', 'Non, non, non! Det stod inte på menyn!', 'Mon dieu, du är stark som espresso!', 'Vänta, vänta, jag behöver en påtår...', 'Oj, där skummade du min mjölk!'],
    },
    lose: {
      en: ["C'est la vie... you win, mon ami.", 'My coffee has gone cold. Bravo!', 'You are the crème de la crème!', 'I surrender, with extra whipped cream.', 'Formidable! The next cup is on me.'],
      sv: ["C'est la vie... du vinner, mon ami.", 'Mitt kaffe har kallnat. Bravo!', 'Du är själva crème de la crème!', 'Jag ger mig, med extra vispgrädde.', 'Formidable! Nästa kopp bjuder jag på.'],
    },
    win: {
      en: ['Voilà! The house always wins.', 'Another croissant for the champion!', 'Do not be bitter like a dark roast.', 'Come back tomorrow, I open at seven!', 'Au revoir, and merci for playing!'],
      sv: ['Voilà! Huset vinner alltid.', 'En croissant till åt mästaren!', 'Bli inte besk som en mörkrost.', 'Kom tillbaka i morgon, jag öppnar klockan sju!', 'Au revoir, och merci för spelet!'],
    },
  },
  color: '#b8692f',
  boss: false,
  height: 405,
  width: 280,
  head: { x: 0, y: -325, r: 62 },
  draw,
};
