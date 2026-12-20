// English cottage garden: striped lawn, yew hedge with deep flower borders, rose arch
// with a bench, Victorian greenhouse, painted shed, stone birdbath with a robin.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, roundRect, curve, vgrad, hgrad,
  geom, moodOf, graded, sglow, glowSprite, smokeSprite, moodFinish, moodAnim, parts, flash, flashOverlay,
  paintSky, cloud, leaf, rain, boltPoints, drawBolt, glyphX, glyphO, memo, layer, planks,
} from './_kitA.js';

const layout = memo((w, h) => {
  const g = geom(w, h);
  const { U } = g;
  const portrait = h > w * 1.1;
  const hzn = h * 0.47, hT = h * 0.5, hB = h * 0.615, lawn = h * 0.64;
  const gh = { x: U * 0.02, y: lawn + U * 0.005, w: U * 0.42, h: U * 0.26 };
  const arch = { x: Math.max(U * 0.3, w * 0.13), y: h * 0.75, w: U * 0.27, h: U * 0.42 };
  const shed = { x: w - U * 0.43, y: h * 0.665, w: U * 0.3, h: U * 0.2 };
  const bath = { x: w - Math.max(U * 0.34, w * 0.15), y: h * 0.8, s: U * 0.15 };
  const flowersL = [], flowersR = [];
  // swaying cosmos / poppies in the side beds (animated)
  const R = rng(77);
  for (let i = 0; i < 16; i++) {
    flowersL.push({ x: U * (0.02 + R() * 0.2), y: h * (0.83 + R() * 0.03), h: U * (0.09 + R() * 0.08), c: R(), p: R() * 10 });
    flowersR.push({ x: w - U * (0.02 + R() * 0.2), y: h * (0.83 + R() * 0.03), h: U * (0.09 + R() * 0.08), c: R(), p: R() * 10 });
  }
  return { ...g, portrait, hzn, hT, hB, lawn, gh, arch, shed, bath, flowers: flowersL.concat(flowersR).sort((a, b) => a.y - b.y) };
});

// ---------------------------------------------------------------- flora

const BLOOMS = ['#e84a7a', '#f5d24a', '#ffffff', '#b04ad8', '#ff7a3a', '#5a8ae8', '#ff9ac0', '#e83a3a'];

function spike(c, x, y, hh, col, R, lean = 0) {
  c.strokeStyle = '#3a6a2a'; c.lineWidth = Math.max(0.8, hh * 0.02);
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * 0.5, y - hh * 0.5, x + lean, y - hh); c.stroke();
  for (let i = 0; i < 4; i++) leaf(c, x, y - hh * (0.05 + i * 0.08), hh * 0.25, hh * 0.05, -Math.PI / 2 + (i % 2 ? 0.9 : -0.9), '#3f7a34');
  const n = 14;
  for (let i = 0; i < n; i++) {
    const u = 0.35 + (i / n) * 0.65, r = hh * 0.06 * (1.15 - u * 0.8);
    const px = x + lean * u + (i % 2 ? r * 0.7 : -r * 0.7), py = y - hh * u;
    c.fillStyle = shade(col, (R() - 0.5) * 0.3 - (i % 2 ? 0.12 : 0));
    circle(c, px, py, r); c.fill();
    c.fillStyle = rgba('#ffffff', 0.35); circle(c, px - r * 0.3, py - r * 0.3, r * 0.35); c.fill();
  }
}
function daisyClump(c, x, y, r, R, col = '#ffffff') {
  c.fillStyle = '#3a7030';
  for (let i = 0; i < 10; i++) leaf(c, x, y, r * (0.8 + R() * 0.5), r * 0.15, -Math.PI / 2 + (R() - 0.5) * 2.4, i % 2 ? '#3a7030' : '#4f8a3c');
  for (let i = 0; i < 7; i++) {
    const fx = x + (R() - 0.5) * r * 1.6, fy = y - r * (0.5 + R() * 0.7), fr = r * 0.18;
    c.fillStyle = col;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; ellipse(c, fx + Math.cos(a) * fr, fy + Math.sin(a) * fr * 0.7, fr * 0.7, fr * 0.28, a); c.fill(); }
    c.fillStyle = '#f2b81a'; circle(c, fx, fy, fr * 0.45); c.fill();
  }
}
function rose(c, x, y, r, col) {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, shade(col, 0.35)); g.addColorStop(1, shade(col, -0.35));
  c.fillStyle = g; circle(c, x, y, r); c.fill();
  c.strokeStyle = rgba(shade(col, -0.5), 0.7); c.lineWidth = Math.max(0.5, r * 0.15);
  c.beginPath(); c.arc(x, y, r * 0.55, 0.3, 4.5); c.stroke();
  c.beginPath(); c.arc(x + r * 0.1, y - r * 0.05, r * 0.25, 2, 6); c.stroke();
}
function foliageMass(c, x, y, rx, ry, R, base, n = 60, light = 0.2) {
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, d = Math.sqrt(R());
    const px = x + Math.cos(a) * d * rx, py = y + Math.sin(a) * d * ry;
    const lit = (-Math.cos(a) * 0.3 - Math.sin(a) * 0.7) * d; // light from top
    const col = shade(base, clamp(lit * light + (R() - 0.5) * 0.12, -0.5, 0.5));
    c.fillStyle = col;
    const rr = Math.min(rx, ry) * (0.16 + R() * 0.2);
    ellipse(c, px, py, rr * 1.15, rr * 0.9, R() * 3); c.fill();
  }
}

// ---------------------------------------------------------------- structures

function greenhouse(c, G, R, U) {
  const { x, y, w, h } = G;
  const eave = y - h * 0.62, ridge = y - h;
  c.fillStyle = 'rgba(0,0,0,0.2)'; ellipse(c, x + w * 0.5, y, w * 0.55, U * 0.015); c.fill();
  // brick plinth
  c.fillStyle = '#9a4a32'; c.fillRect(x, y - h * 0.16, w, h * 0.16);
  c.strokeStyle = 'rgba(60,20,10,0.5)'; c.lineWidth = Math.max(0.5, U * 0.001);
  for (let r = 0; r < 4; r++) { c.beginPath(); c.moveTo(x, y - h * 0.04 * r); c.lineTo(x + w, y - h * 0.04 * r); c.stroke(); }
  c.fillStyle = '#d8d0c0'; c.fillRect(x - U * 0.003, y - h * 0.17, w + U * 0.006, h * 0.02);
  // glass walls: interior then glazing
  const gx0 = x, gx1 = x + w * 0.8; // long side; gable at right
  c.fillStyle = vgrad(c, eave, y - h * 0.16, [[0, '#6a8a70'], [1, '#3a5a40']]);
  c.fillRect(gx0, eave, gx1 - gx0, (y - h * 0.16) - eave);
  // plants inside
  for (let i = 0; i < 9; i++) foliageMass(c, gx0 + (i + 0.5) * (gx1 - gx0) / 9, y - h * 0.26, w * 0.06, h * 0.1, R, '#3f7a34', 14, 0.25);
  for (let i = 0; i < 16; i++) { c.fillStyle = R() < 0.5 ? '#e03a2a' : '#f0a030'; circle(c, gx0 + R() * (gx1 - gx0), y - h * (0.22 + R() * 0.16), U * 0.004); c.fill(); }
  // glass tint + reflections
  c.fillStyle = 'rgba(200,230,255,0.28)'; c.fillRect(gx0, eave, gx1 - gx0, (y - h * 0.16) - eave);
  c.save(); c.beginPath(); c.rect(gx0, eave, gx1 - gx0, y - eave); c.clip();
  c.fillStyle = 'rgba(255,255,255,0.22)';
  for (let k = 0; k < 4; k++) { const sx = gx0 + (k * 0.3 + 0.05) * (gx1 - gx0); c.beginPath(); c.moveTo(sx, eave); c.lineTo(sx + w * 0.06, eave); c.lineTo(sx - w * 0.02, y); c.lineTo(sx - w * 0.08, y); c.fill(); }
  c.restore();
  // roof (sloped glazing seen from the side)
  c.beginPath(); c.moveTo(gx0, eave); c.lineTo(gx0 + w * 0.04, ridge); c.lineTo(gx1 + w * 0.02, ridge); c.lineTo(gx1, eave); c.closePath();
  c.fillStyle = vgrad(c, ridge, eave, [[0, 'rgba(220,240,255,0.75)'], [1, 'rgba(150,190,210,0.6)']]); c.fill();
  // gable end
  const ge0 = gx1, ge1 = x + w;
  c.beginPath(); c.moveTo(ge0, y - h * 0.16); c.lineTo(ge0, eave); c.lineTo(ge0 + w * 0.02, ridge); c.lineTo((ge0 + ge1) / 2 + w * 0.02, ridge - h * 0.12); c.lineTo(ge1, eave); c.lineTo(ge1, y - h * 0.16); c.closePath();
  c.fillStyle = 'rgba(180,210,225,0.7)'; c.fill();
  // glazing bars (white)
  c.strokeStyle = '#f4f2ea'; c.lineWidth = Math.max(1, U * 0.004);
  c.beginPath();
  const nb = 9;
  for (let i = 0; i <= nb; i++) { const bx = gx0 + (i / nb) * (gx1 - gx0); c.moveTo(bx, y - h * 0.16); c.lineTo(bx, eave); c.lineTo(bx + w * 0.04 * (1 - i / nb) + w * 0.02 * (i / nb), ridge); }
  c.moveTo(gx0, eave); c.lineTo(gx1, eave); c.moveTo(gx0 + w * 0.04, ridge); c.lineTo(gx1 + w * 0.02, ridge);
  c.moveTo(gx0, (eave + y - h * 0.16) / 2); c.lineTo(gx1, (eave + y - h * 0.16) / 2);
  c.moveTo(ge0, eave); c.lineTo(ge1, eave); c.moveTo(ge0 + w * 0.02, ridge); c.lineTo((ge0 + ge1) / 2 + w * 0.02, ridge - h * 0.12); c.lineTo(ge1, eave);
  c.moveTo((ge0 + ge1) / 2, y - h * 0.16); c.lineTo((ge0 + ge1) / 2, ridge - h * 0.1);
  c.moveTo(ge1, y - h * 0.16); c.lineTo(ge1, eave);
  c.stroke();
  // finial
  c.fillStyle = '#f4f2ea'; circle(c, (ge0 + ge1) / 2 + w * 0.02, ridge - h * 0.14, U * 0.006); c.fill();
  // ridge cresting with tiny X/O pattern
  c.strokeStyle = 'rgba(244,242,234,0.9)'; c.lineWidth = Math.max(0.6, U * 0.0015);
  for (let i = 0; i < 12; i++) {
    const px = gx0 + w * 0.06 + i * (gx1 - gx0 - w * 0.06) / 12, py = ridge - U * 0.008;
    if (i % 2) glyphO(c, px, py, U * 0.005); else glyphX(c, px, py, U * 0.005);
    c.stroke();
  }
}

function roseArch(c, A, R, U) {
  const { x, y, w, h } = A;
  const post = U * 0.012;
  c.fillStyle = 'rgba(0,0,0,0.22)'; ellipse(c, x + w * 0.1, y + U * 0.005, w * 0.7, U * 0.025); c.fill();
  // bench under the arch
  const bx = x - w * 0.32, bw = w * 0.64, by = y - U * 0.01;
  c.fillStyle = '#e8e4da';
  for (let i = 0; i < 4; i++) c.fillRect(bx, by - U * 0.085 - i * U * 0.018, bw, U * 0.01);
  c.fillRect(bx, by - U * 0.06, bw, U * 0.014);
  c.fillStyle = '#c8c4b8'; c.fillRect(bx, by - U * 0.046, bw, U * 0.006);
  c.fillStyle = '#d8d4c8';
  c.fillRect(bx + U * 0.005, by - U * 0.15, U * 0.01, U * 0.15); c.fillRect(bx + bw - U * 0.015, by - U * 0.15, U * 0.01, U * 0.15);
  // posts and hoop (white painted iron lattice)
  c.strokeStyle = '#f2efe6'; c.lineWidth = post;
  c.beginPath();
  c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h + w / 2);
  c.arc(x, y - h + w / 2, w / 2, Math.PI, TAU);
  c.lineTo(x + w / 2, y);
  c.stroke();
  c.lineWidth = post * 0.4;
  c.beginPath();
  c.moveTo(x - w / 2 + post * 2.5, y); c.lineTo(x - w / 2 + post * 2.5, y - h + w / 2);
  c.arc(x, y - h + w / 2, w / 2 - post * 2.5, Math.PI, TAU);
  c.lineTo(x + w / 2 - post * 2.5, y);
  c.stroke();
  // lattice X between the double posts
  c.beginPath();
  for (let yy = y - post * 3; yy > y - h + w / 2; yy -= post * 3) {
    for (const sx of [-1, 1]) { const px = x + sx * (w / 2 - post * 1.25); c.moveTo(px - post * 1.2, yy); c.lineTo(px + post * 1.2, yy - post * 3); c.moveTo(px + post * 1.2, yy); c.lineTo(px - post * 1.2, yy - post * 3); }
  }
  c.stroke();
  // climbing roses: foliage clusters along the arch + blooms
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const u = i / 26;
    let px, py;
    if (u < 0.3) { px = x - w / 2; py = y - (u / 0.3) * (h - w / 2); }
    else if (u < 0.7) { const a = Math.PI + ((u - 0.3) / 0.4) * Math.PI; px = x + Math.cos(a) * w / 2; py = y - h + w / 2 + Math.sin(a) * w / 2; }
    else { px = x + w / 2; py = y - h + w / 2 + ((u - 0.7) / 0.3) * (h - w / 2); }
    pts.push([px, py, u]);
  }
  for (const [px, py, u] of pts) {
    if (u > 0.85 && R() < 0.5) continue;
    foliageMass(c, px + (R() - 0.5) * U * 0.02, py, U * 0.035, U * 0.03, R, '#2f6a2e', 12, 0.3);
  }
  for (const [px, py] of pts) {
    for (let k = 0; k < 3; k++) if (R() < 0.75) rose(c, px + (R() - 0.5) * U * 0.05, py + (R() - 0.5) * U * 0.045, U * (0.007 + R() * 0.006), R() < 0.7 ? '#e0405a' : '#ff9ab0');
  }
}

function shed(c, S, R, U, M) {
  const { x, y, w, h } = S;
  const rH = h * 0.45, side = w * 0.22;
  c.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(c, x + w * 0.4, y + U * 0.006, w * 0.8, U * 0.025); c.fill();
  // side wall (receding left)
  c.beginPath(); c.moveTo(x, y); c.lineTo(x - side, y - h * 0.08); c.lineTo(x - side, y - h * 1.02); c.lineTo(x, y - h); c.closePath();
  c.fillStyle = '#3e6a6a'; c.fill();
  c.save(); c.clip();
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = Math.max(0.6, U * 0.0015);
  for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(x - side, y - h * 0.08 - i * h * 0.1); c.lineTo(x, y - i * h * 0.1); c.stroke(); }
  c.restore();
  // front (gable end) clapboard
  c.save();
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y - h); c.lineTo(x + w / 2, y - h - rH); c.lineTo(x, y - h); c.closePath();
  c.clip();
  const base = '#5a9a98';
  c.fillStyle = hgrad(c, x, x + w, [[0, shade(base, -0.05)], [1, shade(base, 0.12)]]); c.fillRect(x, y - h - rH, w, h + rH);
  for (let i = 0; i < 16; i++) {
    const by = y - i * (h + rH) / 16;
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x, by - U * 0.003, w, U * 0.003);
    c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(x, by - (h + rH) / 16, w, U * 0.002);
  }
  c.restore();
  // roof (felt) — front edge + side slope
  c.fillStyle = '#2e2a30';
  c.beginPath(); c.moveTo(x - U * 0.012, y - h + U * 0.004); c.lineTo(x + w / 2, y - h - rH - U * 0.012); c.lineTo(x + w + U * 0.012, y - h + U * 0.004); c.lineTo(x + w + U * 0.012, y - h + U * 0.018); c.lineTo(x + w / 2, y - h - rH + U * 0.004); c.lineTo(x - U * 0.012, y - h + U * 0.018); c.fill();
  c.beginPath(); c.moveTo(x + w / 2, y - h - rH - U * 0.012); c.lineTo(x + w / 2 - side, y - h - rH - h * 0.1); c.lineTo(x - side - U * 0.012, y - h - h * 0.08); c.lineTo(x - U * 0.012, y - h + U * 0.004); c.closePath();
  c.fillStyle = '#4a4248'; c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = Math.max(0.5, U * 0.0012);
  for (let i = 1; i < 6; i++) { const u = i / 6; c.beginPath(); c.moveTo(lerp(x + w / 2, x - U * 0.012, u), lerp(y - h - rH, y - h, u)); c.lineTo(lerp(x + w / 2 - side, x - side - U * 0.012, u), lerp(y - h - rH - h * 0.1, y - h - h * 0.08, u)); c.stroke(); }
  // door with X brace (easter egg)
  const dx = x + w * 0.12, dw = w * 0.36, dy = y - h * 0.86;
  c.fillStyle = '#e8dcb8'; c.fillRect(dx - U * 0.004, dy - U * 0.004, dw + U * 0.008, y - dy + U * 0.004);
  c.fillStyle = '#c86a3a'; c.fillRect(dx, dy, dw, y - dy);
  c.strokeStyle = '#a0502a'; c.lineWidth = Math.max(0.6, U * 0.0015);
  for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(dx + i * dw / 5, dy); c.lineTo(dx + i * dw / 5, y); c.stroke(); }
  c.fillStyle = '#d8784a';
  c.fillRect(dx, dy + (y - dy) * 0.1, dw, U * 0.012); c.fillRect(dx, y - (y - dy) * 0.12, dw, U * 0.012);
  c.strokeStyle = '#d8784a'; c.lineWidth = U * 0.012;
  c.beginPath(); c.moveTo(dx + U * 0.006, dy + (y - dy) * 0.14); c.lineTo(dx + dw - U * 0.006, y - (y - dy) * 0.14);
  c.moveTo(dx + dw - U * 0.006, dy + (y - dy) * 0.14); c.lineTo(dx + U * 0.006, y - (y - dy) * 0.14); c.stroke();
  c.fillStyle = '#2a2a2a'; circle(c, dx + dw * 0.85, dy + (y - dy) * 0.5, U * 0.005); c.fill();
  // window with window box
  const wx = x + w * 0.58, ww = w * 0.3, wy = y - h * 0.8, wh = h * 0.36;
  c.fillStyle = '#e8dcb8'; c.fillRect(wx - U * 0.005, wy - U * 0.005, ww + U * 0.01, wh + U * 0.01);
  c.fillStyle = M.id === 'night' || M.id === 'boss' ? '#ffc870' : vgrad(c, wy, wy + wh, [[0, '#a8d0e8'], [1, '#4a6a80']]);
  c.fillRect(wx, wy, ww, wh);
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.moveTo(wx, wy + wh * 0.6); c.lineTo(wx + ww * 0.4, wy); c.lineTo(wx + ww * 0.6, wy); c.lineTo(wx, wy + wh); c.fill();
  c.strokeStyle = '#e8dcb8'; c.lineWidth = U * 0.004;
  c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.moveTo(wx, wy + wh / 2); c.lineTo(wx + ww, wy + wh / 2); c.stroke();
  c.fillStyle = '#7a4a2a'; c.fillRect(wx - U * 0.01, wy + wh + U * 0.004, ww + U * 0.02, U * 0.022);
  for (let i = 0; i < 9; i++) { c.fillStyle = BLOOMS[i % BLOOMS.length]; circle(c, wx - U * 0.006 + i * (ww + U * 0.012) / 8, wy + wh + U * 0.002 - R() * U * 0.008, U * 0.006); c.fill(); }
  for (let i = 0; i < 6; i++) leaf(c, wx + i * ww / 5, wy + wh + U * 0.02, U * 0.02, U * 0.006, 1.2 + R(), '#3f7a34');
  // things leaning on the shed: rake, watering can, pots
  c.strokeStyle = '#8a6a4a'; c.lineWidth = U * 0.004;
  c.beginPath(); c.moveTo(x + w + U * 0.02, y); c.lineTo(x + w + U * 0.005, y - h * 0.95); c.stroke();
  c.strokeStyle = '#6a6a70'; c.lineWidth = U * 0.003;
  c.beginPath(); c.moveTo(x + w - U * 0.015, y - h * 0.95); c.lineTo(x + w + U * 0.025, y - h * 0.95);
  for (let i = 0; i < 6; i++) { c.moveTo(x + w - U * 0.015 + i * U * 0.008, y - h * 0.95); c.lineTo(x + w - U * 0.015 + i * U * 0.008, y - h * 0.9); }
  c.stroke();
  wateringCan(c, x - side * 0.6, y + U * 0.01, U * 0.05);
  terracotta(c, x + w + U * 0.05, y + U * 0.02, U * 0.035, R);
  terracotta(c, x + w + U * 0.09, y + U * 0.03, U * 0.028, R);
}

function wateringCan(c, x, y, s) {
  const g = c.createLinearGradient(x - s, 0, x + s, 0);
  g.addColorStop(0, '#2a5a3a'); g.addColorStop(0.4, '#5aa070'); g.addColorStop(1, '#1e4a2a');
  c.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(c, x, y, s * 0.8, s * 0.12); c.fill();
  c.fillStyle = g; roundRect(c, x - s * 0.5, y - s * 0.8, s, s * 0.8, s * 0.12); c.fill();
  c.strokeStyle = '#2a5a3a'; c.lineWidth = s * 0.1;
  c.beginPath(); c.moveTo(x + s * 0.45, y - s * 0.3); c.lineTo(x + s * 1.1, y - s * 1); c.stroke();
  c.beginPath(); c.arc(x - s * 0.05, y - s * 0.85, s * 0.35, Math.PI * 1.1, Math.PI * 1.95); c.stroke();
  c.fillStyle = '#3a7a4a'; ellipse(c, x + s * 1.12, y - s * 1.02, s * 0.12, s * 0.08, -0.7); c.fill();
}
function terracotta(c, x, y, s, R) {
  c.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(c, x, y, s * 0.7, s * 0.12); c.fill();
  const g = c.createLinearGradient(x - s / 2, 0, x + s / 2, 0);
  g.addColorStop(0, '#8a3a1a'); g.addColorStop(0.4, '#e07a4a'); g.addColorStop(1, '#7a3216');
  c.fillStyle = g;
  c.beginPath(); c.moveTo(x - s * 0.5, y - s); c.lineTo(x + s * 0.5, y - s); c.lineTo(x + s * 0.35, y); c.lineTo(x - s * 0.35, y); c.fill();
  c.fillStyle = '#c8643a'; c.fillRect(x - s * 0.55, y - s * 1.08, s * 1.1, s * 0.2);
  for (let i = 0; i < 5; i++) leaf(c, x, y - s, s * 0.6, s * 0.12, -Math.PI / 2 + (i - 2) * 0.5, i % 2 ? '#3f7a34' : '#57a34a');
  c.fillStyle = R() < 0.5 ? '#e84a7a' : '#f5d24a'; circle(c, x + s * 0.1, y - s * 1.5, s * 0.14); c.fill();
}

function birdbath(c, B, R, U, M) {
  const { x, y, s } = B;
  c.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(c, x - s * 0.15, y, s * 0.45, s * 0.07); c.fill();
  const stone = (x0, x1) => { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#8a8478'); g.addColorStop(0.35, '#d8d2c2'); g.addColorStop(1, '#6a665c'); return g; };
  c.fillStyle = stone(x - s * 0.25, x + s * 0.25); roundRect(c, x - s * 0.22, y - s * 0.1, s * 0.44, s * 0.1, s * 0.02); c.fill();
  c.fillStyle = stone(x - s * 0.1, x + s * 0.1);
  c.beginPath(); c.moveTo(x - s * 0.1, y - s * 0.1); c.quadraticCurveTo(x - s * 0.04, y - s * 0.5, x - s * 0.12, y - s * 0.75); c.lineTo(x + s * 0.12, y - s * 0.75); c.quadraticCurveTo(x + s * 0.04, y - s * 0.5, x + s * 0.1, y - s * 0.1); c.fill();
  // bowl
  c.fillStyle = stone(x - s * 0.45, x + s * 0.45);
  c.beginPath(); c.moveTo(x - s * 0.45, y - s * 0.86); c.quadraticCurveTo(x, y - s * 0.6, x + s * 0.45, y - s * 0.86); c.closePath(); c.fill();
  c.fillStyle = '#b8b2a2'; ellipse(c, x, y - s * 0.86, s * 0.45, s * 0.07); c.fill();
  const water = M.id === 'boss' ? '#a0303a' : M.id === 'cosmic' ? '#6a4ac0' : M.id === 'night' ? '#304a7a' : '#8ac0e8';
  c.fillStyle = water; ellipse(c, x, y - s * 0.855, s * 0.4, s * 0.05); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.45)'; ellipse(c, x - s * 0.1, y - s * 0.865, s * 0.12, s * 0.012); c.fill();
  // moss
  for (let i = 0; i < 8; i++) { c.fillStyle = rgba('#5a7a3a', 0.6); circle(c, x + (R() - 0.5) * s * 0.4, y - s * 0.1 + (R() - 0.5) * s * 0.06, s * 0.025); c.fill(); }
  // robin on the rim
  const rx = x + s * 0.3, ry = y - s * 0.9;
  c.fillStyle = '#6a4a2a'; ellipse(c, rx, ry - s * 0.06, s * 0.08, s * 0.065); c.fill();
  c.fillStyle = '#e05a2a'; ellipse(c, rx - s * 0.03, ry - s * 0.05, s * 0.05, s * 0.05); c.fill();
  c.fillStyle = '#6a4a2a'; circle(c, rx - s * 0.04, ry - s * 0.13, s * 0.045); c.fill();
  c.fillStyle = '#e05a2a'; circle(c, rx - s * 0.055, ry - s * 0.11, s * 0.025); c.fill();
  c.fillStyle = '#111'; circle(c, rx - s * 0.055, ry - s * 0.14, s * 0.008); c.fill();
  c.fillStyle = '#2a2a2a'; c.beginPath(); c.moveTo(rx - s * 0.085, ry - s * 0.13); c.lineTo(rx - s * 0.115, ry - s * 0.125); c.lineTo(rx - s * 0.085, ry - s * 0.12); c.fill();
  c.fillStyle = '#4a3a22'; c.beginPath(); c.moveTo(rx + s * 0.06, ry - s * 0.06); c.lineTo(rx + s * 0.14, ry - s * 0.1); c.lineTo(rx + s * 0.12, ry - s * 0.04); c.fill();
}

// ---------------------------------------------------------------- landscape

function paintLand(c, L, R, M) {
  const { w, h, U, hzn, hT, hB, lawn } = L;
  // far hills (atmospheric perspective)
  const hill = (yb, amp, col, seed, fr) => {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w + 10; x += w / 60) c.lineTo(x, yb - amp * (0.5 + 0.5 * noise1(x / (U * fr), seed)));
    c.lineTo(w, h); c.closePath(); c.fill();
  };
  hill(hzn, U * 0.1, '#9fb8c8', 3, 0.35);
  // distant village: church spire and roofs
  const vx = w * 0.62;
  c.fillStyle = '#93abbb';
  for (let i = 0; i < 6; i++) { const rx = vx + (i - 3) * U * 0.04; c.beginPath(); c.moveTo(rx, hzn - U * 0.02); c.lineTo(rx + U * 0.02, hzn - U * 0.04); c.lineTo(rx + U * 0.04, hzn - U * 0.02); c.lineTo(rx + U * 0.04, hzn + U * 0.01); c.lineTo(rx, hzn + U * 0.01); c.fill(); }
  c.fillRect(vx + U * 0.13, hzn - U * 0.07, U * 0.02, U * 0.08);
  c.beginPath(); c.moveTo(vx + U * 0.128, hzn - U * 0.07); c.lineTo(vx + U * 0.14, hzn - U * 0.13); c.lineTo(vx + U * 0.152, hzn - U * 0.07); c.fill();
  hill(hzn + U * 0.03, U * 0.08, '#86a88e', 7, 0.25);
  // tree clumps behind the hedge
  for (let x = -U * 0.1; x < w + U * 0.1; x += U * (0.1 + R() * 0.12)) {
    const ty = hT + U * 0.01, r = U * (0.06 + R() * 0.06);
    const poplar = R() < 0.25;
    c.fillStyle = '#4a4a3a'; c.fillRect(x - r * 0.06, ty - r * 0.8, r * 0.12, r * 0.8);
    if (poplar) foliageMass(c, x, ty - r * 1.5, r * 0.45, r * 1.4, R, '#3e6a40', 40, 0.5);
    else {
      foliageMass(c, x, ty - r * 0.7, r * 1.1, r * 0.95, R, '#3a6a3e', 40, 0.55);
      foliageMass(c, x - r * 0.2, ty - r * 1.0, r * 0.6, r * 0.45, R, '#5a8a4a', 14, 0.4);
    }
  }
  c.fillStyle = 'rgba(160,195,215,0.3)'; c.fillRect(0, hzn - U * 0.2, w, hT - hzn + U * 0.25);
  // yew hedge with an undulating top and a wooden gate in the centre
  c.fillStyle = '#1f4a26';
  c.beginPath(); c.moveTo(0, hB);
  for (let x = 0; x <= w + 10; x += U * 0.03) c.lineTo(x, hT - U * 0.012 * noise1(x / (U * 0.12), 11) - U * 0.006);
  c.lineTo(w, hB); c.closePath(); c.fill();
  c.save(); c.clip();
  for (let y = hT - U * 0.02; y < hB; y += U * 0.012) {
    for (let x = (y * 7) % (U * 0.014); x < w; x += U * 0.014) {
      const v = (y - hT) / (hB - hT);
      c.fillStyle = shade('#2f6a34', 0.18 - v * 0.45 + (R() - 0.5) * 0.18);
      circle(c, x + R() * U * 0.006, y + R() * U * 0.006, U * (0.006 + R() * 0.004)); c.fill();
    }
  }
  c.restore();
  // gate in the hedge (centre)
  const gw = U * 0.12, gx = w / 2 - gw / 2, gy = hT + U * 0.02;
  c.fillStyle = '#183a1c'; c.fillRect(gx - U * 0.01, gy - U * 0.01, gw + U * 0.02, hB - gy + U * 0.01);
  planks(c, gx, gy, gw, hB - gy, '#a8865a', R, { vertical: true, board: gw / 6 });
  c.strokeStyle = '#8a6a44'; c.lineWidth = U * 0.008;
  c.beginPath(); c.moveTo(gx, gy + U * 0.02); c.lineTo(gx + gw, gy + U * 0.02); c.moveTo(gx, hB - U * 0.02); c.lineTo(gx + gw, hB - U * 0.02); c.moveTo(gx, hB - U * 0.02); c.lineTo(gx + gw, gy + U * 0.02); c.stroke();
  // flower border along the hedge
  const n = Math.round(w / (U * 0.018));
  for (let i = 0; i < n; i++) {
    const x = (i + R() * 0.8) * (w / n);
    if (Math.abs(x - w / 2) < gw * 0.7) continue;
    const y = hB + U * 0.005 + R() * U * 0.03;
    const k = R();
    if (k < 0.45) spike(c, x, y, U * (0.06 + R() * 0.07), BLOOMS[Math.floor(R() * 6)], R, (R() - 0.5) * U * 0.01);
    else if (k < 0.8) daisyClump(c, x, y, U * (0.02 + R() * 0.015), R, R() < 0.5 ? '#ffffff' : BLOOMS[Math.floor(R() * 8)]);
    else foliageMass(c, x, y - U * 0.02, U * 0.03, U * 0.022, R, '#3a7a3a', 10, 0.3);
  }
  // lawn with mower stripes in perspective
  c.fillStyle = vgrad(c, lawn - U * 0.02, h, [[0, '#6aa04a'], [1, '#4a8a36']]);
  c.fillRect(0, lawn - U * 0.02, w, h - lawn + U * 0.02);
  const vy = h * 0.3, D = h - vy;
  c.save(); c.beginPath(); c.rect(0, lawn - U * 0.01, w, h); c.clip();
  for (let k = -30; k <= 30; k += 2) {
    const X0 = k * U * 0.11, X1 = (k + 1) * U * 0.11;
    const z0 = D / (lawn - vy);
    c.fillStyle = 'rgba(255,255,230,0.07)';
    c.beginPath();
    c.moveTo(w / 2 + X0 / z0, lawn - U * 0.01); c.lineTo(w / 2 + X1 / z0, lawn - U * 0.01);
    c.lineTo(w / 2 + X1, h); c.lineTo(w / 2 + X0, h); c.closePath(); c.fill();
  }
  c.restore();
  // borders on the lawn edge (low lavender & box balls)
  for (let x = U * 0.03; x < w; x += U * 0.07) {
    if (Math.abs(x - w / 2) < U * 0.12) continue;
    c.fillStyle = 'rgba(0,0,0,0.18)'; ellipse(c, x, lawn + U * 0.012, U * 0.028, U * 0.008); c.fill();
    foliageMass(c, x, lawn, U * 0.026, U * 0.02, R, '#3f7a3a', 10, 0.35);
  }
  // stone path from the gate to the front
  const pathTop = hB, pathBot = h;
  for (let i = 0; i < 26; i++) {
    const u = Math.pow(i / 26, 1.6);
    const y = lerp(pathTop + U * 0.01, pathBot + U * 0.05, u);
    const wid = lerp(gw * 0.9, U * 0.5, u);
    const rows = 1 + (i % 2);
    for (let r = 0; r < rows + 1; r++) {
      const sw = wid / (rows + 1);
      const sx = w / 2 - wid / 2 + r * sw + (R() - 0.5) * sw * 0.15;
      const sh = lerp(U * 0.01, U * 0.06, u);
      c.fillStyle = 'rgba(0,0,0,0.22)';
      ellipse(c, sx + sw / 2, y + sh * 0.12, sw * 0.47, sh * 0.48); c.fill();
      const g = c.createLinearGradient(0, y - sh / 2, 0, y + sh / 2);
      const st = shade('#b8ae98', (R() - 0.5) * 0.2);
      g.addColorStop(0, shade(st, 0.18)); g.addColorStop(1, shade(st, -0.15));
      c.fillStyle = g;
      ellipse(c, sx + sw / 2, y, sw * 0.45, sh * 0.45, (R() - 0.5) * 0.1); c.fill();
    }
  }
  // greenhouse, shed, arch, birdbath
  greenhouse(c, L.gh, R, U);
  shed(c, L.shed, R, U, M);
  roseArch(c, L.arch, R, U);
  birdbath(c, L.bath, R, U, M);
  // grass tufts in the foreground
  c.lineCap = 'round';
  for (let i = 0; i < Math.round(w / (U * 0.006)); i++) {
    const x = R() * w, y = lawn + Math.pow(R(), 0.6) * (h - lawn);
    const sz = U * 0.012 * (0.4 + (y - lawn) / (h - lawn));
    c.strokeStyle = shade('#4a8a36', (R() - 0.4) * 0.4); c.lineWidth = Math.max(0.6, sz * 0.12);
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + sz * 0.1, y - sz * 0.5, x + (R() - 0.5) * sz * 0.6, y - sz); c.stroke();
  }
  // shadow side of the composition (sun from upper right)
  c.fillStyle = hgrad(c, 0, w, [[0, 'rgba(20,40,60,0.12)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(255,240,200,0.05)']]);
  c.fillRect(0, 0, w, h);
}

// cached foreground canopy (graded by mood), drawn in drawFront with a gentle sway
let canopy = { key: '', L: null, R: null };
function buildCanopy(ctx, w, h, M, seed) {
  const key = `${w}x${h}|${M.id}|${seed}`;
  if (canopy.key === key) return canopy;
  const U = Math.min(w, h);
  const mk = (side) => {
    const cw = Math.max(U * 0.5, w * 0.28), ch = Math.min(h * 0.32, U * 0.36);
    const dpr = (ctx.getTransform && ctx.getTransform().a) || 1;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(cw * dpr); cv.height = Math.ceil(ch * dpr);
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (side < 0) { c.translate(cw, 0); c.scale(-1, 1); }
    const R = rng(seed * 13 + (side > 0 ? 5 : 9));
    // branch
    c.strokeStyle = '#3a2a1e'; c.lineCap = 'round';
    c.lineWidth = U * 0.022;
    c.beginPath(); c.moveTo(-U * 0.02, ch * 0.08); c.quadraticCurveTo(cw * 0.4, ch * 0.02, cw * 0.85, ch * 0.18); c.stroke();
    c.lineWidth = U * 0.01;
    c.beginPath(); c.moveTo(cw * 0.3, ch * 0.06); c.quadraticCurveTo(cw * 0.4, ch * 0.3, cw * 0.32, ch * 0.5); c.stroke();
    c.beginPath(); c.moveTo(cw * 0.6, ch * 0.1); c.quadraticCurveTo(cw * 0.7, ch * 0.2, cw * 0.75, ch * 0.32); c.stroke();
    // leaves: dark interior to lit edges
    const cols = ['#1e4a22', '#2a5e2a', '#3a7a34', '#5a9a44', '#7ab850'];
    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < 70; i++) {
        const u = R(), x = u * cw * 0.95, yMax = ch * (0.55 - u * 0.4) * (side > 0 ? 1 : 1);
        const y = R() * Math.max(ch * 0.1, yMax);
        if (u < 0.3 && R() < 0.3) continue;
        leaf(c, x, y, U * (0.03 + R() * 0.02), U * 0.011, Math.PI * 0.4 + (R() - 0.5) * 1.6, shade(cols[pass], (R() - 0.5) * 0.1), rgba('#000000', 0.15));
      }
    }
    // a few blossoms
    for (let i = 0; i < 14; i++) { c.fillStyle = R() < 0.5 ? '#ffffff' : '#ffd0e0'; circle(c, R() * cw * 0.8, R() * ch * 0.35, U * 0.006); c.fill(); }
    // mood grade
    if (M.mul) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = M.id === 'boss' ? 'rgba(40,0,16,0.72)' : M.id === 'night' ? 'rgba(6,10,32,0.78)' : M.id === 'cosmic' ? 'rgba(18,8,52,0.72)' : 'rgba(18,22,32,0.62)';
      c.fillRect(0, 0, cv.width, cv.height);
    }
    return { cv, cw, ch };
  };
  canopy = { key, L: mk(1), R: mk(-1) };
  return canopy;
}

// pre-rendered drifting cloud sprites
let cloudSpr = { key: '', list: [] };
function cloudSprites(M, U) {
  const key = M.id + '|' + Math.round(U / 50);
  if (cloudSpr.key === key) return cloudSpr.list;
  const list = [];
  const R = rng(5);
  const top = M.id === 'storm' ? '#6a7484' : M.id === 'night' ? '#3a4670' : M.id === 'boss' ? '#6a1a34' : M.id === 'cosmic' ? '#5a3a9a' : '#ffffff';
  const bot = M.id === 'storm' ? '#2a303c' : M.id === 'night' ? '#18203c' : M.id === 'boss' ? '#200610' : M.id === 'cosmic' ? '#20104a' : '#b8c8e0';
  for (let i = 0; i < 3; i++) {
    const s = U * (0.05 + i * 0.015);
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(s * 3.4); cv.height = Math.ceil(s * 1.6);
    const c = cv.getContext('2d');
    cloud(c, cv.width / 2, cv.height * 0.8, s, R, top, bot, 0.9);
    list.push(cv);
  }
  cloudSpr = { key, list };
  return list;
}

// ---------------------------------------------------------------- export

export default {
  id: 'garden',
  name: { en: 'Cottage Garden', sv: 'Trädgården' },
  palette: { bg: '#1f3a24', accent: '#ff8fb0', ink: '#fffaf0' },
  musicStyle: 'pastoral',

  drawBack(ctx, w, h, o = {}) {
    const M = moodOf(o), L = layout(w, h), seed = o.seed || 1;
    const R = rng(seed * 733 + 2);
    const U = L.U;
    paintSky(ctx, 0, 0, w, L.lawn, M.id, seed, { U, sun: { x: w * 0.78, y: h * 0.12 } });
    graded(ctx, w, h, M, (c) => paintLand(c, L, R, M), { day: 1, night: 0.95, storm: 1, boss: 1, cosmic: 0.9 }[M.id]);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (M.id === 'day') {
      // sun wash from the upper right
      sglow(ctx, w * 0.85, h * 0.05, U * 1.2, '#fff0c0', 0.25, 1, 1);
    }
    if (M.id === 'night' || M.id === 'cosmic' || M.id === 'boss') {
      // fairy lights on the arch and the shed window glow
      const A = L.arch;
      const col = M.id === 'boss' ? '#ff4a3a' : '#ffd27a';
      for (let i = 0; i <= 16; i++) {
        const a = Math.PI + (i / 16) * Math.PI;
        const x = A.x + Math.cos(a) * A.w * 0.5, y = A.y - A.h + A.w / 2 + Math.sin(a) * A.w * 0.5 + U * 0.012 * Math.sin(i * 1.7);
        sglow(ctx, x, y, U * 0.018, col, 0.9);
      }
      const S = L.shed;
      sglow(ctx, S.x + S.w * 0.73, S.y - S.h * 0.62, U * 0.14, '#ffb050', 0.4);
    }
    ctx.restore();
    moodFinish(ctx, w, h, M, seed, { vig: M.id === 'day' ? 0.25 : 0.5, planetX: w * 0.6, planetY: h * 0.07 });
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const M = moodOf(o), L = layout(w, h), U = L.U, seed = o.seed || 1;
    const wind = M.id === 'storm' ? 2.5 : 1;
    // drifting clouds high in the sky
    if (M.id !== 'cosmic') {
      const spr = cloudSprites(M, U);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, Math.min(L.arch.y - L.arch.h, L.hzn - U * 0.12)); ctx.clip();
      for (let i = 0; i < 3; i++) {
        const cv = spr[i];
        const span = w + cv.width;
        const x = ((i * 0.37 * span + t * U * (0.01 + i * 0.004) * wind) % span) - cv.width;
        const y = h * 0.02 + i * U * 0.05;
        ctx.globalAlpha = 0.85;
        ctx.drawImage(cv, x, y);
      }
      ctx.restore();
    }
    // storm: lightning in the sky
    const fl = M.id === 'storm' ? flash(t, seed) : 0;
    if (fl > 0.05) {
      const pts = boltPoints(t, w * 0.55, 0, L.hzn, seed);
      drawBolt(ctx, pts, fl, U);
    }
    // swaying flowers (cosmos and poppies) in the side beds
    const night = M.id === 'night' || M.id === 'cosmic';
    const dim = { day: 0, night: -0.6, storm: -0.45, boss: -0.55, cosmic: -0.55 }[M.id] || 0;
    for (let i = 0; i < L.flowers.length; i++) {
      const f = L.flowers[i];
      const sw = (Math.sin(t * 1.3 * wind + f.p) * 0.6 + noise1(t * 0.7 + f.p, 2) * 0.4) * f.h * 0.12 * wind;
      const tx = f.x + sw, ty = f.y - f.h;
      ctx.strokeStyle = shade('#3f7a34', dim); ctx.lineWidth = Math.max(0.8, U * 0.0025);
      ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.quadraticCurveTo(f.x, f.y - f.h * 0.5, tx, ty); ctx.stroke();
      const r = U * 0.012;
      const col = f.c < 0.4 ? '#e83a3a' : f.c < 0.7 ? '#ff9ac0' : f.c < 0.85 ? '#ffffff' : '#b04ad8';
      ctx.fillStyle = shade(col, dim);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + f.p; ellipse(ctx, tx + Math.cos(a) * r * 0.7, ty + Math.sin(a) * r * 0.5, r * 0.6, r * 0.38, a); ctx.fill(); }
      ctx.fillStyle = f.c < 0.4 ? '#1a1a1a' : shade('#f2b81a', dim); circle(ctx, tx, ty, r * 0.35); ctx.fill();
    }
    if (M.id === 'day') {
      // butterflies
      const B = parts('bfly', 6, 4, seed);
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1;
        const cx = side > 0 ? w - U * (0.1 + B[i * 4] * 0.3) : U * (0.1 + B[i * 4] * 0.3);
        const x = cx + Math.sin(t * 0.5 + i * 2) * U * 0.08 + Math.sin(t * 1.3 + i) * U * 0.02;
        const y = h * (0.55 + B[i * 4 + 1] * 0.2) + Math.sin(t * 0.8 + i * 3) * U * 0.05;
        const flap = Math.abs(Math.sin(t * 14 + i * 5));
        const s = U * 0.014;
        const col = ['#ff9a2a', '#4ab0ff', '#ffe04a', '#ff6ab0', '#ffffff', '#b07aff'][i];
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2 + i) * 0.3);
        ctx.fillStyle = col;
        ctx.save(); ctx.scale(0.25 + flap * 0.75, 1);
        ellipse(ctx, -s * 0.8, -s * 0.4, s * 0.85, s * 0.6, 0.4); ctx.fill();
        ellipse(ctx, s * 0.8, -s * 0.4, s * 0.85, s * 0.6, -0.4); ctx.fill();
        ctx.fillStyle = shade(col, -0.2);
        ellipse(ctx, -s * 0.6, s * 0.45, s * 0.5, s * 0.4, -0.3); ctx.fill();
        ellipse(ctx, s * 0.6, s * 0.45, s * 0.5, s * 0.4, 0.3); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#2a1a1a'; ellipse(ctx, 0, 0, s * 0.12, s * 0.6); ctx.fill();
        ctx.restore();
      }
      // bees around the borders
      const E = parts('bee', 5, 4, seed);
      for (let i = 0; i < 5; i++) {
        const bx = (i % 2 ? w - U * (0.05 + E[i * 4] * 0.35) : U * (0.05 + E[i * 4] * 0.35)) + Math.sin(t * 2.1 + i * 7) * U * 0.03 + noise1(t * 3 + i, 4) * U * 0.01;
        const by = L.hB - U * 0.02 + Math.sin(t * 3.3 + i) * U * 0.02 + noise1(t * 4 + i, 6) * U * 0.01;
        const s = U * 0.006;
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ellipse(ctx, bx - s * 0.3, by - s * 0.9, s * 0.7, s * 0.4 * (0.3 + Math.abs(Math.sin(t * 40 + i))), -0.4); ctx.fill();
        ctx.fillStyle = '#f2b81a'; ellipse(ctx, bx, by, s, s * 0.7); ctx.fill();
        ctx.fillStyle = '#2a1a0a'; ctx.fillRect(bx - s * 0.2, by - s * 0.7, s * 0.3, s * 1.4); ctx.fillRect(bx + s * 0.4, by - s * 0.6, s * 0.25, s * 1.2);
      }
    }
    if (M.id === 'night' || M.id === 'cosmic') {
      // fireflies
      const F = parts('ffly', 26, 4, seed);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const spr = glowSprite('#d8ff7a');
      for (let i = 0; i < 26; i++) {
        const x = (F[i * 4] < 0.5 ? F[i * 4] * 0.6 : 0.7 + (F[i * 4] - 0.5) * 0.6) * w + Math.sin(t * 0.4 + i) * U * 0.05;
        const y = h * (0.5 + F[i * 4 + 1] * 0.35) + Math.sin(t * 0.6 + i * 2) * U * 0.03;
        const a = Math.max(0, Math.sin(t * (1 + F[i * 4 + 2]) + i * 3));
        const r = U * 0.012;
        ctx.globalAlpha = a * 0.9; ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
      }
      ctx.restore();
    }
    moodAnim(ctx, w, h, t, M, seed);
  },

  drawFront(ctx, w, h, t, o = {}) {
    const M = moodOf(o), L = layout(w, h), U = L.U, seed = o.seed || 1;
    const C = buildCanopy(ctx, w, h, M, seed);
    const wind = M.id === 'storm' ? 3 : 1;
    const sway = Math.sin(t * 0.9) * 0.012 * wind + noise1(t * 0.5, 3) * 0.006 * wind;
    ctx.save();
    ctx.translate(0, -U * 0.01); ctx.rotate(sway);
    ctx.drawImage(C.L.cv, 0, 0, C.L.cw, C.L.ch);
    ctx.restore();
    ctx.save();
    ctx.translate(w, -U * 0.01); ctx.rotate(-sway * 0.8);
    ctx.drawImage(C.R.cv, -C.R.cw, 0, C.R.cw, C.R.ch);
    ctx.restore();
    // drifting petals
    if (M.id !== 'storm') {
      const P = parts('petal', 14, 4, seed);
      ctx.fillStyle = M.id === 'boss' ? '#a01a2a' : M.id === 'cosmic' ? '#c8a0ff' : '#ffc0d0';
      for (let i = 0; i < 14; i++) {
        const life = (P[i * 4] + t * (0.03 + P[i * 4 + 1] * 0.03)) % 1;
        const x = (P[i * 4 + 2] * 1.2 - 0.1) * w + life * U * 0.4 + Math.sin(t + i) * U * 0.02;
        const y = life * h * 1.05 - U * 0.05;
        const r = U * 0.006;
        ellipse(ctx, x, y, r, r * 0.5 * Math.abs(Math.sin(t * 2 + i)) + r * 0.1, t + i); ctx.fill();
      }
    } else {
      rain(ctx, 0, 0, w, h, t, { n: o.quality === 0 ? 100 : 190, U, seed, wind: 0.35 });
      const f = flash(t, seed);
      flashOverlay(ctx, w, h, f, 0.4);
    }
  },
};
