// Retro game room / arcade loft: rows of glowing cabinets, a pinball machine, neon
// strips, cosmic carpet with X and O shapes, beanbags and clerestory windows.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, roundRect, curve, vgrad, hgrad,
  geom, persp, moodOf, graded, sglow, glowSprite, moodFinish, moodAnim, parts, flash, flashOverlay,
  paintSky, framed, rain, glyphX, glyphO, memo, motes, blob,
} from './_kitA.js';

const PINK = '#ff3fb4', CYAN = '#30e8ff', YEL = '#ffe040', LIME = '#7aff5a', VIO = '#a060ff';
const SCHEMES = [
  { body: '#b81e3a', side: '#2a0a14', art: [YEL, '#ff7a2a'], mq: '#ffcc30' },
  { body: '#1e4ab8', side: '#0a1438', art: [CYAN, '#ffffff'], mq: '#40d8ff' },
  { body: '#1a1a22', side: '#0a0a10', art: [PINK, VIO], mq: '#ff60c8' },
  { body: '#e8b020', side: '#3a2808', art: ['#ff3020', '#1a1a1a'], mq: '#ffe890' },
  { body: '#5a1aa0', side: '#1e0838', art: [LIME, CYAN], mq: '#9a6aff' },
  { body: '#1a8a5a', side: '#063020', art: [YEL, '#ffffff'], mq: '#60ffa0' },
];

const layout = memo((w, h) => {
  const g = geom(w, h);
  const { U } = g;
  const portrait = h > w * 1.1;
  const ceil = h * 0.12, wb = h * 0.68;
  const cabs = [];
  const cw = U * 0.15, ch = U * 0.46, gap = U * 0.02;
  let i = 0;
  for (let x = U * 0.03; x + cw < w * 0.36 || i < 2; x += cw + gap, i++) {
    cabs.push({ x, base: wb + U * 0.01, w: cw, h: ch, sc: SCHEMES[i % 6], side: 1, game: i % 4 });
    cabs.push({ x: w - x - cw, base: wb + U * 0.01, w: cw, h: ch, sc: SCHEMES[(i + 3) % 6], side: -1, game: (i + 2) % 4 });
    if (i > 8) break;
  }
  const pin = { x: w - Math.max(U * 0.3, w * 0.12), y: h * 0.83, s: U * 0.26 };
  const bags = [
    { x: U * 0.12, y: h * 0.93, s: U * 0.16, c: '#7a2ad8' },
    { x: U * 0.34, y: h * 0.86, s: U * 0.11, c: '#ff6a2a' },
  ];
  const wins = [];
  const ww = U * 0.16, wh = h * 0.07, wy = h * 0.025;
  for (let x = U * 0.04; x + ww < w; x += ww + U * 0.05) wins.push({ x, y: wy, w: ww, h: wh });
  const neon = { x: w / 2, y: ceil + U * 0.045, s: U * 0.032 };
  return { ...g, portrait, ceil, wb, cabs, pin, bags, wins, neon };
});

// ---------------------------------------------------------------- props

function cabinet(c, C, U, R) {
  const { x, base, w, h, sc, side } = C;
  const sw = w * 0.16; // visible side panel
  const sx = side > 0 ? x + w : x - sw;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.45)'; ellipse(c, x + w / 2, base, w * 0.7, U * 0.012); c.fill();
  // side panel with the classic profile
  c.beginPath();
  const fx = side > 0 ? x + w : x; // front edge on that side
  const bx = fx + side * sw;
  c.moveTo(fx, base); c.lineTo(bx, base - U * 0.01);
  c.lineTo(bx, base - h * 0.98); c.lineTo(fx, base - h);
  c.lineTo(fx, base - h * 0.84); c.lineTo(fx - side * sw * 0.0, base - h * 0.84);
  c.closePath();
  c.fillStyle = sc.side; c.fill();
  c.save(); c.clip();
  c.fillStyle = sc.art[0]; c.globalAlpha = 0.85;
  c.beginPath(); c.moveTo(fx, base - h * 0.35); c.lineTo(bx, base - h * 0.42); c.lineTo(bx, base - h * 0.47); c.lineTo(fx, base - h * 0.4); c.fill();
  c.fillStyle = sc.art[1];
  c.beginPath(); c.moveTo(fx, base - h * 0.62); c.lineTo(bx, base - h * 0.7); c.lineTo(bx, base - h * 0.73); c.lineTo(fx, base - h * 0.65); c.fill();
  c.globalAlpha = 1;
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(Math.min(fx, bx), base - h, sw, h);
  c.restore();
  // T-molding edge
  c.strokeStyle = sc.art[0]; c.lineWidth = Math.max(1, U * 0.003);
  c.beginPath(); c.moveTo(fx, base); c.lineTo(fx, base - h); c.stroke();
  // front body
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, shade(sc.body, -0.3)); g.addColorStop(0.5, sc.body); g.addColorStop(1, shade(sc.body, -0.35));
  c.fillStyle = g; c.fillRect(x, base - h, w, h);
  // kick plate + coin door
  c.fillStyle = '#0c0c10'; c.fillRect(x, base - h * 0.07, w, h * 0.07);
  c.fillStyle = '#2a2a30'; roundRect(c, x + w * 0.3, base - h * 0.3, w * 0.4, h * 0.17, U * 0.004); c.fill();
  c.fillStyle = '#ff2a2a';
  c.fillRect(x + w * 0.38, base - h * 0.27, w * 0.06, h * 0.035); c.fillRect(x + w * 0.56, base - h * 0.27, w * 0.06, h * 0.035);
  // control panel (protruding)
  const cy = base - h * 0.47;
  c.fillStyle = shade(sc.body, -0.15);
  c.beginPath(); c.moveTo(x - w * 0.04, cy); c.lineTo(x + w * 1.04, cy); c.lineTo(x + w * 0.98, cy - h * 0.06); c.lineTo(x + w * 0.02, cy - h * 0.06); c.closePath(); c.fill();
  c.fillStyle = '#121216'; c.fillRect(x - w * 0.04, cy, w * 1.08, h * 0.04);
  c.fillStyle = sc.art[0]; c.fillRect(x - w * 0.04, cy + h * 0.035, w * 1.08, h * 0.006);
  // joystick + buttons
  c.strokeStyle = '#1a1a1a'; c.lineWidth = Math.max(1, w * 0.035);
  c.beginPath(); c.moveTo(x + w * 0.25, cy - h * 0.03); c.lineTo(x + w * 0.23, cy - h * 0.07); c.stroke();
  c.fillStyle = '#e82a2a'; circle(c, x + w * 0.23, cy - h * 0.075, w * 0.045); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.6)'; circle(c, x + w * 0.215, cy - h * 0.082, w * 0.015); c.fill();
  const bcols = [YEL, CYAN, PINK];
  for (let k = 0; k < 3; k++) { c.fillStyle = bcols[k]; ellipse(c, x + w * (0.5 + k * 0.14), cy - h * 0.03, w * 0.04, w * 0.018); c.fill(); }
  // screen bezel (tilted back)
  const sy0 = base - h * 0.84, sy1 = cy - h * 0.06;
  c.fillStyle = '#0a0a0e';
  c.beginPath(); c.moveTo(x + w * 0.04, sy1); c.lineTo(x + w * 0.96, sy1); c.lineTo(x + w * 0.92, sy0); c.lineTo(x + w * 0.08, sy0); c.closePath(); c.fill();
  // marquee box
  const my0 = base - h, my1 = base - h * 0.86;
  c.fillStyle = '#0a0a0e'; c.fillRect(x - w * 0.02, my0 - h * 0.01, w * 1.04, my1 - my0 + h * 0.02);
  c.restore();
}
function screenRect(C) {
  const { x, base, w, h } = C;
  const cy = base - h * 0.47;
  const sy0 = base - h * 0.84, sy1 = cy - h * 0.06;
  return { x: x + w * 0.14, y: sy0 + (sy1 - sy0) * 0.08, w: w * 0.72, h: (sy1 - sy0) * 0.8 };
}
function marqueeRect(C) {
  const { x, base, w, h } = C;
  return { x: x + w * 0.02, y: base - h * 0.995, w: w * 0.96, h: h * 0.125 };
}
function marquee(c, C, U, lit) {
  const m = marqueeRect(C), sc = C.sc;
  c.save();
  c.fillStyle = vgrad(c, m.y, m.y + m.h, [[0, mix(sc.mq, '#ffffff', 0.35 * lit)], [1, shade(sc.mq, -0.25)]]);
  c.globalAlpha = 0.4 + 0.6 * lit;
  c.fillRect(m.x, m.y, m.w, m.h);
  c.globalAlpha = 1;
  // abstract logo: chunky blocks + an X or O
  c.fillStyle = shade(sc.mq, -0.6);
  const bw = m.w / 12;
  for (let i = 0; i < 6; i++) c.fillRect(m.x + m.w * 0.12 + i * bw * 1.15, m.y + m.h * (0.3 + (i % 2) * 0.08), bw, m.h * 0.4);
  c.strokeStyle = sc.art[0]; c.lineWidth = m.h * 0.14; c.lineCap = 'round';
  if (C.game % 2) glyphX(c, m.x + m.w * 0.86, m.y + m.h / 2, m.h * 0.25); else glyphO(c, m.x + m.w * 0.86, m.y + m.h / 2, m.h * 0.27);
  c.stroke();
  c.restore();
}

function pinball(c, P, U, R) {
  const { x, y, s } = P;
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,0.45)'; ellipse(c, 0, 0, s * 0.55, s * 0.06); c.fill();
  // legs
  c.fillStyle = '#c8c8d4';
  for (const lx of [-0.38, 0.38]) c.fillRect(lx * s - s * 0.015, -s * 0.38, s * 0.03, s * 0.38);
  for (const lx of [-0.26, 0.26]) c.fillRect(lx * s - s * 0.012, -s * 0.5, s * 0.024, s * 0.2);
  // cabinet sides + front apron
  c.fillStyle = '#1a1030';
  c.beginPath(); c.moveTo(-s * 0.42, -s * 0.36); c.lineTo(s * 0.42, -s * 0.36); c.lineTo(s * 0.42, -s * 0.46); c.lineTo(-s * 0.42, -s * 0.46); c.fill();
  c.fillStyle = PINK; c.fillRect(-s * 0.42, -s * 0.44, s * 0.84, s * 0.012);
  c.fillStyle = '#ff2a2a'; c.fillRect(-s * 0.06, -s * 0.42, s * 0.04, s * 0.03); c.fillRect(s * 0.02, -s * 0.42, s * 0.04, s * 0.03);
  // playfield (perspective trapezoid receding)
  const py0 = -s * 0.46, py1 = -s * 0.72;
  c.beginPath(); c.moveTo(-s * 0.42, py0); c.lineTo(s * 0.42, py0); c.lineTo(s * 0.3, py1); c.lineTo(-s * 0.3, py1); c.closePath();
  c.fillStyle = vgrad(c, py1, py0, [[0, '#2a1a5a'], [1, '#4a2a8a']]); c.fill();
  c.save(); c.clip();
  // bumpers, lanes, lights
  const lerpX = (u, v) => lerp(-0.42, -0.3, v) * s + u * lerp(0.84, 0.6, v) * s;
  const pyv = (v) => lerp(py0, py1, v);
  for (const [u, v, col] of [[0.35, 0.7, PINK], [0.6, 0.72, CYAN], [0.48, 0.85, YEL]]) {
    c.fillStyle = col; ellipse(c, lerpX(u, v), pyv(v), s * 0.04, s * 0.018); c.fill();
    c.fillStyle = '#ffffff'; ellipse(c, lerpX(u, v), pyv(v) - s * 0.004, s * 0.018, s * 0.007); c.fill();
  }
  for (let k = 0; k < 7; k++) { c.fillStyle = [PINK, CYAN, YEL, LIME][k % 4]; ellipse(c, lerpX(0.2 + k * 0.1, 0.4), pyv(0.4), s * 0.012, s * 0.006); c.fill(); }
  // flippers
  c.fillStyle = '#f0f0f0';
  c.save(); c.translate(lerpX(0.38, 0.12), pyv(0.12)); c.rotate(0.35); roundRect(c, 0, -s * 0.008, s * 0.09, s * 0.016, s * 0.008); c.fill(); c.restore();
  c.save(); c.translate(lerpX(0.62, 0.12), pyv(0.12)); c.rotate(Math.PI - 0.35); roundRect(c, 0, -s * 0.008, s * 0.09, s * 0.016, s * 0.008); c.fill(); c.restore();
  // glass reflection
  c.fillStyle = 'rgba(255,255,255,0.12)';
  c.beginPath(); c.moveTo(-s * 0.2, py0); c.lineTo(-s * 0.05, py0); c.lineTo(s * 0.05, py1); c.lineTo(-s * 0.08, py1); c.fill();
  c.restore();
  c.strokeStyle = '#c8c8d4'; c.lineWidth = s * 0.012;
  c.beginPath(); c.moveTo(-s * 0.42, py0); c.lineTo(-s * 0.3, py1); c.moveTo(s * 0.42, py0); c.lineTo(s * 0.3, py1); c.stroke();
  // backbox
  c.fillStyle = '#1a1030'; c.fillRect(-s * 0.32, py1 - s * 0.36, s * 0.64, s * 0.37);
  c.fillStyle = '#c8c8d4'; c.fillRect(-s * 0.33, py1 - s * 0.37, s * 0.66, s * 0.015);
  c.restore();
}
function backglassRect(P) { const { x, y, s } = P; return { x: x - s * 0.28, y: y - s * 0.72 - s * 0.33, w: s * 0.56, h: s * 0.29 }; }
function backglass(c, P, U, lit) {
  const r = backglassRect(P);
  c.save();
  c.fillStyle = vgrad(c, r.y, r.y + r.h, [[0, '#ff4ab0'], [0.5, '#7a2ad8'], [1, '#1a1a6a']]);
  c.globalAlpha = 0.5 + 0.5 * lit; c.fillRect(r.x, r.y, r.w, r.h); c.globalAlpha = 1;
  // sunburst
  c.save(); c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip();
  c.fillStyle = 'rgba(255,240,120,0.25)';
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.beginPath(); c.moveTo(r.x + r.w / 2, r.y + r.h * 0.6); c.lineTo(r.x + r.w / 2 + Math.cos(a) * r.w, r.y + r.h * 0.6 + Math.sin(a) * r.w); c.lineTo(r.x + r.w / 2 + Math.cos(a + 0.2) * r.w, r.y + r.h * 0.6 + Math.sin(a + 0.2) * r.w); c.fill(); }
  c.restore();
  c.lineCap = 'round';
  c.strokeStyle = '#ffffff'; c.lineWidth = r.h * 0.12;
  glyphX(c, r.x + r.w * 0.32, r.y + r.h * 0.5, r.h * 0.22); c.stroke();
  glyphO(c, r.x + r.w * 0.68, r.y + r.h * 0.5, r.h * 0.24); c.stroke();
  c.strokeStyle = PINK; c.lineWidth = r.h * 0.05; glyphX(c, r.x + r.w * 0.32, r.y + r.h * 0.5, r.h * 0.22); c.stroke();
  c.strokeStyle = CYAN; glyphO(c, r.x + r.w * 0.68, r.y + r.h * 0.5, r.h * 0.24); c.stroke();
  // score display
  c.fillStyle = '#100808'; c.fillRect(r.x + r.w * 0.2, r.y + r.h * 0.82, r.w * 0.6, r.h * 0.13);
  c.restore();
}

function beanbag(c, B, R) {
  const { x, y, s, c: col } = B;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.4)'; ellipse(c, x, y, s * 0.75, s * 0.13); c.fill();
  const pts = [[-0.7, -0.05], [-0.62, -0.4], [-0.35, -0.62], [0.05, -0.7], [0.45, -0.58], [0.7, -0.3], [0.68, -0.02], [0.3, 0.06], [-0.3, 0.06]].map(([a, b]) => [x + a * s, y + b * s]);
  blob(c, pts, 0.9);
  const g = c.createRadialGradient(x - s * 0.25, y - s * 0.5, s * 0.05, x, y - s * 0.25, s * 0.85);
  g.addColorStop(0, shade(col, 0.4)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.55));
  c.fillStyle = g; c.fill();
  // seat dent + seams
  c.fillStyle = rgba(shade(col, -0.45), 0.6); ellipse(c, x + s * 0.05, y - s * 0.38, s * 0.32, s * 0.12, -0.1); c.fill();
  c.strokeStyle = rgba(shade(col, -0.5), 0.7); c.lineWidth = Math.max(1, s * 0.012);
  c.beginPath(); c.moveTo(x - s * 0.5, y - s * 0.1); c.quadraticCurveTo(x - s * 0.1, y - s * 0.5, x + s * 0.2, y - s * 0.65); c.stroke();
  c.beginPath(); c.moveTo(x + s * 0.25, y); c.quadraticCurveTo(x + s * 0.45, y - s * 0.3, x + s * 0.55, y - s * 0.5); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.2)'; ellipse(c, x - s * 0.3, y - s * 0.45, s * 0.15, s * 0.06, -0.6); c.fill();
  c.restore();
}

function poster(c, x, y, w, h, R, kind) {
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + w * 0.04, y + h * 0.03, w, h);
  c.fillStyle = kind === 0 ? '#1a2a6a' : kind === 1 ? '#3a0a3a' : '#0a3a3a';
  c.fillRect(x, y, w, h);
  if (kind === 0) { // rocket
    c.fillStyle = vgrad(c, y, y + h, [[0, '#ff6a3a'], [1, '#ffd040']]); circle(c, x + w * 0.7, y + h * 0.25, w * 0.18); c.fill();
    c.fillStyle = '#e8e8f0';
    c.beginPath(); c.moveTo(x + w * 0.35, y + h * 0.2); c.quadraticCurveTo(x + w * 0.5, y + h * 0.35, x + w * 0.45, y + h * 0.7); c.lineTo(x + w * 0.25, y + h * 0.7); c.quadraticCurveTo(x + w * 0.2, y + h * 0.35, x + w * 0.35, y + h * 0.2); c.fill();
    c.fillStyle = '#ff3a3a'; c.beginPath(); c.moveTo(x + w * 0.25, y + h * 0.6); c.lineTo(x + w * 0.15, y + h * 0.75); c.lineTo(x + w * 0.28, y + h * 0.7); c.fill();
    c.beginPath(); c.moveTo(x + w * 0.45, y + h * 0.6); c.lineTo(x + w * 0.55, y + h * 0.75); c.lineTo(x + w * 0.42, y + h * 0.7); c.fill();
    c.fillStyle = '#ffd040'; c.beginPath(); c.moveTo(x + w * 0.28, y + h * 0.72); c.lineTo(x + w * 0.35, y + h * 0.92); c.lineTo(x + w * 0.42, y + h * 0.72); c.fill();
  } else if (kind === 1) { // ghost-like blob + pellets
    c.fillStyle = '#ff5ab0';
    c.beginPath(); c.arc(x + w * 0.5, y + h * 0.42, w * 0.25, Math.PI, TAU); c.lineTo(x + w * 0.75, y + h * 0.65);
    for (let i = 0; i < 4; i++) c.lineTo(x + w * (0.75 - (i + 0.5) * 0.125), y + h * (i % 2 ? 0.65 : 0.6)); c.lineTo(x + w * 0.25, y + h * 0.65); c.fill();
    c.fillStyle = '#fff'; circle(c, x + w * 0.42, y + h * 0.42, w * 0.06); c.fill(); circle(c, x + w * 0.58, y + h * 0.42, w * 0.06); c.fill();
    c.fillStyle = '#1a1a8a'; circle(c, x + w * 0.44, y + h * 0.43, w * 0.03); c.fill(); circle(c, x + w * 0.6, y + h * 0.43, w * 0.03); c.fill();
    c.fillStyle = YEL; for (let i = 0; i < 5; i++) { circle(c, x + w * (0.15 + i * 0.17), y + h * 0.82, w * 0.025); c.fill(); }
  } else { // big X vs O
    c.lineCap = 'round'; c.lineWidth = w * 0.08;
    c.strokeStyle = PINK; glyphX(c, x + w * 0.32, y + h * 0.4, w * 0.15); c.stroke();
    c.strokeStyle = CYAN; glyphO(c, x + w * 0.68, y + h * 0.6, w * 0.16); c.stroke();
    c.fillStyle = YEL; c.fillRect(x + w * 0.46, y + h * 0.48, w * 0.08, h * 0.04);
  }
  c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = Math.max(1, w * 0.02); c.strokeRect(x + w * 0.05, y + h * 0.04, w * 0.9, h * 0.92);
  c.restore();
}

// ---------------------------------------------------------------- room

function paintRoom(c, L, R, M) {
  const { w, h, U, ceil, wb } = L;
  // ceiling (dark, exposed ducts) with clerestory windows cut out
  c.fillStyle = vgrad(c, 0, ceil, [[0, '#0c0a18'], [1, '#1a1630']]); c.fillRect(0, 0, w, ceil);
  for (const wn of L.wins) {
    c.fillStyle = '#2a2838'; c.fillRect(wn.x - U * 0.008, wn.y - U * 0.008, wn.w + U * 0.016, wn.h + U * 0.016);
    c.save(); c.globalCompositeOperation = 'destination-out'; c.fillRect(wn.x, wn.y, wn.w, wn.h); c.restore();
    c.fillStyle = '#2a2838';
    for (let k = 1; k < 4; k++) c.fillRect(wn.x + (k * wn.w) / 4 - U * 0.002, wn.y, U * 0.004, wn.h);
  }
  // duct
  c.fillStyle = hgrad(c, 0, w, [[0, '#3a3848'], [1, '#2a2838']]);
  c.fillRect(0, ceil - U * 0.04, w, U * 0.03);
  c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, ceil - U * 0.04, w, U * 0.006);
  for (let x = 0; x < w; x += U * 0.2) { c.fillStyle = '#1e1c28'; c.fillRect(x, ceil - U * 0.042, U * 0.01, U * 0.034); }
  // back wall: deep indigo with a geometric "memphis" pattern
  c.fillStyle = vgrad(c, ceil, wb, [[0, '#221a44'], [1, '#2e2050']]); c.fillRect(0, ceil, w, wb - ceil);
  c.save();
  c.beginPath(); c.rect(0, ceil, w, wb - ceil); c.clip();
  c.globalAlpha = 0.12;
  const step = U * 0.08;
  for (let y = ceil; y < wb; y += step) {
    for (let x = ((y / step) % 2) * step * 0.5; x < w; x += step) {
      const k = Math.floor(R() * 4);
      c.strokeStyle = [PINK, CYAN, YEL, VIO][k]; c.fillStyle = c.strokeStyle; c.lineWidth = U * 0.003; c.lineCap = 'round';
      if (k === 0) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + step * 0.2, y + step * 0.25); c.lineTo(x - step * 0.05, y + step * 0.3); c.closePath(); c.stroke(); }
      else if (k === 1) { c.beginPath(); for (let i = 0; i <= 6; i++) c[i ? 'lineTo' : 'moveTo'](x + i * step * 0.05, y + (i % 2) * step * 0.06); c.stroke(); }
      else if (k === 2) { glyphX(c, x, y, step * 0.08); c.stroke(); }
      else { glyphO(c, x, y, step * 0.09); c.stroke(); }
    }
  }
  c.restore();
  // posters between cabinets / centre
  const pw = U * 0.14, ph = U * 0.19;
  let kk = 0;
  for (let x = w / 2 - pw * 2.2; x < w / 2 + pw * 1.5; x += pw * 1.4) poster(c, x, ceil + U * 0.1, pw, ph, R, kk++ % 3);
  // baseboard
  c.fillStyle = '#0c0a14'; c.fillRect(0, wb - U * 0.02, w, U * 0.02);
  // cosmic carpet in perspective
  const P = persp(w, h, wb, h * 0.25);
  c.fillStyle = vgrad(c, wb, h, [[0, '#0c0a20'], [1, '#18143a']]); c.fillRect(0, wb, w, h - wb);
  c.save(); c.beginPath(); c.rect(0, wb, w, h - wb); c.clip();
  const zS = P.z(wb), zE = P.z(h);
  const RC = rng(4242);
  for (let i = 0; i < 1400; i++) {
    const z = lerp(zE, zS, Math.pow(RC(), 1.4));
    const X = (RC() - 0.5) * w * 2.2 / P.D * z * 0.6;
    const sx = P.x(X, z), sy = P.y(z);
    if (sx < -30 || sx > w + 30) continue;
    const sz = U * 0.022 / z;
    const k = Math.floor(RC() * 6);
    const col = [PINK, CYAN, YEL, LIME, VIO, '#ff8a3a'][Math.floor(RC() * 6)];
    c.save(); c.translate(sx, sy); c.scale(1, 0.45); c.rotate(RC() * TAU);
    c.strokeStyle = rgba(col, 0.32); c.fillStyle = rgba(col, 0.3); c.lineWidth = sz * 0.2; c.lineCap = 'round';
    if (k === 0) { glyphX(c, 0, 0, sz * 0.5); c.stroke(); }
    else if (k === 1) { glyphO(c, 0, 0, sz * 0.5); c.stroke(); }
    else if (k === 2) { c.beginPath(); c.moveTo(0, -sz * 0.6); c.lineTo(sz * 0.55, sz * 0.4); c.lineTo(-sz * 0.55, sz * 0.4); c.closePath(); c.stroke(); }
    else if (k === 3) { c.beginPath(); for (let j = 0; j <= 5; j++) c[j ? 'lineTo' : 'moveTo'](-sz * 0.6 + j * sz * 0.24, (j % 2 ? -1 : 1) * sz * 0.2); c.stroke(); }
    else if (k === 4) { circle(c, 0, 0, sz * 0.15); c.fill(); }
    else { c.beginPath(); c.arc(0, 0, sz * 0.5, 0.3, 2.6); c.stroke(); }
    c.restore();
  }
  c.restore();
  c.fillStyle = vgrad(c, wb, h, [[0, 'rgba(0,0,0,0.55)'], [0.35, 'rgba(0,0,0,0.15)'], [1, 'rgba(0,0,0,0.2)']]); c.fillRect(0, wb, w, h - wb);
  // cabinets (back to front), pinball, beanbags
  for (const C of L.cabs) cabinet(c, C, U, R);
  pinball(c, L.pin, U, R);
  for (const B of L.bags) beanbag(c, B, R);
  if (w > U * 0.8) beanbag(c, { x: w - U * 0.08, y: h * 0.95, s: U * 0.13, c: '#20a0c0' }, R);
}

// ---------------------------------------------------------------- screen content

const GAMECOL = [['#0a0a20', LIME, PINK], ['#000810', CYAN, YEL], ['#100010', YEL, PINK], ['#001008', '#ffffff', CYAN]];
function screenGame(c, r, game, t, k) {
  const [bg, a, b] = GAMECOL[game];
  c.fillStyle = bg; c.fillRect(r.x, r.y, r.w, r.h);
  const px = r.w / 24;
  c.save(); c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip();
  if (game === 0) { // invaders
    const off = Math.sin(t * 0.8) * r.w * 0.12, dn = ((t * 0.05) % 0.3) * r.h;
    c.fillStyle = a;
    for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) {
      const ix = r.x + r.w * 0.18 + col * r.w * 0.13 + off, iy = r.y + r.h * 0.12 + row * r.h * 0.13 + dn;
      c.fillRect(ix, iy, px * 2, px); c.fillRect(ix - px * 0.5, iy + px, px * 3, px * 0.8);
      if ((Math.floor(t * 2) + col) % 2) { c.fillRect(ix - px * 0.5, iy + px * 1.8, px * 0.8, px * 0.6); c.fillRect(ix + px * 1.7, iy + px * 1.8, px * 0.8, px * 0.6); }
    }
    c.fillStyle = b; const sx = r.x + r.w * (0.5 + Math.sin(t * 1.3) * 0.35);
    c.fillRect(sx - px, r.y + r.h * 0.86, px * 2, px); c.fillRect(sx - px * 0.3, r.y + r.h * 0.83, px * 0.6, px);
    c.fillRect(sx - px * 0.15, r.y + r.h * (0.8 - ((t * 0.9) % 0.7)), px * 0.3, px);
  } else if (game === 1) { // pong
    const bx = r.x + r.w * (0.5 + 0.42 * Math.sin(t * 1.7)), by = r.y + r.h * (0.5 + 0.4 * Math.sin(t * 2.3));
    c.fillStyle = a;
    c.fillRect(r.x + px, by - r.h * 0.12 + Math.sin(t * 2.2) * r.h * 0.05, px * 0.8, r.h * 0.24);
    c.fillRect(r.x + r.w - px * 1.8, by - r.h * 0.12 - Math.sin(t * 2) * r.h * 0.05, px * 0.8, r.h * 0.24);
    c.fillStyle = b; c.fillRect(bx - px * 0.4, by - px * 0.4, px * 0.8, px * 0.8);
    c.fillStyle = rgba(a, 0.5); for (let y = 0; y < 10; y++) c.fillRect(r.x + r.w / 2 - px * 0.15, r.y + y * r.h / 10, px * 0.3, r.h / 20);
  } else if (game === 2) { // tic-tac-toe attract mode
    const cs = Math.min(r.w, r.h) * 0.26, ox = r.x + r.w / 2 - cs * 1.5, oy = r.y + r.h / 2 - cs * 1.5;
    c.strokeStyle = rgba(a, 0.9); c.lineWidth = px * 0.5;
    c.beginPath(); for (let i = 1; i < 3; i++) { c.moveTo(ox + i * cs, oy); c.lineTo(ox + i * cs, oy + cs * 3); c.moveTo(ox, oy + i * cs); c.lineTo(ox + cs * 3, oy + i * cs); } c.stroke();
    const seq = [4, 0, 8, 2, 6, 1, 3, 5, 7];
    const n = Math.floor((t * 1.2) % 11);
    c.lineWidth = px * 0.6; c.lineCap = 'round';
    for (let i = 0; i < Math.min(n, 9); i++) {
      const cell = seq[i], cx = ox + (cell % 3 + 0.5) * cs, cy = oy + (Math.floor(cell / 3) + 0.5) * cs;
      c.strokeStyle = i % 2 ? b : '#ffffff';
      if (i % 2) glyphO(c, cx, cy, cs * 0.3); else glyphX(c, cx, cy, cs * 0.27);
      c.stroke();
    }
  } else { // snake/maze
    c.fillStyle = rgba(b, 0.35);
    for (let i = 0; i < 6; i++) c.fillRect(r.x + r.w * 0.1 + i * r.w * 0.14, r.y + r.h * ((i % 2) ? 0.2 : 0.55), px * 0.6, r.h * 0.25);
    c.fillStyle = a;
    for (let i = 0; i < 9; i++) {
      const u = (t * 0.25 - i * 0.025) % 1;
      const sx = r.x + r.w * (0.1 + 0.8 * Math.abs(((u * 3) % 2) - 1)), sy = r.y + r.h * (0.15 + 0.7 * u);
      c.fillRect(sx, sy, px * 0.9, px * 0.9);
    }
    c.fillStyle = b; c.fillRect(r.x + r.w * 0.7, r.y + r.h * 0.4, px, px);
  }
  // scanlines + vignette glass
  c.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = r.y; y < r.y + r.h; y += Math.max(2, r.h / 40)) c.fillRect(r.x, y, r.w, Math.max(0.6, r.h / 120));
  c.restore();
  c.fillStyle = `rgba(255,255,255,${0.06 * k})`; c.fillRect(r.x, r.y, r.w, r.h * 0.12);
}

// ---------------------------------------------------------------- export

export default {
  id: 'gameroom',
  name: { en: 'Retro Game Room', sv: 'Retrospelhallen' },
  palette: { bg: '#140f2a', accent: '#30e8ff', ink: '#f4f0ff' },
  musicStyle: 'chiptune',

  drawBack(ctx, w, h, o = {}) {
    const M = moodOf(o), L = layout(w, h), seed = o.seed || 1, U = L.U;
    const R = rng(seed * 911 + 5);
    for (const wn of L.wins) paintSky(ctx, wn.x, wn.y, wn.w, wn.h, M.id, seed + (wn.x | 0), { U: U * 0.6, sun: { x: w * 0.72, y: wn.y + wn.h * 0.45 } });
    graded(ctx, w, h, M, (c) => paintRoom(c, L, R, M), { day: 1, night: 0.75, storm: 0.85, boss: 0.9, cosmic: 0.8 }[M.id]);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // screen + marquee light spill
    for (const C of L.cabs) {
      const r = screenRect(C), m = marqueeRect(C);
      sglow(ctx, r.x + r.w / 2, r.y + r.h / 2, C.w * 1.1, C.sc.art[0], 0.22);
      sglow(ctx, m.x + m.w / 2, m.y + m.h / 2, C.w * 0.9, C.sc.mq, 0.25, 0.6);
      sglow(ctx, C.x + C.w / 2, C.base + U * 0.03, C.w * 0.9, C.sc.art[0], 0.18, 0.3);
    }
    const bg = backglassRect(L.pin);
    sglow(ctx, bg.x + bg.w / 2, bg.y + bg.h / 2, L.pin.s * 0.7, PINK, 0.35);
    // neon strips: ceiling line pink, floor line cyan
    const stripY = L.ceil + U * 0.004, floorY = L.wb - U * 0.022;
    ctx.fillStyle = vgrad(ctx, stripY - U * 0.05, stripY + U * 0.08, [[0, rgba(PINK, 0)], [0.4, rgba(PINK, 0.35)], [1, rgba(PINK, 0)]]);
    ctx.fillRect(0, stripY - U * 0.05, w, U * 0.13);
    ctx.fillStyle = vgrad(ctx, floorY - U * 0.08, floorY + U * 0.1, [[0, rgba(CYAN, 0)], [0.5, rgba(CYAN, 0.3)], [1, rgba(CYAN, 0)]]);
    ctx.fillRect(0, floorY - U * 0.08, w, U * 0.18);
    if (M.id === 'day') sglow(ctx, w / 2, L.ceil, Math.max(w, h) * 0.6, '#c8d8ff', 0.12, 0.5, 1);
    ctx.restore();
    moodFinish(ctx, w, h, M, seed, { vig: 0.55 });
    // emissive: strip tubes, marquees, big neon X O sign
    ctx.save();
    ctx.fillStyle = '#ffd0f0'; ctx.fillRect(0, stripY - U * 0.002, w, U * 0.004);
    ctx.fillStyle = '#d0fcff'; ctx.fillRect(0, floorY - U * 0.002, w, U * 0.004);
    for (const C of L.cabs) marquee(ctx, C, U, 1);
    backglass(ctx, L.pin, U, 1);
    const N = L.neon;
    ctx.lineCap = 'round';
    ctx.shadowBlur = N.s * 0.6;
    ctx.shadowColor = PINK; ctx.strokeStyle = '#ffd0ee'; ctx.lineWidth = N.s * 0.16;
    glyphX(ctx, N.x - N.s * 1.4, N.y, N.s * 0.7); ctx.stroke();
    ctx.shadowColor = CYAN; ctx.strokeStyle = '#d8fcff';
    glyphO(ctx, N.x + N.s * 1.4, N.y, N.s * 0.75); ctx.stroke();
    ctx.shadowColor = YEL; ctx.strokeStyle = '#fff8c8'; ctx.lineWidth = N.s * 0.12;
    ctx.beginPath(); ctx.moveTo(N.x - N.s * 0.35, N.y - N.s * 0.2); ctx.lineTo(N.x + N.s * 0.35, N.y - N.s * 0.2); ctx.moveTo(N.x - N.s * 0.35, N.y + N.s * 0.2); ctx.lineTo(N.x + N.s * 0.35, N.y + N.s * 0.2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const M = moodOf(o), L = layout(w, h), U = L.U, seed = o.seed || 1;
    const fl = M.id === 'storm' ? flash(t, seed) : 0;
    const power = fl > 0.4 ? 0.3 : 1;
    // screens
    for (let i = 0; i < L.cabs.length; i++) {
      const C = L.cabs[i];
      const r = screenRect(C);
      const flick = 0.92 + 0.08 * Math.sin(t * 50 + i * 7);
      screenGame(ctx, r, C.game, t + i * 1.7, flick * power);
      if (power < 1) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(r.x, r.y, r.w, r.h); }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // screen glow breathing
    for (let i = 0; i < L.cabs.length; i++) {
      const C = L.cabs[i], r = screenRect(C);
      sglow(ctx, r.x + r.w / 2, r.y + r.h / 2, C.w * 0.7, C.sc.art[0], (0.12 + 0.05 * Math.sin(t * 3 + i)) * power);
    }
    // neon pulsing
    const p = 0.5 + 0.5 * Math.sin(t * 2.2);
    const N = L.neon;
    sglow(ctx, N.x - N.s * 1.4, N.y, N.s * 2.2, PINK, (0.15 + 0.15 * p) * power);
    sglow(ctx, N.x + N.s * 1.4, N.y, N.s * 2.2, CYAN, (0.15 + 0.15 * (1 - p)) * power);
    // LED chaser along the ceiling strip and the cabinet marquees
    const n = Math.ceil(w / (U * 0.03));
    const spr = glowSprite('#ffffff');
    for (let i = 0; i < n; i++) {
      const on = ((i - Math.floor(t * 12)) % 6 + 6) % 6;
      if (on > 1) continue;
      const x = (i + 0.5) * (w / n), y = L.ceil + U * 0.02;
      const col = [PINK, YEL, CYAN][Math.floor(i / 6) % 3];
      sglow(ctx, x, y, U * 0.012, col, power);
      ctx.globalAlpha = 0.9 * power; ctx.drawImage(spr, x - U * 0.003, y - U * 0.003, U * 0.006, U * 0.006); ctx.globalAlpha = 1;
    }
    for (let j = 0; j < L.cabs.length; j++) {
      const m = marqueeRect(L.cabs[j]);
      for (let i = 0; i < 6; i++) {
        const on = ((i + Math.floor(t * 8) + j) % 3) === 0;
        if (!on) continue;
        sglow(ctx, m.x + (i + 0.5) * m.w / 6, m.y - U * 0.004, U * 0.008, '#ffffff', 0.9 * power);
      }
    }
    // pinball lights blinking
    const P = L.pin;
    for (let k = 0; k < 5; k++) {
      if ((Math.floor(t * 5) + k) % 2) continue;
      sglow(ctx, P.x + (k - 2) * P.s * 0.09, P.y - P.s * 0.56, P.s * 0.04, [PINK, CYAN, YEL, LIME, VIO][k], 0.9 * power);
    }
    const bg = backglassRect(P);
    sglow(ctx, bg.x + bg.w * 0.5, bg.y + bg.h * 0.88, bg.w * 0.35, '#ff3a2a', (0.4 + 0.3 * Math.sin(t * 6)) * power, 0.3);
    ctx.restore();
    // pinball score digits
    ctx.fillStyle = `rgba(255,90,40,${power})`;
    const digits = Math.floor(t * 137) % 1000000;
    const ds = String(digits).padStart(6, '0');
    for (let i = 0; i < 6; i++) {
      const d = +ds[i];
      const dx = bg.x + bg.w * 0.24 + i * bg.w * 0.088, dy = bg.y + bg.h * 0.835, dw = bg.w * 0.05, dh = bg.h * 0.1;
      ctx.fillRect(dx, dy, dw, dh * 0.12);
      if (d !== 1 && d !== 4) ctx.fillRect(dx, dy + dh * 0.88, dw, dh * 0.12);
      if (d !== 0 && d !== 1 && d !== 7) ctx.fillRect(dx, dy + dh * 0.44, dw, dh * 0.12);
      ctx.fillRect(dx + dw * 0.8, dy, dw * 0.2, dh);
    }
    if (M.id === 'storm') {
      for (const wn of L.wins) {
        ctx.save(); ctx.beginPath(); ctx.rect(wn.x, wn.y, wn.w, wn.h); ctx.clip();
        rain(ctx, wn.x, wn.y, wn.w, wn.h, t, { n: 24, U, seed: 6, wind: 0.3, len: 0.03 });
        if (fl > 0.02) { ctx.fillStyle = `rgba(220,230,255,${fl * 0.8})`; ctx.fillRect(wn.x, wn.y, wn.w, wn.h); }
        ctx.restore();
      }
      if (power < 1) { ctx.fillStyle = 'rgba(0,0,12,0.35)'; ctx.fillRect(0, 0, w, h); }
      flashOverlay(ctx, w, h, fl, 0.2);
    }
    moodAnim(ctx, w, h, t, M, seed);
  },

  drawFront() {},
};
