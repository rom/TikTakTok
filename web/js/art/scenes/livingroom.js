// Cozy living room: crackling fireplace, wingback armchairs, bookshelves, Persian rug,
// curtained window onto a snowy garden, grandfather clock, lamps and houseplants.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, roundRect, curve, vgrad, hgrad, blob,
  geom, persp, moodOf, graded, sglow, glowSprite, moodFinish, moodAnim, parts, flash, flashOverlay,
  paintSky, planks, bricks, folds, pottedPlant, framed, books, rain, glassDrops, glyphX, glyphO, memo, leaf,
} from './_kitA.js';

const layout = memo((w, h) => {
  const g = geom(w, h);
  const { U } = g;
  const portrait = h > w * 1.1;
  const ceil = h * 0.07, wb = h * 0.68, rail = h * 0.5;
  const fpW = U * 0.4, fpH = U * 0.36;
  const fpX = Math.max(U * 0.24, w * 0.13);
  const fire = { x: fpX, y: wb - U * 0.02, w: fpW * 0.46, h: fpH * 0.46 };
  const winW = U * 0.3, winH = U * 0.4;
  const winX = w - Math.max(U * 0.24, w * 0.13);
  const win = { x: winX - winW / 2, y: Math.max(ceil + U * 0.08, wb - U * 0.62), w: winW, h: winH };
  const clock = { x: winX - U * 0.36, y: wb + U * 0.01, s: U * 0.62 };
  if (clock.x < w * 0.5 + U * 0.1) clock.x = Math.max(w * 0.5 + U * 0.12, winX - U * 0.36);
  const lampL = { x: fpX + U * 0.36, y: wb + U * 0.03, s: U * 0.5 };
  const shelves = [];
  for (let x = fpX - fpW / 2 - U * 0.26; x > -U * 0.25; x -= U * 0.26) shelves.push({ x, w: U * 0.24 });
  for (let x = win.x + win.w + U * 0.16; x < w + U * 0.02; x += U * 0.26) shelves.push({ x, w: U * 0.24 });
  return { ...g, portrait, ceil, wb, rail, fpW, fpH, fpX, fire, win, clock, lampL, shelves };
});

// ---------------------------------------------------------------- outside

function snowyGarden(c, L, R, M) {
  const { win, U } = L;
  const { x, y, w, h } = win;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  const gy = y + h * 0.68;
  const snowCol = M.id === 'storm' ? '#9aa4b0' : '#eef4fa';
  // distant hill + trees
  c.fillStyle = mix(snowCol, '#8aa0c0', 0.3);
  c.beginPath(); c.moveTo(x, gy); c.quadraticCurveTo(x + w * 0.4, gy - h * 0.12, x + w, gy - h * 0.04); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.fill();
  for (let i = 0; i < 6; i++) {
    const tx = x + (i + R() * 0.5) * w / 5, th = h * (0.15 + R() * 0.15), ty = gy - h * 0.04 + R() * h * 0.04;
    c.fillStyle = '#2a4a3e';
    c.beginPath(); c.moveTo(tx, ty - th); c.lineTo(tx + th * 0.35, ty); c.lineTo(tx - th * 0.35, ty); c.fill();
    if (M.id !== 'storm') {
      c.fillStyle = snowCol;
      for (let k = 0; k < 3; k++) { const yy = ty - th * (0.2 + k * 0.28); c.beginPath(); c.moveTo(tx, yy - th * 0.18); c.lineTo(tx + th * (0.22 - k * 0.05), yy); c.lineTo(tx - th * (0.22 - k * 0.05), yy); c.fill(); }
    }
  }
  // cottage across the garden with lit windows
  const hx = x + w * 0.62, hy = gy + h * 0.02;
  c.fillStyle = '#7a5a4a'; c.fillRect(hx, hy - h * 0.12, w * 0.22, h * 0.12);
  c.fillStyle = snowCol; c.beginPath(); c.moveTo(hx - w * 0.02, hy - h * 0.12); c.lineTo(hx + w * 0.11, hy - h * 0.22); c.lineTo(hx + w * 0.24, hy - h * 0.12); c.fill();
  c.fillStyle = M.id === 'day' ? '#4a5a6a' : '#ffc870';
  c.fillRect(hx + w * 0.03, hy - h * 0.09, w * 0.05, h * 0.04); c.fillRect(hx + w * 0.14, hy - h * 0.09, w * 0.05, h * 0.04);
  // snowy ground + fence
  c.fillStyle = vgrad(c, gy, y + h, [[0, snowCol], [1, shade(snowCol, -0.12)]]);
  c.fillRect(x, gy + h * 0.02, w, h);
  c.fillStyle = '#6a5040';
  for (let fx = x; fx < x + w; fx += w * 0.08) c.fillRect(fx, gy - h * 0.02, w * 0.02, h * 0.1);
  c.fillRect(x, gy + h * 0.01, w, h * 0.012);
  c.fillStyle = snowCol; for (let fx = x; fx < x + w; fx += w * 0.08) c.fillRect(fx - w * 0.003, gy - h * 0.025, w * 0.026, h * 0.01);
  c.restore();
}

// ---------------------------------------------------------------- props

function fireplace(c, L, R, U) {
  const { fpX: x, wb, fpW: W, fpH: H, fire } = L;
  // chimney breast (stone) up to the ceiling
  const cbW = W * 1.06;
  bricks(c, x - cbW / 2, L.ceil, cbW, wb - L.ceil, U * 0.07, U * 0.035, '#9a8a78', R, { mortar: '#5a5048' });
  c.fillStyle = hgrad(c, x - cbW / 2, x + cbW / 2, [[0, 'rgba(0,0,0,0.35)'], [0.15, 'rgba(0,0,0,0)'], [0.85, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.4)']]);
  c.fillRect(x - cbW / 2, L.ceil, cbW, wb - L.ceil);
  // painting above the mantel
  const pw = W * 0.66, ph = U * 0.2;
  framed(c, x - pw / 2, wb - H - U * 0.05 - ph, pw, ph, R, 'land', '#c8a040');
  // surround (white painted wood)
  const sx = x - W / 2, sy = wb - H;
  c.fillStyle = '#efe8dc'; c.fillRect(sx, sy, W, H);
  c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(sx + W * 0.05, sy + H * 0.12, W * 0.08, H * 0.88); c.fillRect(sx + W * 0.87, sy + H * 0.12, W * 0.08, H * 0.88);
  // carved X/O roundels on the frieze
  c.strokeStyle = 'rgba(150,130,100,0.6)'; c.lineWidth = Math.max(0.8, U * 0.0025); c.lineCap = 'round';
  for (let i = 0; i < 5; i++) { const px = sx + W * (0.2 + i * 0.15), py = sy + H * 0.08; if (i % 2) glyphO(c, px, py, U * 0.01); else glyphX(c, px, py, U * 0.009); c.stroke(); }
  // mantel shelf
  c.fillStyle = vgrad(c, sy - U * 0.025, sy, [[0, '#fffaf0'], [1, '#d8d0c0']]);
  c.fillRect(sx - W * 0.06, sy - U * 0.025, W * 1.12, U * 0.025);
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(sx - W * 0.04, sy, W * 1.08, U * 0.008);
  // firebox opening (arched) with soot
  const fx = fire.x - fire.w * 0.65, fw = fire.w * 1.3, fy = wb - fire.h * 1.45;
  c.fillStyle = '#2a201c';
  c.beginPath(); c.moveTo(fx, wb); c.lineTo(fx, fy + fw * 0.2); c.quadraticCurveTo(fire.x, fy - fw * 0.12, fx + fw, fy + fw * 0.2); c.lineTo(fx + fw, wb); c.fill();
  c.fillStyle = vgrad(c, fy, wb, [[0, '#0a0606'], [0.6, '#1a0e08'], [1, '#3a1a0a']]);
  c.beginPath(); c.moveTo(fx + fw * 0.06, wb); c.lineTo(fx + fw * 0.06, fy + fw * 0.22); c.quadraticCurveTo(fire.x, fy - fw * 0.02, fx + fw * 0.94, fy + fw * 0.22); c.lineTo(fx + fw * 0.94, wb); c.fill();
  // back bricks in the firebox
  c.save(); c.clip();
  c.strokeStyle = 'rgba(120,50,20,0.35)'; c.lineWidth = Math.max(0.5, U * 0.0015);
  for (let yy = fy; yy < wb; yy += U * 0.018) { c.beginPath(); c.moveTo(fx, yy); c.lineTo(fx + fw, yy); c.stroke(); }
  c.restore();
  // logs + grate
  c.fillStyle = '#4a2a16';
  c.save(); c.translate(fire.x, wb - U * 0.022); c.rotate(-0.12); roundRect(c, -fire.w * 0.45, -U * 0.012, fire.w * 0.9, U * 0.024, U * 0.012); c.fill(); c.restore();
  c.save(); c.translate(fire.x, wb - U * 0.03); c.rotate(0.18); roundRect(c, -fire.w * 0.4, -U * 0.011, fire.w * 0.8, U * 0.022, U * 0.011); c.fill(); c.restore();
  c.fillStyle = '#c86a2a'; ellipse(c, fire.x - fire.w * 0.42, wb - U * 0.03, U * 0.008, U * 0.011); c.fill();
  c.strokeStyle = '#141010'; c.lineWidth = U * 0.004;
  c.beginPath(); c.moveTo(fire.x - fire.w * 0.5, wb - U * 0.008); c.lineTo(fire.x + fire.w * 0.5, wb - U * 0.008);
  for (let i = 0; i <= 6; i++) { const gx = fire.x - fire.w * 0.45 + i * fire.w * 0.15; c.moveTo(gx, wb - U * 0.008); c.lineTo(gx, wb - U * 0.03); }
  c.stroke();
  // hearth
  c.fillStyle = vgrad(c, wb, wb + U * 0.035, [[0, '#6a5a50'], [1, '#3a302a']]);
  c.fillRect(sx - W * 0.08, wb, W * 1.16, U * 0.035);
  c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(sx - W * 0.08, wb, W * 1.16, U * 0.004);
  // fire tools + basket of logs
  const tx = sx + W * 1.0;
  c.strokeStyle = '#2a2a2a'; c.lineWidth = U * 0.004;
  c.beginPath(); c.moveTo(tx, wb + U * 0.03); c.lineTo(tx, wb - U * 0.14); c.moveTo(tx - U * 0.01, wb + U * 0.03); c.lineTo(tx - U * 0.012, wb - U * 0.12); c.stroke();
  c.fillStyle = '#c8a050'; circle(c, tx, wb - U * 0.145, U * 0.007); c.fill();
  const bx = sx - W * 0.02, by = wb + U * 0.04;
  c.fillStyle = '#8a6a3a'; roundRect(c, bx - U * 0.05, by - U * 0.05, U * 0.08, U * 0.05, U * 0.01); c.fill();
  c.strokeStyle = 'rgba(60,40,20,0.6)'; c.lineWidth = Math.max(0.5, U * 0.0015);
  for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(bx - U * 0.05 + i * U * 0.016, by - U * 0.05); c.lineTo(bx - U * 0.05 + i * U * 0.016, by); c.stroke(); }
  for (let i = 0; i < 3; i++) { c.fillStyle = '#6a4a2a'; ellipse(c, bx - U * 0.03 + i * U * 0.02, by - U * 0.055, U * 0.01, U * 0.009); c.fill(); c.fillStyle = '#c8a070'; ellipse(c, bx - U * 0.03 + i * U * 0.02, by - U * 0.055, U * 0.006, U * 0.005); c.fill(); }
  // mantel décor: candles, small clock, photo, trailing ivy
  const my = sy - U * 0.025;
  for (const [cxp, chh] of [[0.12, 0.06], [0.18, 0.045], [0.86, 0.055]]) {
    c.fillStyle = '#fff4e0'; c.fillRect(sx + W * cxp - U * 0.006, my - U * chh, U * 0.012, U * chh);
    c.fillStyle = '#c8a050'; c.fillRect(sx + W * cxp - U * 0.01, my - U * 0.006, U * 0.02, U * 0.006);
  }
  c.fillStyle = '#5a3a22'; roundRect(c, x - U * 0.03, my - U * 0.055, U * 0.06, U * 0.055, U * 0.02); c.fill();
  c.fillStyle = '#f8f0e0'; circle(c, x, my - U * 0.032, U * 0.016); c.fill();
  c.strokeStyle = '#2a2a2a'; c.lineWidth = Math.max(0.6, U * 0.0015);
  c.beginPath(); c.moveTo(x, my - U * 0.032); c.lineTo(x + U * 0.008, my - U * 0.036); c.moveTo(x, my - U * 0.032); c.lineTo(x, my - U * 0.044); c.stroke();
  framed(c, sx + W * 0.64, my - U * 0.06, U * 0.045, U * 0.06, R, 'portrait', '#8a6a3a');
  c.strokeStyle = '#3a6a2a'; c.lineWidth = Math.max(0.6, U * 0.0015);
  for (let k = 0; k < 2; k++) {
    const ivx = sx + W * (0.28 + k * 0.08);
    c.beginPath(); c.moveTo(ivx, my); c.quadraticCurveTo(ivx - U * 0.02, my + U * 0.05, ivx + U * 0.005, my + U * 0.1); c.stroke();
    for (let i = 0; i < 6; i++) leaf(c, ivx - U * 0.01 + Math.sin(i) * U * 0.008, my + i * U * 0.016, U * 0.014, U * 0.006, 1.2 + (i % 2) * 1.2, i % 2 ? '#3f7a34' : '#57a34a');
  }
  c.fillStyle = '#7a5a8a'; roundRect(c, sx + W * 0.25, my - U * 0.03, U * 0.035, U * 0.03, U * 0.006); c.fill();
}

function wingback(c, x, y, s, col, flip) {
  c.save(); c.translate(x, y); c.scale(flip * s / 200, s / 200);
  c.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(c, 0, 0, 110, 14); c.fill();
  // legs
  c.fillStyle = '#3a2214'; c.fillRect(-78, -20, 10, 20); c.fillRect(66, -20, 10, 20); c.fillRect(-40, -18, 8, 16);
  // back with wings
  const g = c.createLinearGradient(-90, 0, 90, 0);
  g.addColorStop(0, shade(col, -0.45)); g.addColorStop(0.45, shade(col, 0.12)); g.addColorStop(1, shade(col, -0.4));
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-72, -80); c.bezierCurveTo(-80, -180, -60, -230, 0, -232); c.bezierCurveTo(60, -230, 80, -180, 72, -80); c.closePath(); c.fill();
  c.fillStyle = shade(col, -0.2);
  c.beginPath(); c.moveTo(-72, -150); c.bezierCurveTo(-100, -170, -104, -120, -92, -90); c.lineTo(-72, -80); c.fill();
  c.beginPath(); c.moveTo(72, -150); c.bezierCurveTo(100, -170, 104, -120, 92, -90); c.lineTo(72, -80); c.fill();
  // tufting
  c.fillStyle = rgba(shade(col, -0.5), 0.6);
  for (let r = 0; r < 3; r++) for (let k = -2; k <= 2; k++) { circle(c, k * 22 + (r % 2) * 11, -200 + r * 32, 2.5); c.fill(); }
  // seat cushion
  c.fillStyle = vgrad(c, -100, -60, [[0, shade(col, 0.2)], [1, shade(col, -0.25)]]);
  roundRect(c, -70, -100, 140, 36, 14); c.fill();
  // rolled arms
  for (const ax of [-1, 1]) {
    c.fillStyle = shade(col, -0.1);
    roundRect(c, ax * 70 - 22, -118, 44, 100, 18); c.fill();
    c.fillStyle = shade(col, 0.15);
    ellipse(c, ax * 70, -116, 24, 14); c.fill();
    c.strokeStyle = rgba(shade(col, -0.5), 0.6); c.lineWidth = 2; ellipse(c, ax * 70, -116, 12, 7); c.stroke();
  }
  // skirt
  c.fillStyle = shade(col, -0.3); c.fillRect(-90, -30, 180, 14);
  // throw blanket (tartan) over one arm
  c.save();
  c.beginPath(); c.moveTo(48, -132); c.quadraticCurveTo(92, -140, 96, -100); c.lineTo(92, -30); c.lineTo(58, -40); c.quadraticCurveTo(60, -90, 48, -132); c.closePath();
  c.fillStyle = '#c8a050'; c.fill(); c.clip();
  c.fillStyle = 'rgba(160,30,40,0.6)'; for (let i = 0; i < 6; i++) c.fillRect(44, -136 + i * 18, 60, 6);
  c.fillStyle = 'rgba(30,60,40,0.5)'; for (let i = 0; i < 5; i++) c.fillRect(50 + i * 10, -140, 4, 120);
  c.restore();
  c.restore();
}

function grandfatherClock(c, C, U) {
  const { x, y, s } = C;
  c.save(); c.translate(x, y);
  const k = s / 600; c.scale(k, k);
  c.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(c, 0, 0, 80, 10); c.fill();
  const wood = (x0, x1) => { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#2a140a'); g.addColorStop(0.4, '#7a3e1e'); g.addColorStop(0.7, '#5a2a12'); g.addColorStop(1, '#1e0e06'); return g; };
  // base
  c.fillStyle = wood(-62, 62); c.fillRect(-62, -150, 124, 150);
  c.fillStyle = '#1a0a04'; c.fillRect(-66, -8, 132, 8);
  c.strokeStyle = 'rgba(220,160,90,0.35)'; c.lineWidth = 2; c.strokeRect(-44, -130, 88, 100);
  // trunk with glass door
  c.fillStyle = wood(-46, 46); c.fillRect(-46, -430, 92, 284);
  c.fillStyle = '#120804'; roundRect(c, -30, -410, 60, 240, 26); c.fill();
  c.fillStyle = 'rgba(200,220,255,0.08)'; roundRect(c, -30, -410, 60, 240, 26); c.fill();
  c.strokeStyle = '#c8a050'; c.lineWidth = 3; roundRect(c, -30, -410, 60, 240, 26); c.stroke();
  // weights (static)
  c.fillStyle = '#c8a050';
  c.fillRect(-18, -360, 9, 48); c.fillRect(9, -330, 9, 48);
  // hood
  c.fillStyle = wood(-60, 60); c.fillRect(-60, -560, 120, 132);
  c.fillStyle = '#1a0a04'; c.fillRect(-64, -432, 128, 8);
  c.beginPath(); c.moveTo(-64, -560); c.quadraticCurveTo(-40, -610, 0, -600); c.quadraticCurveTo(40, -610, 64, -560); c.closePath(); c.fillStyle = wood(-64, 64); c.fill();
  c.fillStyle = '#c8a050'; circle(c, 0, -612, 8); c.fill(); circle(c, -56, -566, 5); c.fill(); circle(c, 56, -566, 5); c.fill();
  // face
  c.fillStyle = '#d8b060'; c.fillRect(-48, -548, 96, 108);
  c.fillStyle = '#f8f0dc'; circle(c, 0, -494, 42); c.fill();
  c.strokeStyle = '#2a2a2a'; c.lineWidth = 2;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 34, -494 + Math.sin(a) * 34); c.lineTo(Math.cos(a) * 40, -494 + Math.sin(a) * 40); c.stroke(); }
  c.lineWidth = 3.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, -494); c.lineTo(18, -506); c.moveTo(0, -494); c.lineTo(-6, -526); c.stroke();
  // moon dial arch
  c.fillStyle = '#2a3a6a'; c.beginPath(); c.arc(0, -548, 30, Math.PI, TAU); c.fill();
  c.fillStyle = '#f8e8b0'; circle(c, -10, -560, 9); c.fill();
  c.fillStyle = '#ffffff'; circle(c, 12, -556, 2); c.fill(); circle(c, 18, -566, 1.5); c.fill();
  c.restore();
}

function floorLamp(c, Lp, U, on) {
  const { x, y, s } = Lp;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(c, x, y, s * 0.12, s * 0.02); c.fill();
  c.fillStyle = '#2a2a2a'; ellipse(c, x, y - s * 0.01, s * 0.08, s * 0.018); c.fill();
  c.strokeStyle = '#8a6a3a'; c.lineWidth = s * 0.012;
  c.beginPath(); c.moveTo(x, y - s * 0.01); c.lineTo(x, y - s * 0.78); c.stroke();
  // shade
  const sy = y - s * 0.95;
  c.beginPath(); c.moveTo(x - s * 0.08, sy); c.lineTo(x + s * 0.08, sy); c.lineTo(x + s * 0.14, sy + s * 0.17); c.lineTo(x - s * 0.14, sy + s * 0.17); c.closePath();
  c.fillStyle = vgrad(c, sy, sy + s * 0.17, [[0, on ? '#ffe0a0' : '#d8c8a0'], [1, on ? '#ffc870' : '#b8a880']]); c.fill();
  c.strokeStyle = '#a07a40'; c.lineWidth = Math.max(0.6, s * 0.004); c.stroke();
  c.fillStyle = '#c8a050'; c.fillRect(x - s * 0.14, sy + s * 0.165, s * 0.28, s * 0.008);
  c.restore();
  return { x, y: sy + s * 0.12 };
}

function sideTable(c, x, y, s, R) {
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(c, x, y, s * 0.4, s * 0.06); c.fill();
  c.fillStyle = '#4a2814';
  c.fillRect(x - s * 0.3, y - s * 0.6, s * 0.04, s * 0.6); c.fillRect(x + s * 0.26, y - s * 0.6, s * 0.04, s * 0.6);
  c.fillStyle = '#6a3a1e'; c.fillRect(x - s * 0.36, y - s * 0.64, s * 0.72, s * 0.05);
  // tea cup & book stack
  c.fillStyle = '#7a1e22'; c.fillRect(x - s * 0.28, y - s * 0.7, s * 0.3, s * 0.05);
  c.fillStyle = '#1e3a6a'; c.fillRect(x - s * 0.26, y - s * 0.74, s * 0.27, s * 0.04);
  c.fillStyle = '#f8f4ee'; roundRect(c, x + s * 0.08, y - s * 0.73, s * 0.1, s * 0.08, s * 0.02); c.fill();
  c.fillStyle = '#f0ece4'; ellipse(c, x + s * 0.13, y - s * 0.65, s * 0.1, s * 0.02); c.fill();
  c.restore();
}

function bookshelf(c, x, y0, y1, w, R, U) {
  c.save();
  c.fillStyle = '#3a1e0e'; c.fillRect(x, y0, w, y1 - y0);
  c.fillStyle = '#5a3018'; c.fillRect(x - U * 0.008, y0 - U * 0.02, w + U * 0.016, U * 0.02);
  const n = Math.max(3, Math.round((y1 - y0) / (U * 0.11)));
  const sh = (y1 - y0 - U * 0.02) / n;
  for (let i = 0; i < n; i++) {
    const sy = y0 + U * 0.01 + i * sh;
    c.fillStyle = '#1e0e06'; c.fillRect(x + U * 0.012, sy, w - U * 0.024, sh - U * 0.012);
    books(c, x + U * 0.016, x + w - U * 0.016, sy + sh - U * 0.012, sh * 0.85, R);
    if (R() < 0.3) { c.fillStyle = '#e8e0d0'; roundRect(c, x + w * 0.7, sy + sh * 0.45, w * 0.15, sh * 0.45, U * 0.01); c.fill(); }
    c.fillStyle = '#5a3018'; c.fillRect(x, sy + sh - U * 0.012, w, U * 0.012);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + U * 0.012, sy, w - U * 0.024, U * 0.01);
  }
  c.fillStyle = hgrad(c, x, x + w, [[0, 'rgba(0,0,0,0.3)'], [0.1, 'rgba(0,0,0,0)'], [0.9, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.3)']]);
  c.fillRect(x, y0, w, y1 - y0);
  c.restore();
}

function rug(c, L, R) {
  const { w, h, U, wb } = L;
  const yTop = h * 0.76, yBot = h * 1.04;
  const tw = Math.min(w * 0.7, U * 1.2), bw = tw * 1.35;
  const quad = (inset) => {
    const it = inset, ib = inset * 1.35;
    c.beginPath();
    c.moveTo(w / 2 - tw / 2 + it, yTop + it * 0.3); c.lineTo(w / 2 + tw / 2 - it, yTop + it * 0.3);
    c.lineTo(w / 2 + bw / 2 - ib, yBot - ib * 0.4); c.lineTo(w / 2 - bw / 2 + ib, yBot - ib * 0.4); c.closePath();
  };
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.3)'; quad(-U * 0.01); c.fill();
  quad(0); c.fillStyle = '#7a1a22'; c.fill();
  quad(U * 0.02); c.fillStyle = '#1e2a4a'; c.fill();
  // border band with X/O motifs
  quad(U * 0.03); c.fillStyle = '#c89a4a'; c.fill();
  quad(U * 0.065); c.fillStyle = '#8a1e26'; c.fill();
  quad(U * 0.075); c.fillStyle = '#1e2a4a'; c.fill();
  c.save(); quad(U * 0.03); c.clip();
  c.strokeStyle = '#7a1a22'; c.lineWidth = U * 0.005; c.lineCap = 'round';
  const nM = Math.round(tw / (U * 0.06));
  for (let i = 0; i < nM; i++) {
    const u = (i + 0.5) / nM;
    const px = w / 2 - tw / 2 + U * 0.045 + u * (tw - U * 0.09), py = yTop + U * 0.026;
    if (i % 2) glyphO(c, px, py, U * 0.008); else glyphX(c, px, py, U * 0.008);
    c.stroke();
  }
  c.restore();
  // field: medallion and floral scatter
  c.save(); quad(U * 0.085); c.clip();
  c.fillStyle = '#8a1e26'; quad(U * 0.085); c.fill();
  const cy = (yTop + yBot) / 2 + U * 0.01;
  const map = (u, v) => { const yy = lerp(yTop, yBot, v); const half = lerp(tw, bw, v) / 2; return [w / 2 + (u - 0.5) * 2 * half, yy]; };
  // field lattice of small diamonds and rosettes
  for (let j = 1; j < 8; j++) for (let i = 1; i < 14; i++) {
    const [px, py] = map(i / 14, j / 8);
    const sc = lerp(0.8, 1.2, j / 8) * U * 0.012;
    c.fillStyle = (i + j) % 2 ? '#c89a4a' : '#e8d8b0';
    c.globalAlpha = 0.6;
    c.beginPath(); c.moveTo(px, py - sc * 0.6); c.lineTo(px + sc, py); c.lineTo(px, py + sc * 0.6); c.lineTo(px - sc, py); c.closePath(); c.fill();
    c.fillStyle = '#1e2a4a'; circle(c, px, py, sc * 0.22); c.fill();
  }
  c.globalAlpha = 1;
  // central medallion: lobed star
  const star = (rx, ry, n, inner, col) => {
    c.beginPath();
    for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * TAU, rr = i % 2 ? inner : 1; c[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(a) * rx * rr, cy + Math.sin(a) * ry * rr); }
    c.closePath(); c.fillStyle = col; c.fill();
  };
  const ry0 = (yBot - yTop) * 0.34;
  star(tw * 0.3, ry0, 12, 0.82, '#1e2a4a');
  star(tw * 0.22, ry0 * 0.72, 8, 0.75, '#c89a4a');
  star(tw * 0.15, ry0 * 0.5, 8, 0.7, '#7a1a22');
  star(tw * 0.07, ry0 * 0.24, 4, 0.5, '#e8d8b0');
  c.strokeStyle = 'rgba(232,216,176,0.6)'; c.lineWidth = Math.max(0.6, U * 0.002);
  c.beginPath(); c.ellipse(w / 2, cy, tw * 0.25, ry0 * 0.82, 0, 0, TAU); c.stroke();
  // corner spandrels
  for (const [u, v] of [[0.08, 0.12], [0.92, 0.12], [0.08, 0.88], [0.92, 0.88]]) {
    const [px, py] = map(u, v);
    c.fillStyle = '#1e2a4a'; ellipse(c, px, py, tw * 0.07, (yBot - yTop) * 0.12); c.fill();
    c.fillStyle = '#c89a4a'; ellipse(c, px, py, tw * 0.035, (yBot - yTop) * 0.06); c.fill();
  }
  c.globalAlpha = 1;
  // pile texture/sheen
  c.fillStyle = vgrad(c, yTop, yBot, [[0, 'rgba(0,0,0,0.3)'], [1, 'rgba(255,220,180,0.05)']]);
  c.fillRect(0, yTop, w, yBot - yTop);
  c.restore();
  // fringe
  c.strokeStyle = '#e8dcc0'; c.lineWidth = Math.max(0.6, U * 0.0018);
  c.beginPath();
  for (let x = w / 2 - tw / 2; x < w / 2 + tw / 2; x += U * 0.006) { c.moveTo(x, yTop); c.lineTo(x + (R() - 0.5) * U * 0.003, yTop - U * 0.012); }
  c.stroke();
  c.restore();
}

// ---------------------------------------------------------------- room

function paintRoom(c, L, R, M) {
  const { w, h, U, ceil, wb, rail, win } = L;
  // wallpaper: warm green with a damask-ish repeat
  c.fillStyle = vgrad(c, ceil, rail, [[0, '#2e4a3a'], [1, '#3a5a46']]); c.fillRect(0, ceil, w, rail - ceil);
  c.save(); c.beginPath(); c.rect(0, ceil, w, rail - ceil); c.clip();
  const st = U * 0.09;
  c.fillStyle = 'rgba(220,200,150,0.12)';
  for (let y = ceil; y < rail + st; y += st) for (let x = ((y - ceil) / st % 2) * st / 2; x < w + st; x += st) {
    c.beginPath(); c.moveTo(x, y - st * 0.3); c.quadraticCurveTo(x + st * 0.18, y, x, y + st * 0.3); c.quadraticCurveTo(x - st * 0.18, y, x, y - st * 0.3); c.fill();
    circle(c, x, y - st * 0.38, st * 0.04); c.fill();
  }
  c.restore();
  // dado rail + panelled wainscot
  c.fillStyle = vgrad(c, rail, wb, [[0, '#e8dfcc'], [1, '#cfc4ae']]); c.fillRect(0, rail, w, wb - rail);
  for (let x = (w / 2) % (U * 0.18) - U * 0.18; x < w; x += U * 0.18) {
    c.strokeStyle = 'rgba(120,100,70,0.35)'; c.lineWidth = Math.max(0.8, U * 0.002);
    c.strokeRect(x + U * 0.02, rail + U * 0.03, U * 0.14, wb - rail - U * 0.07);
    c.strokeStyle = 'rgba(255,255,255,0.4)'; c.strokeRect(x + U * 0.022, rail + U * 0.032, U * 0.14, wb - rail - U * 0.07);
  }
  c.fillStyle = '#b8a888'; c.fillRect(0, rail - U * 0.008, w, U * 0.014);
  c.fillStyle = '#f2ece0'; c.fillRect(0, rail - U * 0.008, w, U * 0.004);
  c.fillStyle = '#5a4030'; c.fillRect(0, wb - U * 0.03, w, U * 0.03);
  // ceiling with beams
  c.fillStyle = vgrad(c, 0, ceil, [[0, '#e8dcc4'], [1, '#d8c8a8']]); c.fillRect(0, 0, w, ceil);
  c.fillStyle = '#4a2e1a'; c.fillRect(0, ceil - U * 0.03, w, U * 0.035);
  c.fillStyle = 'rgba(255,220,170,0.15)'; c.fillRect(0, ceil - U * 0.03, w, U * 0.005);
  for (let x = (w / 2) % (U * 0.35); x < w; x += U * 0.35) { c.fillStyle = '#3a2212'; c.fillRect(x - U * 0.02, 0, U * 0.04, ceil - U * 0.03); c.fillStyle = 'rgba(255,220,170,0.1)'; c.fillRect(x - U * 0.02, 0, U * 0.006, ceil - U * 0.03); }
  // gallery of frames on the centre wall
  const kinds = ['land', 'xo', 'portrait', 'abstract', 'land'];
  let ki = 0;
  for (let x = w / 2 - U * 0.42; x < w / 2 + U * 0.35; x += U * 0.2) framed(c, x, ceil + U * 0.08 + (ki % 2) * U * 0.04, U * 0.13, U * 0.16, R, kinds[ki++ % 5], ki % 2 ? '#c8a040' : '#2a2018');
  // bookshelves (where there is room)
  for (const S of L.shelves) bookshelf(c, S.x, ceil + U * 0.02, wb + U * 0.02, S.w, R, U);
  // window: frame, cut panes, curtains, window seat
  const fr = U * 0.016;
  c.fillStyle = '#f2ece0'; c.fillRect(win.x - fr, win.y - fr, win.w + fr * 2, win.h + fr * 2);
  c.save(); c.globalCompositeOperation = 'destination-out';
  for (const p of panes(L)) c.fillRect(p.x, p.y, p.w, p.h);
  c.restore();
  c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(win.x, win.y, win.w, U * 0.006);
  c.fillStyle = vgrad(c, win.y + win.h, win.y + win.h + U * 0.03, [[0, '#fffaf0'], [1, '#c8c0b0']]);
  c.fillRect(win.x - fr * 2, win.y + win.h, win.w + fr * 4, U * 0.025);
  // seat cushion under the window
  c.fillStyle = '#7a2a3a'; roundRect(c, win.x - fr, win.y + win.h + U * 0.06, win.w + fr * 2, U * 0.04, U * 0.015); c.fill();
  c.fillStyle = '#e0c060'; ellipse(c, win.x + win.w * 0.2, win.y + win.h + U * 0.05, U * 0.035, U * 0.025, -0.2); c.fill();
  c.fillStyle = '#3a5a7a'; ellipse(c, win.x + win.w * 0.78, win.y + win.h + U * 0.052, U * 0.032, U * 0.024, 0.2); c.fill();
  // curtains (rose velvet) with pelmet
  const cw = win.w * 0.34;
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? win.x - fr * 3 - cw * 0.35 : win.x + win.w + fr * 3 + cw * 0.35;
    const x1 = x0 - side * cw;
    const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
    c.beginPath();
    c.moveTo(x0, win.y - U * 0.04); c.lineTo(x1, win.y - U * 0.04);
    c.quadraticCurveTo(x1 + side * cw * 0.2, win.y + win.h * 0.6, x1 - side * cw * 0.15, win.y + win.h + U * 0.12);
    c.lineTo(x0, win.y + win.h + U * 0.12); c.closePath();
    c.fillStyle = folds(c, xa - cw * 0.2, xb + cw * 0.2, '#a03a4a', R, U * 0.03, 0.55, 0.25); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.15)'; c.fill();
  }
  c.fillStyle = '#6a2030'; c.fillRect(win.x - fr * 3 - cw * 0.4, win.y - U * 0.06, win.w + fr * 6 + cw * 0.8, U * 0.04);
  c.fillStyle = '#c8a050'; c.fillRect(win.x - fr * 3 - cw * 0.4, win.y - U * 0.022, win.w + fr * 6 + cw * 0.8, U * 0.005);
  // small framed pictures beside the window
  if (win.x - U * 0.25 > w * 0.5) framed(c, win.x - cw - U * 0.17, win.y + U * 0.05, U * 0.09, U * 0.11, R, 'xo', '#2a2018');
  // floor: oak boards in perspective
  const P = persp(w, h, wb, h * 0.3);
  c.fillStyle = vgrad(c, wb, h, [[0, '#5a3418'], [1, '#8a5428']]); c.fillRect(0, wb, w, h - wb);
  c.save(); c.beginPath(); c.rect(0, wb, w, h - wb); c.clip();
  const zS = P.z(wb), zE = P.z(h);
  const bwW = U * 0.06 / P.D;
  for (let k = -80; k <= 80; k++) {
    const X0 = k * bwW;
    c.strokeStyle = 'rgba(30,14,4,0.55)'; c.lineWidth = Math.max(0.6, U * 0.0014);
    c.beginPath(); c.moveTo(P.x(X0, zS), wb); c.lineTo(P.x(X0, zE), h); c.stroke();
    // staggered board ends
    for (let j = 0; j < 4; j++) {
      const z = lerp(zE, zS, ((k * 0.37 + j * 0.29) % 1 + 1) % 1);
      c.beginPath(); c.moveTo(P.x(X0, z), P.y(z)); c.lineTo(P.x(X0 + bwW, z), P.y(z)); c.stroke();
    }
    c.fillStyle = rgba('#ffffff', 0.02 + (Math.abs(k * 7) % 5) * 0.008);
    c.beginPath(); c.moveTo(P.x(X0, zS), wb); c.lineTo(P.x(X0 + bwW, zS), wb); c.lineTo(P.x(X0 + bwW, zE), h); c.lineTo(P.x(X0, zE), h); c.fill();
  }
  c.restore();
  c.fillStyle = vgrad(c, wb, h, [[0, 'rgba(20,8,0,0.45)'], [0.5, 'rgba(0,0,0,0)']]); c.fillRect(0, wb, w, h - wb);
  rug(c, L, R);
  // fireplace, clock, lamp, chairs, plants
  fireplace(c, L, R, U);
  grandfatherClock(c, L.clock, U);
  floorLamp(c, L.lampL, U, true);
  sideTable(c, L.lampL.x + U * 0.02, h * 0.8, U * 0.12, R);
  wingback(c, L.fpX + U * 0.3, h * 0.84, U * 0.3, '#8a2a36', -1);
  wingback(c, L.win.x + L.win.w * 0.2 - U * 0.1, h * 0.85, U * 0.3, '#2a5a6a', 1);
  pottedPlant(c, L.fpX - L.fpW / 2 - U * 0.06, wb + U * 0.05, U * 0.32, R, 'snake', '#e8e0d0');
  pottedPlant(c, Math.min(w - U * 0.06, win.x + win.w + U * 0.24), wb + U * 0.06, U * 0.42, R, 'monstera', '#3a5a6a');
  // cat basket by the fire (empty — the cat is a character!)
  const kx = L.fpX - U * 0.02, ky = h * 0.77;
  c.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(c, kx, ky + U * 0.01, U * 0.08, U * 0.015); c.fill();
  c.fillStyle = '#9a6a3a'; ellipse(c, kx, ky, U * 0.075, U * 0.028); c.fill();
  c.fillStyle = '#c84a5a'; ellipse(c, kx, ky - U * 0.006, U * 0.06, U * 0.018); c.fill();
  c.fillStyle = '#b8864a'; c.fillRect(kx - U * 0.075, ky, U * 0.15, U * 0.02);
  c.strokeStyle = 'rgba(80,50,20,0.5)'; c.lineWidth = Math.max(0.5, U * 0.0015);
  for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(kx - U * 0.07 + i * U * 0.02, ky); c.lineTo(kx - U * 0.07 + i * U * 0.02, ky + U * 0.02); c.stroke(); }
  // ball of yarn (tiny X/O easter egg: knitting needles crossing)
  c.fillStyle = '#5a8ad8'; circle(c, kx + U * 0.1, ky + U * 0.012, U * 0.012); c.fill();
  c.strokeStyle = '#d8c8a0'; c.lineWidth = U * 0.002; glyphX(c, kx + U * 0.1, ky + U * 0.004, U * 0.014); c.stroke();
}

function panes(L) {
  const { win, U } = L;
  const bar = U * 0.01;
  const out = [];
  const cols = 2, rows = 3;
  const pw = (win.w - bar * (cols - 1)) / cols, ph = (win.h - bar * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) out.push({ x: win.x + k * (pw + bar), y: win.y + r * (ph + bar), w: pw, h: ph });
  return out;
}

// ---------------------------------------------------------------- export

const lampK = (M) => ({ day: 0.55, night: 1, storm: 0.9, boss: 0.7, cosmic: 0.8 }[M.id]);

export default {
  id: 'livingroom',
  name: { en: 'Cozy Living Room', sv: 'Mysiga vardagsrummet' },
  palette: { bg: '#2a1a12', accent: '#ff9a3c', ink: '#fff6e8' },
  musicStyle: 'cozy',

  drawBack(ctx, w, h, o = {}) {
    const M = moodOf(o), L = layout(w, h), seed = o.seed || 1, U = L.U;
    const R = rng(seed * 389 + 11);
    const { win } = L;
    paintSky(ctx, win.x, win.y, win.w, win.h * 0.75, M.id, seed, { U: U * 0.8, sun: { x: win.x + win.w * 0.7, y: win.y + win.h * 0.2 } });
    graded(ctx, w, h, M, (c) => snowyGarden(c, L, rng(seed * 17), M), { day: 1, night: 0.9, storm: 1, boss: 1, cosmic: 0.9 }[M.id]);
    if (M.id !== 'day') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const hx = win.x + win.w * 0.73, hy = win.y + win.h * 0.68;
      sglow(ctx, hx, hy, U * 0.05, '#ffb050', 0.5);
      ctx.restore();
    }
    graded(ctx, w, h, M, (c) => paintRoom(c, L, R, M), { day: 1, night: 0.92, storm: 0.9, boss: 0.9, cosmic: 0.85 }[M.id]);
    const k = lampK(M);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const F = L.fire;
    // firelight: warm wash over the left half of the room + floor pool
    sglow(ctx, F.x, F.y - F.h * 0.4, U * 0.9, '#ff7a20', 0.18 + 0.14 * k, 1, 1);
    sglow(ctx, F.x, L.wb + U * 0.08, U * 0.5, '#ff9a40', 0.2 + 0.15 * k, 0.35, 1);
    if (M.id !== 'day') sglow(ctx, w * 0.5, h * 0.4, Math.max(w, h) * 0.6, '#ff8a30', 0.08 * k, 0.8, 1);
    // lamp light
    const lp = { x: L.lampL.x, y: L.lampL.y - L.lampL.s * 0.83 };
    sglow(ctx, lp.x, lp.y, U * 0.45, '#ffc070', 0.32 * k, 1, 1);
    sglow(ctx, lp.x, lp.y + U * 0.05, U * 0.12, '#fff0c0', 0.4 * k, 1.2);
    // window daylight / moonlight
    if (M.id === 'day') sglow(ctx, win.x + win.w / 2, win.y + win.h / 2, U * 0.6, '#e8f4ff', 0.18, 1, 1);
    else if (M.id === 'night') sglow(ctx, win.x + win.w / 2, win.y + win.h / 2, U * 0.4, '#6a88d8', 0.15, 1, 1);
    ctx.restore();
    moodFinish(ctx, w, h, M, seed, { vig: M.id === 'day' ? 0.35 : 0.55 });
    // lit lamp shade on top
    floorLamp(ctx, L.lampL, U, true);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    sglow(ctx, lp.x, lp.y - U * 0.01, U * 0.08, '#ffd890', 0.5 * k, 0.8);
    ctx.restore();
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const M = moodOf(o), L = layout(w, h), U = L.U, seed = o.seed || 1;
    const { win } = L;
    const fl = M.id === 'storm' ? flash(t, seed) : 0;
    // outside: snow (day/night/cosmic/boss as ash) or rain (storm)
    ctx.save();
    ctx.beginPath(); for (const p of panes(L)) ctx.rect(p.x, p.y, p.w, p.h); ctx.clip();
    if (M.id === 'storm') {
      rain(ctx, win.x, win.y, win.w, win.h, t, { n: 50, U, seed, wind: 0.35, len: 0.04 });
      if (fl > 0.02) { ctx.fillStyle = `rgba(220,230,255,${fl * 0.75})`; ctx.fillRect(win.x, win.y, win.w, win.h); }
      glassDrops(ctx, win.x, win.y, win.w, win.h, t, { n: 26, U, seed });
    } else {
      const S = parts('snow', 60, 4, seed);
      ctx.fillStyle = M.id === 'boss' ? 'rgba(255,160,140,0.8)' : M.id === 'cosmic' ? 'rgba(220,200,255,0.85)' : 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      for (let i = 0; i < 60; i++) {
        const y = win.y + ((S[i * 4 + 1] + t * (0.04 + S[i * 4 + 2] * 0.05)) % 1) * win.h;
        const x = win.x + ((S[i * 4] + Math.sin(t * 0.7 + i) * 0.02 + 1) % 1) * win.w;
        const r = U * (0.0015 + S[i * 4 + 3] * 0.003);
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
    }
    ctx.restore();
    // fire
    const F = L.fire;
    const base = F.y;
    const flames = 7;
    ctx.save();
    const FC = M.id === 'boss' ? ['#8a0830', '#ff2a4a', '#ff9a7a', '#ffe8e0'] : M.id === 'cosmic' ? ['#3a20c0', '#6a5aff', '#a0e0ff', '#ffffff'] : ['#ff3a10', '#ff8a20', '#ffd860', '#fff6d0'];
    const layers = [[FC[0], 1, 0.95], [FC[1], 0.75, 0.95], [FC[2], 0.48, 1], [FC[3], 0.25, 0.9]];
    for (const [col, sc, al] of layers) {
      ctx.fillStyle = col; ctx.globalAlpha = al;
      ctx.beginPath();
      for (let i = 0; i < flames; i++) {
        const u = (i + 0.5) / flames - 0.5;
        const fx = F.x + u * F.w * 0.85 * (0.6 + sc * 0.4);
        const hh = F.h * sc * (0.55 + 0.45 * Math.cos(u * 2.6)) * (0.75 + 0.35 * noise1(t * 4 + i * 2.3, i));
        const fw = F.w * 0.13 * (0.7 + sc * 0.5);
        const sway = noise1(t * 3 + i * 1.7, 7 + i) * F.w * 0.06;
        ctx.moveTo(fx - fw, base);
        ctx.bezierCurveTo(fx - fw * 1.1, base - hh * 0.45, fx + sway - fw * 0.4, base - hh * 0.7, fx + sway * 1.6, base - hh);
        ctx.bezierCurveTo(fx + sway + fw * 0.4, base - hh * 0.7, fx + fw * 1.1, base - hh * 0.45, fx + fw, base);
        ctx.closePath();
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // embers
    const E = parts('ember', 24, 4, seed);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#ffb040';
    for (let i = 0; i < 24; i++) {
      const life = (E[i * 4] + t * (0.3 + E[i * 4 + 1] * 0.4)) % 1;
      const x = F.x + (E[i * 4 + 2] - 0.5) * F.w * 0.7 + Math.sin(t * 3 + i) * F.w * 0.08 * life;
      const y = base - life * F.h * 1.5;
      const r = U * (0.0015 + E[i * 4 + 3] * 0.002);
      ctx.globalAlpha = (1 - life) * 0.9;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    // flickering firelight on the room
    const flick = 0.75 + 0.25 * noise1(t * 5, 3) + 0.1 * noise1(t * 13, 5);
    const fcol = M.id === 'boss' ? '#ff2a4a' : M.id === 'cosmic' ? '#6a7aff' : '#ff8a2a';
    sglow(ctx, F.x, F.y - F.h * 0.3, F.w * 1.1, fcol, 0.4 * flick);
    sglow(ctx, F.x, F.y - F.h * 0.5, U * 0.22, fcol, (M.id === 'day' ? 0.08 : 0.16) * flick, 1, 1);
    // lamp breathing glow
    const lp = { x: L.lampL.x, y: L.lampL.y - L.lampL.s * 0.83 };
    sglow(ctx, lp.x, lp.y, U * 0.12, '#ffd890', 0.08 + 0.02 * Math.sin(t * 1.3));
    ctx.restore();
    // grandfather clock pendulum
    const C = L.clock, k = C.s / 600;
    const ang = Math.sin(t * Math.PI) * 0.12;
    ctx.save();
    ctx.translate(C.x, C.y - 400 * k);
    ctx.beginPath(); ctx.rect(-28 * k, -8 * k, 56 * k, 236 * k); ctx.clip();
    ctx.rotate(ang);
    ctx.strokeStyle = '#b8903a'; ctx.lineWidth = Math.max(1, 3 * k);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 175 * k); ctx.stroke();
    const g = ctx.createRadialGradient(-5 * k, 180 * k, 2 * k, 0, 185 * k, 22 * k);
    g.addColorStop(0, '#fff0b0'); g.addColorStop(0.5, '#d8a840'); g.addColorStop(1, '#6a4a10');
    ctx.fillStyle = g; circle(ctx, 0, 185 * k, 20 * k); ctx.fill();
    ctx.restore();
    if (M.id === 'storm') flashOverlay(ctx, w, h, fl, 0.15);
    moodAnim(ctx, w, h, t, M, seed);
  },

  drawFront() {},
};
