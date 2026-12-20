// Grand railway terminus: an iron-and-glass barrel vault in one-point
// perspective, platforms and tracks running to the far arch, a steam
// locomotive at the buffer stops, carriages, a hanging station clock with
// moving hands, a flap departure board, benches, luggage carts and lamps.
// Boss combination: night (Baron von Kreuz) -> gaslight pools, fog and steam
// lit amber, cross-braced (X) iron glowing against a moonlit roof.
import {
  unit, dprOf, memo, glowAt, bloom, gradedLayer, GRADE, mc, vignette, lightPool, godRays,
  skyFill, stars, nebula, planet, moon, softCloud, moodAnim, moodFront, mist, puffAt, lightning,
  pathX, pathO, rng, clamp, lerp, mix, shade, rgba, TAU,
} from './_kitB.js';
import { contactShadow, roundRect } from '../kit.js';

const SKY = {
  day: [[0, '#8ab8e0'], [1, '#e8f0f0']],
  night: [[0, '#040814'], [1, '#1c2a4a']],
  storm: [[0, '#1a2026'], [1, '#4a5660']],
  boss: [[0, '#14020a'], [1, '#8a1a2a']],
  cosmic: [[0, '#06021a'], [1, '#4a2070']],
};
const IGRADE = {
  day: null,
  night: [[0, '#4a5a90'], [0.55, '#5a5878'], [1, '#5a4a52']],
  storm: [[0, '#5a6270'], [1, '#444a56']],
  boss: [[0, '#7a2440'], [1, '#4a1424']],
  cosmic: [[0, '#5a40a0'], [1, '#3a2a66']],
};

function layout(w, h) {
  const u = unit(w, h);
  const pu = u * Math.min(1, w / u / 1300);
  const S = u * 0.95;
  const VPx = w / 2, VPy = h * 0.45;
  const CY = h * 0.72; // concourse edge (buffer stops)
  const G = (CY - VPy) / S; // camera height in world units
  const W2 = Math.max(w / 2 / S, 520) * 1.02;
  const Hw = G * 2.2, R = W2 * 0.62;
  const zEnd = 7;
  const P = (X, Y, z) => [VPx + (X * S) / z, VPy + ((G - Y) * S) / z];
  return {
    u, pu, S, VPx, VPy, CY, G, W2, Hw, R, zEnd, P,
    tracks: [-0.6, -0.04, 0.54].map((f) => f * W2),
    platforms: [[-1, -0.76], [-0.42, -0.2], [0.17, 0.36], [0.74, 1]].map(([a, b]) => [a * W2, b * W2]),
    clock: { x: w / 2, y: h * 0.105, r: u * (h > w ? 48 : 60) },
    board: { x: w - Math.max(pu * 380, w * 0.2), y: h * 0.135, w: Math.max(pu * 330, w * 0.17), h: pu * 130 },
  };
}

// ------------------------------------------------------------------ structure

function vaultPts(L, z, n = 28) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI - (i / n) * Math.PI;
    pts.push(L.P(Math.cos(a) * L.W2, L.Hw + Math.sin(a) * L.R, z));
  }
  return pts;
}

function outsideView(ctx, w, h, L, mood, rand) {
  const { u } = L;
  skyFill(ctx, w, 0, h, SKY[mood]);
  if (mood === 'night') { stars(ctx, rand, 0, 0, w, h * 0.6, 220, u); moon(ctx, w * 0.56, h * 0.33, u * 18, '#f4f0dc', '#b8ccff', 0.6); }
  if (mood === 'cosmic') { nebula(ctx, rand, 0, 0, w, h * 0.7, u, { n: 16, alpha: 0.6 }); stars(ctx, rand, 0, 0, w, h * 0.7, 320, u); planet(ctx, w * 0.62, h * 0.28, u * 36, '#ff6ad0', '#a0f0ff', -0.3); }
  if (mood === 'boss') { glowAt(ctx, w / 2, h * 0.45, u * 700, '#ff2a3a', 0.5); moon(ctx, w * 0.56, h * 0.33, u * 22, '#ff6a4a', '#ff2a2a', 0.7); }
  if (mood === 'storm') for (let i = 0; i < 12; i++) softCloud(ctx, rand, rand() * w, rand() * h * 0.45, u * 150, '#7a8896', '#20262c', { n: 4 });
  if (mood === 'day') for (let i = 0; i < 8; i++) softCloud(ctx, rand, rand() * w, rand() * h * 0.4, u * 90, '#ffffff', '#c8d8e8', { n: 4, alpha: 0.7 });
  // distant city & viaduct visible through the far arch
  const { VPx, VPy } = L;
  const hz = VPy + L.G * L.S / L.zEnd;
  const city = { day: '#8aa0b8', night: '#141c30', storm: '#3a4652', boss: '#2a0a14', cosmic: '#1e1040' }[mood];
  let x = VPx - u * 260;
  while (x < VPx + u * 260) {
    const bw = u * (12 + rand() * 22), bh = u * (16 + rand() * 60);
    ctx.fillStyle = shade(city, (rand() - 0.5) * 0.15);
    ctx.fillRect(x, hz - bh, bw, bh + u * 10);
    if (mood !== 'day') for (let i = 0; i < 4; i++) { ctx.fillStyle = rgba('#ffd890', 0.7); ctx.fillRect(x + rand() * bw, hz - rand() * bh, u * 1.5, u * 1.5); }
    x += bw;
  }
  // viaduct with arches
  const vy = hz - u * 30;
  ctx.fillStyle = shade(city, -0.1);
  ctx.fillRect(VPx - u * 300, vy, u * 600, u * 6);
  for (let i = -8; i <= 8; i++) { ctx.fillRect(VPx + i * u * 34 - u * 3, vy, u * 6, u * 30); }
  return vy;
}

function endWall(ctx, w, h, L, rand) {
  const { P, W2, Hw, R, zEnd, u } = L;
  // wall surface with the great arch opening + fan window
  const top = vaultPts(L, zEnd);
  const [lx0, ly0] = P(-W2, 0, zEnd), [rx0, ry0] = P(W2, 0, zEnd);
  ctx.beginPath(); ctx.moveTo(lx0, ly0); top.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(rx0, ry0); ctx.closePath();
  // opening
  const ow = W2 * 0.62, oh = Hw * 0.95;
  const op = [];
  for (let i = 0; i <= 20; i++) { const a = Math.PI - (i / 20) * Math.PI; op.push(P(Math.cos(a) * ow, oh + Math.sin(a) * ow * 0.75, zEnd)); }
  const [ol] = P(-ow, 0, zEnd), [or] = P(ow, 0, zEnd);
  const og = P(0, 0, zEnd)[1];
  ctx.moveTo(or, og); for (let i = op.length - 1; i >= 0; i--) ctx.lineTo(op[i][0], op[i][1]); ctx.lineTo(ol, og); ctx.closePath();
  const g = ctx.createLinearGradient(0, top[14][1], 0, ly0);
  g.addColorStop(0, '#7a5a48'); g.addColorStop(1, '#5a4034');
  ctx.fillStyle = g; ctx.fill('evenodd');
  // fan window spokes in the opening arch
  ctx.strokeStyle = '#2a2420'; ctx.lineWidth = Math.max(1, u * 1.4);
  const [cx, cy] = P(0, oh, zEnd);
  ctx.beginPath();
  for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * ow * L.S / zEnd, cy + Math.sin(a) * ow * 0.75 * L.S / zEnd); }
  ctx.moveTo(op[0][0], cy); ctx.lineTo(op[20][0], cy);
  ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, cy, ow * 0.4 * L.S / zEnd, ow * 0.3 * L.S / zEnd, 0, Math.PI, TAU); ctx.stroke();
  // round clock window (an O) above
  const [rx, ry] = P(0, Hw + R * 0.72, zEnd);
  ctx.fillStyle = '#e8e0cc'; ctx.beginPath(); ctx.arc(rx, ry, u * 9, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#2a2420'; ctx.stroke();
}

function roof(ctx, w, h, L, mood, rand) {
  const { P, W2, Hw, R, zEnd, u } = L;
  // glass surface: fill the whole vault interior from near to far
  const near = vaultPts(L, 0.35), far = vaultPts(L, zEnd);
  ctx.beginPath();
  near.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let i = far.length - 1; i >= 0; i--) ctx.lineTo(far[i][0], far[i][1]);
  ctx.closePath();
  const glassTop = { day: '#c8dce8', night: '#1a2440', storm: '#4a5662', boss: '#5a1a2a', cosmic: '#3a2a6a' }[mood];
  const gg = ctx.createLinearGradient(0, 0, 0, L.VPy);
  gg.addColorStop(0, shade(glassTop, 0.05)); gg.addColorStop(1, shade(glassTop, 0.25));
  ctx.fillStyle = gg; ctx.globalAlpha = { day: 0.8, night: 0.6, storm: 0.75, boss: 0.6, cosmic: 0.35 }[mood]; ctx.fill(); ctx.globalAlpha = 1;
  // longitudinal glazing bars (converge to VP)
  ctx.strokeStyle = rgba('#3a3a3c', 0.7);
  for (let i = 1; i < 28; i++) {
    const a = Math.PI - (i / 28) * Math.PI;
    const X = Math.cos(a) * W2, Y = Hw + Math.sin(a) * R;
    const [x0, y0] = P(X, Y, 0.35), [x1, y1] = P(X, Y, zEnd);
    ctx.lineWidth = Math.max(0.7, u * (i % 4 === 0 ? 3 : 1.2));
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  // transverse ribs with X lattice, far to near
  const zs = [];
  for (let z = zEnd - 0.5; z > 0.38; z -= 0.5) zs.push(z);
  zs.forEach((z) => {
    const outer = vaultPts(L, z, 40);
    const inner = [];
    for (let i = 0; i <= 40; i++) { const a = Math.PI - (i / 40) * Math.PI; inner.push(P(Math.cos(a) * W2 * 0.985, Hw + Math.sin(a) * (R - 26), z)); }
    const lw = Math.max(1, (u * 3.2) / z);
    ctx.strokeStyle = '#2c2a2e'; ctx.lineWidth = lw;
    ctx.beginPath(); outer.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    ctx.beginPath(); inner.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    // X bracing between the chords
    ctx.lineWidth = Math.max(0.6, lw * 0.5);
    ctx.beginPath();
    for (let i = 0; i < 40; i++) { ctx.moveTo(outer[i][0], outer[i][1]); ctx.lineTo(inner[i + 1][0], inner[i + 1][1]); ctx.moveTo(inner[i][0], inner[i][1]); ctx.lineTo(outer[i + 1][0], outer[i + 1][1]); }
    ctx.stroke();
    // rim highlight
    ctx.strokeStyle = rgba('#b8a890', 0.25); ctx.lineWidth = Math.max(0.5, lw * 0.4);
    ctx.beginPath(); outer.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + lw) : ctx.moveTo(x, y + lw))); ctx.stroke();
  });
}

function sideWalls(ctx, w, h, L, rand) {
  const { P, W2, Hw, zEnd, u } = L;
  for (const sd of [-1, 1]) {
    const [a0x, a0y] = P(sd * W2, 0, 0.3), [a1x, a1y] = P(sd * W2, Hw, 0.3);
    const [b0x, b0y] = P(sd * W2, 0, zEnd), [b1x, b1y] = P(sd * W2, Hw, zEnd);
    const g = ctx.createLinearGradient(a0x, 0, b0x, 0);
    g.addColorStop(0, '#5a3e30'); g.addColorStop(1, '#8a6a54');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(a0x, a0y); ctx.lineTo(a1x, a1y); ctx.lineTo(b1x, b1y); ctx.lineTo(b0x, b0y); ctx.closePath(); ctx.fill();
    // brick courses
    ctx.strokeStyle = rgba('#2a1a14', 0.25); ctx.lineWidth = Math.max(0.5, u * 0.8);
    for (let Y = 30; Y < Hw; Y += 30) { const [x0, y0] = P(sd * W2, Y, 0.3), [x1, y1] = P(sd * W2, Y, zEnd); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
    // arched bays between columns (far to near)
    for (let z = zEnd - 0.5; z > 0.4; z -= 0.5) {
      const z0 = z, z1 = z - 0.5;
      const zA = lerp(z0, z1, 0.18), zB = lerp(z0, z1, 0.82);
      const [p0x, p0y] = P(sd * W2, 0, zA), [p1x, p1y] = P(sd * W2, Hw * 0.62, zA);
      const [q0x, q0y] = P(sd * W2, 0, zB), [q1x, q1y] = P(sd * W2, Hw * 0.62, zB);
      const [ax, ay] = P(sd * W2, Hw * 0.8, (zA + zB) / 2);
      ctx.fillStyle = '#2a1e1a';
      ctx.beginPath(); ctx.moveTo(p0x, p0y); ctx.lineTo(p1x, p1y); ctx.quadraticCurveTo(ax, ay - (p1y - ay) * 0.3, q1x, q1y); ctx.lineTo(q0x, q0y); ctx.closePath(); ctx.fill();
      // shopfront / ticket window glazing
      ctx.fillStyle = rgba('#d8c8a0', 0.25);
      ctx.beginPath(); ctx.moveTo(lerp(p0x, q0x, 0.1), lerp(p0y, q0y, 0.1) - (p0y - p1y) * 0.35); ctx.lineTo(lerp(p1x, q1x, 0.1), lerp(p1y, q1y, 0.1)); ctx.lineTo(lerp(p1x, q1x, 0.9), lerp(p1y, q1y, 0.9)); ctx.lineTo(lerp(p0x, q0x, 0.9), lerp(p0y, q0y, 0.9) - (q0y - q1y) * 0.35); ctx.closePath(); ctx.fill();
    }
    // cast-iron columns with capitals at each rib
    for (let z = zEnd - 0.5; z > 0.38; z -= 0.5) {
      const [x0, y0] = P(sd * W2 * 0.97, 0, z), [x1, y1] = P(sd * W2 * 0.97, Hw, z);
      const cw = Math.max(1.5, (u * 16) / z);
      const cg = ctx.createLinearGradient(x0 - cw, 0, x0 + cw, 0);
      cg.addColorStop(0, '#1a2a28'); cg.addColorStop(0.4, '#4a6a62'); cg.addColorStop(1, '#0e1a18');
      ctx.fillStyle = cg; ctx.fillRect(x0 - cw / 2, y1, cw, y0 - y1);
      ctx.fillStyle = '#2a3a36'; ctx.fillRect(x0 - cw, y1 - cw * 0.3, cw * 2, cw * 0.8); ctx.fillRect(x0 - cw * 0.9, y0 - cw * 0.8, cw * 1.8, cw * 0.8);
      ctx.fillStyle = rgba('#c89a4a', 0.5); ctx.fillRect(x0 - cw, y1 + cw * 0.5, cw * 2, Math.max(1, cw * 0.12));
    }
  }
}

function trackBed(ctx, w, h, L, rand) {
  const { P, W2, zEnd, u, CY } = L;
  // ballast floor between the walls, from the concourse edge to the end wall
  const [l0x, l0y] = P(-W2, 0, 1), [r0x] = P(W2, 0, 1), [l1x, l1y] = P(-W2, 0, zEnd), [r1x] = P(W2, 0, zEnd);
  const g = ctx.createLinearGradient(0, l1y, 0, l0y);
  g.addColorStop(0, '#6a625a'); g.addColorStop(1, '#4a4038');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(l0x, l0y); ctx.lineTo(r0x, l0y); ctx.lineTo(r1x, l1y); ctx.lineTo(l1x, l1y); ctx.closePath(); ctx.fill();
  // tracks
  L.tracks.forEach((X) => {
    const gauge = 72;
    // sleepers
    for (let z = 1; z < zEnd; z *= 1.06) {
      const [a, y] = P(X - gauge * 0.85, 0, z), [b] = P(X + gauge * 0.85, 0, z);
      ctx.strokeStyle = rgba('#3a2a1e', 0.9); ctx.lineWidth = Math.max(0.6, (u * 7) / z);
      ctx.beginPath(); ctx.moveTo(a, y); ctx.lineTo(b, y); ctx.stroke();
    }
    for (const sd of [-1, 1]) {
      const [x0, y0] = P(X + sd * gauge / 2, 0, 1), [x1, y1] = P(X + sd * gauge / 2, 0, zEnd);
      ctx.strokeStyle = '#2a2a2c'; ctx.lineWidth = Math.max(1, u * 4);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = rgba('#e8e8f0', 0.7); ctx.lineWidth = Math.max(0.6, u * 1.4);
      ctx.beginPath(); ctx.moveTo(x0, y0 - u * 2); ctx.lineTo(x1, y1); ctx.stroke();
    }
  });
  // platforms (raised slabs with a white safety line)
  const PH = 38;
  L.platforms.forEach(([a, b]) => {
    const [x0, y0] = P(a, PH, 1), [x1] = P(b, PH, 1), [x2, y2] = P(b, PH, zEnd), [x3] = P(a, PH, zEnd);
    const tg = ctx.createLinearGradient(0, y2, 0, y0);
    tg.addColorStop(0, '#b8aa98'); tg.addColorStop(1, '#a89884');
    ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x2, y2); ctx.lineTo(x3, y2); ctx.closePath(); ctx.fill();
    // edge faces
    for (const [E, sd] of [[a, -1], [b, 1]]) {
      if (Math.abs(E) >= W2 * 0.99) continue;
      const [ex0, ey0] = P(E, PH, 1), [ex1, ey1] = P(E, PH, zEnd), [fx0, fy0] = P(E, 0, 1), [fx1, fy1] = P(E, 0, zEnd);
      ctx.fillStyle = '#5a4e44'; ctx.beginPath(); ctx.moveTo(ex0, ey0); ctx.lineTo(ex1, ey1); ctx.lineTo(fx1, fy1); ctx.lineTo(fx0, fy0); ctx.closePath(); ctx.fill();
      const [s0x, s0y] = P(E - sd * 14, PH, 1), [s1x, s1y] = P(E - sd * 14, PH, zEnd);
      ctx.strokeStyle = rgba('#f4ecd0', 0.8); ctx.lineWidth = Math.max(0.6, u * 2.2);
      ctx.beginPath(); ctx.moveTo(s0x, s0y); ctx.lineTo(s1x, s1y); ctx.stroke();
    }
  });
  // buffer stops
  L.tracks.forEach((X, i) => {
    if (i === 1) return;
    const [x, y] = P(X, 0, 1.02);
    const s = L.S;
    ctx.fillStyle = '#c82a2a'; ctx.fillRect(x - 60 * s, y - 50 * s, 120 * s, 22 * s);
    ctx.fillStyle = '#f4f0e8'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x - 50 * s + k * 30 * s, y - 50 * s); ctx.lineTo(x - 38 * s + k * 30 * s, y - 50 * s); ctx.lineTo(x - 48 * s + k * 30 * s, y - 28 * s); ctx.lineTo(x - 60 * s + k * 30 * s, y - 28 * s); ctx.fill(); }
    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x - 56 * s, y - 28 * s, 10 * s, 28 * s); ctx.fillRect(x + 46 * s, y - 28 * s, 10 * s, 28 * s);
  });
}

function carriages(ctx, w, h, L, mood, rand) {
  const { P, u } = L;
  const X = L.tracks[2], half = 62, H0 = 22, H1 = 200;
  const side = X - half; // the side facing the centre
  const z0 = 1.25, z1 = L.zEnd - 0.3;
  const quad = (Y0, Y1, za, zb) => { const a = P(side, Y0, za), b = P(side, Y1, za), c = P(side, Y1, zb), d = P(side, Y0, zb); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); };
  // body
  quad(H0, H1, z0, z1); ctx.fillStyle = '#5a1a22'; ctx.fill();
  quad(H1 - 70, H1, z0, z1); ctx.fillStyle = '#e8dcc0'; ctx.fill();
  quad(H0, H0 + 18, z0, z1); ctx.fillStyle = '#2a1a14'; ctx.fill();
  // roof
  const r0 = P(side, H1, z0), r1 = P(side, H1, z1), r2 = P(X, H1 + 40, z1), r3 = P(X, H1 + 40, z0);
  ctx.fillStyle = '#3a3a3c'; ctx.beginPath(); ctx.moveTo(r0[0], r0[1]); ctx.lineTo(r1[0], r1[1]); ctx.lineTo(r2[0], r2[1]); ctx.lineTo(r3[0], r3[1]); ctx.closePath(); ctx.fill();
  // end face (nearest)
  const e0 = P(side, H0, z0), e1 = P(X + half, H0, z0), e2 = P(X + half, H1, z0), e3 = P(side, H1, z0);
  ctx.fillStyle = '#4a141a'; ctx.beginPath(); ctx.moveTo(e0[0], e0[1]); ctx.lineTo(e1[0], e1[1]); ctx.lineTo(e2[0], e2[1]); ctx.lineTo(e3[0], e3[1]); ctx.closePath(); ctx.fill();
  // windows and car gaps
  let carStart = z0;
  for (let c = 0; c < 6; c++) {
    const carLen = 1.1 * (1 + c * 0.25);
    const ca = carStart, cb = Math.min(z1, carStart + carLen);
    for (let i = 0; i < 6; i++) {
      const za = lerp(ca, cb, (i + 0.25) / 6.3), zb = lerp(ca, cb, (i + 0.85) / 6.3);
      quad(H1 - 62, H1 - 14, za, zb); ctx.fillStyle = '#e0c890'; ctx.fill();
      quad(H1 - 62, H1 - 14, za, zb); ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = Math.max(0.5, u * 1.2 / za); ctx.stroke();
    }
    const g0 = P(side, H0, cb), g1 = P(side, H1, cb);
    ctx.strokeStyle = '#1a0e0a'; ctx.lineWidth = Math.max(1, (u * 8) / cb); ctx.beginPath(); ctx.moveTo(g0[0], g0[1]); ctx.lineTo(g1[0], g1[1]); ctx.stroke();
    carStart = cb + 0.05;
    if (carStart >= z1) break;
  }
  // bogies
  for (let z = z0 + 0.15; z < z1; z += 0.55) { const [x, y] = P(side, 8, z); ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, (u * 10) / z), Math.max(1, (u * 16) / z), 0, 0, TAU); ctx.fill(); }
}

function locomotive(ctx, w, h, L, rand) {
  const { P, u } = L;
  const X = L.tracks[0];
  const zf = 1.08, zc = 2.4;
  const s = L.S / zf;
  const [fx, fy] = P(X, 0, zf);
  const bodyHalf = 58, boilerR = 52, boilerY = 120;
  // side of boiler + cab receding (right side faces the centre)
  const sideX = X + bodyHalf;
  const q = (Y0, Y1, za, zb, col) => { const a = P(sideX, Y0, za), b = P(sideX, Y1, za), c = P(sideX, Y1, zb), d = P(sideX, Y0, zb); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill(); };
  q(30, 60, zf, zc + 0.6, '#1a1a1e'); // running board
  q(60, boilerY + boilerR, zf, zc, '#1e3a2e'); // boiler side
  q(60, 80, zf, zc, '#14281e');
  // boiler bands
  for (let i = 1; i < 5; i++) { const z = lerp(zf, zc, i / 5); const a = P(sideX, 60, z), b = P(sideX, boilerY + boilerR, z); ctx.strokeStyle = '#c89a4a'; ctx.lineWidth = Math.max(1, (u * 3) / z); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  // dome and safety valve on top
  [[1.5, 24, 30], [1.9, 14, 22]].forEach(([z, r, hh]) => { const [x, y] = P(X, boilerY + boilerR, z); const ss = L.S / z; ctx.fillStyle = '#c89a4a'; ctx.beginPath(); ctx.ellipse(x, y - hh * ss * 0.4, r * ss, hh * ss * 0.6, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(x - r * ss, y - hh * ss * 0.4, r * 2 * ss, hh * ss * 0.4); });
  // cab
  q(60, 280, zc, zc + 0.7, '#1e3a2e');
  const cw0 = P(sideX, 170, zc + 0.15), cw1 = P(sideX, 240, zc + 0.15), cw2 = P(sideX, 240, zc + 0.45), cw3 = P(sideX, 170, zc + 0.45);
  ctx.fillStyle = '#f4d890'; ctx.beginPath(); ctx.moveTo(cw0[0], cw0[1]); ctx.lineTo(cw1[0], cw1[1]); ctx.lineTo(cw2[0], cw2[1]); ctx.lineTo(cw3[0], cw3[1]); ctx.closePath(); ctx.fill();
  const rf = [P(X - bodyHalf - 10, 280, zc - 0.05), P(sideX + 12, 280, zc - 0.05), P(sideX + 12, 280, zc + 0.75), P(X - bodyHalf - 10, 280, zc + 0.75)];
  ctx.fillStyle = '#121214'; ctx.beginPath(); rf.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
  // driving wheels on the side
  [[1.35, 46], [1.75, 46], [2.15, 46]].forEach(([z, r]) => {
    const [x, y] = P(sideX, r, z); const ss = L.S / z;
    ctx.fillStyle = '#7a1a1a'; ctx.beginPath(); ctx.ellipse(x, y, r * ss * 0.35, r * ss, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#d8c8a8'; ctx.lineWidth = Math.max(1, 3 * ss); ctx.stroke();
    ctx.strokeStyle = rgba('#d8c8a8', 0.6); ctx.lineWidth = Math.max(0.5, 1.4 * ss); ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 6; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * ss * 0.33, y + Math.sin(a) * r * ss * 0.95); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(a) * r * ss * 0.33, y - Math.sin(a) * r * ss * 0.95); } ctx.stroke();
  });
  // connecting rod
  { const a = P(sideX + 4, 40, 1.35), b = P(sideX + 4, 40, 2.15); ctx.strokeStyle = '#c8c8c8'; ctx.lineWidth = Math.max(1, (u * 4) / 1.7); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }

  // ---- front face (drawn flat at zf)
  ctx.save(); ctx.translate(fx, fy); ctx.scale(s, s);
  contactShadow(ctx, 0, 0, 120, 14, 0.5);
  // frames + pilot
  ctx.fillStyle = '#121214'; ctx.fillRect(-60, -60, 120, 40);
  ctx.fillStyle = '#2a2a2e'; ctx.beginPath(); ctx.moveTo(-62, -22); ctx.lineTo(62, -22); ctx.lineTo(48, 0); ctx.lineTo(-48, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4a4a4e'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = -4; i <= 4; i++) { ctx.moveTo(i * 12, -22); ctx.lineTo(i * 10, 0); } ctx.stroke();
  // buffer beam (red) with buffers
  ctx.fillStyle = '#b8282a'; ctx.fillRect(-72, -70, 144, 26);
  ctx.fillStyle = '#f4ecd8'; ctx.fillRect(-14, -66, 28, 14);
  for (const sd of [-1, 1]) {
    ctx.fillStyle = '#2a2a2e'; ctx.fillRect(sd * 58 - 7, -64, 14, 14);
    const bg = ctx.createRadialGradient(sd * 58 - 3, -61, 1, sd * 58, -57, 12); bg.addColorStop(0, '#e8e8e8'); bg.addColorStop(1, '#4a4a4e');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(sd * 66, -57, 6, 11, 0, 0, TAU); ctx.fill();
  }
  // coupling hook + X on the number plate
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 2.5; pathX(ctx, 0, -59, 4); ctx.stroke();
  // smokebox (an O!)
  const sb = ctx.createRadialGradient(-16, -boilerY - 18, 6, 0, -boilerY, boilerR + 6);
  sb.addColorStop(0, '#4a4a52'); sb.addColorStop(0.7, '#1a1a1e'); sb.addColorStop(1, '#0a0a0c');
  ctx.fillStyle = '#142a20'; ctx.beginPath(); ctx.arc(0, -boilerY, boilerR + 6, 0, TAU); ctx.fill();
  ctx.fillStyle = sb; ctx.beginPath(); ctx.arc(0, -boilerY, boilerR, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c89a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -boilerY, boilerR - 4, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#2a2a30'; ctx.beginPath(); ctx.arc(0, -boilerY, boilerR * 0.72, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c89a4a'; ctx.beginPath(); ctx.arc(0, -boilerY, 7, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#8a8a90'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-26, -boilerY); ctx.lineTo(26, -boilerY); ctx.stroke();
  for (let i = 0; i < 10; i++) { const a = i * TAU / 10; ctx.fillStyle = '#8a8a90'; ctx.beginPath(); ctx.arc(Math.cos(a) * (boilerR - 9), -boilerY + Math.sin(a) * (boilerR - 9), 1.8, 0, TAU); ctx.fill(); }
  // chimney
  const cg = ctx.createLinearGradient(-16, 0, 16, 0); cg.addColorStop(0, '#3a3a40'); cg.addColorStop(0.4, '#5a5a62'); cg.addColorStop(1, '#0a0a0c');
  ctx.fillStyle = cg; ctx.fillRect(-14, -boilerY - boilerR - 46, 28, 46);
  ctx.fillRect(-19, -boilerY - boilerR - 52, 38, 9);
  // lamps
  for (const [lx, ly] of [[-40, -82], [40, -82], [0, -boilerY - boilerR - 4]]) {
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(lx - 9, ly - 14, 18, 16);
    ctx.fillStyle = '#f4ecd0'; ctx.beginPath(); ctx.arc(lx, ly - 6, 5.5, 0, TAU); ctx.fill();
  }
  // gloss
  ctx.fillStyle = rgba('#ffffff', 0.12); ctx.beginPath(); ctx.ellipse(-22, -boilerY - 22, 18, 10, -0.6, 0, TAU); ctx.fill();
  ctx.restore();
  return { chimney: [fx, fy - (boilerY + boilerR + 52) * s], s, lamps: [[fx - 40 * s, fy - 88 * s], [fx + 40 * s, fy - 88 * s]] };
}

function concourse(ctx, w, h, L, rand) {
  const { u, CY, VPx, VPy } = L;
  skyFill(ctx, w, CY, h, [[0, '#b8a890'], [1, '#8a7a66']]);
  // large stone flags in perspective
  const rows = 6;
  ctx.strokeStyle = rgba('#5a4a3a', 0.45);
  for (let i = 0; i <= rows; i++) {
    const k = i / rows;
    const y = CY + (h - CY) * k * k;
    ctx.lineWidth = Math.max(0.6, u * (0.8 + k * 1.5));
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  const n = Math.ceil(w / (u * 50));
  for (let j = -n; j <= n; j++) {
    const x0 = VPx + j * u * 60, x1 = VPx + j * u * 60 * ((h - VPy) / (CY - VPy));
    ctx.lineWidth = Math.max(0.6, u * 1.2);
    ctx.beginPath(); ctx.moveTo(x0, CY); ctx.lineTo(x1, h); ctx.stroke();
  }
  // stain/speckle texture
  for (let i = 0; i < Math.round(1200 * w / 1440 + 200); i++) {
    const k = Math.pow(rand(), 0.9), y = CY + (h - CY) * k, x = rand() * w;
    ctx.fillStyle = rgba(rand() < 0.5 ? '#6a5a48' : '#d8c8b0', 0.2);
    ctx.fillRect(x, y, u * (1 + k * 2), u * (0.6 + k));
  }
  // mosaic: an X/O roundel inlaid in the concourse
  const my = h * 0.93, mr = u * 150;
  ctx.save(); ctx.translate(VPx, my); ctx.scale(1, 0.22);
  ctx.fillStyle = rgba('#6a2a2a', 0.5); ctx.beginPath(); ctx.arc(0, 0, mr, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba('#e8d8b0', 0.7); ctx.lineWidth = u * 6; ctx.stroke();
  ctx.lineWidth = u * 10; ctx.lineCap = 'round';
  pathX(ctx, -mr * 0.4, 0, mr * 0.25); ctx.stroke(); pathO(ctx, mr * 0.4, 0, mr * 0.27); ctx.stroke();
  ctx.restore();
  // edge kerb
  ctx.fillStyle = '#5a4e44'; ctx.fillRect(0, CY - u * 2, w, u * 5);
}

function bench(ctx, x, y, s, flip) {
  ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  contactShadow(ctx, 0, 0, 120 * s, 12 * s, 0.4);
  ctx.fillStyle = '#1e3a2e';
  for (const lx of [-90, 90]) { ctx.beginPath(); ctx.moveTo(lx * s - 8 * s, 0); ctx.quadraticCurveTo(lx * s - 14 * s, -30 * s, lx * s - 4 * s, -52 * s); ctx.lineTo(lx * s + 6 * s, -52 * s); ctx.quadraticCurveTo(lx * s - 2 * s, -30 * s, lx * s + 6 * s, 0); ctx.fill(); ctx.fillRect(lx * s - 6 * s, -110 * s, 7 * s, 60 * s); }
  for (let i = 0; i < 3; i++) { ctx.fillStyle = shade('#8a5a32', i * 0.05); ctx.fillRect(-110 * s, -56 * s + i * 7 * s - 2 * s, 220 * s, 6 * s); }
  for (let i = 0; i < 3; i++) { ctx.fillStyle = shade('#7a4a28', i * 0.05); ctx.fillRect(-108 * s, -108 * s + i * 14 * s, 216 * s, 9 * s); }
  ctx.restore();
}

function luggageCart(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y);
  contactShadow(ctx, 0, 0, 130 * s, 12 * s, 0.4);
  ctx.fillStyle = '#4a3a2a'; ctx.fillRect(-110 * s, -40 * s, 220 * s, 12 * s);
  ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(110 * s, -34 * s); ctx.lineTo(160 * s, -110 * s); ctx.stroke();
  for (const wx of [-80, 80]) { ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(wx * s, -14 * s, 15 * s, 0, TAU); ctx.fill(); ctx.fillStyle = '#8a8a8a'; ctx.beginPath(); ctx.arc(wx * s, -14 * s, 5 * s, 0, TAU); ctx.fill(); }
  // trunks and suitcases with straps & stickers
  const bag = (bx, by, bw, bh, col, glyph) => {
    const g = ctx.createLinearGradient(0, by - bh, 0, by); g.addColorStop(0, shade(col, 0.2)); g.addColorStop(1, shade(col, -0.25));
    ctx.fillStyle = g; roundRect(ctx, bx * s, (by - bh) * s, bw * s, bh * s, 5 * s); ctx.fill();
    ctx.fillStyle = '#c89a4a'; ctx.fillRect((bx + 6) * s, (by - bh) * s, 4 * s, bh * s); ctx.fillRect((bx + bw - 10) * s, (by - bh) * s, 4 * s, bh * s);
    if (glyph) { ctx.fillStyle = '#f4ecd8'; ctx.beginPath(); ctx.arc((bx + bw / 2) * s, (by - bh / 2) * s, 9 * s, 0, TAU); ctx.fill(); ctx.strokeStyle = '#b82a2a'; ctx.lineWidth = 2.4 * s; if (glyph === 'x') pathX(ctx, (bx + bw / 2) * s, (by - bh / 2) * s, 4.5 * s); else pathO(ctx, (bx + bw / 2) * s, (by - bh / 2) * s, 5 * s); ctx.stroke(); }
  };
  bag(-100, -40, 110, 60, '#6a3a1e', 'x');
  bag(14, -40, 90, 48, '#2a4a6a', null);
  bag(-80, -100, 80, 46, '#8a2a2a', 'o');
  bag(4, -88, 70, 40, '#c8a060', null);
  // hat box
  ctx.fillStyle = '#e8c8d8'; ctx.beginPath(); ctx.ellipse(-30 * s, -150 * s, 26 * s, 8 * s, 0, 0, TAU); ctx.fill(); ctx.fillRect(-56 * s, -150 * s, 52 * s, 4 * s);
  ctx.fillStyle = '#d8a8c0'; ctx.fillRect(-56 * s, -150 * s, 52 * s, 0.1 * s);
  ctx.restore();
}

function lampPost(ctx, x, y, s) {
  contactShadow(ctx, x, y, 30 * s, 6 * s, 0.4);
  const g = ctx.createLinearGradient(x - 6 * s, 0, x + 6 * s, 0); g.addColorStop(0, '#0e1a18'); g.addColorStop(0.4, '#3a5a52'); g.addColorStop(1, '#0a1210');
  ctx.fillStyle = g; ctx.fillRect(x - 5 * s, y - 300 * s, 10 * s, 300 * s);
  ctx.fillStyle = '#1e2a28'; ctx.fillRect(x - 14 * s, y - 30 * s, 28 * s, 30 * s); ctx.fillRect(x - 12 * s, y - 310 * s, 24 * s, 10 * s);
  // lantern
  ctx.fillStyle = '#1a2422'; ctx.beginPath(); ctx.moveTo(x - 22 * s, y - 360 * s); ctx.lineTo(x + 22 * s, y - 360 * s); ctx.lineTo(x + 14 * s, y - 312 * s); ctx.lineTo(x - 14 * s, y - 312 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4e4b0'; ctx.beginPath(); ctx.moveTo(x - 17 * s, y - 355 * s); ctx.lineTo(x + 17 * s, y - 355 * s); ctx.lineTo(x + 11 * s, y - 316 * s); ctx.lineTo(x - 11 * s, y - 316 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1a2422'; ctx.beginPath(); ctx.moveTo(x - 26 * s, y - 360 * s); ctx.lineTo(x, y - 380 * s); ctx.lineTo(x + 26 * s, y - 360 * s); ctx.fill();
  return [x, y - 336 * s];
}

function stationClock(ctx, C) {
  const { x, y, r } = C;
  // suspension rod and bracket
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = r * 0.06;
  ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, y - r * 1.1); ctx.stroke();
  ctx.fillStyle = '#c89a4a'; ctx.beginPath(); ctx.arc(x, y - r * 1.12, r * 0.1, 0, TAU); ctx.fill();
  // case
  const cg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r * 1.2);
  cg.addColorStop(0, '#5a5a5e'); cg.addColorStop(1, '#141416');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(x, y, r * 1.12, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c89a4a'; ctx.lineWidth = r * 0.05; ctx.beginPath(); ctx.arc(x, y, r * 1.05, 0, TAU); ctx.stroke();
  // face
  const fg = ctx.createRadialGradient(x - r * 0.2, y - r * 0.3, r * 0.1, x, y, r);
  fg.addColorStop(0, '#fffcf2'); fg.addColorStop(1, '#e4dcc8');
  ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  // ticks
  ctx.strokeStyle = '#1a1a1a'; ctx.lineCap = 'butt';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU, big = i % 5 === 0;
    ctx.lineWidth = big ? r * 0.055 : r * 0.02;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * (big ? 0.76 : 0.86), y + Math.sin(a) * r * (big ? 0.76 : 0.86)); ctx.lineTo(x + Math.cos(a) * r * 0.93, y + Math.sin(a) * r * 0.93); ctx.stroke();
  }
  // X at twelve, O at six: a wink to the game
  ctx.lineWidth = r * 0.04; ctx.lineCap = 'round';
  pathX(ctx, x, y - r * 0.58, r * 0.07); ctx.stroke();
  pathO(ctx, x, y + r * 0.58, r * 0.08); ctx.stroke();
  // glass sheen
  ctx.fillStyle = rgba('#ffffff', 0.25); ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.45, r * 0.45, r * 0.18, -0.6, 0, TAU); ctx.fill();
}

function departureBoard(ctx, B, rand) {
  const { x, y, w: bw, h: bh } = B;
  // hanging chains
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + bw * 0.15, 0); ctx.lineTo(x + bw * 0.15, y); ctx.moveTo(x + bw * 0.85, 0); ctx.lineTo(x + bw * 0.85, y); ctx.stroke();
  const g = ctx.createLinearGradient(0, y, 0, y + bh);
  g.addColorStop(0, '#2a3a36'); g.addColorStop(1, '#14201c');
  ctx.fillStyle = g; roundRect(ctx, x - bw * 0.03, y - bh * 0.06, bw * 1.06, bh * 1.12, bh * 0.06); ctx.fill();
  ctx.strokeStyle = '#c89a4a'; ctx.lineWidth = Math.max(1, bh * 0.025); ctx.stroke();
  ctx.fillStyle = '#0a0c0c'; ctx.fillRect(x, y + bh * 0.04, bw, bh * 0.9);
}

// ------------------------------------------------------------------ module helpers

const DATA = (w, h, seed) => memo(`station|${w}|${h}|${seed}`, () => {
  const L = layout(w, h);
  const r = rng(seed * 61 + 7);
  return {
    pigeons: Array.from({ length: 5 }, (_, i) => ({ x: i % 2 ? w - L.pu * (80 + r() * 300) : L.pu * (80 + r() * 300), y: h * (0.9 + r() * 0.08), ph: r() * TAU, dir: r() < 0.5 ? -1 : 1, s: L.pu * (0.9 + r() * 0.3) })),
    flaps: Array.from({ length: 5 * 9 }, () => ({ ph: r() * 40, g: r() })),
    pendants: [0.9, 1.4, 2.2, 3.4].flatMap((z) => [-0.5, 0.5].map((f) => ({ z, X: f * L.W2 }))),
  };
});

function pigeon(ctx, x, y, s, t, ph, dir, col) {
  const peck = Math.max(0, Math.sin(t * 2 + ph)) > 0.85 ? 1 : 0;
  const step = Math.sin(t * 6 + ph) * 2 * s;
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  contactShadow(ctx, 0, 0, 16 * s, 4 * s, 0.35);
  ctx.strokeStyle = '#c86a6a'; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(-2 * s, -6 * s); ctx.lineTo(-3 * s + step, 0); ctx.moveTo(3 * s, -6 * s); ctx.lineTo(3 * s - step, 0); ctx.stroke();
  const g = ctx.createRadialGradient(-2 * s, -14 * s, 1, 0, -11 * s, 14 * s); g.addColorStop(0, shade(col, 0.2)); g.addColorStop(1, shade(col, -0.25));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -11 * s, 13 * s, 7 * s, -0.15, 0, TAU); ctx.fill();
  ctx.fillStyle = shade(col, -0.3); ctx.beginPath(); ctx.moveTo(-10 * s, -12 * s); ctx.lineTo(-20 * s, -9 * s); ctx.lineTo(-10 * s, -8 * s); ctx.fill();
  ctx.fillStyle = shade(col, -0.15); ctx.beginPath(); ctx.ellipse(-2 * s, -12 * s, 8 * s, 4 * s, -0.1, 0, TAU); ctx.fill();
  const hx = 10 * s, hy = peck ? -6 * s : -20 * s;
  ctx.fillStyle = rgba('#6aa08a', 0.8); ctx.beginPath(); ctx.ellipse(8 * s, (hy - 11 * s) / 2 + 1 * s, 4 * s, 5 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hx, hy, 4.5 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e88a2a'; ctx.beginPath(); ctx.arc(hx + 1.5 * s, hy - 1 * s, 1.2 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a3a3a'; ctx.beginPath(); ctx.moveTo(hx + 4 * s, hy); ctx.lineTo(hx + 8 * s, hy + 1.5 * s); ctx.lineTo(hx + 4 * s, hy + 2 * s); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ module

export default {
  id: 'station',
  name: { en: 'Grand Railway Station', sv: 'Järnvägsstation' },
  palette: { bg: '#1c1a18', accent: '#d8a84a', ink: '#ffffff' },
  musicStyle: 'steam',

  drawBack(ctx, w, h, o = {}) {
    const mood = o.mood || 'day';
    const seed = o.seed || 1;
    const L = layout(w, h);
    const { u, pu, CY } = L;
    const rand = rng(seed * 419 + 23);
    outsideView(ctx, w, h, L, mood, rand);
    let loco = null;
    const lamps = [];
    gradedLayer(ctx, w, h, IGRADE[mood], (c) => {
      endWall(c, w, h, L, rand);
      roof(c, w, h, L, mood, rand);
      sideWalls(c, w, h, L, rand);
      trackBed(c, w, h, L, rand);
      carriages(c, w, h, L, mood, rand);
      loco = locomotive(c, w, h, L, rand);
      concourse(c, w, h, L, rand);
      if (mood === 'day') godRays(c, w * 0.2, -h * 0.1, 1.15, 0.5, 10, Math.max(w, h) * 1.1, '#fff4d8', 0.1, rand);
      bench(c, Math.max(pu * 330, w * 0.2), h * 0.99, pu * 0.9, false);
      luggageCart(c, w - Math.max(pu * 330, w * 0.19), h * 0.985, pu * 0.95);
      lamps.push(lampPost(c, pu * 40, h * 0.96, pu));
      lamps.push(lampPost(c, w - pu * 40, h * 0.96, pu));
      stationClock(c, L.clock);
      departureBoard(c, L.board, rand);
      vignette(c, w, h, 0.4, '#0a0806', 0.5);
    });
    memo(`stationLoco|${w}|${h}`, () => loco);
    memo(`stationLamps|${w}|${h}`, () => lamps);
    // emissive pass
    if (mood !== 'day') {
      const warm = mood === 'boss' ? '#ff4a2a' : mood === 'cosmic' ? '#c87aff' : '#ffc060';
      lamps.forEach(([x, y]) => { bloom(ctx, x, y, u * 200, warm, 0.6, 0.8); lightPool(ctx, x + u * 60 * Math.sign(w / 2 - x), h * 0.95, u * 340, u * 60, warm, 0.5); });
      lightPool(ctx, w / 2, L.CY + u * 30, u * 700, u * 60, warm, 0.18);
      // shop windows along the side walls glow
      const { P, W2, zEnd } = L;
      for (const sd of [-1, 1]) for (let z = zEnd - 0.75; z > 0.6; z -= 0.5) { const [x, y] = P(sd * W2, L.Hw * 0.3, z); bloom(ctx, x, y, (u * 90) / z, warm, 0.25); }
      // loco lamps and cab glow
      loco.lamps.forEach(([x, y]) => bloom(ctx, x, y, u * 40, '#fff0c0', 0.9, 1));
      bloom(ctx, L.clock.x, L.clock.y, L.clock.r * 2.2, '#fff4d8', 0.25);
      // back-lit clock face
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(mood === 'boss' ? '#ff8a6a' : '#ffe8b0', 0.4); ctx.beginPath(); ctx.arc(L.clock.x, L.clock.y, L.clock.r * 0.98, 0, TAU); ctx.fill();
      ctx.restore();
      // moonlight falling through the glass roof
      if (mood === 'night') godRays(ctx, w * 0.62, -h * 0.05, Math.PI / 2 + 0.35, 0.5, 8, h * 1.1, '#9ab8ff', 0.07, rand);
    } else {
      lightPool(ctx, w * 0.5, h * 0.85, u * 600, u * 90, '#fff4d8', 0.2);
    }
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    const seed = o.seed || 1;
    const L = layout(w, h);
    const { u, P } = L;
    const D = DATA(w, h, seed);
    const loco = memo(`stationLoco|${w}|${h}`, () => null);
    const steamCol = mood === 'boss' ? '#c8a0a0' : mood === 'night' ? '#b8c0d8' : mood === 'cosmic' ? '#d0b8ff' : '#f4f4f0';

    // a train arriving in the distance on the middle track (40 s cycle)
    {
      const cyc = t % 40;
      let z = null, a = 1;
      if (cyc < 14) z = lerp(L.zEnd + 4, 2.4, 1 - Math.pow(1 - cyc / 14, 2));
      else if (cyc < 30) z = 2.4;
      else if (cyc < 34) { z = 2.4; a = 1 - (cyc - 30) / 4; }
      if (z !== null && a > 0) {
        const X = L.tracks[1];
        const ss = L.S / z;
        const [x, y] = P(X, 0, z);
        ctx.save(); ctx.globalAlpha = a;
        ctx.fillStyle = mc('#1e3a2e', mood, 0.5); ctx.fillRect(x - 60 * ss, y - 200 * ss, 120 * ss, 170 * ss);
        ctx.fillStyle = mc('#121214', mood, 0.5); ctx.beginPath(); ctx.arc(x, y - 120 * ss, 52 * ss, 0, TAU); ctx.fill();
        ctx.fillStyle = mc('#b8282a', mood, 0.5); ctx.fillRect(x - 70 * ss, y - 66 * ss, 140 * ss, 22 * ss);
        ctx.fillStyle = mc('#2a2a2e', mood, 0.5); ctx.fillRect(x - 14 * ss, y - 230 * ss, 28 * ss, 50 * ss);
        bloom(ctx, x, y - 180 * ss, 60 * ss, '#fff0c0', 0.9, 1);
        for (let i = 0; i < 4; i++) { const k = (t * 0.6 + i / 4) % 1; glowAt(ctx, x + k * 30 * ss, y - 240 * ss - k * 160 * ss, (30 + k * 80) * ss, mc(steamCol, mood, 0.3), (1 - k) * 0.6); }
        ctx.restore();
      }
    }
    // pendant globe lamps
    D.pendants.forEach((p, i) => {
      const [x, y] = P(p.X, L.Hw * 1.05, p.z);
      const [, ty] = P(p.X, L.Hw + Math.sqrt(Math.max(0, 1 - (p.X / L.W2) ** 2)) * L.R, p.z);
      const r = (u * 16) / p.z;
      ctx.strokeStyle = mc('#1a1a1a', mood, 0.1); ctx.lineWidth = Math.max(0.5, u / p.z);
      ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x, y - r); ctx.stroke();
      const flick = mood === 'day' ? 0 : (0.85 + 0.15 * Math.sin(t * 9 + i * 3) * Math.sin(t * 13.7 + i)) * (mood === 'night' && Math.sin(t * 0.7 + i * 5) > 0.985 ? 0.3 : 1);
      ctx.fillStyle = mood === 'day' ? mc('#f4ecd8', mood, 0.2) : '#fff4d0';
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      if (flick > 0) {
        const lc = mood === 'boss' ? '#ff5a3a' : mood === 'cosmic' ? '#d08aff' : '#ffd890';
        bloom(ctx, x, y, r * 7, lc, 0.7 * flick, 0.7);
        const [, fy] = P(p.X, 0, p.z);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, y, 0, fy);
        g.addColorStop(0, rgba(lc, 0.16 * flick)); g.addColorStop(1, rgba(lc, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.lineTo(x + r * 9, fy); ctx.lineTo(x - r * 9, fy); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    });
    // steam from the locomotive: chimney plume + drifting low steam
    if (loco) {
      const [cx, cy] = loco.chimney;
      for (let i = 0; i < 9; i++) {
        const k = (t * 0.22 + i / 9) % 1;
        const x = cx + k * u * 120 + Math.sin(t * 0.8 + i) * u * 12;
        const y = cy - k * u * 260;
        const sz = u * (30 + k * 140);
        puffAt(ctx, x, y, sz, mc(steamCol, mood, 0.3), i % 4, (1 - k) * 0.75 * Math.min(1, k * 6));
      }
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.1 + i / 4) % 1;
        const x = cx + (i % 2 ? 1 : -1) * k * u * 160, y = L.CY - u * 20 - k * u * 30;
        const sz = u * (60 + k * 160);
        puffAt(ctx, x, y, sz, mc(steamCol, mood, 0.6), (i + 1) % 4, (1 - k) * 0.45);
      }
    }
    // clock hands (real-ish time keeps ticking)
    {
      const C = L.clock;
      const sec = (t + 37) % 60, minutes = (t / 60 + 17 + seed * 7) % 60, hours = (10 + minutes / 60 + (t / 3600)) % 12;
      const tick = Math.floor(sec) + Math.min(1, (sec % 1) * 6) ** 0.5;
      const hand = (a, len, wd, col) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(C.x - Math.cos(a) * len * 0.15, C.y - Math.sin(a) * len * 0.15); ctx.lineTo(C.x + Math.cos(a) * len, C.y + Math.sin(a) * len); ctx.stroke(); };
      hand((hours / 12) * TAU - Math.PI / 2, C.r * 0.5, C.r * 0.08, '#141414');
      hand((minutes / 60) * TAU - Math.PI / 2, C.r * 0.76, C.r * 0.055, '#141414');
      const sa = (tick / 60) * TAU - Math.PI / 2;
      hand(sa, C.r * 0.8, C.r * 0.02, '#c82a2a');
      ctx.fillStyle = '#c82a2a'; ctx.beginPath(); ctx.arc(C.x + Math.cos(sa) * C.r * 0.62, C.y + Math.sin(sa) * C.r * 0.62, C.r * 0.05, 0, TAU); ctx.fill();
      ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.arc(C.x, C.y, C.r * 0.06, 0, TAU); ctx.fill();
    }
    // departure board: rows of split flaps, occasionally re-shuffling
    {
      const B = L.board, rows = 5, cols = 9;
      const cw = B.w / cols, rh = (B.h * 0.9) / rows;
      const amber = mood === 'cosmic' ? '#ff9af0' : '#ffc84a';
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const f = D.flaps[r * cols + c];
          const x = B.x + c * cw + cw * 0.08, y = B.y + B.h * 0.04 + r * rh + rh * 0.12;
          const fw = cw * 0.84, fh = rh * 0.76;
          ctx.fillStyle = '#1c1e20'; ctx.fillRect(x, y, fw, fh);
          const cyc = (t + f.ph) % 14;
          const flipping = cyc < 0.6;
          const sq = flipping ? Math.abs(Math.cos(cyc * 16)) : 1;
          const gIdx = Math.floor((t + f.ph) / 14 + f.g * 7) % 4;
          ctx.save(); ctx.translate(x + fw / 2, y + fh / 2); ctx.scale(1, sq);
          ctx.fillStyle = rgba('#000000', 0.5); ctx.fillRect(-fw / 2, -0.5, fw, 1);
          ctx.strokeStyle = mc(amber, mood === 'day' ? 'day' : 'day', 0.5); ctx.lineWidth = Math.max(1, fh * 0.12); ctx.lineCap = 'round';
          if (c === 0) { if (gIdx % 2) pathX(ctx, 0, 0, fh * 0.25); else pathO(ctx, 0, 0, fh * 0.28); ctx.stroke(); }
          else if (c > 5) { ctx.fillStyle = amber; ctx.fillRect(-fw * 0.25, -fh * 0.25, fw * 0.5, fh * 0.5 * (gIdx % 3 ? 1 : 0.3)); }
          else { ctx.beginPath(); ctx.moveTo(-fw * 0.3, 0); ctx.lineTo(fw * (0.3 - (gIdx % 3) * 0.15), 0); ctx.stroke(); }
          ctx.restore();
        }
      }
      if (mood !== 'day') bloom(ctx, B.x + B.w / 2, B.y + B.h / 2, B.w * 0.6, amber, 0.12);
    }
    // lamp flicker
    if (mood !== 'day') {
      const lamps = memo(`stationLamps|${w}|${h}`, () => []);
      lamps.forEach(([x, y], i) => {
        const f = 0.8 + 0.2 * Math.sin(t * 11 + i * 2) * Math.sin(t * 7.1 + i);
        bloom(ctx, x, y, u * 40 * f, mood === 'boss' ? '#ff6a3a' : '#ffe0a0', 0.7 * f, 1);
      });
    }
    // pigeons strutting and pecking on the concourse
    const pc = mc('#8a8a98', mood, 0.95);
    D.pigeons.forEach((p, i) => {
      const walk = Math.sin(t * 0.25 + p.ph);
      const x = p.x + walk * u * 60;
      const dir = Math.cos(t * 0.25 + p.ph) > 0 ? 1 : -1;
      pigeon(ctx, x, p.y, p.s, t, p.ph, dir, pc);
    });
    // a pigeon flying under the roof now and then
    {
      const k = (t % 18) / 6;
      if (k < 1) {
        const x = lerp(-u * 40, w + u * 40, k), y = h * 0.28 - Math.sin(k * Math.PI) * h * 0.08;
        const fl = Math.sin(t * 18) * 8 * u;
        ctx.fillStyle = mc('#7a7a88', mood, 0.3);
        ctx.beginPath(); ctx.ellipse(x, y, u * 10, u * 4, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - u * 4, y); ctx.lineTo(x - u * 2, y - fl - u * 12); ctx.lineTo(x + u * 6, y); ctx.fill();
      }
    }
    if (mood === 'night' || mood === 'boss') mist(ctx, w, h, t, u, { n: 7, y0: h * 0.62, y1: h * 0.82, color: mood === 'boss' ? '#a02040' : '#8a90b0', alpha: 0.28, speed: 0.006, seed: 51 });
    if (mood === 'storm') {
      // rain seen through the far arch and drumming on the glass roof (flash only)
      const Lg = lightning(t, 12, 6);
      if (Lg.f > 0.01) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, 0, 0, L.VPy);
        g.addColorStop(0, rgba('#c8d4ff', Lg.f * 0.22)); g.addColorStop(1, rgba('#c8d4ff', 0));
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, L.VPy); ctx.restore();
      }
    } else moodAnim(ctx, w, h, t, u, mood, { seed: 12 });
  },

  drawFront(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    const u = unit(w, h);
    const L = layout(w, h);
    if (mood === 'storm') {
      // rain only where the sky is visible: on/through the roof glass and the far arch
      moodFront(ctx, w, h, t, u, mood, { seed: 12, period: 6, angle: 0.12, rainN: 160, clip: (c) => {
        const near = vaultPts(L, 0.35), far = vaultPts(L, L.zEnd);
        c.beginPath(); near.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        for (let i = far.length - 1; i >= 0; i--) c.lineTo(far[i][0], far[i][1]);
        c.closePath(); c.clip();
      } });
    } else moodFront(ctx, w, h, t, u, mood, {});
  },
};
