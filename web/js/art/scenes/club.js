// Jazz club: velvet stage, spotlights through smoky haze, grand piano, drum kit and
// upright bass, candle-lit tables, brick walls with neon signs.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, roundRect, curve, vgrad, hgrad,
  geom, persp, moodOf, graded, sglow, glowSprite, smokeSprite, moodFinish, moodAnim, parts, motes, flash, flashOverlay,
  bricks, planks, folds, paintSky, roundTable, bistroChair, framed, beam, glyphX, glyphO, memo, rain,
} from './_kitA.js';

const NEON_PINK = '#ff3fa4', NEON_CYAN = '#3ff0ff', NEON_GOLD = '#ffcc4a';

const layout = memo((w, h) => {
  const g = geom(w, h);
  const { s, U } = g;
  const portrait = h > w * 1.1;
  const wb = h * 0.62, sf = h * 0.69, sb = h * 0.745;
  const stW = Math.min(w * (portrait ? 0.84 : 0.62), U * 1.75);
  const stL = (w - stW) / 2, stR = w - stL;
  const trussY = h * 0.03;
  const valB = trussY + U * 0.05 + U * 0.06; // valance bottom
  const cw = U * 0.13;
  // spot cans along the truss
  const cans = [];
  const nC = Math.max(4, Math.round(w / (U * 0.3)));
  for (let i = 0; i < nC; i++) cans.push({ x: (i + 0.5) * (w / nC), y: trussY + U * 0.035 });
  // tables (on the club floor, at the sides)
  const tables = [];
  const ty = h * 0.8;
  const step = U * 0.42;
  for (let x = U * 0.07; x < w * 0.32; x += step) {
    tables.push({ x, y: ty, s: U * 0.14, flip: 1 });
    tables.push({ x: w - x, y: ty, s: U * 0.14, flip: -1 });
  }
  // back row tables (smaller, further) on wide screens
  for (let x = U * 0.36; x < w * 0.3; x += step) {
    tables.push({ x: x, y: h * 0.765, s: U * 0.12, flip: 1, back: true });
    tables.push({ x: w - x, y: h * 0.765, s: U * 0.12, flip: -1, back: true });
  }
  tables.sort((a, b) => a.y - b.y);
  const candles = tables.map((t) => ({ x: t.x + t.s * 0.12 * t.flip, y: t.y - t.s * 0.95 - t.s * 0.02, s: t.s }));
  const sideW = stL; // brick zone width
  const piano = { x: Math.max(U * 0.04, stL - U * 0.52), y: wb + (sf - wb) * 0.55, s: s * 0.95 };
  const drums = { x: Math.min(w - U * 0.2, stR + U * 0.2), y: wb + (sf - wb) * 0.5, s: s * 0.95 };
  const bass = { x: Math.min(w - U * 0.06, stR + U * 0.42), y: wb + (sf - wb) * 0.7, s: s * 0.95 };
  const neonL = { x: Math.max(U * 0.17, stL * 0.45), y: valB + U * 0.13, s: U * 0.07 };
  const neonR = { x: w - Math.max(U * 0.17, stL * 0.45), y: valB + U * 0.13, s: U * 0.07 };
  const jazz = { x: w / 2, y: trussY + U * 0.085, s: U * 0.045 };
  const sconces = [];
  for (let x = U * 0.06; x < stL - U * 0.05; x += U * 0.5) { sconces.push({ x, y: h * 0.42 }); sconces.push({ x: w - x, y: h * 0.42 }); }
  const wins = [];
  if (stL > U * 0.2) {
    const ww = U * 0.075, wh = U * 0.13, wy = h * 0.14;
    wins.push({ x: U * 0.025, y: wy, w: ww, h: wh }, { x: w - U * 0.025 - ww, y: wy, w: ww, h: wh });
  }
  return { ...g, portrait, wb, sf, sb, stW, stL, stR, trussY, valB, cw, cans, tables, candles, piano, drums, bass, neonL, neonR, jazz, sconces, sideW, wins };
});

// ---------------------------------------------------------------- props

function grandPiano(ctx, x, y, k, R) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ellipse(ctx, 170, 4, 200, 16); ctx.fill();
  const black = '#0d0b10';
  // legs
  const leg = (lx) => {
    const g = ctx.createLinearGradient(lx - 9, 0, lx + 9, 0);
    g.addColorStop(0, '#000'); g.addColorStop(0.45, '#3a3640'); g.addColorStop(1, '#050408');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(lx - 11, -118); ctx.lineTo(lx + 11, -118); ctx.lineTo(lx + 6, -6); ctx.lineTo(lx - 6, -6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a24a'; ctx.fillRect(lx - 7, -10, 14, 8);
  };
  leg(40); leg(300); leg(190);
  // pedal lyre
  ctx.fillStyle = '#121014';
  ctx.beginPath(); ctx.moveTo(78, -118); ctx.lineTo(70, -20); ctx.lineTo(102, -20); ctx.lineTo(94, -118); ctx.fill();
  ctx.fillStyle = '#d8b25a'; ctx.fillRect(72, -22, 8, 4); ctx.fillRect(83, -22, 8, 4); ctx.fillRect(94, -22, 6, 4);
  // lid (raised, seen from the curved side)
  ctx.beginPath();
  ctx.moveTo(60, -162); ctx.lineTo(330, -164); ctx.bezierCurveTo(300, -240, 180, -330, 90, -330); ctx.lineTo(60, -162); ctx.closePath();
  const lg = ctx.createLinearGradient(60, -330, 300, -160);
  lg.addColorStop(0, '#2a2632'); lg.addColorStop(0.4, '#0b0a0e'); lg.addColorStop(0.75, '#1c1a22'); lg.addColorStop(1, '#050407');
  ctx.fillStyle = lg; ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,220,0.25)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(90, -328); ctx.bezierCurveTo(180, -328, 298, -240, 328, -165); ctx.stroke();
  // inside: harp frame (gold) visible under lid
  ctx.save();
  ctx.beginPath(); ctx.moveTo(70, -164); ctx.lineTo(320, -166); ctx.bezierCurveTo(290, -205, 200, -250, 120, -250); ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#6a4a20'; ctx.fillRect(60, -260, 280, 100);
  ctx.strokeStyle = '#d8b060'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 28; i++) { ctx.beginPath(); ctx.moveTo(80 + i * 9, -166); ctx.lineTo(110 + i * 7, -250); ctx.stroke(); }
  ctx.restore();
  // lid prop
  ctx.strokeStyle = '#1a181e'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(230, -166); ctx.lineTo(200, -265); ctx.stroke();
  // case (rim) with gloss
  ctx.beginPath();
  ctx.moveTo(20, -170); ctx.lineTo(340, -170); ctx.lineTo(340, -118); ctx.bezierCurveTo(240, -112, 120, -110, 30, -116);
  ctx.bezierCurveTo(5, -120, 2, -165, 20, -170); ctx.closePath();
  const cg = ctx.createLinearGradient(0, -170, 0, -112);
  cg.addColorStop(0, '#3a3644'); cg.addColorStop(0.18, '#0c0b10'); cg.addColorStop(0.7, black); cg.addColorStop(1, '#1d1b24');
  ctx.fillStyle = cg; ctx.fill();
  // reflections of stage lights on lacquer
  ctx.fillStyle = 'rgba(255,220,180,0.55)';
  ctx.fillRect(60, -166, 90, 2.5); ctx.fillRect(170, -166, 40, 2.5);
  ctx.fillStyle = 'rgba(255,120,160,0.25)'; ctx.fillRect(40, -140, 120, 3);
  // keyboard end (left side facing outward)
  ctx.fillStyle = '#0c0b10';
  ctx.fillRect(-20, -170, 44, 22);
  ctx.fillStyle = '#f4efe4'; ctx.fillRect(-18, -160, 40, 7);
  ctx.fillStyle = '#16141a';
  for (let i = 0; i < 6; i++) ctx.fillRect(-16 + i * 6.5, -160, 3, 4);
  ctx.fillStyle = '#c8a050'; ctx.fillRect(-20, -150, 44, 2);
  // music stand + sheet
  ctx.fillStyle = '#0e0c12';
  ctx.beginPath(); ctx.moveTo(10, -172); ctx.lineTo(4, -205); ctx.lineTo(48, -205); ctx.lineTo(52, -172); ctx.fill();
  ctx.fillStyle = '#efe7d2'; ctx.fillRect(10, -203, 34, 26);
  ctx.strokeStyle = 'rgba(40,30,30,0.7)'; ctx.lineWidth = 0.6;
  for (let r = 0; r < 4; r++) { ctx.beginPath(); ctx.moveTo(12, -199 + r * 6); ctx.lineTo(42, -199 + r * 6); ctx.stroke(); }
  ctx.fillStyle = '#2a2020';
  for (let i = 0; i < 10; i++) { circle(ctx, 14 + i * 3, -198 + ((i * 7) % 4) * 6, 0.9); ctx.fill(); }
  // bench
  ctx.fillStyle = '#100e12';
  roundRect(ctx, -86, -78, 70, 14, 3); ctx.fill();
  ctx.fillStyle = '#3a1820'; roundRect(ctx, -86, -82, 70, 8, 3); ctx.fill();
  ctx.fillRect(-82, -66, 6, 62); ctx.fillRect(-26, -66, 6, 62);
  ctx.fillStyle = '#100e12'; ctx.fillRect(-82, -66, 6, 62); ctx.fillRect(-26, -66, 6, 62);
  ctx.restore();
}

function drumKit(ctx, x, y, k) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ellipse(ctx, 0, 4, 150, 14); ctx.fill();
  const chrome = (g, x0, x1) => { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, '#5a5a66'); gr.addColorStop(0.4, '#f0f0f8'); gr.addColorStop(1, '#4a4a54'); return gr; };
  // hi-hat stand (left) and cymbal stand (right)
  ctx.strokeStyle = '#b8b8c4'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-120, 0); ctx.lineTo(-110, -18); ctx.lineTo(-100, 0); ctx.moveTo(-110, -18); ctx.lineTo(-110, -150); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(120, 0); ctx.lineTo(110, -18); ctx.lineTo(100, 0); ctx.moveTo(110, -18); ctx.lineTo(100, -200); ctx.stroke();
  const cymbal = (cx, cy, rx, tilt) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt);
    const g = ctx.createLinearGradient(-rx, 0, rx, 0);
    g.addColorStop(0, '#7a5a1a'); g.addColorStop(0.35, '#f8d878'); g.addColorStop(0.5, '#c89a3a'); g.addColorStop(0.7, '#ffe8a0'); g.addColorStop(1, '#6a4a14');
    ctx.fillStyle = g; ellipse(ctx, 0, 0, rx, rx * 0.12); ctx.fill();
    ctx.fillStyle = '#a07a2a'; ellipse(ctx, 0, -rx * 0.04, rx * 0.15, rx * 0.05); ctx.fill();
    ctx.restore();
  };
  cymbal(-110, -152, 44, 0.06); cymbal(-110, -146, 44, 0.03);
  cymbal(100, -202, 62, -0.2);
  // bass drum
  ctx.fillStyle = '#1a0a10';
  ellipse(ctx, 0, -62, 66, 64); ctx.fill();
  const shell = ctx.createLinearGradient(-70, 0, 70, 0);
  shell.addColorStop(0, '#4a0a18'); shell.addColorStop(0.3, '#b0203a'); shell.addColorStop(0.55, '#ff6a80'); shell.addColorStop(0.7, '#a01a32'); shell.addColorStop(1, '#3a0610');
  ctx.fillStyle = shell; ellipse(ctx, 0, -62, 64, 62); ctx.fill();
  // front head with XO monogram
  const hg = ctx.createRadialGradient(-14, -76, 5, 0, -62, 56);
  hg.addColorStop(0, '#fffaf0'); hg.addColorStop(1, '#d8cdb8');
  ctx.fillStyle = hg; ellipse(ctx, 0, -62, 54, 54); ctx.fill();
  ctx.strokeStyle = '#c8a050'; ctx.lineWidth = 4; ellipse(ctx, 0, -62, 56, 56); ctx.stroke();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#b0203a'; ctx.lineWidth = 7; glyphX(ctx, -18, -62, 13); ctx.stroke();
  ctx.strokeStyle = '#1a1a2a'; ctx.lineWidth = 6; glyphO(ctx, 18, -62, 14); ctx.stroke();
  ctx.fillStyle = '#c8c8d0';
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; ctx.fillRect(Math.cos(a) * 60 - 2, -62 + Math.sin(a) * 60 - 4, 4, 8); }
  // toms
  const tom = (cx, cy, r, h) => {
    ctx.fillStyle = shell; ctx.fillRect(cx - r, cy, r * 2, h);
    ctx.fillStyle = '#efe6d4'; ellipse(ctx, cx, cy, r, r * 0.3); ctx.fill();
    ctx.strokeStyle = '#d0d0da'; ctx.lineWidth = 2; ellipse(ctx, cx, cy, r, r * 0.3); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(ctx, cx, cy + h, r, r * 0.3); ctx.fill();
  };
  tom(-30, -146, 24, 26); tom(30, -150, 26, 28);
  // snare and floor tom
  ctx.strokeStyle = '#b8b8c4'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-82, 0); ctx.lineTo(-74, -78); ctx.moveTo(-66, 0); ctx.lineTo(-74, -78); ctx.stroke();
  ctx.fillStyle = chrome(ctx, -102, -46); ctx.fillRect(-102, -96, 56, 18);
  ctx.fillStyle = '#f2ece0'; ellipse(ctx, -74, -96, 28, 8); ctx.fill();
  tom(82, -70, 32, 62);
  ctx.strokeStyle = '#b8b8c4'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(56, -8); ctx.lineTo(56, 0); ctx.moveTo(108, -8); ctx.lineTo(108, 0); ctx.stroke();
  // sticks
  ctx.strokeStyle = '#e8c890'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-90, -104); ctx.lineTo(-48, -122); ctx.moveTo(-86, -100); ctx.lineTo(-44, -112); ctx.stroke();
  ctx.restore();
}

function uprightBass(ctx, x, y, k) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ellipse(ctx, 0, 4, 60, 9); ctx.fill();
  ctx.rotate(-0.12);
  // endpin
  ctx.strokeStyle = '#c0c0cc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -16); ctx.stroke();
  // body
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.bezierCurveTo(-70, -16, -78, -78, -56, -104);
  ctx.bezierCurveTo(-44, -118, -46, -130, -54, -142);
  ctx.bezierCurveTo(-68, -170, -46, -206, 0, -210);
  ctx.bezierCurveTo(46, -206, 68, -170, 54, -142);
  ctx.bezierCurveTo(46, -130, 44, -118, 56, -104);
  ctx.bezierCurveTo(78, -78, 70, -16, 0, -16);
  ctx.closePath();
  const g = ctx.createRadialGradient(-20, -120, 10, 0, -110, 110);
  g.addColorStop(0, '#f0a050'); g.addColorStop(0.45, '#b0561e'); g.addColorStop(0.85, '#5a2408'); g.addColorStop(1, '#2a0e02');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#2a1004'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-40, -196); ctx.bezierCurveTo(-58, -176, -60, -156, -48, -140); ctx.stroke();
  // f-holes
  ctx.strokeStyle = '#1a0802'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 22, -132); ctx.bezierCurveTo(sx * 30, -112, sx * 14, -96, sx * 24, -74); ctx.stroke(); }
  // tailpiece, bridge
  ctx.fillStyle = '#120806';
  ctx.beginPath(); ctx.moveTo(-8, -24); ctx.lineTo(8, -24); ctx.lineTo(12, -64); ctx.lineTo(-12, -64); ctx.fill();
  ctx.fillStyle = '#e8d0a0'; ctx.fillRect(-16, -96, 32, 5);
  // fingerboard + neck
  ctx.fillStyle = '#140a06';
  ctx.beginPath(); ctx.moveTo(-6, -110); ctx.lineTo(6, -110); ctx.lineTo(5, -330); ctx.lineTo(-5, -330); ctx.fill();
  // scroll
  ctx.fillStyle = '#7a3a12'; ellipse(ctx, 0, -342, 10, 14); ctx.fill();
  ctx.strokeStyle = '#2a1004'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -344, 6, 0, TAU * 0.8); ctx.stroke();
  ctx.fillStyle = '#d8c090'; for (let i = 0; i < 4; i++) { ctx.fillRect(i % 2 ? 8 : -16, -330 + (i >> 1) * 10, 8, 3); }
  // strings
  ctx.strokeStyle = 'rgba(240,230,210,0.75)'; ctx.lineWidth = 0.8;
  for (let i = -3; i <= 3; i += 2) { ctx.beginPath(); ctx.moveTo(i * 1.4, -326); ctx.lineTo(i * 2.6, -64); ctx.stroke(); }
  ctx.restore();
}

function micStand(ctx, x, y, k) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ellipse(ctx, 0, 2, 30, 6); ctx.fill();
  ctx.fillStyle = '#1a1a20'; ellipse(ctx, 0, 0, 24, 6); ctx.fill();
  ctx.strokeStyle = '#d0d0dc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -230); ctx.stroke();
  // vintage capsule
  const g = ctx.createLinearGradient(-14, 0, 14, 0);
  g.addColorStop(0, '#6a6a76'); g.addColorStop(0.4, '#ffffff'); g.addColorStop(1, '#55555f');
  ctx.fillStyle = g; roundRect(ctx, -13, -272, 26, 40, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,40,0.6)'; ctx.lineWidth = 1;
  for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(-12, -266 + i * 5); ctx.lineTo(12, -266 + i * 5); ctx.stroke(); }
  ctx.restore();
}

function cocktail(ctx, x, y, k, kind) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.strokeStyle = 'rgba(240,240,255,0.7)'; ctx.lineWidth = 1.2;
  if (kind === 0) { // martini
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -12); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, -24); ctx.lineTo(0, -12); ctx.lineTo(10, -24); ctx.closePath();
    ctx.fillStyle = 'rgba(220,240,230,0.45)'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6a8a2a'; circle(ctx, 3, -19, 2.4); ctx.fill();
  } else { // tumbler with amber
    ctx.fillStyle = 'rgba(200,120,30,0.7)'; ctx.fillRect(-6, -10, 12, 9);
    ctx.strokeRect(-6, -16, 12, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-4, -9, 3, 3);
  }
  ctx.restore();
}

function candleCup(ctx, x, y, s) {
  const r = s * 0.045;
  ctx.save();
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, '#5a0810'); g.addColorStop(0.4, '#e03040'); g.addColorStop(1, '#4a0610');
  ctx.fillStyle = g;
  roundRect(ctx, x - r, y - r * 2.2, r * 2, r * 2.2, r * 0.4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,200,0.4)'; ctx.lineWidth = Math.max(0.5, r * 0.15);
  ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 1.9); ctx.lineTo(x - r * 0.5, y - r * 0.4); ctx.stroke();
  ctx.restore();
}

function neonMartini(ctx, x, y, s, lit) {
  ctx.save(); ctx.translate(x, y);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-s, -s * 0.9); ctx.lineTo(0, s * 0.15); ctx.lineTo(s, -s * 0.9); ctx.closePath();
  ctx.moveTo(0, s * 0.15); ctx.lineTo(0, s * 0.9); ctx.moveTo(-s * 0.45, s * 0.9); ctx.lineTo(s * 0.45, s * 0.9);
  ctx.moveTo(s * 0.2, -s * 0.5); ctx.arc(s * 0.08, -s * 0.5, s * 0.12, 0, TAU);
  ctx.moveTo(s * 0.6, -s * 1.25); ctx.lineTo(-s * 0.1, -s * 0.35);
  stroke3(ctx, NEON_CYAN, s, lit);
  ctx.restore();
}
function neonNote(ctx, x, y, s, lit) {
  ctx.save(); ctx.translate(x, y);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.ellipse(-s * 0.55, s * 0.65, s * 0.32, s * 0.22, -0.4, 0, TAU);
  ctx.moveTo(-s * 0.25, s * 0.6); ctx.lineTo(-s * 0.25, -s * 0.9);
  ctx.moveTo(s * 0.85, s * 0.35); ctx.ellipse(s * 0.55, s * 0.4, s * 0.32, s * 0.22, -0.4, 0, TAU);
  ctx.moveTo(s * 0.85, s * 0.35); ctx.lineTo(s * 0.85, -s * 1.15);
  ctx.moveTo(-s * 0.25, -s * 0.9); ctx.lineTo(s * 0.85, -s * 1.15);
  ctx.moveTo(-s * 0.25, -s * 0.6); ctx.lineTo(s * 0.85, -s * 0.85);
  stroke3(ctx, NEON_PINK, s, lit);
  ctx.restore();
}
function neonJazz(ctx, x, y, s, lit) {
  ctx.save();
  ctx.font = `italic 700 ${Math.round(s * 1.45)}px "DejaVu Serif", Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const tw = ctx.measureText('JAZZ').width;
  if (lit === 0) {
    ctx.strokeStyle = 'rgba(30,30,36,0.9)'; ctx.lineWidth = Math.max(1, s * 0.04);
    ctx.beginPath(); ctx.moveTo(x - tw * 0.4, y - s * 1.8); ctx.lineTo(x - tw * 0.4, y - s * 0.95); ctx.moveTo(x + tw * 0.4, y - s * 1.8); ctx.lineTo(x + tw * 0.4, y - s * 0.95); ctx.stroke();
    ctx.fillStyle = 'rgba(14,8,16,0.55)';
    roundRect(ctx, x - tw * 0.75, y - s * 0.95, tw * 1.5, s * 1.9, s * 0.3); ctx.fill();
    ctx.strokeStyle = 'rgba(200,160,90,0.35)'; ctx.lineWidth = Math.max(1, s * 0.04); ctx.stroke();
    ctx.restore();
    return tw;
  }
  ctx.shadowColor = NEON_GOLD; ctx.shadowBlur = s * 0.7 * lit;
  ctx.fillStyle = rgba('#ffe7a8', lit); ctx.fillText('JAZZ', x, y);
  ctx.shadowBlur = s * 0.25 * lit;
  ctx.fillStyle = rgba('#fff8e8', lit); ctx.fillText('JAZZ', x, y);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = rgba('#ffb820', 0.8 * lit); ctx.lineWidth = Math.max(0.6, s * 0.035); ctx.strokeText('JAZZ', x, y);
  ctx.lineCap = 'round';
  ctx.beginPath(); glyphX(ctx, x - tw * 0.62, y, s * 0.2);
  stroke3(ctx, NEON_PINK, s * 0.6, lit);
  glyphO(ctx, x + tw * 0.62, y, s * 0.22);
  stroke3(ctx, NEON_CYAN, s * 0.6, lit);
  ctx.restore();
  return tw;
}
function neonText(ctx, draw, col, s, lit) {
  if (lit === 0) { ctx.strokeStyle = rgba(shade(col, -0.5), 0.9); ctx.lineWidth = s * 0.12; draw(); return; }
  ctx.strokeStyle = rgba(col, 0.35 * lit); ctx.lineWidth = s * 0.34; draw();
  ctx.strokeStyle = rgba(col, 0.9 * lit); ctx.lineWidth = s * 0.13; draw();
  ctx.strokeStyle = rgba(mix(col, '#ffffff', 0.75), lit); ctx.lineWidth = s * 0.05; draw();
}
function stroke3(ctx, col, s, lit) {
  if (lit === 0) { ctx.strokeStyle = rgba(shade(col, -0.55), 0.95); ctx.lineWidth = s * 0.1; ctx.stroke(); return; }
  ctx.strokeStyle = rgba(col, 0.3 * lit); ctx.lineWidth = s * 0.3; ctx.stroke();
  ctx.strokeStyle = rgba(col, 0.9 * lit); ctx.lineWidth = s * 0.11; ctx.stroke();
  ctx.strokeStyle = rgba(mix(col, '#ffffff', 0.75), lit); ctx.lineWidth = s * 0.04; ctx.stroke();
}

// ---------------------------------------------------------------- room

function paintRoom(c, L, R, M) {
  const { w, h, U, s, wb, sf, sb, stL, stR, trussY, valB, cw } = L;
  // brick walls
  bricks(c, 0, 0, w, wb + 2, U * 0.085, U * 0.032, '#7a3a2a', R, { mortar: '#2a1814' });
  c.fillStyle = vgrad(c, 0, wb, [[0, 'rgba(10,4,10,0.75)'], [0.4, 'rgba(20,8,14,0.35)'], [1, 'rgba(10,4,8,0.55)']]);
  c.fillRect(0, 0, w, wb);
  // high arched street-level windows (cut out; the sky is painted underneath)
  for (const wn of L.wins) {
    const arch = (inset) => {
      c.beginPath();
      c.moveTo(wn.x + inset, wn.y + wn.h - inset);
      c.lineTo(wn.x + inset, wn.y + wn.w / 2);
      c.arc(wn.x + wn.w / 2, wn.y + wn.w / 2, wn.w / 2 - inset, Math.PI, TAU);
      c.lineTo(wn.x + wn.w - inset, wn.y + wn.h - inset);
      c.closePath();
    };
    c.fillStyle = '#3a2a24'; arch(-U * 0.008); c.fill();
    c.save(); c.globalCompositeOperation = 'destination-out'; arch(0); c.fill(); c.restore();
    c.strokeStyle = '#141014'; c.lineWidth = U * 0.004;
    arch(0); c.stroke();
    c.beginPath(); c.moveTo(wn.x + wn.w / 2, wn.y); c.lineTo(wn.x + wn.w / 2, wn.y + wn.h);
    for (let k = 1; k < 4; k++) { c.moveTo(wn.x, wn.y + wn.w / 2 + k * (wn.h - wn.w / 2) / 4); c.lineTo(wn.x + wn.w, wn.y + wn.w / 2 + k * (wn.h - wn.w / 2) / 4); }
    c.lineWidth = U * 0.0025; c.stroke();
    c.fillStyle = '#5a4a40'; c.fillRect(wn.x - U * 0.01, wn.y + wn.h, wn.w + U * 0.02, U * 0.01);
  }
  // posters / frames on brick sides (only where there is room)
  for (let x = U * 0.32; x < stL - U * 0.2; x += U * 0.55) {
    framed(c, x - U * 0.07, h * 0.26, U * 0.14, U * 0.19, R, 'abstract', '#2a2420');
    framed(c, w - x - U * 0.07, h * 0.26, U * 0.14, U * 0.19, R, R() < 0.5 ? 'xo' : 'portrait', '#2a2420');
  }
  // sconces (static fixtures)
  for (const sc of L.sconces) {
    c.fillStyle = '#c8a050';
    roundRect(c, sc.x - U * 0.012, sc.y - U * 0.01, U * 0.024, U * 0.05, U * 0.006); c.fill();
    c.fillStyle = '#ffe0a0';
    c.beginPath(); c.moveTo(sc.x - U * 0.025, sc.y - U * 0.03); c.lineTo(sc.x + U * 0.025, sc.y - U * 0.03); c.lineTo(sc.x + U * 0.015, sc.y + U * 0.005); c.lineTo(sc.x - U * 0.015, sc.y + U * 0.005); c.fill();
  }
  // stage backdrop curtain
  c.save();
  c.fillStyle = folds(c, stL, stR, '#6a0f22', R, U * 0.045, 0.6, 0.22);
  c.fillRect(stL, 0, stR - stL, wb + 1);
  c.fillStyle = vgrad(c, 0, wb, [[0, 'rgba(0,0,0,0.6)'], [0.35, 'rgba(0,0,0,0.05)'], [0.85, 'rgba(0,0,0,0.25)'], [1, 'rgba(0,0,0,0.6)']]);
  c.fillRect(stL, 0, stR - stL, wb);
  c.restore();
  // stage platform (perspective boards)
  const P = persp(w, h, wb, h * 0.3);
  c.fillStyle = vgrad(c, wb, sf, [[0, '#4a2a14'], [1, '#8a5a2c']]);
  c.fillRect(0, wb, w, sf - wb);
  c.save(); c.beginPath(); c.rect(0, wb, w, sf - wb); c.clip();
  c.strokeStyle = 'rgba(30,14,6,0.55)'; c.lineWidth = Math.max(0.6, U * 0.0015);
  const zA = P.z(wb), zB = P.z(sf);
  for (let X = -12; X <= 12; X += 0.12) {
    c.beginPath(); c.moveTo(P.x(X * w / P.D, zA), wb); c.lineTo(P.x(X * w / P.D, zB), sf); c.stroke();
  }
  c.fillStyle = 'rgba(255,200,140,0.06)';
  for (let i = 0; i < 6; i++) c.fillRect(0, wb + (sf - wb) * (i / 6), w, Math.max(0.5, U * 0.001));
  c.restore();
  // band on the sides
  grandPiano(c, L.piano.x + U * 0.1, L.piano.y, L.piano.s * 0.95, R);
  micStand(c, stL + U * 0.04, wb + (sf - wb) * 0.8, s * 0.95);
  drumKit(c, L.drums.x, L.drums.y, L.drums.s * 0.95);
  uprightBass(c, L.bass.x, L.bass.y, L.bass.s * 0.95);
  // stage front face with X/O inlay panels and footlights housing
  c.fillStyle = vgrad(c, sf, sb, [[0, '#2a140c'], [1, '#120806']]);
  c.fillRect(0, sf, w, sb - sf);
  c.fillStyle = '#c8a050'; c.fillRect(0, sf, w, Math.max(1, U * 0.004));
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, sb - U * 0.004, w, U * 0.004);
  const ph = (sb - sf) * 0.62, pw = ph * 1.6, py = sf + (sb - sf) * 0.24;
  let ix = 0;
  for (let x = w / 2 - pw * 0.5 - Math.ceil(w / 2 / (pw * 1.25)) * pw * 1.25; x < w; x += pw * 1.25, ix++) {
    c.strokeStyle = 'rgba(200,160,80,0.45)'; c.lineWidth = Math.max(0.6, U * 0.0018);
    c.strokeRect(x, py, pw, ph);
    c.strokeStyle = 'rgba(200,160,80,0.3)'; c.lineWidth = Math.max(0.8, U * 0.003); c.lineCap = 'round';
    if (ix % 2) glyphX(c, x + pw / 2, py + ph / 2, ph * 0.25); else glyphO(c, x + pw / 2, py + ph / 2, ph * 0.27);
    c.stroke();
  }
  // club floor: dark polished boards in perspective
  const P2 = persp(w, h, sb, h * 0.45);
  c.fillStyle = vgrad(c, sb, h, [[0, '#1a0e0a'], [0.5, '#2e1a10'], [1, '#3a2214']]);
  c.fillRect(0, sb, w, h - sb);
  c.save(); c.beginPath(); c.rect(0, sb, w, h - sb); c.clip();
  const zS = P2.z(sb), zE = P2.z(h);
  c.lineWidth = Math.max(0.6, U * 0.0016);
  for (let X = -40; X <= 40; X++) {
    const xx = X * U * 0.09 / P2.D;
    c.strokeStyle = X % 3 ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.55)';
    c.beginPath(); c.moveTo(P2.x(xx * 1, zS), sb); c.lineTo(P2.x(xx, zE), h); c.stroke();
  }
  // board ends
  for (let k = 0; k < 9; k++) {
    const z = zE + (zS - zE) * Math.pow(k / 9, 1.5), y = P2.y(z);
    for (let X = -40; X <= 40; X += 1) {
      if ((X + k) % 3) continue;
      const xx = X * U * 0.09 / P2.D;
      c.strokeStyle = 'rgba(0,0,0,0.35)';
      c.beginPath(); c.moveTo(P2.x(xx, z), y); c.lineTo(P2.x(xx + U * 0.09 / P2.D, z), y); c.stroke();
    }
  }
  c.restore();
  // reflections of stage on the polished floor
  c.save(); c.globalCompositeOperation = 'screen';
  c.fillStyle = vgrad(c, sb, h, [[0, 'rgba(160,40,60,0.35)'], [0.4, 'rgba(120,30,50,0.1)'], [1, 'rgba(0,0,0,0)']]);
  c.fillRect(stL, sb, stR - stL, h - sb);
  c.restore();
  // tables + chairs
  for (const t of L.tables) {
    const k = t.s;
    bistroChair(c, t.x - k * 0.55 * t.flip, t.y - k * 0.04, k * 1.05, '#1a1012', t.flip);
    const ty = roundTable(c, t.x, t.y, k, t.back ? '#4a2418' : '#5a3020', false, '#141014');
    c.fillStyle = 'rgba(240,230,210,0.85)'; ellipse(c, t.x, ty, k * 0.22, k * 0.04); c.fill();
    candleCup(c, t.x + k * 0.12 * t.flip, ty + k * 0.02, k);
    cocktail(c, t.x - k * 0.2 * t.flip, ty + k * 0.03, k / 120, (t.x | 0) % 2);
    bistroChair(c, t.x + k * 0.62 * t.flip, t.y + k * 0.06, k * 1.1, '#1a1012', -t.flip);
  }
  // side swag curtains framing the stage
  const drape = (x0, dir) => {
    const x1 = x0 + cw * dir;
    const tieY = h * 0.5, tieX = x0 + cw * 0.38 * dir;
    c.save();
    c.beginPath();
    c.moveTo(x0, 0); c.lineTo(x1, 0);
    c.bezierCurveTo(x1, h * 0.2, tieX + cw * 0.12 * dir, tieY - h * 0.12, tieX, tieY);
    c.bezierCurveTo(tieX + cw * 0.05 * dir, tieY + h * 0.08, x0 + cw * 0.75 * dir, wb, x0 + cw * 0.85 * dir, sf);
    c.lineTo(x0 - cw * 0.05 * dir, sf);
    c.closePath();
    c.fillStyle = folds(c, Math.min(x0, x1), Math.max(x0, x1), '#9a1428', R, U * 0.028, 0.6, 0.3);
    c.fill();
    c.fillStyle = vgrad(c, 0, sf, [[0, 'rgba(0,0,0,0.5)'], [0.3, 'rgba(0,0,0,0)'], [0.48, 'rgba(0,0,0,0.25)'], [0.55, 'rgba(255,200,200,0.06)'], [1, 'rgba(0,0,0,0.35)']]);
    c.fill();
    c.restore();
    // gold rope tieback + tassel
    c.strokeStyle = '#e0b850'; c.lineWidth = U * 0.01; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0 - cw * 0.02 * dir, tieY - U * 0.01); c.quadraticCurveTo(tieX, tieY + U * 0.03, tieX + cw * 0.12 * dir, tieY - U * 0.005); c.stroke();
    c.fillStyle = '#c8962e';
    c.beginPath(); c.moveTo(tieX, tieY + U * 0.02); c.lineTo(tieX - U * 0.015, tieY + U * 0.08); c.lineTo(tieX + U * 0.015, tieY + U * 0.08); c.fill();
    c.fillStyle = '#f0d070'; circle(c, tieX, tieY + U * 0.02, U * 0.01); c.fill();
  };
  drape(stL - cw * 0.15, 1);
  drape(stR + cw * 0.15, -1);
  // valance with festoons and gold fringe
  const vt = trussY + U * 0.04, vh = valB - vt;
  c.fillStyle = folds(c, 0, w, '#8a1024', R, U * 0.03, 0.5, 0.2);
  c.fillRect(0, vt, w, vh * 0.55);
  const nF = Math.max(3, Math.round(w / (U * 0.32)));
  const fw = w / nF;
  for (let i = 0; i < nF; i++) {
    const x0 = i * fw, x1 = x0 + fw;
    c.beginPath();
    c.moveTo(x0, vt + vh * 0.3);
    c.quadraticCurveTo((x0 + x1) / 2, vt + vh * 1.45, x1, vt + vh * 0.3);
    c.lineTo(x1, vt); c.lineTo(x0, vt); c.closePath();
    const g = c.createLinearGradient(0, vt, 0, vt + vh);
    g.addColorStop(0, '#5a0a18'); g.addColorStop(0.55, '#b81c34'); g.addColorStop(0.8, '#8a1226'); g.addColorStop(1, '#4a0814');
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,170,170,0.18)'; c.lineWidth = U * 0.003;
    for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x0 + fw * 0.05 * k, vt + vh * 0.3); c.quadraticCurveTo((x0 + x1) / 2, vt + vh * (0.3 + k * 0.28), x1 - fw * 0.05 * k, vt + vh * 0.3); c.stroke(); }
    // fringe
    c.strokeStyle = '#d8a840'; c.lineWidth = Math.max(0.6, U * 0.0018);
    c.beginPath();
    for (let k = 0; k <= 30; k++) {
      const u = k / 30, px = x0 + u * fw, py = (1 - u) * (1 - u) * (vt + vh * 0.3) + 2 * (1 - u) * u * (vt + vh * 1.45) + u * u * (vt + vh * 0.3);
      c.moveTo(px, py); c.lineTo(px, py + U * 0.018);
    }
    c.stroke();
    c.strokeStyle = '#f0c860'; c.lineWidth = U * 0.005;
    c.beginPath();
    for (let k = 0; k <= 30; k++) { const u = k / 30, px = x0 + u * fw, py = (1 - u) * (1 - u) * (vt + vh * 0.3) + 2 * (1 - u) * u * (vt + vh * 1.45) + u * u * (vt + vh * 0.3); k ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.stroke();
    // tassel at joint
    c.fillStyle = '#c8962e';
    c.beginPath(); c.moveTo(x1, vt + vh * 0.25); c.lineTo(x1 - U * 0.012, vt + vh * 0.25 + U * 0.06); c.lineTo(x1 + U * 0.012, vt + vh * 0.25 + U * 0.06); c.fill();
    c.fillStyle = '#f0d070'; circle(c, x1, vt + vh * 0.26, U * 0.009); c.fill();
  }
  // truss
  c.fillStyle = '#0a0a0e'; c.fillRect(0, 0, w, trussY + U * 0.04);
  c.strokeStyle = '#3a3a44'; c.lineWidth = Math.max(1, U * 0.004);
  c.beginPath(); c.moveTo(0, trussY); c.lineTo(w, trussY); c.moveTo(0, trussY + U * 0.03); c.lineTo(w, trussY + U * 0.03);
  for (let x = 0; x < w; x += U * 0.03) { c.moveTo(x, trussY); c.lineTo(x + U * 0.015, trussY + U * 0.03); c.lineTo(x + U * 0.03, trussY); }
  c.stroke();
  // spot cans
  for (const cn of L.cans) {
    c.save(); c.translate(cn.x, cn.y);
    c.rotate((cn.x < w / 2 ? -1 : 1) * 0.35);
    c.fillStyle = '#16161c'; roundRect(c, -U * 0.018, -U * 0.005, U * 0.036, U * 0.055, U * 0.006); c.fill();
    c.fillStyle = '#2a2a34'; c.fillRect(-U * 0.02, U * 0.04, U * 0.04, U * 0.01);
    c.strokeStyle = '#333'; c.lineWidth = U * 0.003; c.beginPath(); c.arc(0, U * 0.005, U * 0.025, Math.PI, TAU); c.stroke();
    c.restore();
  }
}

// ---------------------------------------------------------------- export

function lampK(M) { return M.id === 'day' ? 0.75 : M.id === 'night' ? 1 : M.id === 'storm' ? 0.8 : M.id === 'boss' ? 0.7 : 0.75; }
function gel(i, M) {
  if (M.id === 'boss') return ['#ff2030', '#a020ff', '#ff4020'][i % 3];
  if (M.id === 'cosmic') return ['#a060ff', '#40c0ff', '#ff60c0'][i % 3];
  return ['#ffd08a', '#ff7ab0', '#8ab8ff', '#ffe0a0'][i % 4];
}

export default {
  id: 'club',
  name: { en: 'Jazz Club', sv: 'Jazzklubb' },
  palette: { bg: '#1a0f1f', accent: '#ffb300', ink: '#fff4e0' },
  musicStyle: 'jazz',

  drawBack(ctx, w, h, o = {}) {
    const M = moodOf(o), L = layout(w, h), R = rng((o.seed || 1) * 1013 + 1);
    const { U } = L;
    for (const wn of L.wins) paintSky(ctx, wn.x - 2, wn.y - 2, wn.w + 4, wn.h + 4, M.id, (o.seed || 1) + (wn.x | 0), { U, sun: { x: wn.x + wn.w * 0.6, y: wn.y + wn.h * 0.3 } });
    graded(ctx, w, h, M, (c) => paintRoom(c, L, R, M), { day: 1, night: 0.62, storm: 0.8, boss: 0.85, cosmic: 0.75 }[M.id]);
    const k = lampK(M);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // static stage beams (dusty light cones)
    L.cans.forEach((cn, i) => {
      if (i % 2 && !L.portrait) return;
      const tx = lerp(cn.x, w / 2, 0.45) + (i % 3 - 1) * U * 0.1, ty = L.sf;
      beam(ctx, cn.x, cn.y + U * 0.04, tx, ty, U * 0.012, U * 0.16, gel(i, M), 0.12 * k);
      sglow(ctx, tx, ty - U * 0.01, U * 0.22, gel(i, M), 0.22 * k, 0.25);
      sglow(ctx, cn.x, cn.y + U * 0.045, U * 0.04, '#ffffff', 0.7 * k);
    });
    // band lit
    sglow(ctx, L.piano.x + U * 0.25, L.piano.y - U * 0.15, U * 0.35, '#ffb070', 0.18 * k);
    sglow(ctx, L.drums.x, L.drums.y - U * 0.1, U * 0.3, '#ff6aa0', 0.15 * k);
    // footlights
    for (let x = U * 0.04; x < w; x += U * 0.08) {
      sglow(ctx, x, L.sf, U * 0.05, '#ffd8a0', 0.5 * k, 0.6);
      sglow(ctx, x, L.sf - U * 0.04, U * 0.1, '#ffb070', 0.08 * k, 1.2);
    }
    // glossy floor reflections (footlights, neon, sconces)
    for (let x = U * 0.04; x < w; x += U * 0.16) sglow(ctx, x, L.sb + (h - L.sb) * 0.3, U * 0.05, '#ffcf90', 0.12 * k, 3);
    sglow(ctx, L.neonL.x, L.sb + (h - L.sb) * 0.45, U * 0.08, NEON_CYAN, 0.16, 2.6);
    sglow(ctx, L.neonR.x, L.sb + (h - L.sb) * 0.45, U * 0.08, NEON_PINK, 0.16, 2.6);
    sglow(ctx, w / 2, L.sb + (h - L.sb) * 0.35, U * 0.6, '#ff8a70', 0.1 * k, 0.35);
    // candle light pools
    for (const cd of L.candles) {
      sglow(ctx, cd.x, cd.y, cd.s * 0.9, '#ff9a40', 0.32 * k, 0.6);
      sglow(ctx, cd.x, cd.y - cd.s * 0.05, cd.s * 0.35, '#ffcf80', 0.35 * k);
    }
    for (const sc of L.sconces) { sglow(ctx, sc.x, sc.y - U * 0.04, U * 0.16, '#ffb060', 0.45 * k, 1.4); sglow(ctx, sc.x, sc.y, U * 0.03, '#fff0c0', 0.8 * k); }
    // neon wash on brick
    sglow(ctx, L.neonL.x, L.neonL.y, U * 0.22, NEON_CYAN, 0.18);
    sglow(ctx, L.neonR.x, L.neonR.y, U * 0.22, NEON_PINK, 0.18);
    sglow(ctx, L.jazz.x, L.jazz.y, U * 0.25, NEON_GOLD, 0.12, 0.5);
    ctx.restore();
    // static smoky haze layers
    const sm = smokeSprite('#ffe8f0', 21);
    const RS = rng((o.seed || 1) + 404);
    ctx.save();
    for (let i = 0; i < 12; i++) {
      const r = U * (0.3 + RS() * 0.3);
      ctx.globalAlpha = 0.07;
      ctx.drawImage(sm, RS() * w - r, h * (0.1 + RS() * 0.5) - r * 0.4, r * 2, r * 0.8);
    }
    ctx.restore();
    moodFinish(ctx, w, h, M, o.seed || 1, { vig: 0.6 });
    // neon tubes (emissive) — static lit state; drawAnim adds buzz
    neonMartini(ctx, L.neonL.x, L.neonL.y, L.neonL.s, 0.9);
    neonNote(ctx, L.neonR.x, L.neonR.y, L.neonR.s, 0.9);
    neonJazz(ctx, L.jazz.x, L.jazz.y, L.jazz.s, 0);
    neonJazz(ctx, L.jazz.x, L.jazz.y, L.jazz.s, 0.95);
    // footlight bulbs
    ctx.fillStyle = '#fff4d8';
    for (let x = U * 0.04; x < w; x += U * 0.08) { ellipse(ctx, x, L.sf + U * 0.004, U * 0.007, U * 0.004); ctx.fill(); }
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const M = moodOf(o), L = layout(w, h), U = L.U;
    const k = lampK(M);
    const fl = M.id === 'storm' ? flash(t, o.seed || 1) : 0;
    // power flicker in storms
    const power = M.id === 'storm' ? (fl > 0.3 ? 0.4 : 1) * (0.9 + 0.1 * Math.sin(t * 37)) : 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // sweeping spotlight
    const cn = L.cans[Math.floor(L.cans.length / 2)];
    const sweep = Math.sin(t * 0.35) * 0.5 + Math.sin(t * 0.13) * 0.2;
    const tx = w / 2 + sweep * w * 0.55, ty = L.fy + U * 0.02;
    beam(ctx, cn.x, cn.y + U * 0.04, tx, ty, U * 0.012, U * 0.13, M.id === 'boss' ? '#ff3040' : '#fff0d0', 0.1 * k * power);
    sglow(ctx, tx, ty, U * 0.16, M.id === 'boss' ? '#ff3040' : '#fff0d0', 0.22 * k * power, 0.25);
    motes(ctx, Math.min(cn.x, tx) - U * 0.1, cn.y, Math.abs(tx - cn.x) + U * 0.2, ty - cn.y, t, 40, 7, U, '#fff2d8', 0.35 * power);
    // candles flicker
    const fs = glowSprite('#ff9a40');
    for (let i = 0; i < L.candles.length; i++) {
      const cd = L.candles[i];
      const f = 0.75 + 0.25 * noise1(t * 6 + i * 3.1, i) + 0.1 * noise1(t * 17 + i, 2);
      const r = cd.s * 0.3 * f;
      ctx.globalAlpha = 0.35 * f * power; ctx.drawImage(fs, cd.x - r, cd.y - cd.s * 0.07 - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < L.candles.length; i++) {
      const cd = L.candles[i], fr = cd.s * 0.022;
      const sway = noise1(t * 3 + i * 1.7, 5) * fr * 0.5;
      const hh = fr * (2.6 + noise1(t * 9 + i, 9) * 0.6);
      const fx = cd.x, fy = cd.y - cd.s * 0.085;
      ctx.beginPath();
      ctx.moveTo(fx - fr, fy);
      ctx.quadraticCurveTo(fx - fr, fy - hh * 0.5, fx + sway, fy - hh);
      ctx.quadraticCurveTo(fx + fr, fy - hh * 0.5, fx + fr, fy);
      ctx.arc(fx, fy, fr, 0, Math.PI);
      ctx.fillStyle = '#ffcc55'; ctx.fill();
      ctx.fillStyle = '#fff8e0'; ellipse(ctx, fx, fy - fr * 0.3, fr * 0.45, fr * 0.9); ctx.fill();
    }
    // neon buzz: occasional dropout of the note sign, glow pulsing
    const buzz = noise1(t * 2.3, 4) > 0.82 ? 0.15 + 0.3 * Math.abs(Math.sin(t * 60)) : 1;
    if (buzz < 1) {
      neonNote(ctx, L.neonR.x, L.neonR.y, L.neonR.s, 0);
      neonNote(ctx, L.neonR.x, L.neonR.y, L.neonR.s, buzz);
    }
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.1);
    sglow(ctx, L.neonL.x, L.neonL.y, U * 0.12, NEON_CYAN, 0.08 + pulse * 0.06);
    sglow(ctx, L.neonR.x, L.neonR.y, U * 0.12, NEON_PINK, (0.08 + (1 - pulse) * 0.06) * buzz);
    sglow(ctx, L.jazz.x, L.jazz.y, U * 0.14, NEON_GOLD, 0.06 + 0.05 * Math.sin(t * 3.3), 0.5);
    ctx.globalCompositeOperation = 'source-over';
    // drifting smoke
    const sm = smokeSprite(M.id === 'boss' ? '#ff8090' : '#e8e0ff', 23);
    const nS = o.quality === 0 ? 0 : 3;
    const S = parts('clubsmoke', 3, 4, o.seed || 1);
    for (let i = 0; i < nS; i++) {
      const r = U * (0.2 + S[i * 4 + 2] * 0.12);
      const x = ((S[i * 4] * (w + 2 * r) + t * U * (0.012 + S[i * 4 + 3] * 0.015)) % (w + 2 * r)) - r;
      const y = h * (0.15 + S[i * 4 + 1] * 0.55) + Math.sin(t * 0.2 + i) * U * 0.03;
      ctx.globalAlpha = 0.14;
      ctx.drawImage(sm, x - r, y - r * 0.45, r * 2, r * 0.9);
    }
    ctx.globalAlpha = 1;
    if (M.id === 'storm') {
      for (const wn of L.wins) {
        ctx.save(); ctx.beginPath(); ctx.rect(wn.x, wn.y, wn.w, wn.h); ctx.clip();
        rain(ctx, wn.x, wn.y, wn.w, wn.h, t, { n: 30, U, seed: 4, wind: 0.3 });
        if (fl > 0.02) { ctx.fillStyle = `rgba(220,230,255,${fl * 0.8})`; ctx.fillRect(wn.x, wn.y, wn.w, wn.h); }
        ctx.restore();
        if (fl > 0.02) { ctx.globalCompositeOperation = 'lighter'; beam(ctx, wn.x + wn.w / 2, wn.y + wn.h / 2, wn.x + wn.w / 2 + (wn.x < w / 2 ? 1 : -1) * U * 0.25, L.fy, wn.w * 0.4, U * 0.15, '#cfe0ff', fl * 0.25); ctx.globalCompositeOperation = 'source-over'; }
      }
      if (power < 1) { ctx.fillStyle = `rgba(0,0,10,${(1 - power) * 0.35})`; ctx.fillRect(0, 0, w, h); }
      flashOverlay(ctx, w, h, fl, 0.22);
    }
    ctx.restore();
    moodAnim(ctx, w, h, t, M, o.seed || 1);
  },

  drawFront(ctx, w, h, t, o = {}) {
    const M = moodOf(o);
    if (M.id === 'storm') {
      const f = flash(t, o.seed || 1);
      if (f > 0.05) flashOverlay(ctx, w, h, f, 0.12);
    }
  },
};
