// Jungle ("Djungel"): misty layered canopy, a waterfall off a mossy cliff into
// a pool, ancient stone ruins carved with X and O glyphs, giant leaves,
// lianas, heliconias, hibiscus and orchids.
import {
  unit, dprOf, memo, sprite, blit, makeCanvas, glowAt, bloom, gradedLayer, GRADE, mc, vignette, lightPool, godRays,
  skyFill, stars, nebula, planet, moon, softCloud, moodAnim, moodFront, fireflies, mist, leafSprite,
  bigLeaf, fern, grassTuft, pathX, pathO, rng, clamp, lerp, mix, shade, rgba, TAU, noise1,
} from './_kitB.js';
import { contactShadow, curve, blob, roundRect } from '../kit.js';

const SKY = {
  day: [[0, '#f2f6d8'], [0.45, '#d6ecc8'], [1, '#a8d4b8']],
  night: [[0, '#030a14'], [0.5, '#0c2230'], [1, '#1c3c44']],
  storm: [[0, '#1c2420'], [0.5, '#34423c'], [1, '#56645a']],
  boss: [[0, '#12020a'], [0.5, '#46081e'], [1, '#90202c']],
  cosmic: [[0, '#07021a'], [0.5, '#220e4a'], [1, '#4c2a74']],
};
const HAZE = '#cfe6cc';

function layout(w, h) {
  const u = unit(w, h);
  const pu = u * Math.min(1, w / u / 1300);
  const GY = h * 0.66;
  const fallX = w - Math.max(pu * 290, w * 0.13);
  return {
    u, pu, GY,
    fall: { x: fallX, top: h * 0.16, bot: h * 0.7, wd: pu * 80 },
    cliff: { x0: fallX - pu * 170, top: h * 0.1 },
    pool: { x: fallX, y: h * 0.74, rx: pu * 230, ry: pu * 34 },
    ruins: { x: Math.min(pu * 210, w * 0.2), y: h * 0.82, s: pu },
    pyramid: { x: w * (h > w ? 0.5 : 0.3), y: h * 0.52, s: u * 0.9 },
    moon: { x: w * (h > w ? 0.5 : 0.6), y: h * 0.1 },
  };
}

// ------------------------------------------------------------------ static pieces

function treeLine(ctx, w, y, amp, bump, col, rand, u) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(0, y + amp * 4);
  let x = -bump;
  while (x < w + bump) {
    const r = bump * (0.6 + rand() * 0.8);
    const yy = y - amp * (0.3 + rand() * 0.9);
    ctx.lineTo(x, yy + r * 0.3);
    ctx.arc(x + r, yy + r * 0.3, r, Math.PI, 0);
    x += r * 1.6;
  }
  ctx.lineTo(w, y + amp * 4); ctx.lineTo(w, y + amp * 40); ctx.lineTo(0, y + amp * 40); ctx.closePath(); ctx.fill();
  // emergent trees with umbrella crowns
  for (let i = 0; i < Math.ceil(w / (u * 260)); i++) {
    const tx = rand() * w, ty = y - amp * (1.5 + rand() * 2.5);
    ctx.fillRect(tx - u * 2, ty, u * 4, y - ty + amp);
    ctx.beginPath(); ctx.ellipse(tx, ty, u * (25 + rand() * 25), u * (8 + rand() * 6), 0, 0, TAU); ctx.fill();
  }
}

function pyramid(ctx, P, col) {
  const s = P.s;
  ctx.save(); ctx.translate(P.x, P.y);
  const steps = 6;
  for (let i = 0; i < steps; i++) {
    const wd = (150 - i * 22) * s, y = -i * 26 * s;
    ctx.fillStyle = shade(col, -0.04 * i);
    ctx.fillRect(-wd, y - 26 * s, wd * 2, 26 * s);
    ctx.fillStyle = rgba('#000000', 0.07); ctx.fillRect(wd * 0.3, y - 26 * s, wd * 0.7, 26 * s);
  }
  ctx.fillStyle = shade(col, -0.1); ctx.fillRect(-14 * s, -186 * s, 28 * s, 30 * s);
  ctx.fillStyle = shade(col, -0.25); ctx.fillRect(-7 * s, -178 * s, 14 * s, 22 * s);
  // stair
  ctx.fillStyle = shade(col, 0.08);
  ctx.beginPath(); ctx.moveTo(-16 * s, 0); ctx.lineTo(16 * s, 0); ctx.lineTo(9 * s, -156 * s); ctx.lineTo(-9 * s, -156 * s); ctx.fill();
  ctx.restore();
}

function cliffAndFall(ctx, w, h, L, rand) {
  const { u, pu } = L;
  const F = L.fall, C = L.cliff;
  // rock face
  const pts = [[C.x0, h * 0.78], [C.x0 - pu * 30, h * 0.5], [C.x0 + pu * 10, h * 0.3], [C.x0 + pu * 60, C.top + pu * 10], [F.x - F.wd * 0.6, C.top + pu * 40], [F.x + F.wd, C.top + pu * 30], [w + pu * 10, C.top - pu * 30], [w + pu * 10, h * 0.8]];
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  pts.slice(1).forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath();
  const g = ctx.createLinearGradient(C.x0, 0, w, 0);
  g.addColorStop(0, '#6a6a58'); g.addColorStop(0.4, '#55574a'); g.addColorStop(1, '#3a3c32');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // strata and cracks
  for (let i = 0; i < 26; i++) {
    const y = lerp(C.top, h * 0.78, rand()), x = lerp(C.x0 - pu * 30, w, rand());
    ctx.fillStyle = rgba(rand() < 0.5 ? '#2a2a22' : '#8a8a74', 0.35);
    ctx.beginPath(); ctx.ellipse(x, y, pu * (20 + rand() * 60), pu * (3 + rand() * 6), (rand() - 0.5) * 0.3, 0, TAU); ctx.fill();
  }
  // moss & hanging plants on the rock
  for (let i = 0; i < 60; i++) {
    const y = lerp(C.top, h * 0.76, Math.pow(rand(), 1.4)), x = lerp(C.x0 - pu * 20, w, rand());
    ctx.fillStyle = rgba(['#4a7a2a', '#6a9a34', '#2e5a20'][i % 3], 0.75);
    ctx.beginPath(); ctx.ellipse(x, y, pu * (8 + rand() * 22), pu * (4 + rand() * 8), 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // water column (static body, animated streaks drawn on top)
  const wg = ctx.createLinearGradient(F.x - F.wd, 0, F.x + F.wd, 0);
  wg.addColorStop(0, '#9ad0d8'); wg.addColorStop(0.3, '#e8fbff'); wg.addColorStop(0.6, '#c8eef4'); wg.addColorStop(1, '#7ab8c4');
  ctx.fillStyle = wg;
  fallPath(ctx, F); ctx.fill();
  ctx.save(); fallPath(ctx, F); ctx.clip();
  for (let i = 0; i < 70; i++) {
    const k = rand() - 0.5, y0 = lerp(F.top, F.bot, rand() * 0.7), y1 = y0 + (F.bot - F.top) * (0.1 + rand() * 0.4);
    const sp = (yy) => 1 + 0.6 * (yy - F.top) / (F.bot - F.top);
    ctx.strokeStyle = rand() < 0.5 ? rgba('#ffffff', 0.35) : rgba('#4a8a98', 0.25); ctx.lineWidth = pu * (1 + rand() * 3);
    ctx.beginPath(); ctx.moveTo(F.x + k * F.wd * 1.2 * sp(y0), y0); ctx.lineTo(F.x + k * F.wd * 1.2 * sp(y1), y1); ctx.stroke();
  }
  ctx.restore();
  // pool
  const P = L.pool;
  const pg = ctx.createRadialGradient(P.x, P.y, 0, P.x, P.y, P.rx);
  pg.addColorStop(0, '#bfeee8'); pg.addColorStop(0.5, '#4aa6a4'); pg.addColorStop(1, '#1e5a5a');
  ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(P.x, P.y, P.rx, P.ry, 0, 0, TAU); ctx.fill();
  // rim rocks
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * (0.05 + 0.9 * (i / 15)), x = P.x + Math.cos(a) * P.rx * 1.02, y = P.y + Math.sin(a) * P.ry * 1.05;
    const r = pu * (12 + rand() * 18);
    const rg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
    rg.addColorStop(0, '#8a8c78'); rg.addColorStop(1, '#3a3c30');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba('#5a8a2a', 0.7); ctx.beginPath(); ctx.ellipse(x - r * 0.1, y - r * 0.4, r * 0.7, r * 0.22, 0, 0, TAU); ctx.fill();
  }
}
function fallPath(ctx, F) {
  ctx.beginPath();
  ctx.moveTo(F.x - F.wd * 0.6, F.top);
  ctx.bezierCurveTo(F.x - F.wd * 0.95, F.top + (F.bot - F.top) * 0.08, F.x - F.wd * 0.85, F.bot - (F.bot - F.top) * 0.35, F.x - F.wd * 1.35, F.bot);
  ctx.lineTo(F.x + F.wd * 1.35, F.bot);
  ctx.bezierCurveTo(F.x + F.wd * 0.85, F.bot - (F.bot - F.top) * 0.35, F.x + F.wd * 0.95, F.top + (F.bot - F.top) * 0.08, F.x + F.wd * 0.6, F.top);
  ctx.closePath();
}

function stoneBlock(ctx, x, y, bw, bh, glyph, rand, s) {
  const g = ctx.createLinearGradient(x, y, x + bw, y + bh);
  const base = mix('#8a8a72', '#7a8466', rand());
  g.addColorStop(0, shade(base, 0.18)); g.addColorStop(1, shade(base, -0.28));
  ctx.fillStyle = g;
  roundRect(ctx, x, y, bw, bh, 4 * s); ctx.fill();
  ctx.strokeStyle = rgba('#2a2a1e', 0.55); ctx.lineWidth = Math.max(1, 2 * s); ctx.stroke();
  // weathering
  for (let i = 0; i < 4; i++) { ctx.fillStyle = rgba('#3a3a2a', 0.18); ctx.beginPath(); ctx.ellipse(x + rand() * bw, y + rand() * bh, bw * 0.12, bh * 0.06, 0, 0, TAU); ctx.fill(); }
  if (glyph) {
    const cx = x + bw / 2, cy = y + bh / 2, r = Math.min(bw, bh) * 0.28;
    const carve = (dx, dy, col, lw) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
      if (glyph === 'x') { pathX(ctx, cx + dx, cy + dy, r * 0.8); ctx.stroke(); }
      else if (glyph === 'o') { pathO(ctx, cx + dx, cy + dy, r); ctx.stroke(); pathO(ctx, cx + dx, cy + dy, r * 0.35); ctx.stroke(); }
      else { // grid
        ctx.beginPath();
        for (const k of [-1, 1]) { ctx.moveTo(cx + dx + k * r / 3, cy + dy - r); ctx.lineTo(cx + dx + k * r / 3, cy + dy + r); ctx.moveTo(cx + dx - r, cy + dy + k * r / 3); ctx.lineTo(cx + dx + r, cy + dy + k * r / 3); }
        ctx.stroke();
      }
    };
    carve(1.5 * s, 1.5 * s, rgba('#ffffff', 0.25), r * 0.28);
    carve(0, 0, rgba('#1e2014', 0.75), r * 0.28);
  }
  // moss on top
  ctx.fillStyle = rgba('#5a8a2a', 0.8);
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x + rand() * bw, y + 2 * s, bw * (0.12 + rand() * 0.2), 5 * s, 0, 0, TAU); ctx.fill(); }
}

function ruins(ctx, R, rand) {
  const s = R.s;
  ctx.save(); ctx.translate(R.x, R.y);
  contactShadow(ctx, 0, 0, 300 * s, 26 * s, 0.4);
  // stepped temple wall
  const rows = [[-260, 260, 0], [-240, 230, 1], [-220, 200, 2], [-200, 160, 3], [-170, 110, 4], [-130, 60, 5]];
  const bh = 52 * s;
  const glyphs = ['x', 'o', 'g', 'o', 'x', 'g', 'x', 'o'];
  let gi = 0;
  rows.forEach(([x0, x1, r]) => {
    const y = -bh * (r + 1);
    let x = x0 * s;
    while (x < x1 * s - 10 * s) {
      const bw = Math.min((60 + rand() * 40) * s, x1 * s - x);
      const gl = rand() < 0.35 ? glyphs[gi++ % glyphs.length] : null;
      if (!(r === 2 && x > -40 * s && x < 30 * s)) stoneBlock(ctx, x, y, bw - 3 * s, bh - 3 * s, gl, rand, s);
      x += bw;
    }
  });
  // dark doorway
  ctx.fillStyle = '#141a10';
  ctx.beginPath(); ctx.moveTo(-40 * s, -bh * 2); ctx.lineTo(-40 * s, -bh * 3 + 10 * s); ctx.lineTo(-5 * s, -bh * 3 - 16 * s); ctx.lineTo(30 * s, -bh * 3 + 10 * s); ctx.lineTo(30 * s, -bh * 2); ctx.fill();
  // stone head idol on top
  ctx.save(); ctx.translate(-40 * s, -bh * 6);
  const hg = ctx.createRadialGradient(-20 * s, -70 * s, 5 * s, 0, -50 * s, 80 * s);
  hg.addColorStop(0, '#a8a88e'); hg.addColorStop(1, '#4a4c3a');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.moveTo(-55 * s, 0); ctx.quadraticCurveTo(-62 * s, -70 * s, -40 * s, -100 * s); ctx.quadraticCurveTo(0, -124 * s, 40 * s, -100 * s); ctx.quadraticCurveTo(62 * s, -70 * s, 55 * s, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba('#1e2014', 0.7);
  // eyes: an X and an O
  ctx.strokeStyle = rgba('#1e2014', 0.8); ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
  pathX(ctx, -20 * s, -62 * s, 8 * s); ctx.stroke(); pathO(ctx, 20 * s, -62 * s, 9 * s); ctx.stroke();
  ctx.fillRect(-25 * s, -28 * s, 50 * s, 8 * s);
  ctx.fillRect(-4 * s, -52 * s, 8 * s, 16 * s);
  ctx.fillStyle = rgba('#5a8a2a', 0.85); ctx.beginPath(); ctx.ellipse(-8 * s, -106 * s, 34 * s, 10 * s, -0.1, 0, TAU); ctx.fill();
  ctx.restore();
  // roots strangling the wall
  ctx.strokeStyle = '#5a4a32'; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const x0 = (-200 + rand() * 360) * s, y0 = -bh * (3 + rand() * 3);
    ctx.lineWidth = (3 + rand() * 4) * s;
    ctx.beginPath(); ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + (rand() - 0.5) * 80 * s, y0 + 60 * s, x0 + (rand() - 0.5) * 120 * s, -40 * s, x0 + (rand() - 0.5) * 140 * s, 4 * s);
    ctx.stroke();
    ctx.strokeStyle = rgba('#a8906a', 0.4); ctx.lineWidth *= 0.3; ctx.stroke(); ctx.strokeStyle = '#5a4a32';
  }
  // broken column in front
  ctx.save(); ctx.translate(200 * s, 0);
  const cg = ctx.createLinearGradient(-26 * s, 0, 26 * s, 0); cg.addColorStop(0, '#a8a88e'); cg.addColorStop(1, '#4a4c3a');
  ctx.fillStyle = cg; ctx.fillRect(-24 * s, -130 * s, 48 * s, 130 * s);
  ctx.fillStyle = '#8a8a72'; ctx.beginPath(); ctx.moveTo(-26 * s, -130 * s); ctx.lineTo(-10 * s, -150 * s); ctx.lineTo(4 * s, -136 * s); ctx.lineTo(18 * s, -146 * s); ctx.lineTo(26 * s, -130 * s); ctx.fill();
  ctx.strokeStyle = rgba('#1e2014', 0.6); ctx.lineWidth = 3 * s;
  for (let i = 0; i < 3; i++) { const y = -30 * s - i * 36 * s; if (i % 2) { pathO(ctx, 0, y, 9 * s); ctx.stroke(); } else { pathX(ctx, 0, y, 8 * s); ctx.stroke(); } }
  ctx.restore();
  // fallen block
  stoneBlock(ctx, 240 * s, -40 * s, 70 * s, 40 * s, 'x', rand, s);
  ctx.restore();
}

function heliconia(ctx, x, y, s, rand) {
  ctx.strokeStyle = '#3a6a22'; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 6 * s, y - 60 * s, x, y - 120 * s); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const yy = y - 50 * s - i * 13 * s, sd = i % 2 ? 1 : -1;
    ctx.fillStyle = i % 2 ? '#ff3a2a' : '#ff5a2a';
    ctx.beginPath(); ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + sd * 22 * s, yy - 2 * s, x + sd * 26 * s, yy - 16 * s); ctx.quadraticCurveTo(x + sd * 12 * s, yy - 6 * s, x, yy - 8 * s); ctx.fill();
    ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(x + sd * 22 * s, yy - 8 * s); ctx.lineTo(x + sd * 26 * s, yy - 16 * s); ctx.lineTo(x + sd * 20 * s, yy - 12 * s); ctx.fill();
  }
}
function hibiscus(ctx, x, y, r, col) {
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 - Math.PI / 2;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, shade(col, -0.4)); g.addColorStop(0.3, col); g.addColorStop(1, shade(col, 0.2));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.55, r * 0.42, a, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = '#ffe07a'; ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + r * 0.6, y - r * 0.6); ctx.stroke();
  ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(x + r * 0.6, y - r * 0.6, r * 0.1, 0, TAU); ctx.fill();
}
function orchid(ctx, x, y, r) {
  ctx.fillStyle = '#f4d8ff';
  for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - Math.PI / 2; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.5, r * 0.28, a, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#c03aa0'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.3, r * 0.3, r * 0.35, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffe07a'; ctx.beginPath(); ctx.arc(x, y, r * 0.12, 0, TAU); ctx.fill();
}

function plantCluster(ctx, x, y, s, rand, cols, n, spread = 1.4) {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * spread * 2 + (rand() - 0.5) * 0.3;
    bigLeaf(ctx, x + (rand() - 0.5) * 20 * s, y, (150 + rand() * 120) * s, a, cols[i % cols.length], s, rand, { slits: rand() < 0.5 ? 5 : 0, bend: Math.cos(a) > 0 ? 0.35 : -0.35, wid: 0.28 + rand() * 0.1 });
  }
}

function topCanopy(ctx, w, h, u, rand) {
  // dark back mass, then leaves weighted towards the corners
  const n = Math.ceil(w / (u * 70));
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      let x = rand();
      x = x < 0.5 ? Math.pow(x * 2, 1.6) * 0.5 : 1 - Math.pow((1 - x) * 2, 1.6) * 0.5;
      x *= w;
      const centre = 1 - Math.abs(x / w - 0.5) * 2; // 1 at centre
      const y = -u * 30 + rand() * u * 50 * (1 - centre * 0.6);
      const a = Math.PI / 2 + (x < w / 2 ? -1 : 1) * (0.2 + rand() * 0.8) * (1 - centre * 0.5) + (rand() - 0.5) * 0.5;
      const len = u * (90 + rand() * 170) * (1 - centre * 0.45) * (pass ? 1 : 1.15);
      const col = pass ? ['#2e5a22', '#3a6a28', '#447a2c', '#2a5020'][i % 4] : '#1c3a16';
      bigLeaf(ctx, x, y, len, a, shade(col, (rand() - 0.5) * 0.15), u, rand, { bend: (x < w / 2 ? -1 : 1) * (0.15 + rand() * 0.3), wid: 0.22 + rand() * 0.12, slits: rand() < 0.4 ? 4 : 0 });
    }
  }
}

// ------------------------------------------------------------------ animated data

const LIANAS = memo('jungleLianas', () => {
  const r = rng(808);
  return Array.from({ length: 9 }, (_, i) => {
    let x = r();
    x = x < 0.5 ? x * 0.52 : 0.48 + x * 0.52;
    return { x, len: 0.25 + r() * 0.4, ph: r() * TAU, amp: 0.5 + r() * 0.8, leaves: Array.from({ length: 9 }, () => ({ k: 0.1 + r() * 0.9, a: (r() - 0.5) * 2.4, s: 0.6 + r() * 0.6, c: r() < 0.5 })) };
  });
});
const BUTTERFLIES = memo('jungleBf', () => { const r = rng(919); return Array.from({ length: 6 }, (_, i) => ({ side: i % 2, x: r(), y: r(), ph: r() * TAU, sp: 0.3 + r() * 0.3, col: ['#2a7aff', '#ff8a1a', '#2a9aff', '#ffd23a', '#e02a8a', '#2acfff'][i] })); });

function butterfly(ctx, x, y, s, t, ph, col) {
  const f = Math.abs(Math.cos(t * 14 + ph));
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2 + ph) * 0.3);
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.scale(sd * (0.25 + 0.75 * f), 1);
    const g = ctx.createLinearGradient(0, 0, 18 * s, 0);
    g.addColorStop(0, shade(col, -0.3)); g.addColorStop(0.6, col); g.addColorStop(1, '#101018');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(8 * s, -18 * s, 22 * s, -16 * s, 18 * s, -2 * s); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(12 * s, 2 * s, 14 * s, 14 * s, 6 * s, 12 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.7); ctx.beginPath(); ctx.arc(14 * s, -8 * s, 1.6 * s, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#1a1410'; ctx.beginPath(); ctx.ellipse(0, 0, 1.6 * s, 7 * s, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

function hangingLeafSprites(mood, dpr, u) {
  return memo(`jungleFront|${mood}|${dpr}|${Math.round(u * 1000)}`, () => {
    const len = u * 330 * dpr;
    return [0, 1, 2].map((v) => {
      const c = sprite(`jfl|${mood}|${dpr}|${Math.round(u * 1000)}|${v}`, Math.ceil(len * 1.1), Math.ceil(len * 0.9), (cx, W, H) => {
        const r = rng(60 + v);
        cx.translate(4, H * 0.3);
        const col = mc(['#1e4a18', '#2a5a1e', '#173c14'][v], mood, 0.1);
        bigLeaf(cx, 0, 0, len, 0.15, col, u * dpr, r, { bend: 0.3, wid: 0.3, slits: v === 1 ? 7 : 3, cut: true });
      });
      return { c, W: c.width / dpr, H: c.height / dpr };
    });
  });
}

// ------------------------------------------------------------------ module

export default {
  id: 'jungle',
  name: { en: 'Jungle', sv: 'Djungel' },
  palette: { bg: '#0f2a1a', accent: '#ff7a2a', ink: '#ffffff' },
  musicStyle: 'tribal',

  drawBack(ctx, w, h, o = {}) {
    const mood = o.mood || 'day';
    const seed = o.seed || 1;
    const L = layout(w, h);
    const { u, pu, GY } = L;
    const rand = rng(seed * 557 + 11);
    skyFill(ctx, w, 0, h, SKY[mood]);
    if (mood === 'day') glowAt(ctx, w * 0.62, h * 0.05, u * 600, '#fffbe0', 0.6);
    if (mood === 'night') { stars(ctx, rand, 0, 0, w, h * 0.45, 200, u); moon(ctx, L.moon.x, L.moon.y, u * 30, '#f0f4e0', '#a8d8ff', 0.5); }
    if (mood === 'cosmic') { nebula(ctx, rand, 0, 0, w, h * 0.55, u, { n: 16, alpha: 0.55 }); stars(ctx, rand, 0, 0, w, h * 0.5, 280, u); planet(ctx, w * 0.72, h * 0.16, u * 50, '#ff7ad0', '#a0f0ff', 0.3); }
    if (mood === 'boss') { glowAt(ctx, w * 0.5, h * 0.3, u * 700, '#ff2a2a', 0.45); moon(ctx, L.moon.x, L.moon.y, u * 40, '#ff6a4a', '#ff2a2a', 0.7); }
    if (mood === 'storm') for (let i = 0; i < 12; i++) softCloud(ctx, rand, rand() * w, rand() * h * 0.3, u * 150, '#7a8a80', '#232c28', { n: 4 });

    gradedLayer(ctx, w, h, GRADE[mood], (c) => {
      // receding canopy layers in humid haze
      treeLine(c, w, h * 0.42, u * 16, u * 40, mix('#5a8a6a', HAZE, 0.75), rand, u);
      pyramid(c, L.pyramid, mix('#8a8a70', HAZE, 0.6));
      treeLine(c, w, h * 0.5, u * 18, u * 55, mix('#3e7a4a', HAZE, 0.6), rand, u);
      treeLine(c, w, h * 0.57, u * 22, u * 70, mix('#2e6a3a', HAZE, 0.42), rand, u);
      // haze
      const hz = c.createLinearGradient(0, h * 0.3, 0, h * 0.7);
      hz.addColorStop(0, rgba(HAZE, 0)); hz.addColorStop(0.7, rgba(HAZE, 0.5)); hz.addColorStop(1, rgba(HAZE, 0.2));
      c.fillStyle = hz; c.fillRect(0, h * 0.3, w, h * 0.4);
      godRays(c, w * 0.62, -h * 0.05, Math.PI / 2 + 0.15, 1.0, 9, h * 1.1, '#fffbe0', mood === 'day' ? 0.13 : 0.05, rand);
      treeLine(c, w, GY - u * 10, u * 26, u * 80, mix('#24582c', HAZE, 0.25), rand, u);
      // jungle floor
      skyFill(c, w, GY - u * 20, h, [[0, '#3a6a2a'], [0.3, '#2e5a22'], [1, '#1a3414']]);
      const nf = Math.round(1800 * w / 1440 + 300);
      for (let i = 0; i < nf; i++) {
        const k = Math.pow(rand(), 0.8), y = GY + (h - GY) * k, x = rand() * w, r = u * (1 + k * 5) * (0.4 + rand());
        c.fillStyle = rgba(['#5a8a2a', '#3a6a22', '#7a9a3a', '#2a4a1a', '#8a6a2a'][i % 5], 0.55);
        c.beginPath(); c.ellipse(x, y, r, r * 0.45, rand() * 3, 0, TAU); c.fill();
      }
      // trunks with buttress roots at the sides
      [[-u * 20, u * 70], [w + u * 30, u * 80], [w * 0.2, u * 24], [w * 0.8, u * 22]].forEach(([x, wd], i) => {
        const g = c.createLinearGradient(x - wd, 0, x + wd, 0);
        g.addColorStop(0, '#6a5a3e'); g.addColorStop(0.5, '#4a3e2a'); g.addColorStop(1, '#2a2218');
        c.fillStyle = i < 2 ? g : mix('#4a4030', HAZE, 0.35);
        const base = i < 2 ? h * 1.02 : GY + u * 10;
        c.beginPath(); c.moveTo(x - wd * 0.5, -u * 10); c.lineTo(x - wd * 0.55, base - wd * 1.2); c.quadraticCurveTo(x - wd * 0.8, base - wd * 0.2, x - wd * 1.6, base); c.lineTo(x + wd * 1.6, base); c.quadraticCurveTo(x + wd * 0.8, base - wd * 0.2, x + wd * 0.55, base - wd * 1.2); c.lineTo(x + wd * 0.5, -u * 10); c.closePath(); c.fill();
      });
      cliffAndFall(c, w, h, L, rand);
      ruins(c, L.ruins, rand);
      topCanopy(c, w, h, u, rand);
      // flowers and giant leaves around the edges
      const fr = rng(seed * 47 + 1);
      plantCluster(c, pu * 40, h * 1.02, pu, fr, ['#2e6a22', '#3a7a2a', '#4a8a30'], 7);
      plantCluster(c, w - pu * 60, h * 1.03, pu, fr, ['#2e6a22', '#3a7a2a', '#245a1c'], 7);
      plantCluster(c, L.pool.x - L.pool.rx * 1.1, L.pool.y + pu * 20, pu * 0.6, fr, ['#3a7a2a', '#4a8a30'], 5);
      heliconia(c, pu * 400, h * 0.94, pu, fr);
      heliconia(c, pu * 440, h * 0.96, pu * 0.8, fr);
      heliconia(c, w - pu * 380, h * 0.95, pu * 0.9, fr);
      for (let i = 0; i < 8; i++) hibiscus(c, (i % 2 ? w - pu * (150 + fr() * 240) : pu * (100 + fr() * 260)), h * (0.86 + fr() * 0.12), pu * (14 + fr() * 6), ['#ff2a4a', '#ff6a2a', '#ff3a8a'][i % 3]);
      for (let i = 0; i < 5; i++) orchid(c, L.ruins.x + pu * (-150 + fr() * 300), L.ruins.y - pu * (20 + fr() * 200), pu * 9);
      // ferns along the floor
      for (let i = 0; i < 10; i++) {
        const left = i % 2 === 0;
        const bx = left ? fr() * w * 0.3 : w - fr() * w * 0.3, by = h * (0.88 + fr() * 0.14);
        for (let j = 0; j < 4; j++) { const a = -Math.PI / 2 + (j - 1.5) * 0.55; fern(c, bx, by, u * (70 + fr() * 50), a, '#3e7a2a', u, fr, Math.cos(a) > 0 ? 0.5 : -0.5); }
      }
      vignette(c, w, h, 0.5, '#04100a', 0.5);
    });
    // moonlit / mood-lit water reads lighter than the multiply grade leaves it
    if (mood !== 'day') {
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = rgba({ night: '#7a90a8', storm: '#6a7a80', boss: '#8a5a6a', cosmic: '#8a7aa8' }[mood], 0.45);
      fallPath(ctx, L.fall); ctx.fill();
      ctx.restore();
    }
    // emissive
    if (mood !== 'day' && mood !== 'storm') {
      const gc = mood === 'boss' ? '#ff3a3a' : mood === 'cosmic' ? '#ff7ae0' : '#ffc84a';
      const R = L.ruins, s = R.s;
      bloom(ctx, R.x - 5 * s, R.y - 52 * s * 2.6, 90 * s, gc, 0.5);
      bloom(ctx, R.x - 40 * s - 20 * s, R.y - 52 * s * 6 - 62 * s, 26 * s, gc, 0.9, 1);
      bloom(ctx, R.x - 40 * s + 20 * s, R.y - 52 * s * 6 - 62 * s, 26 * s, gc, 0.9, 1);
      lightPool(ctx, R.x, R.y, 260 * s, 40 * s, gc, 0.25);
      bloom(ctx, L.pool.x, L.pool.y, L.pool.rx, mood === 'night' ? '#4ad8ff' : gc, 0.25);
    }
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    const L = layout(w, h);
    const { u, pu } = L;
    const dpr = dprOf(ctx);
    const storm = mood === 'storm';
    // waterfall streaks
    const F = L.fall;
    ctx.save();
    fallPath(ctx, F); ctx.clip();
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const light = i % 2;
      const k = ((i * 0.618) % 1) - 0.5;
      const d1 = u * (20 + ((i * 37) % 40)), g1 = u * (14 + ((i * 53) % 50));
      ctx.setLineDash([d1, g1, d1 * 0.4, g1 * 0.7]);
      ctx.lineDashOffset = -t * u * (230 + (i % 5) * 40) - i * u * 37;
      ctx.strokeStyle = rgba(mc(light ? '#ffffff' : '#5a9aa8', mood, 0.4), light ? 0.75 : 0.35);
      ctx.lineWidth = u * (light ? 2 : 3.5);
      ctx.beginPath();
      ctx.moveTo(F.x + k * F.wd * 1.2, F.top);
      ctx.bezierCurveTo(F.x + k * F.wd * 1.9, F.top + (F.bot - F.top) * 0.08, F.x + k * F.wd * 1.7, F.bot - (F.bot - F.top) * 0.35, F.x + k * F.wd * 2.6, F.bot);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
    // lip highlight and spray
    ctx.fillStyle = rgba(mc('#ffffff', mood, 0.2), 0.8);
    ctx.beginPath(); ctx.ellipse(F.x, F.top + u * 2, F.wd * 0.65, u * 5, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 7; i++) {
      const k = (t * 0.5 + i / 7) % 1;
      glowAt(ctx, F.x + (i - 3) * F.wd * 0.35 + Math.sin(t + i) * u * 10, F.bot - k * u * 70, u * (40 + k * 60), mc('#f0ffff', mood, 0.7), (1 - k) * 0.6);
    }
    // pool ripples
    const P = L.pool;
    ctx.strokeStyle = rgba(mc('#ffffff', mood, 0.75), 0.5); ctx.lineWidth = u * 1.5;
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.35 + i / 3) % 1;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.ellipse(P.x, P.y - P.ry * 0.3, F.wd * (0.8 + k * 2.2), P.ry * (0.25 + k * 0.6), 0, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // mist
    const mcol = mood === 'boss' ? '#a02040' : mood === 'cosmic' ? '#a080e0' : mood === 'night' ? '#6a9ab0' : '#ffffff';
    mist(ctx, w, h, t, u, { n: 8, y0: h * 0.5, y1: h * 0.78, color: mcol, alpha: 0.3, speed: 0.01, seed: 31 });
    // lianas
    const lc = mc('#4a5a22', mood, 0.3), lcl = mc('#7a8a3a', mood, 0.3);
    const wind = storm ? 2.2 : 1;
    for (const li of LIANAS) {
      const x0 = li.x * w, len = li.len * h;
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const k = i / 10;
        const sw = Math.sin(t * 0.7 + li.ph) * u * 26 * li.amp * wind * k * k + Math.sin(t * 1.9 + li.ph + k * 3) * u * 4 * k;
        pts.push([x0 + sw + Math.sin(k * 3 + li.ph) * u * 12, -u * 10 + len * k + Math.sin(k * Math.PI) * u * 10]);
      }
      curve(ctx, pts); ctx.strokeStyle = lc; ctx.lineWidth = u * 4; ctx.lineCap = 'round'; ctx.stroke();
      curve(ctx, pts); ctx.strokeStyle = lcl; ctx.lineWidth = u * 1.2; ctx.stroke();
      for (const lf of li.leaves) {
        const idx = Math.min(9, Math.floor(lf.k * 10)), fk = lf.k * 10 - idx;
        const x = lerp(pts[idx][0], pts[idx + 1][0], fk), y = lerp(pts[idx][1], pts[idx + 1][1], fk);
        const s = u * 26 * lf.s;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 2 + lf.a + Math.sin(t * 2 + lf.k * 9) * 0.15);
        ctx.drawImage(leafSprite(lf.c ? mc('#3a7a2a', mood, 0.3) : mc('#5a9a34', mood, 0.3), 1), 0, -s * 0.31, s, s * 0.62);
        ctx.restore();
      }
    }
    // butterflies
    if (mood !== 'storm') {
      for (const b of BUTTERFLIES) {
        const cx = b.side ? w * (0.82 + b.x * 0.15) : w * (0.03 + b.x * 0.18);
        const cy = h * (0.35 + b.y * 0.45);
        const x = cx + Math.sin(t * b.sp + b.ph) * u * 70 + Math.sin(t * b.sp * 2.3) * u * 20;
        const y = cy + Math.sin(t * b.sp * 1.4 + b.ph * 2) * u * 40 + Math.sin(t * 5 + b.ph) * u * 4;
        butterfly(ctx, x, y, u * 1.1, t, b.ph, mc(b.col, mood, 0.5));
        if (mood === 'cosmic' || mood === 'night') bloom(ctx, x, y, u * 20, b.col, 0.25);
      }
    }
    if (mood === 'night' || mood === 'cosmic') fireflies(ctx, t, u, [0, w, h * 0.3, h * 0.95], { n: 40, color: mood === 'night' ? '#c8ff7a' : '#ffa0f0', seed: 41 });
    moodAnim(ctx, w, h, t, u, mood, { sky: [0, h * 0.4], seed: 8 });
  },

  drawFront(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    const u = unit(w, h);
    const dpr = dprOf(ctx);
    // big leaves hanging into the top corners, gently swaying (pre-rotated sprites, cheap blits)
    const wind = mood === 'storm' ? 2.5 : 1;
    const LV = memo(`jungleFrontLeaves|${mood}|${w}|${h}|${dpr}`, () => {
      const S = hangingLeafSprites(mood, dpr, u);
      return [[-u * 30, -u * 40, 0.55, 0, 1], [u * 60, -u * 70, 0.95, 1, 0.8], [w + u * 30, -u * 40, Math.PI - 0.55, 2, 1], [w - u * 70, -u * 70, Math.PI - 0.95, 0, 0.85]].map(([x, y, a, v, sc]) => {
        const sp = S[v];
        const R = Math.hypot(sp.W, sp.H) * sc;
        const c = makeCanvas(Math.ceil(R * 2 * dpr), Math.ceil(R * 2 * dpr)), g = c.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.translate(R, R); g.rotate(a);
        if (Math.cos(a) < 0) g.scale(sc, -sc); else g.scale(sc, sc);
        g.drawImage(sp.c, -4 / dpr, -sp.H * 0.3, sp.W, sp.H);
        return { c, x, y, R };
      });
    });
    LV.forEach((lv, i) => {
      const dx = Math.sin(t * 0.8 + i * 1.7) * u * 6 * wind, dy = Math.sin(t * 1.1 + i) * u * 3 * wind;
      blit(ctx, lv.c, lv.x - lv.R + dx, lv.y - lv.R + dy);
    });
    moodFront(ctx, w, h, t, u, mood, { floor: [h * 0.8, h], seed: 8, angle: 0.15, rainN: 260 });
  },
};
