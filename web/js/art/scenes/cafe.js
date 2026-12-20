// Parisian café: big shop window onto a Haussmann street, striped awning, chalkboard
// menu, chrome-and-brass espresso machine, pastry case, Edison bulbs, checkered floor.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, roundRect, curve, vgrad, hgrad,
  geom, persp, moodOf, graded, sglow, glowSprite, smokeSprite, moodFinish, moodAnim, parts, flash, flashOverlay,
  paintSky, planks, pottedPlant, framed, bistroChair, roundTable, edisonBulb, rain, glassDrops, glyphX, glyphO, memo, motes,
} from './_kitA.js';

const layout = memo((w, h) => {
  const g = geom(w, h);
  const { U } = g;
  const portrait = h > w * 1.1;
  const ceil = h * 0.05, wb = h * 0.66, rail = h * 0.44;
  const win = { x: U * 0.04, y: h * 0.1, w: Math.min(w * 0.4, U * 0.62), h: h * 0.5 };
  win.tr = win.y + win.h * 0.2; // transom bar
  const nP = 3;
  const bar = U * 0.012;
  const panes = [];
  for (let i = 0; i < nP; i++) {
    const pw = (win.w - bar * (nP + 1)) / nP;
    const px = win.x + bar + i * (pw + bar);
    panes.push({ x: px, y: win.y + bar, w: pw, h: win.tr - win.y - bar * 1.5, top: true });
    panes.push({ x: px, y: win.tr + bar * 0.5, w: pw, h: win.y + win.h - win.tr - bar * 1.5, top: false });
  }
  const cx0 = Math.max(w * 0.6, w - U * 0.72);
  const counter = { x: cx0, top: h * 0.585, base: h * 0.71 };
  const espresso = { x: cx0 + U * 0.17, y: counter.top, s: U * 0.2 };
  const pastry = { x: cx0 + U * 0.33, y: counter.top, w: Math.min(U * 0.3, w - cx0 - U * 0.36), h: U * 0.11 };
  const board = { x: cx0 + U * 0.04, y: h * 0.12, w: Math.min(U * 0.4, w - cx0 - U * 0.08), h: U * 0.25 };
  const bulbs = [];
  const nb = Math.max(4, Math.round(w / (U * 0.2)));
  const R = rng(9);
  for (let i = 0; i < nb; i++) bulbs.push({ x: (i + 0.5) * (w / nb) + (R() - 0.5) * U * 0.04, len: U * (0.04 + R() * 0.09) + h * 0.02, s: U * 0.026 });
  const tables = [];
  for (let x = U * 0.17; x < Math.min(win.x + win.w, w * 0.3); x += U * 0.42) tables.push({ x, y: h * 0.8, s: U * 0.16 });
  if (w > U * 1.6) tables.push({ x: w * 0.5 - U * 0.0, y: h * 0.78, s: U * 0.14, hidden: true });
  return { ...g, portrait, ceil, wb, rail, win, panes, counter, espresso, pastry, board, bulbs, tables };
});

// ---------------------------------------------------------------- outside (street)

function street(c, L, R, M) {
  const { win, U, w, h } = L;
  const x0 = win.x, x1 = win.x + win.w, y0 = win.y, y1 = win.y + win.h;
  c.save();
  c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
  // opposite Haussmann building
  const bTop = y0 + (y1 - y0) * 0.05, gnd = y1 - (y1 - y0) * 0.12;
  c.fillStyle = vgrad(c, bTop, gnd, [[0, '#e8dcc0'], [1, '#c8b898']]);
  c.fillRect(x0, bTop, x1 - x0, gnd - bTop);
  const fw = U * 0.11, fh = (gnd - bTop) / 3.2;
  for (let fx = x0 - fw * 0.3; fx < x1; fx += fw) {
    for (let r = 0; r < 4; r++) {
      const wy = bTop + r * fh - fh * 0.55, wx = fx + fw * 0.25, ww = fw * 0.5, wh = fh * 0.62;
      // stone moulding
      c.fillStyle = '#b8a888'; c.fillRect(wx - U * 0.006, wy - U * 0.01, ww + U * 0.012, U * 0.008);
      c.fillStyle = '#2a3440'; c.fillRect(wx, wy, ww, wh);
      c.fillStyle = 'rgba(160,190,220,0.35)'; c.fillRect(wx, wy, ww * 0.5, wh);
      c.strokeStyle = '#e8e0d0'; c.lineWidth = Math.max(0.6, U * 0.0018);
      c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.moveTo(wx, wy + wh * 0.4); c.lineTo(wx + ww, wy + wh * 0.4); c.stroke();
      // shutters
      c.fillStyle = '#5a7a8a'; c.fillRect(wx - ww * 0.32, wy, ww * 0.3, wh); c.fillRect(wx + ww * 1.02, wy, ww * 0.3, wh);
      // wrought iron balcony
      c.strokeStyle = '#1a1a1e'; c.lineWidth = Math.max(0.6, U * 0.0015);
      c.beginPath(); c.moveTo(wx - ww * 0.1, wy + wh * 0.62); c.lineTo(wx + ww * 1.1, wy + wh * 0.62);
      for (let k = 0; k <= 8; k++) { const bx = wx - ww * 0.1 + k * ww * 1.2 / 8; c.moveTo(bx, wy + wh * 0.62); c.lineTo(bx, wy + wh); }
      c.moveTo(wx - ww * 0.1, wy + wh); c.lineTo(wx + ww * 1.1, wy + wh); c.stroke();
      if (r === 1) { for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#d83a4a' : '#3f8a3a'; circle(c, wx + k * ww * 0.3, wy + wh * 0.6, U * 0.006); c.fill(); } }
    }
  }
  // ground floor shop opposite with awning
  c.fillStyle = '#3a3030'; c.fillRect(x0, gnd - fh * 0.75, x1 - x0, fh * 0.75);
  c.fillStyle = 'rgba(255,220,150,0.5)'; c.fillRect(x0 + U * 0.03, gnd - fh * 0.6, U * 0.1, fh * 0.5);
  c.fillRect(x0 + U * 0.2, gnd - fh * 0.6, U * 0.12, fh * 0.5);
  // pavement + street
  c.fillStyle = '#7a7880'; c.fillRect(x0, gnd, x1 - x0, y1 - gnd);
  c.fillStyle = '#5a5860'; c.fillRect(x0, gnd + (y1 - gnd) * 0.35, x1 - x0, (y1 - gnd) * 0.65);
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1;
  for (let x = x0; x < x1; x += U * 0.02) { c.beginPath(); c.moveTo(x, gnd + (y1 - gnd) * 0.35); c.lineTo(x - U * 0.01, y1); c.stroke(); }
  // street lamp
  const lx = x0 + (x1 - x0) * 0.72;
  c.fillStyle = '#1a2a24';
  c.fillRect(lx - U * 0.004, y0 + (y1 - y0) * 0.25, U * 0.008, gnd - y0 - (y1 - y0) * 0.25);
  c.beginPath(); c.moveTo(lx - U * 0.018, y0 + (y1 - y0) * 0.25); c.lineTo(lx + U * 0.018, y0 + (y1 - y0) * 0.25); c.lineTo(lx + U * 0.01, y0 + (y1 - y0) * 0.17); c.lineTo(lx - U * 0.01, y0 + (y1 - y0) * 0.17); c.fill();
  c.fillStyle = '#f8e8b8'; c.fillRect(lx - U * 0.011, y0 + (y1 - y0) * 0.18, U * 0.022, U * 0.03);
  // a parked bicycle
  const bx = x0 + (x1 - x0) * 0.3, by = gnd + U * 0.012, br = U * 0.018;
  c.strokeStyle = '#1a1a1a'; c.lineWidth = Math.max(0.8, U * 0.002);
  circle(c, bx, by - br, br); c.stroke(); circle(c, bx + br * 2.6, by - br, br); c.stroke();
  c.beginPath(); c.moveTo(bx, by - br); c.lineTo(bx + br * 1.1, by - br * 2.2); c.lineTo(bx + br * 2.6, by - br); c.lineTo(bx + br * 1.3, by - br); c.lineTo(bx + br * 1.1, by - br * 2.2); c.moveTo(bx + br * 2.2, by - br * 2.4); c.lineTo(bx + br * 2.6, by - br); c.stroke();
  c.fillStyle = '#c84a3a'; c.fillRect(bx + br * 2, by - br * 2.7, br * 0.8, br * 0.5);
  // awning (outside, top of the window) with scalloped edge
  const ay = y0, ah = (y1 - y0) * 0.13;
  const sw = U * 0.04;
  for (let x = x0, i = 0; x < x1; x += sw, i++) {
    c.fillStyle = i % 2 ? '#f4ece0' : '#b8202e';
    c.beginPath(); c.moveTo(x, ay); c.lineTo(x + sw, ay); c.lineTo(x + sw, ay + ah); c.quadraticCurveTo(x + sw / 2, ay + ah + sw * 0.6, x, ay + ah); c.fill();
  }
  c.fillStyle = vgrad(c, ay, ay + ah, [[0, 'rgba(0,0,0,0.4)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(x0, ay, x1 - x0, ah);
  // atmospheric haze across the street
  c.fillStyle = 'rgba(200,215,230,0.15)'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.restore();
}

// ---------------------------------------------------------------- interior

function espressoMachine(c, x, y, s) {
  c.save(); c.translate(x, y);
  const k = s / 200;
  c.scale(k, k);
  c.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(c, 0, 0, 110, 8); c.fill();
  const chrome = (x0, x1) => { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#5a5a64'); g.addColorStop(0.2, '#e8e8f0'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(0.55, '#9a9aa6'); g.addColorStop(0.8, '#dcdce6'); g.addColorStop(1, '#4a4a54'); return g; };
  const brass = (x0, x1) => { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#7a5a1a'); g.addColorStop(0.3, '#f8d878'); g.addColorStop(0.6, '#c89a3a'); g.addColorStop(1, '#6a4a14'); return g; };
  // base body
  c.fillStyle = chrome(-100, 100); roundRect(c, -100, -110, 200, 110, 10); c.fill();
  c.fillStyle = '#8a1a24'; roundRect(c, -90, -100, 180, 50, 6); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(-88, -98, 176, 8);
  // X/O inlay on the panel
  c.strokeStyle = '#f0d070'; c.lineWidth = 4; c.lineCap = 'round';
  glyphX(c, -30, -75, 9); c.stroke(); glyphO(c, 0, -75, 10); c.stroke(); glyphX(c, 30, -75, 9); c.stroke();
  // drip tray
  c.fillStyle = '#2a2a30'; c.fillRect(-92, -26, 184, 14);
  c.fillStyle = chrome(-92, 92); c.fillRect(-92, -30, 184, 5);
  // group heads + portafilters
  for (const gx of [-50, 50]) {
    c.fillStyle = chrome(gx - 16, gx + 16); c.fillRect(gx - 16, -50, 32, 14);
    c.fillStyle = '#1a1a1e'; roundRect(c, gx - 6, -40, 52 * Math.sign(gx || 1), 8, 4); c.fill();
    c.fillStyle = chrome(gx - 12, gx + 12); c.fillRect(gx - 12, -38, 24, 8);
    // cup
    c.fillStyle = '#f8f4ee'; roundRect(c, gx - 10, -30 - 14, 20, 14, 3); c.fill();
  }
  // dome boiler with eagle
  c.fillStyle = brass(-80, 80);
  c.beginPath(); c.moveTo(-80, -110); c.bezierCurveTo(-80, -190, 80, -190, 80, -110); c.closePath(); c.fill();
  c.fillStyle = chrome(-84, 84); c.fillRect(-84, -116, 168, 8);
  c.fillStyle = 'rgba(255,255,255,0.4)'; ellipse(c, -30, -160, 14, 22, 0.5); c.fill();
  c.fillStyle = brass(-14, 14); c.fillRect(-4, -200, 8, 30); circle(c, 0, -205, 9); c.fill();
  // eagle wings
  c.fillStyle = brass(-40, 40);
  c.beginPath(); c.moveTo(0, -210); c.quadraticCurveTo(-30, -240, -46, -222); c.quadraticCurveTo(-26, -218, -8, -200); c.fill();
  c.beginPath(); c.moveTo(0, -210); c.quadraticCurveTo(30, -240, 46, -222); c.quadraticCurveTo(26, -218, 8, -200); c.fill();
  // pressure gauge
  c.fillStyle = '#f8f0e0'; circle(c, 55, -138, 13); c.fill();
  c.strokeStyle = '#c89a3a'; c.lineWidth = 3; c.stroke();
  c.strokeStyle = '#c03030'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(55, -138); c.lineTo(62, -145); c.stroke();
  // steam wand
  c.strokeStyle = chrome(-100, -80); c.lineWidth = 5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-90, -100); c.lineTo(-108, -100); c.lineTo(-112, -40); c.stroke();
  c.restore();
}

function pastryCase(c, P, R, U) {
  const { x, y, w, h } = P;
  if (w < U * 0.08) return;
  c.save();
  // base
  c.fillStyle = '#2a1a12'; c.fillRect(x, y - h * 0.12, w, h * 0.12);
  // glass box
  c.fillStyle = 'rgba(220,235,240,0.2)';
  c.beginPath(); c.moveTo(x, y - h * 0.12); c.lineTo(x, y - h); c.lineTo(x + w, y - h); c.lineTo(x + w, y - h * 0.12); c.fill();
  // shelves
  for (let s = 0; s < 2; s++) {
    const sy = y - h * 0.14 - s * h * 0.42;
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(x + U * 0.004, sy, w - U * 0.008, U * 0.003);
    let px = x + U * 0.015;
    while (px < x + w - U * 0.03) {
      const k = R();
      if (s === 0 && k < 0.4) { // croissant
        c.fillStyle = '#d8902a';
        c.beginPath(); c.ellipse(px + U * 0.015, sy - U * 0.008, U * 0.017, U * 0.009, 0, Math.PI, TAU); c.fill();
        c.strokeStyle = '#a0601a'; c.lineWidth = Math.max(0.5, U * 0.0015);
        for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(px + U * 0.015 + i * U * 0.007, sy - U * 0.016); c.lineTo(px + U * 0.015 + i * U * 0.006, sy); c.stroke(); }
        c.fillStyle = 'rgba(255,240,200,0.5)'; ellipse(c, px + U * 0.01, sy - U * 0.012, U * 0.006, U * 0.002); c.fill();
        px += U * 0.036;
      } else if (k < 0.75) { // macarons
        const cols = ['#f0a0c0', '#a0d8a0', '#f8e08a', '#b8a0e0', '#f8c090', '#8ac8f0'];
        for (let i = 0; i < 3; i++) {
          const mc = cols[Math.floor(R() * cols.length)], mx = px + i * U * 0.013 + U * 0.006;
          c.fillStyle = mc; ellipse(c, mx, sy - U * 0.009, U * 0.006, U * 0.0035); c.fill();
          c.fillStyle = '#fff4e8'; c.fillRect(mx - U * 0.005, sy - U * 0.007, U * 0.01, U * 0.002);
          c.fillStyle = shade(mc, -0.1); ellipse(c, mx, sy - U * 0.0035, U * 0.006, U * 0.0032); c.fill();
        }
        px += U * 0.044;
      } else { // tart / éclair
        if (R() < 0.5) {
          c.fillStyle = '#c8883a'; c.fillRect(px, sy - U * 0.008, U * 0.03, U * 0.008);
          c.fillStyle = '#e83a4a'; for (let i = 0; i < 5; i++) { circle(c, px + U * 0.004 + i * U * 0.0055, sy - U * 0.01, U * 0.003); c.fill(); }
        } else {
          c.fillStyle = '#d8a050'; roundRect(c, px, sy - U * 0.009, U * 0.034, U * 0.009, U * 0.004); c.fill();
          c.fillStyle = '#4a2410'; roundRect(c, px, sy - U * 0.011, U * 0.034, U * 0.004, U * 0.002); c.fill();
        }
        px += U * 0.04;
      }
    }
  }
  // glass highlights + frame
  c.strokeStyle = '#c8a050'; c.lineWidth = Math.max(1, U * 0.003);
  c.strokeRect(x, y - h, w, h * 0.88);
  c.fillStyle = 'rgba(255,255,255,0.18)';
  c.beginPath(); c.moveTo(x + w * 0.1, y - h); c.lineTo(x + w * 0.22, y - h); c.lineTo(x + w * 0.08, y - h * 0.12); c.lineTo(x - w * 0.02, y - h * 0.12); c.fill();
  c.restore();
}

function chalkboard(c, B, R, U) {
  const { x, y, w, h } = B;
  if (w < U * 0.1) return;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x + U * 0.008, y + U * 0.01, w, h);
  c.fillStyle = '#5a3a20'; c.fillRect(x - U * 0.012, y - U * 0.012, w + U * 0.024, h + U * 0.024);
  c.fillStyle = '#8a6040'; c.fillRect(x - U * 0.012, y - U * 0.012, w + U * 0.024, U * 0.004);
  c.fillStyle = vgrad(c, y, y + h, [[0, '#2a3430'], [1, '#1e2622']]); c.fillRect(x, y, w, h);
  // chalk smudges
  for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(255,255,255,0.03)'; ellipse(c, x + R() * w, y + R() * h, U * 0.05, U * 0.02, R()); c.fill(); }
  c.strokeStyle = 'rgba(240,240,230,0.85)'; c.lineCap = 'round'; c.lineJoin = 'round';
  // title squiggle
  c.lineWidth = Math.max(1, U * 0.003);
  c.beginPath();
  const tx = x + w * 0.18, ty = y + h * 0.15;
  for (let i = 0; i <= 40; i++) { const px = tx + i * w * 0.016, py = ty + Math.sin(i * 1.3) * h * 0.035 + Math.sin(i * 0.4) * h * 0.01; i ? c.lineTo(px, py) : c.moveTo(px, py); }
  c.stroke();
  // menu lines with prices
  c.lineWidth = Math.max(0.8, U * 0.0018);
  for (let r = 0; r < 5; r++) {
    const ly = y + h * (0.33 + r * 0.12);
    c.beginPath();
    const len = w * (0.35 + R() * 0.25);
    for (let i = 0; i <= 24; i++) { const px = x + w * 0.08 + (i / 24) * len, py = ly + Math.sin(i * 2.1 + r) * h * 0.012; i ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.stroke();
    c.setLineDash([U * 0.002, U * 0.006]); c.beginPath(); c.moveTo(x + w * 0.08 + len + U * 0.01, ly); c.lineTo(x + w * 0.75, ly); c.stroke(); c.setLineDash([]);
    c.beginPath(); for (let i = 0; i <= 8; i++) { const px = x + w * 0.78 + i * w * 0.016, py = ly + Math.sin(i * 2.7) * h * 0.015; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke();
  }
  // chalk cup drawing + tic-tac-toe doodle (easter egg)
  c.strokeStyle = 'rgba(255,220,170,0.85)';
  const cx = x + w * 0.88, cy = y + h * 0.16, cs = h * 0.07;
  c.beginPath(); c.moveTo(cx - cs, cy); c.lineTo(cx - cs * 0.8, cy + cs); c.lineTo(cx + cs * 0.8, cy + cs); c.lineTo(cx + cs, cy); c.stroke();
  c.beginPath(); c.arc(cx + cs * 1.1, cy + cs * 0.4, cs * 0.35, -1.4, 1.4); c.stroke();
  c.beginPath(); c.moveTo(cx - cs * 0.3, cy - cs * 0.3); c.quadraticCurveTo(cx - cs * 0.6, cy - cs * 0.8, cx - cs * 0.2, cy - cs * 1.2); c.moveTo(cx + cs * 0.3, cy - cs * 0.3); c.quadraticCurveTo(cx, cy - cs * 0.8, cx + cs * 0.4, cy - cs * 1.2); c.stroke();
  const gx = x + w * 0.06, gy = y + h * 0.04, gs = h * 0.06;
  c.strokeStyle = 'rgba(180,230,255,0.75)'; c.lineWidth = Math.max(0.7, U * 0.0014);
  c.beginPath();
  for (let i = 1; i < 3; i++) { c.moveTo(gx + i * gs, gy); c.lineTo(gx + i * gs, gy + gs * 3); c.moveTo(gx, gy + i * gs); c.lineTo(gx + gs * 3, gy + i * gs); }
  c.stroke();
  glyphX(c, gx + gs * 0.5, gy + gs * 0.5, gs * 0.28); c.stroke(); glyphO(c, gx + gs * 1.5, gy + gs * 1.5, gs * 0.3); c.stroke(); glyphX(c, gx + gs * 2.5, gy + gs * 2.5, gs * 0.28); c.stroke();
  c.restore();
}

function cupOnTable(c, x, y, s) {
  c.fillStyle = '#f8f4ee'; ellipse(c, x, y, s * 0.06, s * 0.016); c.fill();
  c.fillStyle = '#f0ece4'; roundRect(c, x - s * 0.03, y - s * 0.045, s * 0.06, s * 0.045, s * 0.012); c.fill();
  c.strokeStyle = '#e0dcd4'; c.lineWidth = Math.max(0.6, s * 0.008); c.beginPath(); c.arc(x + s * 0.036, y - s * 0.025, s * 0.012, -1.5, 1.5); c.stroke();
  c.fillStyle = '#4a2a14'; ellipse(c, x, y - s * 0.045, s * 0.026, s * 0.007); c.fill();
}

function paintInterior(c, L, R, M) {
  const { w, h, U, ceil, wb, rail, win, counter } = L;
  // upper wall: deep green with gold pinstripe panels
  c.fillStyle = vgrad(c, 0, rail, [[0, '#1e3a30'], [1, '#2a4a3a']]);
  c.fillRect(0, 0, w, rail);
  const pw = U * 0.28;
  for (let x = (w / 2) % pw - pw; x < w; x += pw) {
    c.strokeStyle = 'rgba(210,170,90,0.4)'; c.lineWidth = Math.max(0.8, U * 0.002);
    c.strokeRect(x + U * 0.02, ceil + U * 0.05, pw - U * 0.04, rail - ceil - U * 0.08);
  }
  // wainscot
  c.fillStyle = vgrad(c, rail, wb, [[0, '#4a2a18'], [1, '#2a160c']]);
  c.fillRect(0, rail, w, wb - rail);
  for (let x = (w / 2) % (U * 0.16) - U * 0.16; x < w; x += U * 0.16) {
    const px = x + U * 0.015, py = rail + U * 0.03, ph = wb - rail - U * 0.06, pww = U * 0.13;
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(px, py, pww, ph);
    c.fillStyle = 'rgba(255,200,140,0.08)'; c.fillRect(px, py, pww, U * 0.004); c.fillRect(px, py, U * 0.004, ph);
  }
  c.fillStyle = '#c8a050'; c.fillRect(0, rail - U * 0.006, w, U * 0.01);
  c.fillStyle = '#1a0e06'; c.fillRect(0, wb - U * 0.025, w, U * 0.025);
  // central gilded mirror (reflects the warm room)
  const mw = U * 0.42, mx = w / 2 - mw / 2, my = ceil + U * 0.08, mh = rail - my - U * 0.03;
  c.fillStyle = '#b8902c'; roundRect(c, mx - U * 0.02, my - U * 0.02, mw + U * 0.04, mh + U * 0.04, U * 0.02); c.fill();
  c.fillStyle = vgrad(c, my, my + mh, [[0, '#6a5a48'], [0.6, '#4a3a2e'], [1, '#3a2a20']]); c.fillRect(mx, my, mw, mh);
  c.fillStyle = 'rgba(255,240,210,0.12)';
  c.beginPath(); c.moveTo(mx + mw * 0.1, my); c.lineTo(mx + mw * 0.35, my); c.lineTo(mx + mw * 0.05, my + mh); c.lineTo(mx - mw * 0.0, my + mh); c.fill();
  // cornice + ceiling
  c.fillStyle = vgrad(c, 0, ceil, [[0, '#e8dcc0'], [1, '#c8b890']]); c.fillRect(0, 0, w, ceil);
  for (let x = 0; x < w; x += U * 0.05) { c.fillStyle = 'rgba(120,90,40,0.25)'; c.fillRect(x, ceil * 0.3, U * 0.025, ceil * 0.5); }
  c.fillStyle = '#b8a070'; c.fillRect(0, ceil - U * 0.008, w, U * 0.012);
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, ceil + U * 0.004, w, U * 0.006);
  // round café clock at the top centre
  const ckx = w / 2, cky = ceil + U * 0.055, ckr = U * 0.035;
  c.fillStyle = '#1a1a1a'; circle(c, ckx, cky, ckr * 1.12); c.fill();
  c.fillStyle = '#f8f2e4'; circle(c, ckx, cky, ckr); c.fill();
  c.strokeStyle = '#1a1a1a'; c.lineWidth = Math.max(0.6, U * 0.0015);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.beginPath(); c.moveTo(ckx + Math.cos(a) * ckr * 0.8, cky + Math.sin(a) * ckr * 0.8); c.lineTo(ckx + Math.cos(a) * ckr * 0.92, cky + Math.sin(a) * ckr * 0.92); c.stroke(); }
  c.lineWidth = Math.max(1, U * 0.003); c.lineCap = 'round';
  c.beginPath(); c.moveTo(ckx, cky); c.lineTo(ckx + ckr * 0.45, cky - ckr * 0.3); c.moveTo(ckx, cky); c.lineTo(ckx - ckr * 0.1, cky - ckr * 0.75); c.stroke();
  // shop window frame (dark green), with pane holes cut
  const fr = U * 0.018;
  c.fillStyle = '#16302a'; c.fillRect(win.x - fr, win.y - fr, win.w + fr * 2, win.h + fr * 2);
  c.save(); c.globalCompositeOperation = 'destination-out';
  for (const p of L.panes) c.fillRect(p.x, p.y, p.w, p.h);
  c.restore();
  c.fillStyle = 'rgba(255,255,255,0.08)';
  for (const p of L.panes) { c.fillRect(p.x - U * 0.003, p.y - U * 0.003, p.w + U * 0.006, U * 0.003); }
  // sill
  c.fillStyle = vgrad(c, win.y + win.h, win.y + win.h + U * 0.03, [[0, '#3a5a50'], [1, '#16302a']]);
  c.fillRect(win.x - fr * 2, win.y + win.h, win.w + fr * 4, U * 0.025);
  c.fillStyle = '#1a2a24'; c.fillRect(win.x - fr, win.y + win.h + U * 0.025, win.w + fr * 2, wb - win.y - win.h - U * 0.025);
  // café curtains (half-height brass rail) at the window sides
  c.fillStyle = '#c8a050'; c.fillRect(win.x - fr, win.tr + U * 0.02, win.w + fr * 2, U * 0.004);
  // little plant on the sill
  pottedPlant(c, win.x + win.w * 0.15, win.y + win.h + U * 0.002, U * 0.13, R, 'fern', '#e0d8c8');
  // back bar shelves with cups and bottles (right)
  const sx0 = counter.x, sx1 = w;
  for (const shy of [h * 0.43, h * 0.5]) {
    c.fillStyle = '#4a2a18'; c.fillRect(sx0, shy, sx1 - sx0, U * 0.008);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(sx0, shy + U * 0.008, sx1 - sx0, U * 0.006);
    for (let x = sx0 + U * 0.02; x < sx1 - U * 0.02; x += U * 0.028) {
      if (R() < 0.55) { // cup stack
        for (let k = 0; k < 2; k++) { c.fillStyle = k ? '#f4f0e8' : '#e8e4dc'; roundRect(c, x - U * 0.009, shy - U * 0.012 * (k + 1), U * 0.018, U * 0.011, U * 0.003); c.fill(); }
      } else { // bottle
        const bc = ['#2a6a3a', '#7a2a1a', '#c89a3a', '#3a4a8a'][Math.floor(R() * 4)];
        c.fillStyle = bc; roundRect(c, x - U * 0.007, shy - U * 0.04, U * 0.014, U * 0.04, U * 0.004); c.fill();
        c.fillRect(x - U * 0.0025, shy - U * 0.055, U * 0.005, U * 0.016);
        c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x - U * 0.005, shy - U * 0.036, U * 0.003, U * 0.028);
        c.fillStyle = '#f0e8d0'; c.fillRect(x - U * 0.006, shy - U * 0.026, U * 0.012, U * 0.01);
      }
    }
  }
  chalkboard(c, L.board, R, U);
  // checkered floor in perspective
  const P = persp(w, h, wb, h * 0.28);
  const zS = P.z(wb), zE = P.z(h);
  const T = U * 0.07 / P.D, Tz = T * 0.55;
  c.fillStyle = '#d2c8b4'; c.fillRect(0, wb, w, h - wb);
  for (let zi = 0; ; zi++) {
    const z1 = zE + zi * Tz, z2 = z1 + Tz;
    if (z1 > zS) break;
    const y1 = P.y(z1), y2 = P.y(Math.min(z2, zS));
    for (let xi = -60; xi < 60; xi++) {
      if ((xi + zi) % 2 === 0) continue;
      const X1 = xi * T, X2 = (xi + 1) * T;
      const ax = P.x(X1, z1), bx = P.x(X2, z1);
      if (bx < -50 || P.x(X1, z2) > w + 50 && ax > w + 50) continue;
      c.fillStyle = '#2c2a2e';
      c.beginPath(); c.moveTo(ax, y1); c.lineTo(bx, y1); c.lineTo(P.x(X2, Math.min(z2, zS)), y2); c.lineTo(P.x(X1, Math.min(z2, zS)), y2); c.closePath(); c.fill();
    }
  }
  // floor sheen and depth darkening
  c.fillStyle = vgrad(c, wb, h, [[0, 'rgba(40,20,10,0.6)'], [0.4, 'rgba(40,20,10,0.25)'], [1, 'rgba(30,15,5,0.3)']]);
  c.fillRect(0, wb, w, h - wb);
  // warm reflections of the bulbs on the polished tiles
  c.save(); c.globalCompositeOperation = 'screen';
  for (const b of L.bulbs) { c.fillStyle = vgrad(c, wb, h, [[0, 'rgba(255,190,110,0.18)'], [1, 'rgba(255,190,110,0)']]); c.fillRect(b.x - U * 0.012, wb, U * 0.024, (h - wb) * 0.7); }
  c.restore();
  // window light falling on the floor
  c.save(); c.globalCompositeOperation = 'screen';
  c.fillStyle = 'rgba(255,240,200,0.12)';
  c.beginPath(); c.moveTo(win.x, wb); c.lineTo(win.x + win.w, wb); c.lineTo(win.x + win.w * 1.5, h); c.lineTo(win.x + win.w * 0.2, h); c.fill();
  c.restore();
  // counter: zinc top, wooden front with panels
  const ct = counter.top, cb = counter.base;
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(counter.x - U * 0.02, cb - U * 0.005, w, U * 0.02);
  c.fillStyle = vgrad(c, ct, cb, [[0, '#5a301a'], [1, '#2a1408']]); c.fillRect(counter.x, ct, w - counter.x, cb - ct);
  for (let x = counter.x + U * 0.02, i = 0; x < w; x += U * 0.12, i++) {
    c.strokeStyle = 'rgba(220,170,100,0.35)'; c.lineWidth = Math.max(0.8, U * 0.002);
    c.strokeRect(x, ct + U * 0.03, U * 0.1, cb - ct - U * 0.05);
    c.strokeStyle = 'rgba(220,170,100,0.25)'; c.lineWidth = Math.max(1, U * 0.004); c.lineCap = 'round';
    if (i % 2) glyphX(c, x + U * 0.05, ct + (cb - ct) * 0.55, U * 0.02); else glyphO(c, x + U * 0.05, ct + (cb - ct) * 0.55, U * 0.022);
    c.stroke();
  }
  c.fillStyle = hgrad(c, counter.x, w, [[0, '#8a8a92'], [0.3, '#e0e0e8'], [0.6, '#a0a0aa'], [1, '#d0d0d8']]);
  c.fillRect(counter.x - U * 0.015, ct - U * 0.012, w - counter.x + U * 0.02, U * 0.016);
  c.fillStyle = '#5a5a64'; c.fillRect(counter.x - U * 0.015, ct + U * 0.004, w - counter.x + U * 0.02, U * 0.005);
  espressoMachine(c, L.espresso.x, ct - U * 0.012, L.espresso.s);
  pastryCase(c, { ...L.pastry, y: ct - U * 0.012 }, R, U);
  // cash register / sugar jar / cups on the counter
  c.fillStyle = '#f0ece4'; roundRect(c, counter.x + U * 0.02, ct - U * 0.04, U * 0.03, U * 0.028, U * 0.006); c.fill();
  c.fillStyle = '#c8a050'; c.fillRect(counter.x + U * 0.026, ct - U * 0.046, U * 0.018, U * 0.006);
  // bar stools
  for (let x = counter.x + U * 0.1; x < w - U * 0.05; x += U * 0.22) {
    c.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(c, x, h * 0.78, U * 0.05, U * 0.01); c.fill();
    c.strokeStyle = '#2a2a2e'; c.lineWidth = U * 0.006;
    c.beginPath(); c.moveTo(x - U * 0.03, h * 0.78); c.lineTo(x - U * 0.02, h * 0.66); c.moveTo(x + U * 0.03, h * 0.78); c.lineTo(x + U * 0.02, h * 0.66); c.moveTo(x - U * 0.026, h * 0.73); c.lineTo(x + U * 0.026, h * 0.73); c.stroke();
    c.fillStyle = '#8a1a24'; ellipse(c, x, h * 0.655, U * 0.035, U * 0.01); c.fill();
    c.fillStyle = '#6a1018'; c.fillRect(x - U * 0.035, h * 0.655, U * 0.07, U * 0.01);
  }
  // potted plants
  pottedPlant(c, win.x + win.w + U * 0.08, wb + U * 0.02, U * 0.32, R, 'palm', '#c8643a');
  if (w > U * 1.3) pottedPlant(c, counter.x - U * 0.08, wb + U * 0.02, U * 0.3, R, 'ficus', '#e0d8c8');
  // tables with cups
  for (const t of L.tables) {
    bistroChair(c, t.x - t.s * 0.6, t.y - t.s * 0.02, t.s * 1.1, '#3a2416', 1);
    const ty = roundTable(c, t.x, t.y, t.s, '#eae6de', false, '#1a1a1e');
    cupOnTable(c, t.x - t.s * 0.15, ty + t.s * 0.02, t.s);
    cupOnTable(c, t.x + t.s * 0.18, ty + t.s * 0.03, t.s);
    // croissant plate
    c.fillStyle = '#ffffff'; ellipse(c, t.x + t.s * 0.0, ty - t.s * 0.02, t.s * 0.09, t.s * 0.02); c.fill();
    c.fillStyle = '#d8902a'; c.beginPath(); c.ellipse(t.x, ty - t.s * 0.025, t.s * 0.06, t.s * 0.025, 0, Math.PI, TAU); c.fill();
    bistroChair(c, t.x + t.s * 0.62, t.y + t.s * 0.05, t.s * 1.15, '#3a2416', -1);
  }
  // ceiling wiring for the bulbs
  c.strokeStyle = '#1a1410'; c.lineWidth = Math.max(1, U * 0.0018);
  c.beginPath();
  c.moveTo(0, ceil + U * 0.006);
  for (const b of L.bulbs) c.quadraticCurveTo(b.x - U * 0.05, ceil + U * 0.03, b.x, ceil + U * 0.006);
  c.stroke();
}

// ---------------------------------------------------------------- export

const lampK = (M) => ({ day: 0.5, night: 1, storm: 0.85, boss: 0.75, cosmic: 0.8 }[M.id]);

export default {
  id: 'cafe',
  name: { en: 'Parisian Café', sv: 'Parisiskt kafé' },
  palette: { bg: '#2a1c14', accent: '#e8b04a', ink: '#fff8ec' },
  musicStyle: 'chanson',

  drawBack(ctx, w, h, o = {}) {
    const M = moodOf(o), L = layout(w, h), seed = o.seed || 1, U = L.U;
    const R = rng(seed * 577 + 3);
    const { win } = L;
    // outside: sky then the street (graded), plus street lights
    paintSky(ctx, win.x, win.y, win.w, win.h * 0.6, M.id, seed, { U, sun: { x: win.x + win.w * 0.8, y: win.y + win.h * 0.12 } });
    graded(ctx, w, h, M, (c) => street(c, L, rng(seed * 31), M), { day: 1, night: 0.95, storm: 1, boss: 1, cosmic: 0.9 }[M.id]);
    if (M.id !== 'day') {
      ctx.save(); ctx.beginPath(); ctx.rect(win.x, win.y, win.w, win.h); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      const lx = win.x + win.w * 0.72, ly = win.y + win.h * 0.2;
      sglow(ctx, lx, ly, U * 0.12, '#ffd890', 0.8);
      sglow(ctx, lx, win.y + win.h * 0.92, U * 0.15, '#ffd890', 0.3, 0.3);
      const RR = rng(seed + 8);
      for (let i = 0; i < 9; i++) sglow(ctx, win.x + RR() * win.w, win.y + win.h * (0.15 + RR() * 0.55), U * 0.03, '#ffc070', RR() < 0.6 ? 0.7 : 0);
      ctx.restore();
    }
    // interior (window panes cut out)
    graded(ctx, w, h, M, (c) => paintInterior(c, L, R, M), { day: 1, night: 0.72, storm: 0.85, boss: 0.9, cosmic: 0.8 }[M.id]);
    const k = lampK(M);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // daylight spilling in through the window
    if (M.id === 'day') {
      sglow(ctx, win.x + win.w * 0.5, win.y + win.h * 0.6, U * 0.6, '#fff4d8', 0.18, 1, 1);
      sglow(ctx, win.x + win.w * 0.8, L.fy, U * 0.5, '#fff0c8', 0.12, 0.35, 1);
    }
    for (const b of L.bulbs) {
      const by = L.ceil + b.len + b.s * 0.95;
      sglow(ctx, b.x, by, U * 0.32, '#ff9a40', 0.2 * k, 1, 1);
      sglow(ctx, b.x, by, U * 0.14, '#ffc070', 0.25 * k);
      sglow(ctx, b.x, L.wb + (h - L.wb) * 0.25, U * 0.2, '#ffa050', 0.1 * k, 0.45, 1);
    }
    if (M.id !== 'day') {
      sglow(ctx, w * 0.5, h * 0.35, Math.max(w, h) * 0.7, '#ff8a30', 0.1 * k, 0.7, 1);
      sglow(ctx, L.board.x + L.board.w / 2, L.board.y + L.board.h / 2, U * 0.35, '#ffb060', 0.12 * k, 0.8, 1);
    }
    sglow(ctx, L.espresso.x, L.counter.top - U * 0.1, U * 0.22, '#ffd8a0', 0.12 * k);
    sglow(ctx, L.pastry.x + L.pastry.w / 2, L.counter.top - L.pastry.h / 2, U * 0.16, '#fff0d0', 0.18 * k, 0.7);
    ctx.restore();
    moodFinish(ctx, w, h, M, seed, { vig: M.id === 'day' ? 0.3 : 0.5 });
    // emissive bulbs on top
    for (const b of L.bulbs) edisonBulb(ctx, b.x, L.ceil, b.len, b.s, k);
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const M = moodOf(o), L = layout(w, h), U = L.U, seed = o.seed || 1;
    const { win } = L;
    const k = lampK(M);
    const fl = M.id === 'storm' ? flash(t, seed) : 0;
    // outside life: passers-by behind the glass
    ctx.save();
    ctx.beginPath();
    for (const p of L.panes) if (!p.top) ctx.rect(p.x, p.y, p.w, p.h);
    ctx.clip();
    const P = parts('walkers', 5, 4, seed);
    const gnd = win.y + win.h * 1.02;
    const dark = M.id === 'day' ? '#3a3440' : M.id === 'boss' ? '#1a0610' : '#0e0e18';
    for (let i = 0; i < 5; i++) {
      const dir = P[i * 4] < 0.5 ? 1 : -1;
      const spd = U * (0.04 + P[i * 4 + 1] * 0.04);
      const span = win.w + U * 0.3;
      const x = dir > 0 ? win.x - U * 0.15 + ((t * spd + P[i * 4 + 2] * span) % span) : win.x + win.w + U * 0.15 - ((t * spd + P[i * 4 + 2] * span) % span);
      const s = U * (0.2 + P[i * 4 + 3] * 0.05);
      const bob = Math.abs(Math.sin(t * 5 + i)) * s * 0.02;
      const stp = Math.sin(t * 5 + i) * s * 0.12;
      ctx.fillStyle = dark;
      // legs
      ctx.lineCap = 'round'; ctx.strokeStyle = dark; ctx.lineWidth = s * 0.07;
      ctx.beginPath(); ctx.moveTo(x, gnd - s * 0.45 - bob); ctx.lineTo(x + stp, gnd); ctx.moveTo(x, gnd - s * 0.45 - bob); ctx.lineTo(x - stp, gnd); ctx.stroke();
      // coat
      ctx.beginPath(); ctx.moveTo(x - s * 0.1, gnd - s * 0.82 - bob); ctx.lineTo(x + s * 0.1, gnd - s * 0.82 - bob); ctx.lineTo(x + s * 0.13, gnd - s * 0.38 - bob); ctx.lineTo(x - s * 0.13, gnd - s * 0.38 - bob); ctx.fill();
      circle(ctx, x, gnd - s * 0.9 - bob, s * 0.075); ctx.fill();
      if (i % 3 === 0) { ctx.fillRect(x - s * 0.1, gnd - s * 0.97 - bob, s * 0.2, s * 0.02); ctx.fillRect(x - s * 0.06, gnd - s * 1.03 - bob, s * 0.12, s * 0.07); } // hat
      if (i % 3 === 1) { ctx.fillStyle = M.id === 'day' ? '#c84a3a' : dark; ctx.fillRect(x - s * 0.1, gnd - s * 0.8 - bob, s * 0.2, s * 0.05); } // scarf
      if (M.id === 'storm' || i === 4) { // umbrella
        ctx.fillStyle = M.id === 'day' ? '#b8202e' : M.id === 'storm' ? '#1a1a26' : '#3a0c14';
        ctx.beginPath(); ctx.arc(x + dir * s * 0.05, gnd - s * 1.02 - bob, s * 0.24, Math.PI, TAU); ctx.fill();
        ctx.strokeStyle = dark; ctx.lineWidth = s * 0.015; ctx.beginPath(); ctx.moveTo(x + dir * s * 0.05, gnd - s * 1.02 - bob); ctx.lineTo(x + dir * s * 0.05, gnd - s * 0.7 - bob); ctx.stroke();
      }
    }
    ctx.restore();
    // rain / lightning on the window
    if (M.id === 'storm') {
      ctx.save();
      ctx.beginPath(); for (const p of L.panes) ctx.rect(p.x, p.y, p.w, p.h); ctx.clip();
      rain(ctx, win.x, win.y, win.w, win.h, t, { n: 90, U, seed, wind: 0.2 });
      if (fl > 0.02) { ctx.fillStyle = `rgba(220,230,255,${fl * 0.7})`; ctx.fillRect(win.x, win.y, win.w, win.h); }
      glassDrops(ctx, win.x, win.y, win.w, win.h, t, { n: 50, U, seed });
      ctx.restore();
    }
    // mirrored gold lettering on the transom glass (seen from inside)
    ctx.save();
    const tp = L.panes.filter((p) => p.top);
    ctx.beginPath(); for (const p of tp) ctx.rect(p.x, p.y, p.w, p.h); ctx.clip();
    ctx.translate(win.x + win.w / 2, win.y + (win.tr - win.y) * 0.62);
    ctx.scale(-1, 1);
    ctx.font = `italic 700 ${Math.round(U * 0.045)}px "DejaVu Serif", Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(40,24,8,0.5)'; ctx.fillText('Café TikTak', U * 0.002, U * 0.003);
    ctx.fillStyle = M.id === 'day' ? '#e8c060' : '#b89040';
    ctx.fillText('Café TikTak', 0, 0);
    ctx.restore();
    // steam from the espresso machine and the cups
    const sx = L.espresso.x, sy = L.counter.top - L.espresso.s * 0.6;
    const S = parts('steam', 18, 4, seed);
    const steamSpr = glowSprite('#ffffff', 1);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const life = (S[i * 4] + t * (0.25 + S[i * 4 + 1] * 0.2)) % 1;
      const src = i % 3;
      const bx = src === 0 ? sx - L.espresso.s * 0.55 : src === 1 ? sx - L.espresso.s * 0.25 : sx + L.espresso.s * 0.25;
      const by = src === 0 ? sy + L.espresso.s * 0.3 : sy + L.espresso.s * 0.35;
      const x = bx + Math.sin(life * 6 + i + t) * U * 0.015 * life;
      const y = by - life * U * 0.16;
      const r = U * (0.008 + life * 0.025);
      ctx.globalAlpha = (1 - life) * life * 1.4;
      ctx.drawImage(steamSpr, x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
    }
    ctx.globalAlpha = 1;
    // cup steam on tables (curly wisps)
    for (let j = 0; j < L.tables.length; j++) {
      const tb = L.tables[j];
      const cx = tb.x - tb.s * 0.15, cy = tb.y - tb.s * 0.95 - tb.s * 0.03;
      for (let q = 0; q < 2; q++) {
        ctx.strokeStyle = `rgba(255,255,255,${0.18 + 0.1 * Math.sin(t * 2 + q)})`;
        ctx.lineWidth = Math.max(1, U * 0.003);
        ctx.beginPath();
        for (let i = 0; i <= 10; i++) { const u = i / 10, px = cx + (q - 0.5) * tb.s * 0.03 + Math.sin(u * 5 + t * 2.5 + q * 2) * tb.s * 0.025 * u, py = cy - u * tb.s * 0.25; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.stroke();
      }
    }
    ctx.restore();
    // bulb glow breathing
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const spr = glowSprite('#ffc070');
    for (let i = 0; i < L.bulbs.length; i++) {
      const b = L.bulbs[i];
      const a = (0.18 + 0.06 * noise1(t * 1.5 + i * 3, 1)) * k * (fl > 0.3 ? 0.4 : 1);
      const by = L.ceil + b.len + b.s * 0.95 + Math.sin(t * 0.8 + i) * U * 0.001;
      const r = U * 0.06;
      ctx.globalAlpha = a; ctx.drawImage(spr, b.x - r, by - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    motes(ctx, win.x, win.y + win.h * 0.3, win.w * 1.4, h * 0.45, t, M.id === 'day' ? 30 : 0, 3, U, '#fff4d8', 0.5);
    if (M.id === 'storm') flashOverlay(ctx, w, h, fl, 0.15);
    moodAnim(ctx, w, h, t, M, seed);
  },

  drawFront() {},
};
