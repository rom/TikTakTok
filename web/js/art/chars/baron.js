// Baron von Kreuz — boss of level 30 (station at night).
// A theatrical gentleman-villain whose silhouette is built from X shapes:
// tall top hat, crossed sabres, billowing high-collared cape, X waistcoat,
// monocle with glint and a magnificently curled moustache.
import {
  TAU, clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeOutBack, bump, rng, mix, shade, rgba,
  contactShadow, glow, eye, mouth, limb,
} from '../kit.js';
import {
  L, blendPose, actT, win, hitFx, ink, pathX, impactFlash, puff, twinkle, flicker,
} from './_kitBoss.js';

const C = {
  ink: '#140c1c', coat: '#2a2038', coatL: '#4a3a66', coatD: '#120c1a', lining: '#b5122f', liningD: '#5e0718',
  liningL: '#ff4a64', skin: '#e9def2', skinD: '#a995c2', hair: '#1a1222', vest: '#4b1d6b', vestX: '#f0c04a',
  gold: '#f2c14e', goldD: '#8d6414', silver: '#dfe6f2', silverD: '#7d879c', glove: '#f7f4fb', gloveD: '#c3b8d6',
  trouser: '#2f2b3a', boot: '#17111f', iris: '#e0283f', rim: '#9cc3ff', mist: '#6b4a9a', bat: '#2b1838',
};

const POSES = {
  idle: { lean: 0, crouch: 0, shL: 0.75, elL: 2.0, shR: 0.35, elR: 2.3, hTilt: 0.03, hDY: 0, brL: 0.2, brR: 0.35,
    btilt: 0.15, lid: 0.3, squint: 0, mouth: 'smirk', open: 0, stache: 1, hatTilt: -0.12, hatHop: 0, billow: 1,
    glint: 0, eyeGlow: 0, lookY: 0, bounce: 0, monoDrop: 0, flare: 0 },
  think: { shR: -0.3, elR: 2.55, shL: 0.15, elL: 1.75, hTilt: 0.12, brL: 0.8, brR: -0.1, btilt: 0.1, lid: 0.4,
    mouth: 'flat', lookY: -0.7, hatTilt: -0.05, stache: 0.8 },
  happy: { shL: 1.25, elL: 0.45, shR: 1.25, elR: 0.45, brL: 0.7, brR: 0.7, btilt: -0.1, lid: 0.05, squint: 0.4,
    mouth: 'grin', open: 0.45, stache: 1.25, hatTilt: -0.18, billow: 1.5, bounce: 1, flare: 0.3 },
  sad: { crouch: 16, hTilt: -0.12, hDY: 14, shL: 0.08, elL: 0.15, shR: 0.08, elR: 0.15, brL: 0.4, brR: 0.4,
    btilt: -0.45, lid: 0.5, mouth: 'frown', stache: 0.1, hatTilt: 0.12, billow: 0.4, lookY: 0.6 },
  angry: { lean: 0.06, crouch: 8, shL: 0.85, elL: 2.45, shR: 0.85, elR: 2.45, brL: -0.6, brR: -0.6, btilt: 0.55,
    lid: 0.2, mouth: 'teeth', stache: 0.9, hatTilt: -0.05, billow: 2.2, eyeGlow: 1, flare: 1 },
  taunt: { lean: -0.05, shR: -0.15, elR: 2.85, shL: 0.75, elL: 2.0, hTilt: -0.1, brL: -0.2, brR: 0.95, btilt: 0.3,
    lid: 0.42, mouth: 'smirk', stache: 1.3, hatTilt: -0.25, glint: 1, billow: 1.2 },
  surprised: { crouch: -8, shL: 1.75, elL: 1.1, shR: 1.75, elR: 1.1, brL: 1, brR: 1, btilt: -0.1, lid: 0,
    mouth: 'o', open: 0.6, stache: 1.1, hatHop: 34, hatTilt: 0.05, monoDrop: 1, billow: 1.6, flare: 0.6 },
  win: { crouch: -6, shR: 2.85, elR: 0.35, shL: 0.75, elL: 2.0, hTilt: -0.08, brL: 0.75, brR: 0.75, btilt: -0.1,
    lid: 0, squint: 0.55, mouth: 'grin', open: 0.8, stache: 1.4, hatTilt: -0.3, billow: 2.4, bounce: 1.2, glint: 1, flare: 0.8 },
  lose: { crouch: 30, lean: 0.04, hTilt: 0.2, hDY: 24, shL: 0.02, elL: 0.1, shR: 0.02, elR: 0.1, brL: 0.4, brR: 0.4,
    btilt: -0.5, lid: 0.55, mouth: 'wail', open: 0.4, stache: 0, hatTilt: 0.42, billow: 0.3, lookY: 0.7, monoDrop: 1 },
};

// ------------------------------------------------------------------ small parts
function bat(ctx, x, y, s, flap, rot = 0, a = 1) {
  if (a <= 0.02) return;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.globalAlpha *= a;
  const f = Math.sin(flap);
  // four-pointed X-shaped wings
  ctx.beginPath();
  for (const side of [-1, 1]) {
    const up = -10 - f * 12;
    ctx.moveTo(0, -2);
    ctx.quadraticCurveTo(side * 12, up - 6, side * 26, up - 4);
    ctx.lineTo(side * 20, up + 6); ctx.lineTo(side * 24, up + 12);
    ctx.lineTo(side * 15, 4); ctx.lineTo(side * 24, 16 + f * 4); ctx.lineTo(side * 11, 12);
    ctx.quadraticCurveTo(side * 4, 8, 0, 6);
  }
  ctx.fillStyle = C.bat; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#7d4bb0'; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 2, 6, 8, 0, 0, TAU); ctx.fillStyle = '#3a2250'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(-3, -11); ctx.lineTo(-1, -5); ctx.moveTo(5, -5); ctx.lineTo(3, -11); ctx.lineTo(1, -5);
  ctx.fillStyle = '#3a2250'; ctx.fill();
  ctx.fillStyle = '#ff5c7a'; ctx.fillRect(-3.5, -1, 2.5, 2.5); ctx.fillRect(1, -1, 2.5, 2.5);
  ctx.restore();
}

function card(ctx, x, y, s, rot, flip, a = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s * Math.max(0.08, Math.abs(Math.cos(flip))), s);
  ctx.globalAlpha *= a;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-14, -20, 28, 40, 4) : ctx.rect(-14, -20, 28, 40);
  ctx.fillStyle = Math.cos(flip) > 0 ? '#fffaf2' : C.lining; ctx.fill(); ink(ctx, C.ink, 2);
  if (Math.cos(flip) > 0) {
    ctx.beginPath(); pathX(ctx, 0, 0, 8); ink(ctx, C.lining, 4);
    ctx.fillStyle = C.lining; ctx.fillRect(-11, -17, 4, 4); ctx.fillRect(7, 13, 4, 4);
  } else { ctx.beginPath(); pathX(ctx, 0, 0, 10); ink(ctx, C.gold, 2); }
  ctx.restore();
}

function sabre(ctx, x, y, ang, len, q) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  // blade (pointing +y from the hilt), slightly curved
  ctx.beginPath();
  ctx.moveTo(-5, 0); ctx.quadraticCurveTo(-9, len * 0.5, 2, len); ctx.quadraticCurveTo(6, len * 0.5, 6, 0); ctx.closePath();
  const g = ctx.createLinearGradient(-6, 0, 6, 0);
  g.addColorStop(0, C.silverD); g.addColorStop(0.45, '#ffffff'); g.addColorStop(1, C.silverD);
  ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 2.5);
  // guard (basket) and grip
  ctx.beginPath(); ctx.ellipse(0, -2, 15, 6, 0, 0, TAU); ctx.fillStyle = C.gold; ctx.fill(); ink(ctx, C.ink, 2.5);
  ctx.beginPath(); ctx.moveTo(-14, -2); ctx.quadraticCurveTo(-18, -30, 0, -40); ink(ctx, C.ink, 5); ink(ctx, C.gold, 2.5);
  ctx.beginPath(); ctx.rect(-4.5, -36, 9, 34); ctx.fillStyle = C.liningD; ctx.fill(); ink(ctx, C.ink, 2);
  if (q > 0) { ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(-4, -32 + i * 8); ctx.lineTo(4, -28 + i * 8); } ink(ctx, rgba(C.gold, 0.8), 1.5); }
  ctx.beginPath(); ctx.arc(0, -40, 6, 0, TAU); ctx.fillStyle = C.gold; ctx.fill(); ink(ctx, C.ink, 2);
  ctx.restore();
}

function glove(ctx, x, y, ang, side, fist, q) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); if (side < 0) ctx.scale(-1, 1);
  // cuff ruffle
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) { const xx = -14 + i * 4.7; ctx.lineTo(xx, -6 + (i % 2) * 5); }
  ctx.lineTo(14, 4); ctx.lineTo(-14, 4); ctx.closePath();
  ctx.fillStyle = '#ffffff'; ctx.fill(); ink(ctx, C.ink, 2);
  // palm + fingers (pointing +y)
  const g = ctx.createLinearGradient(-12, 0, 12, 0);
  g.addColorStop(0, C.glove); g.addColorStop(1, C.gloveD);
  ctx.beginPath();
  if (fist) {
    ctx.ellipse(0, 16, 14, 14, 0, 0, TAU);
  } else {
    ctx.moveTo(-11, 4); ctx.lineTo(-12, 20);
    for (let i = 0; i < 4; i++) { const fx = -9 + i * 6; ctx.lineTo(fx - 2.6, 32 + (i === 1 || i === 2 ? 4 : 0)); ctx.arc(fx, 32 + (i === 1 || i === 2 ? 4 : 0), 2.8, Math.PI, 0, true); }
    ctx.lineTo(12, 18); ctx.lineTo(11, 4); ctx.closePath();
  }
  ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 2.4);
  // thumb
  ctx.beginPath(); ctx.ellipse(12, 12, 5, 9, -0.6, 0, TAU); ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 2.2);
  if (q > 0 && !fist) { ctx.beginPath(); ctx.moveTo(-3, 22); ctx.lineTo(-3, 30); ctx.moveTo(3, 22); ctx.lineTo(3, 32); ink(ctx, rgba(C.gloveD, 0.9), 1.4); }
  if (fist && q > 0) { ctx.beginPath(); ctx.moveTo(-8, 22); ctx.lineTo(8, 22); ctx.moveTo(-9, 15); ctx.lineTo(7, 15); ink(ctx, rgba(C.gloveD, 0.9), 1.6); }
  ctx.restore();
}

// ------------------------------------------------------------------ draw
function draw(ctx, s) {
  const q = s.quality, t = s.t;
  const P = blendPose(s, POSES);
  const hit = hitFx(s);
  const tPlace = actT(s, 'place'), tAtk = actT(s, 'attack'), tCheer = actT(s, 'cheer');
  const tEnter = actT(s, 'enter'), tDef = actT(s, 'defeat');
  let jump = 0, sweep = 0, hatToss = 0, point = 0;
  if (tPlace >= 0) {
    point = bump(tPlace);
    P.shR = lerp(P.shR, 1.45, point); P.elR = lerp(P.elR, 0.2, point); P.mouth = point > 0.3 ? 'smirk' : P.mouth;
    P.brR = lerp(P.brR, 0.9, point);
  }
  if (hit.k > 0) { P.monoDrop = Math.max(P.monoDrop, hit.k); P.hatHop += hit.k * 24; P.mouth = 'o'; P.brL = P.brR = 1; }
  if (tAtk >= 0) {
    const wind = easeInOut(win(tAtk, 0, 0.3)), sw = easeOut(win(tAtk, 0.3, 0.55)), rec = smooth(win(tAtk, 0.75, 1));
    const a = wind * (1 - rec);
    sweep = sw * (1 - rec);
    P.shL = lerp(P.shL, lerp(2.4, 1.3, sw), a); P.elL = lerp(P.elL, 0.3, a);
    P.shR = lerp(P.shR, 0.9, a); P.elR = lerp(P.elR, 2.6, a);
    P.lean = lerp(P.lean, lerp(-0.1, 0.12, sw), a);
    P.mouth = a > 0.3 ? 'grin' : P.mouth; P.open = lerp(P.open, 0.9, a); P.brL = lerp(P.brL, -0.6, a); P.brR = lerp(P.brR, -0.6, a);
    P.btilt = lerp(P.btilt, 0.55, a); P.eyeGlow = lerp(P.eyeGlow, 1, a); P.billow = lerp(P.billow, 2.5, a); P.flare = lerp(P.flare, 1, a);
  }
  if (tCheer >= 0) {
    const k = bump(tCheer);
    jump = Math.sin(win(tCheer, 0.1, 0.8) * Math.PI) * 55;
    hatToss = Math.sin(win(tCheer, 0.05, 0.95) * Math.PI) * 140;
    P.shL = lerp(P.shL, 2.7, k); P.elL = lerp(P.elL, 0.4, k); P.shR = lerp(P.shR, 2.7, k); P.elR = lerp(P.elR, 0.4, k);
    P.mouth = 'grin'; P.open = lerp(P.open, 0.85, k); P.squint = lerp(P.squint, 0.5, k); P.billow = lerp(P.billow, 2.4, k);
  }
  const enterA = tEnter >= 0 ? smooth(win(tEnter, 0.25, 0.7)) : 1;
  const defK = tDef >= 0 ? easeInOut(win(tDef, 0.25, 0.85)) : 0;
  if (tDef >= 0) {
    const sw = smooth(win(tDef, 0, 0.25));
    P.lean = lerp(P.lean, -0.2, sw); P.shL = lerp(P.shL, 1.6, sw); P.elL = lerp(P.elL, 2.6, sw);
    P.mouth = 'wail'; P.open = 0.5; P.btilt = -0.5; P.brL = P.brR = 0.6; P.lid = 0.5; P.stache = 0; P.monoDrop = 1;
    P.billow = 1.4;
  }
  const dmg = 1 - s.hp;
  if (s.hp < 0.3) P.stache = Math.min(P.stache, 0.55);

  const bob = Math.sin(t * 1.5) * 3 + P.bounce * Math.abs(Math.sin(t * 5.5)) * 9;
  const hipX = hit.dx, hipY = -262 + P.crouch - jump - bob + hit.dy;
  const lean = P.lean + hit.rot + Math.sin(t * 0.8) * 0.015;
  const cl = Math.cos(lean), sl = Math.sin(lean);
  const RT = (x, y) => [hipX + x * cl - y * sl, hipY + x * sl + y * cl];
  const breathUp = s.breath * 2.5;

  ctx.save();
  // ---- floor: shadow + purple mist
  contactShadow(ctx, 0, 0, 200 - jump, 32, 0.45);
  if (q > 0) for (let i = 0; i < 5; i++) {
    const R = rng(10 + i), x = Math.sin(t * 0.4 + i * 1.7) * 160, r = 50 + R() * 40;
    puff(ctx, x, -10 - R() * 10, r, C.mist, 0.22);
  }
  if (tEnter >= 0) smokeBurst(ctx, t, tEnter, q, true);

  ctx.save();
  if (enterA < 1) {
    ctx.globalAlpha *= enterA;
    const sc = lerp(0.7, 1, easeOutBack(win(tEnter, 0.2, 0.8)));
    ctx.scale(sc, sc);
  }
  if (defK > 0) { ctx.scale(1 + defK * 0.15, 1 - defK * 0.82); ctx.globalAlpha *= 1 - win(tDef, 0.7, 0.95); }

  // ---- cape (lining side seen behind the body)
  const shY = -176 - breathUp;
  const SL = RT(-64, shY), SR = RT(64, shY);
  drawCape(ctx, s, P, SL, SR, sweep, dmg, q);
  // ---- crossed sabres on the back (X)
  sabre(ctx, SL[0] - 14, SL[1] - 62, -0.58 + lean, 340, q);
  sabre(ctx, SR[0] + 14, SR[1] - 62, 0.58 + lean, 340, q);

  // ---- coat tails behind the legs
  for (const side of [-1, 1]) {
    const a = RT(side * 22, 0), sw = Math.sin(t * 2 + side) * 6 * P.billow;
    ctx.beginPath();
    ctx.moveTo(a[0] - side * 4, a[1] - 10);
    ctx.quadraticCurveTo(a[0] + side * 30, a[1] + 80, a[0] + side * 26 + sw, a[1] + 150);
    ctx.lineTo(a[0] + side * 4 + sw * 0.6, a[1] + 140);
    ctx.quadraticCurveTo(a[0] + side * 2, a[1] + 60, a[0] + side * 20, a[1] - 10);
    ctx.closePath();
    ctx.fillStyle = C.coatD; ctx.fill(); ink(ctx, C.ink, 3);
  }

  // ---- legs (striped trousers) and boots
  for (const side of [-1, 1]) {
    const H = RT(side * 22, 4);
    const F = [side * 34 + hit.dx * 0.3, -18];
    const K = [(H[0] + F[0]) / 2 + side * (P.crouch * 0.6 + 4), (H[1] + F[1]) / 2];
    const g = ctx.createLinearGradient(H[0] - 20, 0, H[0] + 20, 0);
    g.addColorStop(0, shade(C.trouser, 0.15)); g.addColorStop(1, shade(C.trouser, -0.35));
    ctx.beginPath(); ctx.moveTo(H[0], H[1]); ctx.quadraticCurveTo(K[0] * 2 - (H[0] + F[0]) / 2, K[1] * 2 - (H[1] + F[1]) / 2, F[0], F[1]);
    ctx.lineCap = 'round'; ctx.lineWidth = 38; ctx.strokeStyle = C.ink; ctx.stroke();
    ctx.lineWidth = 32; ctx.strokeStyle = g; ctx.stroke();
    if (q > 0) {
      ctx.beginPath();
      for (let i = -1; i <= 1; i++) { ctx.moveTo(H[0] + i * 8, H[1] + 6); ctx.lineTo(K[0] + i * 7, K[1]); ctx.lineTo(F[0] + i * 6, F[1] - 10); }
      ink(ctx, 'rgba(200,190,230,0.22)', 1.5);
    }
    // pointed boot with X buckle
    ctx.beginPath();
    ctx.moveTo(F[0] - 16, -30); ctx.lineTo(F[0] + 14, -30);
    ctx.quadraticCurveTo(F[0] + 20, -10, F[0] + side * 52, -6); ctx.quadraticCurveTo(F[0] + side * 60, -10, F[0] + side * 58, -2);
    ctx.lineTo(F[0] - side * 20, 0); ctx.quadraticCurveTo(F[0] - side * 22, -16, F[0] - 16, -30);
    const bg = ctx.createLinearGradient(0, -30, 0, 0); bg.addColorStop(0, '#3c3050'); bg.addColorStop(1, C.boot);
    ctx.fillStyle = bg; ctx.fill(); ink(ctx, C.ink, 3);
    ctx.beginPath(); ctx.ellipse(F[0] + side * 22, -16, 9, 4, side * 0.2, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
    ctx.beginPath(); pathX(ctx, F[0] + side * 4, -18, 5); ink(ctx, C.ink, 4.5); ink(ctx, C.silver, 2.2);
  }

  // ---- torso: tailcoat, waistcoat, cravat
  ctx.save();
  ctx.translate(hipX, hipY); ctx.rotate(lean);
  drawTorso(ctx, s, P, breathUp, q, dmg);
  ctx.restore();

  // ---- head
  const neck = RT(0, -184 - breathUp);
  const hx = neck[0], hy = neck[1] - 56 + P.hDY;
  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(P.hTilt + lean * 0.5);
  drawHead(ctx, s, P, q, dmg, hatToss);
  ctx.restore();

  // ---- arms (sleeves + gloves) in front
  for (const side of [-1, 1]) {
    const sh = side < 0 ? P.shL : P.shR, el = side < 0 ? P.elL : P.elR;
    const th = sh + Math.sin(t * 1.2 + side) * 0.03 - side * lean;
    const S = side < 0 ? SL : SR;
    const U = [side * Math.sin(th), Math.cos(th)];
    const E = [S[0] + U[0] * 96, S[1] + U[1] * 96];
    const tf = th - el;
    const Fv = [side * Math.sin(tf), Math.cos(tf)];
    const W = [E[0] + Fv[0] * 86, E[1] + Fv[1] * 86];
    const g = ctx.createLinearGradient(S[0] - 20, S[1], S[0] + 20, S[1] + 60);
    g.addColorStop(0, C.coatL); g.addColorStop(1, C.coatD);
    ctx.beginPath(); ctx.moveTo(S[0], S[1]); ctx.lineTo(E[0], E[1]); ctx.lineTo(W[0], W[1]);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 34; ctx.strokeStyle = C.ink; ctx.stroke();
    ctx.lineWidth = 28; ctx.strokeStyle = g; ctx.stroke();
    if (q > 0) { ctx.beginPath(); ctx.moveTo(E[0] - Fv[1] * 6, E[1] + Fv[0] * 6); ctx.lineTo(E[0] + Fv[0] * 14 - Fv[1] * 4, E[1] + Fv[1] * 14 + Fv[0] * 4); ink(ctx, rgba(C.coatD, 0.9), 2); }
    // crimson cuff
    ctx.beginPath(); ctx.moveTo(W[0] - Fv[1] * 14 - Fv[0] * 10, W[1] + Fv[0] * 14 - Fv[1] * 10); ctx.lineTo(W[0] + Fv[1] * 14 - Fv[0] * 10, W[1] - Fv[0] * 14 - Fv[1] * 10);
    ink(ctx, C.ink, 9); ink(ctx, C.lining, 5);
    // epaulette
    ctx.save(); ctx.translate(S[0], S[1] - 4); ctx.rotate(side * 0.2 + lean);
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 11, 0, 0, TAU); ctx.fillStyle = C.gold; ctx.fill(); ink(ctx, C.ink, 2.5);
    ctx.beginPath(); for (let i = -4; i <= 4; i++) { ctx.moveTo(i * 5, 6); ctx.lineTo(i * 5.4 + Math.sin(t * 3 + i) * 1.5, 18); } ink(ctx, C.goldD, 2.2);
    ctx.restore();
    const fist = (side < 0 && P.elL > 1.9 && P.shL > 0.6) || P.mouth === 'teeth';
    glove(ctx, W[0], W[1], Math.atan2(Fv[1], Fv[0]) - Math.PI / 2, side, fist, q);
    if (side > 0 && point > 0.3) {
      const tip = [W[0] + Fv[0] * 44, W[1] + Fv[1] * 44];
      glow(ctx, tip[0], tip[1], 50, C.lining, 0.7 * point);
      ctx.beginPath(); pathX(ctx, tip[0], tip[1], 12 * point); ink(ctx, C.liningL, 4);
    }
  }

  // ---- little bat companion circling the hat
  if (q > 0 && defK <= 0) {
    const a = t * 1.3;
    const bx = hx + Math.cos(a) * 120, by = hy - 140 + Math.sin(a * 2) * 26;
    bat(ctx, bx, by, 1.3, t * 16, Math.cos(a) * 0.3);
  }
  ctx.restore();

  // ---- defeat heap
  if (tDef >= 0) drawHeap(ctx, s, tDef, q);
  // ---- attack swirl of bats and cards
  if (tAtk >= 0) swirl(ctx, s, tAtk, q);
  if (tEnter >= 0) smokeBurst(ctx, t, tEnter, q, false);
  if (hit.flash > 0) {
    impactFlash(ctx, hipX + 20, -420, 200, hit.flash, C.liningL, 10, 6);
    for (let i = 0; i < 6; i++) { const R = rng(60 + i); card(ctx, hipX + (R() - 0.5) * 200 * (1.2 - hit.flash), -420 - (1 - hit.flash) * 120 * R(), 0.7, R() * 3, t * 8 + i, hit.flash); }
  }
  if (tCheer > 0.15 && tCheer < 0.9 && q > 0) for (let i = 0; i < 8; i++) {
    const R = rng(80 + i), k = win(tCheer, 0.15, 0.9);
    twinkle(ctx, (R() - 0.5) * 300, -700 + R() * 200 + k * 60, 10 + R() * 8, i % 2 ? C.gold : '#ffffff', bump(k));
  }
  ctx.restore();
}

function drawCape(ctx, s, P, SL, SR, sweep, dmg, q) {
  const t = s.t, bil = P.billow;
  const n = 9;
  const bottom = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = lerp(-150, 150, u) * (1 + P.flare * 0.25);
    const y = -24 - Math.sin(t * 2.4 + u * 5) * 10 * bil - (u > 0.5 ? sweep * 260 * (u - 0.5) * 2 : 0) - Math.abs(u - 0.5) * 30 * P.flare;
    bottom.push([x + (u > 0.5 ? sweep * 220 * (u - 0.5) * 2 : 0) + Math.sin(t * 1.7 + u * 4) * 6 * bil, y]);
  }
  const top = [[SL[0], SL[1] - 10], [SR[0], SR[1] - 10]];
  // jagged / torn bottom when hurt
  const R = rng(9);
  const path = new Path2D();
  path.moveTo(top[0][0], top[0][1]);
  path.quadraticCurveTo(bottom[0][0] + 20, (top[0][1] + bottom[0][1]) / 2, bottom[0][0], bottom[0][1]);
  for (let i = 1; i <= n; i++) {
    const a = bottom[i - 1], b = bottom[i];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + 16;
    if (dmg > 0.5) { path.lineTo(mx - 6, my - 26 * R()); path.lineTo(mx, my + 8); path.lineTo(mx + 6, my - 22 * R()); path.lineTo(b[0], b[1]); }
    else path.quadraticCurveTo(mx, my, b[0], b[1]);
  }
  path.quadraticCurveTo(bottom[n][0] - 20, (top[1][1] + bottom[n][1]) / 2, top[1][0], top[1][1]);
  path.closePath();
  // lining (crimson satin with folds)
  const g = ctx.createLinearGradient(-160, 0, 160, 0);
  g.addColorStop(0, C.liningD); g.addColorStop(0.2, C.lining); g.addColorStop(0.38, C.liningD);
  g.addColorStop(0.55, shade(C.lining, 0.15)); g.addColorStop(0.72, C.liningD); g.addColorStop(0.88, C.lining); g.addColorStop(1, C.liningD);
  ctx.fillStyle = g; ctx.fill(path);
  ctx.save(); ctx.clip(path);
  if (q > 0) {
    // satin sheen + darker top under the body
    const sg = ctx.createLinearGradient(0, -500, 0, 0);
    sg.addColorStop(0, 'rgba(10,0,10,0.6)'); sg.addColorStop(0.5, 'rgba(10,0,10,0)'); sg.addColorStop(1, 'rgba(255,120,150,0.15)');
    ctx.fillStyle = sg; ctx.fillRect(-500, -560, 1000, 600);
    // outer black side turning over at the edges
    ctx.beginPath();
    ctx.moveTo(top[0][0], top[0][1]); ctx.quadraticCurveTo(bottom[0][0] + 10, -250, bottom[0][0] - 10, bottom[0][1] + 10);
    ctx.lineTo(bottom[1][0] + 10, bottom[1][1] + 10); ctx.quadraticCurveTo(bottom[0][0] + 50, -260, top[0][0] + 6, top[0][1]);
    ctx.moveTo(top[1][0], top[1][1]); ctx.quadraticCurveTo(bottom[n][0] - 10, -250, bottom[n][0] + 10, bottom[n][1] + 10);
    ctx.lineTo(bottom[n - 1][0] - 10, bottom[n - 1][1] + 10); ctx.quadraticCurveTo(bottom[n][0] - 50, -260, top[1][0] - 6, top[1][1]);
    ctx.fillStyle = C.coatD; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = rgba(C.rim, 0.5); ctx.stroke();
    // holes when badly hurt
    if (dmg > 0.7) {
      ctx.fillStyle = 'rgba(10,6,14,0.95)';
      ctx.beginPath(); ctx.ellipse(-90, -110, 12, 8, 0.4, 0, TAU); ctx.ellipse(100, -160, 9, 13, -0.3, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.stroke(path);
  // tall collar behind the head (points rising)
  const cx = (SL[0] + SR[0]) / 2, cy = (SL[1] + SR[1]) / 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + 4);
    ctx.quadraticCurveTo(cx + side * 70, cy - 20, cx + side * (96 + P.flare * 10), cy - 130 - P.flare * 10);
    ctx.quadraticCurveTo(cx + side * 60, cy - 90, cx + side * 30, cy - 104);
    ctx.quadraticCurveTo(cx + side * 20, cy - 50, cx, cy - 20);
    ctx.closePath();
    const cg = ctx.createLinearGradient(cx, cy, cx + side * 90, cy - 120);
    cg.addColorStop(0, C.liningD); cg.addColorStop(0.6, C.lining); cg.addColorStop(1, C.liningL);
    ctx.fillStyle = cg; ctx.fill(); ink(ctx, C.ink, 3.5);
    if (q > 0) {
      ctx.beginPath(); ctx.moveTo(cx + side * 14, cy - 10); ctx.quadraticCurveTo(cx + side * 60, cy - 50, cx + side * 86, cy - 118);
      ink(ctx, rgba('#ffffff', 0.25), 2);
    }
  }
}

function drawTorso(ctx, s, P, breathUp, q, dmg) {
  const t = s.t;
  // coat body
  const body = new Path2D();
  body.moveTo(-66, -182 - breathUp);
  body.quadraticCurveTo(-74, -120, -44, -30); body.lineTo(-40, 6); body.lineTo(40, 6); body.lineTo(44, -30);
  body.quadraticCurveTo(74, -120, 66, -182 - breathUp);
  body.quadraticCurveTo(0, -196 - breathUp, -66, -182 - breathUp);
  const g = ctx.createLinearGradient(-70, -180, 70, 0);
  g.addColorStop(0, C.coatL); g.addColorStop(0.5, C.coat); g.addColorStop(1, C.coatD);
  ctx.fillStyle = g; ctx.fill(body);
  ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.stroke(body);
  // waistcoat panel with X pattern
  const vest = new Path2D();
  vest.moveTo(-26, -186 - breathUp); vest.lineTo(26, -186 - breathUp); vest.lineTo(34, -26); vest.lineTo(0, -4); vest.lineTo(-34, -26); vest.closePath();
  ctx.fillStyle = C.vest; ctx.fill(vest);
  ctx.save(); ctx.clip(vest);
  ctx.beginPath();
  for (let y = -186; y < 0; y += 22) for (let x = -33; x < 40; x += 22) pathX(ctx, x + ((y / 22) % 2 ? 11 : 0), y, 6);
  ink(ctx, rgba(C.vestX, 0.85), 2.2);
  if (q > 0) {
    const sh = ctx.createLinearGradient(-30, 0, 30, 0);
    sh.addColorStop(0, 'rgba(0,0,0,0.35)'); sh.addColorStop(0.4, 'rgba(255,255,255,0.12)'); sh.addColorStop(1, 'rgba(0,0,0,0.4)');
    ctx.fillStyle = sh; ctx.fillRect(-40, -200, 80, 200);
  }
  ctx.restore();
  ctx.lineWidth = 3; ctx.strokeStyle = C.ink; ctx.stroke(vest);
  // buttons
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.arc(0, -120 + i * 26, 4, 0, TAU); ctx.fillStyle = C.gold; ctx.fill(); ink(ctx, C.ink, 1.5);
  }
  // lapels (satin with crimson piping)
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 22, -190 - breathUp); ctx.lineTo(side * 58, -176 - breathUp); ctx.lineTo(side * 44, -120);
    ctx.lineTo(side * 56, -110); ctx.lineTo(side * 34, -40); ctx.lineTo(side * 30, -110); ctx.closePath();
    const lg = ctx.createLinearGradient(side * 20, -190, side * 50, -60);
    lg.addColorStop(0, '#5a4a7a'); lg.addColorStop(0.5, C.coatD); lg.addColorStop(1, '#3a2c52');
    ctx.fillStyle = lg; ctx.fill(); ink(ctx, C.lining, 2.2);
  }
  // pocket watch chain
  ctx.beginPath(); ctx.moveTo(-30, -70); ctx.quadraticCurveTo(-10, -50 + Math.sin(t * 2) * 2, 18, -66); ink(ctx, C.gold, 2);
  // cravat / jabot with ruby pin
  ctx.beginPath();
  ctx.moveTo(-14, -194 - breathUp);
  for (let i = 0; i < 4; i++) { ctx.quadraticCurveTo(-20 - i * 2, -178 + i * 14, -4, -172 + i * 14); }
  ctx.lineTo(4, -130);
  for (let i = 3; i >= 0; i--) { ctx.quadraticCurveTo(20 + i * 2, -178 + i * 14 + 6, 14, -194 + i * 14); }
  ctx.closePath();
  ctx.fillStyle = '#fbf7ff'; ctx.fill(); ink(ctx, C.ink, 2.4);
  ctx.beginPath(); ctx.moveTo(0, -165); ctx.lineTo(7, -158); ctx.lineTo(0, -149); ctx.lineTo(-7, -158); ctx.closePath();
  ctx.fillStyle = C.lining; ctx.fill(); ink(ctx, C.ink, 1.8);
  if (q > 0) { ctx.beginPath(); ctx.arc(-2, -160, 1.8, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); }
  // rim light
  if (q > 0) { ctx.beginPath(); ctx.moveTo(66, -178); ctx.quadraticCurveTo(72, -120, 44, -30); ink(ctx, rgba(C.rim, 0.55), 3); }
}

function drawHead(ctx, s, P, q, dmg, hatToss) {
  const t = s.t;
  const look = { x: s.look.x, y: clamp(s.look.y + P.lookY, -1, 1) };
  // neck
  ctx.beginPath(); ctx.rect(-12, 30, 24, 30); ctx.fillStyle = C.skinD; ctx.fill();
  // pointed ears
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 38, -6); ctx.quadraticCurveTo(side * 62, -28, side * 58, -34); ctx.quadraticCurveTo(side * 54, 6, side * 38, 16);
    ctx.fillStyle = C.skin; ctx.fill(); ink(ctx, C.ink, 2.6);
    ctx.beginPath(); ctx.moveTo(side * 42, 4); ctx.quadraticCurveTo(side * 52, -14, side * 54, -26); ink(ctx, rgba(C.skinD, 0.9), 2);
  }
  // face shape: high cheekbones, pointed chin
  const face = new Path2D();
  face.moveTo(0, -58);
  face.bezierCurveTo(30, -58, 44, -40, 44, -10);
  face.bezierCurveTo(44, 14, 34, 30, 18, 46);
  face.quadraticCurveTo(6, 60, 0, 62);
  face.quadraticCurveTo(-6, 60, -18, 46);
  face.bezierCurveTo(-34, 30, -44, 14, -44, -10);
  face.bezierCurveTo(-44, -40, -30, -58, 0, -58);
  const g = ctx.createRadialGradient(-12, -20, 6, 0, 0, 70);
  g.addColorStop(0, '#fbf5ff'); g.addColorStop(0.55, C.skin); g.addColorStop(1, C.skinD);
  ctx.fillStyle = g; ctx.fill(face);
  ctx.save(); ctx.clip(face);
  if (q > 0) {
    // cheekbone shadows + rim
    ctx.fillStyle = rgba('#7d64a5', 0.28);
    ctx.beginPath(); ctx.ellipse(-30, 22, 12, 22, 0.3, 0, TAU); ctx.ellipse(30, 22, 12, 22, -0.3, 0, TAU); ctx.fill();
    const rg = ctx.createLinearGradient(30, 0, 46, 0); rg.addColorStop(0, rgba(C.rim, 0)); rg.addColorStop(1, rgba(C.rim, 0.6));
    ctx.fillStyle = rg; ctx.fillRect(30, -60, 20, 120);
    // eye sockets
    ctx.fillStyle = rgba('#6a4f92', 0.3);
    ctx.beginPath(); ctx.ellipse(-18, -4, 17, 13, 0, 0, TAU); ctx.ellipse(18, -4, 17, 13, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
  ctx.lineWidth = 3.5; ctx.strokeStyle = C.ink; ctx.stroke(face);
  // slick hair with widow's peak + sideburns
  ctx.beginPath();
  ctx.moveTo(-46, 2); ctx.quadraticCurveTo(-50, -50, -10, -62); ctx.quadraticCurveTo(0, -60, 0, -36);
  ctx.quadraticCurveTo(4, -58, 14, -62); ctx.quadraticCurveTo(50, -54, 46, 2);
  ctx.lineTo(40, 4); ctx.quadraticCurveTo(38, -34, 6, -44); ctx.lineTo(0, -30); ctx.lineTo(-6, -44); ctx.quadraticCurveTo(-38, -34, -40, 4); ctx.closePath();
  const hg = ctx.createLinearGradient(0, -64, 0, 0); hg.addColorStop(0, '#3a2a4a'); hg.addColorStop(1, C.hair);
  ctx.fillStyle = hg; ctx.fill(); ink(ctx, C.ink, 2.5);
  if (q > 0) { ctx.beginPath(); ctx.moveTo(-34, -30); ctx.quadraticCurveTo(-24, -50, -8, -54); ctx.moveTo(30, -30); ctx.quadraticCurveTo(24, -48, 10, -54); ink(ctx, 'rgba(200,180,255,0.35)', 2); }
  if (dmg > 0.7) { ctx.beginPath(); ctx.moveTo(-4, -44); ctx.quadraticCurveTo(-14, -20, -4, -12); ink(ctx, C.hair, 3); }
  // eyes
  for (const side of [-1, 1]) {
    eye(ctx, side * 18, -4, {
      r: 11, look, blink: s.blink, lidTop: P.lid, lidAngle: P.btilt > 0.2 ? P.btilt * 0.6 * side : 0, squint: P.squint,
      skin: C.skin, ink: C.ink, irisColor: C.iris, iris: 0.62, pupil: 0.42,
    });
    if (P.eyeGlow > 0.05 && q > 0) glow(ctx, side * 18 + look.x * 4, -4, 30, '#ff2050', 0.5 * P.eyeGlow);
  }
  // dramatic pointed brows
  for (const side of [-1, 1]) {
    const up = side < 0 ? P.brL : P.brR;
    ctx.save(); ctx.translate(side * 18, -22 - up * 7); ctx.rotate(-P.btilt * side * 0.8);
    ctx.beginPath();
    ctx.moveTo(-side * 14, 3); ctx.quadraticCurveTo(0, -6, side * 18, -9); ctx.quadraticCurveTo(side * 4, -1, -side * 14, 6); ctx.closePath();
    ctx.fillStyle = C.hair; ctx.fill(); ink(ctx, C.hair, 2);
    ctx.restore();
  }
  // long nose
  ctx.beginPath(); ctx.moveTo(-2, -6); ctx.quadraticCurveTo(4, 14, 10, 22); ctx.quadraticCurveTo(4, 27, -3, 24);
  ink(ctx, rgba(C.ink, 0.85), 2.4);
  ctx.beginPath(); ctx.moveTo(2, 0); ctx.quadraticCurveTo(6, 12, 9, 18); ink(ctx, 'rgba(255,255,255,0.6)', 1.5);
  // mouth
  const open = Math.max(P.open, s.talk);
  mouth(ctx, 0, 38, 26, P.mouth, open, { ink: C.ink, inside: '#3a0f22', tongue: '#d85a7a' });
  // tiny fang when grinning
  if ((P.mouth === 'grin' || P.mouth === 'open') && open > 0.2) {
    ctx.beginPath(); ctx.moveTo(6, 36); ctx.lineTo(9, 44); ctx.lineTo(11, 36); ctx.fillStyle = '#ffffff'; ctx.fill(); ink(ctx, C.ink, 1);
  }
  // goatee
  ctx.beginPath(); ctx.moveTo(-6, 52 + open * 6); ctx.quadraticCurveTo(0, 74 + open * 6, 6, 52 + open * 6); ctx.closePath();
  ctx.fillStyle = C.hair; ctx.fill();
  // curled moustache
  const curl = P.stache, tw = Math.sin(t * 3) * 0.05 + (s.talk > 0.3 ? 0.08 : 0);
  for (const side of [-1, 1]) {
    const c = side > 0 && dmg > 0.7 ? curl * 0.3 : curl;
    ctx.save(); ctx.translate(side * 2, 30); ctx.rotate(side * tw);
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.bezierCurveTo(side * 14, -8, side * 26, -2, side * 34, -6 - c * 8);
    // curl end
    const ex = side * 34, ey = -6 - c * 8;
    ctx.bezierCurveTo(side * (40 + c * 4), ey - 8 * c, side * (30 + c * 2), ey - 14 * c, side * (28), ey - 6 * c + (1 - c) * 14);
    ctx.bezierCurveTo(side * 30, ey + 4, side * 18, 6, 0, 4);
    ctx.closePath();
    ctx.fillStyle = C.hair; ctx.fill(); ink(ctx, C.ink, 1.8);
    if (q > 0) { ctx.beginPath(); ctx.moveTo(side * 6, -2); ctx.quadraticCurveTo(side * 18, -5, ex, ey + 2); ink(ctx, 'rgba(200,180,255,0.4)', 1.4); }
    ctx.restore();
  }
  // monocle (on his right eye = viewer's left) with chain; pops out when surprised/hit
  const md = P.monoDrop;
  const mx = -18 + md * 6, my = -4 + md * 52 + Math.sin(t * 3) * md * 3;
  ctx.beginPath(); ctx.moveTo(mx - 12, my + 6); ctx.quadraticCurveTo(-40, 60, -30, 100); ink(ctx, C.gold, 1.6);
  ctx.beginPath(); ctx.arc(mx, my, 15, 0, TAU);
  ctx.fillStyle = 'rgba(200,230,255,0.22)'; ctx.fill();
  ink(ctx, C.ink, 5); ink(ctx, C.gold, 3);
  // glint sweep
  const gl = (t * 0.5) % 1, gk = Math.max(P.glint, 0.4);
  ctx.save(); ctx.beginPath(); ctx.arc(mx, my, 13.5, 0, TAU); ctx.clip();
  ctx.beginPath(); ctx.moveTo(mx - 20 + gl * 40, my - 16); ctx.lineTo(mx - 10 + gl * 40, my - 16); ctx.lineTo(mx - 24 + gl * 40, my + 16); ctx.lineTo(mx - 32 + gl * 40, my + 16); ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fill();
  if (dmg > 0.5) { ctx.beginPath(); ctx.moveTo(mx - 12, my - 6); ctx.lineTo(mx - 2, my + 1); ctx.lineTo(mx + 3, my - 9); ctx.moveTo(mx - 2, my + 1); ctx.lineTo(mx + 2, my + 12); ink(ctx, 'rgba(255,255,255,0.9)', 1.3); }
  ctx.restore();
  if (P.glint > 0.3) twinkle(ctx, mx + 8, my - 8, 12 * P.glint * (0.6 + 0.4 * Math.sin(t * 6)), '#ffffff', P.glint);
  // sweat drop when hurt
  if (dmg > 0.6) { const life = (t * 0.7) % 1; ctx.beginPath(); ctx.ellipse(40, -30 + life * 30, 4, 6, 0, 0, TAU); ctx.fillStyle = rgba('#bfe6ff', 0.9 * (1 - life)); ctx.fill(); }
  // top hat
  ctx.save();
  ctx.translate(0 + (dmg > 0.5 ? 4 : 0), -52 - P.hatHop - hatToss);
  ctx.rotate(P.hatTilt + (dmg > 0.5 ? 0.1 : 0) + (hatToss > 0 ? hatToss * 0.04 : 0));
  drawHat(ctx, s, q, dmg);
  ctx.restore();
}

function drawHat(ctx, s, q, dmg) {
  // brim
  ctx.beginPath();
  ctx.moveTo(-62, 4); ctx.quadraticCurveTo(-60, -10, -40, -8); ctx.lineTo(40, -8); ctx.quadraticCurveTo(60, -10, 62, 4);
  ctx.quadraticCurveTo(0, 18, -62, 4); ctx.closePath();
  ctx.fillStyle = C.coatD; ctx.fill(); ink(ctx, C.ink, 3);
  // crown (slightly flared)
  const crown = new Path2D();
  crown.moveTo(-38, -6); crown.lineTo(-46, -128); crown.quadraticCurveTo(0, -140, 46, -128); crown.lineTo(38, -6);
  crown.quadraticCurveTo(0, 2, -38, -6);
  const g = ctx.createLinearGradient(-46, 0, 46, 0);
  g.addColorStop(0, '#1a1426'); g.addColorStop(0.25, '#4a3d66'); g.addColorStop(0.35, '#2a2140'); g.addColorStop(0.8, '#120c1a'); g.addColorStop(1, '#3a4a6a');
  ctx.fillStyle = g; ctx.fill(crown);
  ctx.save(); ctx.clip(crown);
  // band
  ctx.fillStyle = C.lining; ctx.fillRect(-50, -36, 100, 26);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-50, -14, 100, 4);
  if (dmg > 0.3) { ctx.beginPath(); ctx.moveTo(-20, -128); ctx.lineTo(-8, -100); ctx.lineTo(-24, -84); ink(ctx, 'rgba(0,0,0,0.7)', 3); ctx.beginPath(); ctx.moveTo(-18, -126); ctx.lineTo(-6, -100); ink(ctx, 'rgba(255,255,255,0.2)', 1.5); }
  ctx.restore();
  ctx.lineWidth = 3.5; ctx.strokeStyle = C.ink; ctx.stroke(crown);
  // top ellipse
  ctx.beginPath(); ctx.ellipse(0, -130, 46, 8, 0, 0, TAU); ctx.fillStyle = '#3a2e52'; ctx.fill(); ink(ctx, C.ink, 3);
  // X buckle
  ctx.beginPath(); ctx.rect(-12, -36, 24, 26); ctx.fillStyle = C.coatD; ctx.fill(); ink(ctx, C.silver, 3);
  ctx.beginPath(); pathX(ctx, 0, -23, 7); ink(ctx, C.silver, 3);
  // feather-ish crimson plume tucked in the band (sways)
  if (s.quality > 0) {
    const sw = Math.sin(s.t * 2.2) * 4;
    ctx.beginPath(); ctx.moveTo(30, -24); ctx.quadraticCurveTo(58 + sw, -70, 50 + sw * 1.5, -118); ctx.quadraticCurveTo(44, -70, 30, -24);
    ctx.fillStyle = C.liningL; ctx.fill(); ink(ctx, C.ink, 2);
    ctx.beginPath(); ctx.moveTo(32, -28); ctx.quadraticCurveTo(50 + sw, -70, 50 + sw * 1.5, -116); ink(ctx, C.liningD, 1.4);
  }
}

function drawHeap(ctx, s, tD, q) {
  const k = easeOut(win(tD, 0.55, 0.95));
  if (k <= 0) return;
  const t = s.t;
  ctx.save();
  ctx.scale(1, k);
  // cape heap
  ctx.beginPath();
  ctx.moveTo(-170, 0); ctx.quadraticCurveTo(-150, -70, -60, -90); ctx.quadraticCurveTo(0, -120, 70, -86); ctx.quadraticCurveTo(160, -60, 175, 0); ctx.closePath();
  const g = ctx.createLinearGradient(0, -120, 0, 0); g.addColorStop(0, C.coatL); g.addColorStop(1, C.coatD);
  ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 4);
  ctx.beginPath(); ctx.moveTo(-120, 0); ctx.quadraticCurveTo(-90, -50, -30, -40); ctx.quadraticCurveTo(-60, -10, -40, 0); ctx.closePath();
  ctx.fillStyle = C.lining; ctx.fill(); ink(ctx, C.ink, 3);
  ctx.beginPath(); ctx.moveTo(-60, -60); ctx.quadraticCurveTo(0, -80, 60, -50); ink(ctx, 'rgba(255,255,255,0.15)', 3);
  ctx.restore();
  // hat drops on top, bounces
  const hk = win(tD, 0.6, 1);
  const hy = -100 * k - (1 - easeOutBack(hk)) * 160;
  ctx.save(); ctx.translate(10, hy); ctx.rotate(0.3 - hk * 0.2); ctx.scale(0.9, 0.9);
  drawHat(ctx, s, q, 1 - s.hp);
  ctx.restore();
  // monocle on the floor + escaping bats
  ctx.beginPath(); ctx.ellipse(130, -6, 14, 6, 0, 0, TAU); ink(ctx, C.gold, 3);
  for (let i = 0; i < (q > 0 ? 5 : 2); i++) {
    const R = rng(90 + i), bk = win(tD, 0.5 + R() * 0.2, 1);
    bat(ctx, (R() - 0.5) * 300 + bk * (R() - 0.5) * 300, -100 - bk * 400, 0.8, t * 18 + i, 0, 1 - bk * 0.7);
  }
  puff(ctx, 0, -40, 160 * (1 - k * 0.5), C.mist, 0.4 * (1 - k));
}

function swirl(ctx, s, tA, q) {
  const k = win(tA, 0.3, 1), t = s.t;
  if (k <= 0) {
    // wind-up: crackle of crimson energy in the raised hand area
    const w = win(tA, 0.05, 0.3);
    glow(ctx, -200, -520, 90 * w, C.lining, 0.7 * w);
    return;
  }
  const n = q > 0 ? 16 : 7;
  for (let i = 0; i < n; i++) {
    const R = rng(120 + i);
    const a = i * 2.4 + k * 7 * (0.7 + R() * 0.5);
    const r = 40 + k * (220 + R() * 220);
    const x = 40 + Math.cos(a) * r * 1.2, y = -330 + Math.sin(a) * r * 0.6 - k * 60;
    const alpha = bump(clamp(k * 1.1 - R() * 0.1));
    if (i % 2) bat(ctx, x, y, 0.9 + R() * 0.6, t * 20 + i, Math.cos(a) * 0.4, alpha);
    else card(ctx, x, y, 0.9 + R() * 0.5, a, t * 9 + i, alpha);
  }
  // crimson swoosh trail
  ctx.save();
  ctx.globalAlpha *= bump(k);
  ctx.beginPath();
  ctx.arc(40, -330, 160 + k * 140, -2.6 + k * 2, -0.6 + k * 2.6);
  ctx.lineWidth = 26 * (1 - k) + 4; ctx.strokeStyle = rgba(C.liningL, 0.45); ctx.lineCap = 'round'; ctx.stroke();
  ctx.lineWidth = 6 * (1 - k) + 1; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.stroke();
  ctx.restore();
}

function smokeBurst(ctx, t, tE, q, back) {
  const k = tE;
  const n = q > 0 ? 10 : 4;
  for (let i = 0; i < n; i++) {
    if ((i % 2 === 0) !== back) continue;
    const R = rng(150 + i), a = R() * TAU;
    const d = 30 + easeOut(k) * (100 + R() * 120);
    puff(ctx, Math.cos(a) * d * 1.3, -260 + Math.sin(a) * d - k * 80, 90 + R() * 60, i % 3 ? C.mist : '#2a1838', 0.85 * (1 - smooth(win(k, 0.4, 1))));
  }
  if (!back) {
    for (let i = 0; i < (q > 0 ? 7 : 3); i++) {
      const R = rng(170 + i), kk = win(k, 0.35, 1), a = -Math.PI * (0.1 + R() * 0.8);
      bat(ctx, Math.cos(a) * kk * 380, -300 + Math.sin(a) * kk * 320, 0.9 + R() * 0.4, t * 20 + i, 0, bump(kk));
    }
  }
}

export default {
  id: 'baron',
  name: L('Baron von Kreuz', 'Baron von Kreuz'),
  title: L('The Midnight Crossmaster', 'Midnattens korsmästare'),
  bio: L(
    'Baron von Kreuz arrives on the last train every night, cape swirling, to challenge travellers to a duel of crosses. He has never lost his hat, his monocle or his temper — well, not this week.',
    'Baron von Kreuz kliver av sista tåget varje natt, med fladdrande cape, för att utmana resenärer på en duell i kryss. Han har aldrig tappat hatten, monokeln eller humöret — nåja, inte den här veckan.',
  ),
  lines: {
    greet: {
      en: ['Good evening. Your train has… been cancelled.', 'Ah, a challenger! How delightfully doomed.', 'Allow me to introduce myself: X marks the Baron.', 'Mind the gap. And the cape.', 'Shall we dance? On the grid, of course.'],
      sv: ['God afton. Ditt tåg är… inställt.', 'Ah, en utmanare! Så förtjusande dödsdömd.', 'Tillåt mig presentera mig: X markerar baronen.', 'Se upp för glappet. Och för capen.', 'Ska vi dansa? På brädet, förstås.'],
    },
    taunt: {
      en: ['Mwahaha! Precisely as planned.', 'Do try to keep up, darling.', 'Cross me once, shame on you.', 'My moustache saw that coming.', 'Checkmate. Wait, wrong game. Still!'],
      sv: ['Mwahaha! Precis som planerat.', 'Försök hänga med, kära du.', 'Korsa mig en gång, skäms på dig.', 'Min mustasch såg det komma.', 'Schack matt. Vänta, fel spel. Ändå!'],
    },
    worried: {
      en: ['That was… not in the timetable.', 'My monocle! It slipped from sheer shock.', 'Hmph. A lucky cross.', 'Bats, regroup! Regroup!', 'Most irregular. Most irregular indeed.'],
      sv: ['Det där stod… inte i tidtabellen.', 'Min monokel! Den föll av ren chock.', 'Hmpf. Ett lyckokryss.', 'Fladdermöss, samling! Samling!', 'Högst oregelbundet. Högst oregelbundet.'],
    },
    lose: {
      en: ['Curses! Foiled by a commoner!', 'I shall return… on the 00:13!', 'My hat… my dignity… my cape!', 'Fine. You may keep the platform.', 'This is not over! …is it over?'],
      sv: ['Förbaskat! Besegrad av en vanlig resenär!', 'Jag återkommer… med tåget 00:13!', 'Min hatt… min värdighet… min cape!', 'Okej. Du får behålla perrongen.', 'Det här är inte över! …är det över?'],
    },
    win: {
      en: ['Mwahahaha! All aboard the Baron Express!', 'X marks the victory.', 'Another soul for my ticket collection!', 'Bow, peasant! Gently. Mind the hat.', 'Exquisite. Simply exquisite.'],
      sv: ['Mwahahaha! Alla ombord på Baron-expressen!', 'X markerar segern.', 'Ännu en biljett till min samling!', 'Buga, bonde! Försiktigt. Akta hatten.', 'Utsökt. Helt enkelt utsökt.'],
    },
  },
  color: '#d4163c',
  boss: true,
  height: 690,
  width: 480,
  head: { x: 0, y: -500, r: 66 },
  draw,
};
