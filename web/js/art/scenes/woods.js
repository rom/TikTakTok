// Deep forest: layered trunks receding into mist, god rays, ferns, mossy log
// with mushrooms, a ranger cabin, a stream and an old stone circle.
// Boss combination: night (Grid Golem) -> moonbeams, glowing runes in the
// standing stones, bioluminescent mushrooms and swarms of fireflies.
import {
  unit, dprOf, memo, glowAt, bloom, gradedLayer, GRADE, mc, vignette, lightPool, godRays,
  skyFill, stars, nebula, moodAnim, moodFront, fireflies, fallingLeaves, mist, fern, grassTuft,
  pathX, pathO, rng, clamp, lerp, mix, shade, rgba, TAU, noise1, softCloud,
} from './_kitB.js';
import { contactShadow, curve, blob } from '../kit.js';

const SKY = {
  day: [[0, '#f6f2d0'], [0.5, '#d8e6c4'], [1, '#b8d0b0']],
  night: [[0, '#050a18'], [0.6, '#122040'], [1, '#22385a']],
  storm: [[0, '#2a3236'], [0.6, '#46545a'], [1, '#5e6e70']],
  boss: [[0, '#14020c'], [0.5, '#4a0c24'], [1, '#8a1a30']],
  cosmic: [[0, '#08031c'], [0.5, '#24104e'], [1, '#4a2a7a']],
};
const FOG = '#c4d8bc';

function layout(w, h) {
  const u = unit(w, h);
  const pu = u * Math.min(1, w / u / 1300);
  const GY = h * 0.6; // where the far ground meets the mist
  return {
    u, pu, GY,
    cabin: { x: Math.max(pu * 230, w * 0.16), y: h * 0.675, s: pu * 0.85 },
    stones: { x: w - Math.max(pu * 250, w * 0.15), y: h * 0.665, s: pu * 0.8 },
    log: { x0: pu * 120, x1: pu * 560, y: h * 0.925, r: pu * 34 },
    moon: { x: w * (h > w ? 0.5 : 0.62), y: h * 0.09 },
  };
}

// ------------------------------------------------------------------ pieces

function trunk(ctx, x, baseY, topY, wd, col, rand, detail) {
  const lean = (rand() - 0.5) * wd * 0.6;
  const tx = x + lean;
  // body
  ctx.beginPath();
  ctx.moveTo(tx - wd * 0.42, topY);
  ctx.bezierCurveTo(x - wd * 0.45, lerp(topY, baseY, 0.6), x - wd * 0.5, baseY - wd * 0.8, x - wd * 1.05, baseY + wd * 0.06);
  ctx.quadraticCurveTo(x, baseY - wd * 0.15, x + wd * 1.0, baseY + wd * 0.06);
  ctx.bezierCurveTo(x + wd * 0.5, baseY - wd * 0.8, x + wd * 0.45, lerp(topY, baseY, 0.6), tx + wd * 0.42, topY);
  ctx.closePath();
  if (detail) {
    const g = ctx.createLinearGradient(x - wd * 0.6, 0, x + wd * 0.6, 0);
    g.addColorStop(0, shade(col, 0.3)); g.addColorStop(0.35, shade(col, 0.08)); g.addColorStop(0.75, shade(col, -0.25)); g.addColorStop(1, shade(col, -0.45));
    ctx.fillStyle = g;
  } else ctx.fillStyle = col;
  ctx.fill();
  if (!detail) return;
  ctx.save(); ctx.clip();
  // bark furrows
  ctx.lineCap = 'round';
  const n = Math.max(4, Math.round(wd / 5));
  for (let i = 0; i < n; i++) {
    const fx = (rand() - 0.5) * wd * 0.9;
    const y0 = lerp(topY, baseY, rand() * 0.6), y1 = Math.min(baseY, y0 + (baseY - topY) * (0.2 + rand() * 0.5));
    ctx.strokeStyle = rgba(shade(col, -0.55), 0.35 + rand() * 0.3); ctx.lineWidth = Math.max(0.6, wd * (0.02 + rand() * 0.035));
    ctx.beginPath(); ctx.moveTo(x + fx, y0); ctx.bezierCurveTo(x + fx + wd * 0.05, lerp(y0, y1, 0.3), x + fx - wd * 0.05, lerp(y0, y1, 0.7), x + fx * 1.15, y1); ctx.stroke();
    ctx.strokeStyle = rgba(shade(col, 0.35), 0.15); ctx.lineWidth = Math.max(0.5, wd * 0.015);
    ctx.beginPath(); ctx.moveTo(x + fx + wd * 0.03, y0); ctx.lineTo(x + fx * 1.15 + wd * 0.03, y1); ctx.stroke();
  }
  // moss on the shaded lower side
  for (let i = 0; i < 14; i++) {
    const my = baseY - rand() * (baseY - topY) * 0.35;
    const mxp = x + wd * (0.05 + rand() * 0.5) * (rand() < 0.7 ? 1 : -1);
    ctx.fillStyle = rgba(rand() < 0.5 ? '#5a7a2a' : '#6f9234', 0.5 + rand() * 0.3);
    ctx.beginPath(); ctx.ellipse(mxp, my, wd * (0.08 + rand() * 0.18), wd * (0.05 + rand() * 0.1), 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function canopy(ctx, w, y0, y1, col, n, u, rand, sizeMul) {
  for (let i = 0; i < n; i++) {
    const x = rand() * w * 1.1 - w * 0.05, y = lerp(y0, y1, Math.pow(rand(), 1.6));
    const r = u * (45 + rand() * 80) * sizeMul;
    // shadowed core
    const pts = [];
    const m = 11;
    for (let j = 0; j < m; j++) { const a = (j / m) * TAU; pts.push([x + Math.cos(a) * r * (0.7 + rand() * 0.35), y + Math.sin(a) * r * 0.55 * (0.7 + rand() * 0.35)]); }
    blob(ctx, pts, 0.9);
    ctx.fillStyle = shade(col, -0.18); ctx.fill();
    // leaf clumps: lighter towards the top (light from above-left)
    const nl = 34;
    for (let k = 0; k < nl; k++) {
      const a = rand() * TAU, d = Math.sqrt(rand());
      const lx = x + Math.cos(a) * r * 0.95 * d, ly = y + Math.sin(a) * r * 0.6 * d;
      const top = clamp(0.5 - (ly - y) / (r * 1.2) - (lx - x) / (r * 4));
      const lr = r * (0.09 + rand() * 0.08);
      ctx.fillStyle = shade(col, -0.2 + top * 0.45 + (rand() - 0.5) * 0.08);
      ctx.beginPath(); ctx.ellipse(lx, ly, lr, lr * 0.62, rand() * TAU, 0, TAU); ctx.fill();
    }
    // a few drooping leaf tips under the mass
    for (let k = 0; k < 7; k++) {
      const lx = x + (rand() - 0.5) * r * 1.6, ly = y + r * 0.45 * (0.6 + rand() * 0.4);
      ctx.fillStyle = shade(col, -0.25);
      ctx.beginPath(); ctx.ellipse(lx, ly, r * 0.05, r * 0.11, (rand() - 0.5) * 0.6, 0, TAU); ctx.fill();
    }
  }
}

function fogBand(ctx, w, y0, y1, col, a) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.35, rgba(col, a * 0.35)); g.addColorStop(0.75, rgba(col, a)); g.addColorStop(1, rgba(col, a * 0.6));
  ctx.fillStyle = g; ctx.fillRect(0, y0, w, y1 - y0);
}

function ground(ctx, w, h, L, rand) {
  const { u, GY } = L;
  skyFill(ctx, w, GY - u * 10, h, [[0, mix(FOG, '#6a7a4a', 0.3)], [0.15, '#5f7038'], [0.5, '#46552a'], [1, '#2c3418']]);
  // leaf litter & moss speckle
  const n = Math.round(2600 * w / 1440 + 400);
  for (let i = 0; i < n; i++) {
    const k = Math.pow(rand(), 0.85);
    const y = GY + (h - GY) * k, x = rand() * w;
    const r = u * (0.8 + k * 4) * (0.5 + rand());
    const c = ['#8a6a2a', '#a8782a', '#6f8a2c', '#3f5220', '#b89a4a'][Math.floor(rand() * 5)];
    ctx.fillStyle = rgba(mix(c, FOG, (1 - k) * 0.55), 0.55);
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, rand() * 3, 0, TAU); ctx.fill();
  }
  // the dirt path winding into the depth
  const P = [];
  for (let i = 0; i <= 24; i++) {
    const k = i / 24;
    const y = lerp(h * 1.02, GY + u * 6, Math.pow(k, 0.7));
    const cx = w * 0.5 + Math.sin(k * 3.2 + 0.6) * w * 0.08 * (1 - k);
    const half = lerp(w * 0.2, u * 6, Math.pow(k, 0.6));
    P.push([cx, y, half]);
  }
  ctx.beginPath();
  P.forEach(([x, y, hw], i) => (i ? ctx.lineTo(x - hw, y) : ctx.moveTo(x - hw, y)));
  for (let i = P.length - 1; i >= 0; i--) ctx.lineTo(P[i][0] + P[i][2], P[i][1]);
  ctx.closePath();
  const pg = ctx.createLinearGradient(0, GY, 0, h);
  pg.addColorStop(0, mix('#9a8a60', FOG, 0.5)); pg.addColorStop(0.4, '#8a7448'); pg.addColorStop(1, '#6a5232');
  ctx.fillStyle = pg; ctx.fill();
  // path edge grass and pebbles
  P.forEach(([x, y, hw], i) => {
    if (i % 2) return;
    const k = i / 24;
    for (const sd of [-1, 1]) grassTuft(ctx, x + sd * hw, y, u * (30 - k * 24), 4, mix('#6a8a30', FOG, k * 0.6), u * (1 - k * 0.7), rand, sd * 0.2);
    ctx.fillStyle = rgba('#c8b890', 0.5);
    ctx.beginPath(); ctx.ellipse(x + (rand() - 0.5) * hw, y, u * (3 - k * 2), u * (1.5 - k), 0, 0, TAU); ctx.fill();
  });
}

function stream(ctx, w, h, L, rand) {
  const { u, GY } = L;
  // from the far right forest, winding towards the bottom-right corner
  const C = [];
  for (let i = 0; i <= 20; i++) {
    const k = i / 20;
    const x = lerp(w * 0.7, w * 1.05, Math.pow(k, 1.1)) + Math.sin(k * 5) * u * 30 * k;
    const y = lerp(GY + u * 20, h * 0.86, Math.pow(k, 0.9));
    const hw = lerp(u * 8, u * 120, Math.pow(k, 1.3));
    C.push([x, y, hw]);
  }
  ctx.beginPath();
  C.forEach(([x, y, hw], i) => (i ? ctx.lineTo(x, y - hw * 0.35) : ctx.moveTo(x, y - hw * 0.35)));
  for (let i = C.length - 1; i >= 0; i--) ctx.lineTo(C[i][0], C[i][1] + hw35(C[i][2]));
  ctx.closePath();
  const g = ctx.createLinearGradient(0, GY, 0, h * 0.9);
  g.addColorStop(0, '#d8ecd8'); g.addColorStop(0.3, '#7ab0a8'); g.addColorStop(1, '#2e5a5a');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = rgba('#2a3a1a', 0.5); ctx.lineWidth = u * 3; ctx.stroke();
  // rocks on the banks
  C.forEach(([x, y, hw], i) => {
    if (i < 3) return;
    for (const sd of [-1, 1]) {
      if (rand() < 0.35) continue;
      const rx = x + (rand() - 0.5) * u * 20, ry = y + sd * hw * 0.35 + u * 2;
      const r = u * (4 + i * 1.2) * (0.6 + rand() * 0.6);
      const rg = ctx.createRadialGradient(rx - r * 0.3, ry - r * 0.4, r * 0.1, rx, ry, r);
      rg.addColorStop(0, '#a8a89a'); rg.addColorStop(1, '#4a4c44');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(rx, ry, r, r * 0.6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba('#6a8a2a', 0.6); ctx.beginPath(); ctx.ellipse(rx - r * 0.2, ry - r * 0.4, r * 0.6, r * 0.22, 0, 0, TAU); ctx.fill();
    }
  });
  return C;
}
const hw35 = (hw) => hw * 0.35;

function cabin(ctx, C, rand) {
  const s = C.s;
  ctx.save(); ctx.translate(C.x, C.y);
  contactShadow(ctx, 0, 4 * s, 170 * s, 18 * s, 0.4);
  const log = '#8a5a32';
  const W = 120 * s, H = 92 * s;
  // log walls
  for (let i = 0; i < 9; i++) {
    const y = -i * (H / 9) - H / 18;
    const g = ctx.createLinearGradient(0, y - H / 18, 0, y + H / 18);
    g.addColorStop(0, shade(log, 0.25)); g.addColorStop(0.5, log); g.addColorStop(1, shade(log, -0.4));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(-W - 8 * s, y - H / 18, W * 2 + 16 * s, H / 9, H / 18); ctx.fill();
    // round log ends
    for (const sd of [-1, 1]) {
      ctx.fillStyle = '#c8a070'; ctx.beginPath(); ctx.arc(sd * (W + 6 * s), y, H / 19, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#7a4a22', 0.7); ctx.lineWidth = s; ctx.beginPath(); ctx.arc(sd * (W + 6 * s), y, H / 40, 0, TAU); ctx.stroke();
    }
  }
  // window with warm interior + shutters
  ctx.fillStyle = '#2a1a10'; ctx.fillRect(28 * s, -70 * s, 56 * s, 42 * s);
  ctx.fillStyle = '#3a4a5a'; ctx.fillRect(32 * s, -66 * s, 48 * s, 34 * s);
  ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(56 * s, -66 * s); ctx.lineTo(56 * s, -32 * s); ctx.moveTo(32 * s, -49 * s); ctx.lineTo(80 * s, -49 * s); ctx.stroke();
  ctx.fillStyle = '#4a6a2a'; ctx.fillRect(14 * s, -72 * s, 13 * s, 46 * s); ctx.fillRect(85 * s, -72 * s, 13 * s, 46 * s);
  // flower box
  ctx.fillStyle = '#6a3a1a'; ctx.fillRect(28 * s, -28 * s, 56 * s, 8 * s);
  for (let i = 0; i < 7; i++) { ctx.fillStyle = ['#ff5a5a', '#ffd23a', '#ff8ad0'][i % 3]; ctx.beginPath(); ctx.arc((32 + i * 8) * s, -31 * s, 3 * s, 0, TAU); ctx.fill(); }
  // X-braced door
  ctx.fillStyle = '#5a3418'; ctx.fillRect(-70 * s, -74 * s, 44 * s, 74 * s);
  ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 5 * s;
  ctx.strokeRect(-68 * s, -72 * s, 40 * s, 70 * s);
  ctx.beginPath(); ctx.moveTo(-66 * s, -70 * s); ctx.lineTo(-30 * s, -4 * s); ctx.moveTo(-30 * s, -70 * s); ctx.lineTo(-66 * s, -4 * s); ctx.stroke();
  ctx.fillStyle = '#d8b040'; ctx.beginPath(); ctx.arc(-34 * s, -38 * s, 2.5 * s, 0, TAU); ctx.fill();
  // porch lantern bracket
  ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(-18 * s, -80 * s); ctx.lineTo(-8 * s, -80 * s); ctx.lineTo(-8 * s, -74 * s); ctx.stroke();
  ctx.fillStyle = '#3a3a3a'; ctx.fillRect(-13 * s, -74 * s, 10 * s, 14 * s);
  ctx.fillStyle = '#ffd890'; ctx.fillRect(-11 * s, -71 * s, 6 * s, 8 * s);
  // chimney
  ctx.fillStyle = '#6a6a62'; ctx.fillRect(60 * s, -190 * s, 30 * s, 90 * s);
  for (let i = 0; i < 10; i++) { ctx.fillStyle = shade('#7a7a70', (rand() - 0.5) * 0.4); ctx.fillRect((60 + (i % 2) * 15) * s, (-190 + Math.floor(i / 2) * 16) * s, 14 * s, 14 * s); }
  // roof
  const rg = ctx.createLinearGradient(0, -170 * s, 0, -92 * s);
  rg.addColorStop(0, '#5a3a2a'); rg.addColorStop(1, '#3a2418');
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.moveTo(-W - 34 * s, -86 * s); ctx.lineTo(0, -172 * s); ctx.lineTo(W + 34 * s, -86 * s); ctx.lineTo(W + 24 * s, -80 * s); ctx.lineTo(-W - 24 * s, -80 * s); ctx.closePath(); ctx.fill();
  // shingles
  ctx.strokeStyle = rgba('#1a0e08', 0.5); ctx.lineWidth = 1.2 * s;
  for (let r = 0; r < 6; r++) { const y = -164 * s + r * 14 * s, half = (W + 34 * s) * ((y + 172 * s) / (86 * s)); ctx.beginPath(); ctx.moveTo(-half, y); ctx.lineTo(half, y); ctx.stroke(); for (let x = -half; x < half; x += 14 * s) { ctx.beginPath(); ctx.moveTo(x + (r % 2) * 7 * s, y); ctx.lineTo(x + (r % 2) * 7 * s, y + 14 * s); ctx.stroke(); } }
  // moss on roof
  for (let i = 0; i < 22; i++) { const k = rand(), x = (rand() - 0.5) * 2 * (W + 20 * s) * k, y = -172 * s + k * 82 * s; ctx.fillStyle = rgba(rand() < 0.5 ? '#6a8a2a' : '#4a6a20', 0.7); ctx.beginPath(); ctx.ellipse(x, y, (6 + rand() * 12) * s, (3 + rand() * 4) * s, 0, 0, TAU); ctx.fill(); }
  // porch steps + woodpile
  ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-78 * s, 0, 60 * s, 6 * s);
  for (let i = 0; i < 9; i++) { const x = (-W - 60 * s) + (i % 3) * 14 * s + (Math.floor(i / 3) % 2) * 7 * s, y = -8 * s - Math.floor(i / 3) * 12 * s; ctx.fillStyle = '#8a5a32'; ctx.beginPath(); ctx.arc(x, y, 7 * s, 0, TAU); ctx.fill(); ctx.fillStyle = '#d8b080'; ctx.beginPath(); ctx.arc(x, y, 5 * s, 0, TAU); ctx.fill(); }
  ctx.restore();
}

const STONES = [[-130, 0.55, -14, -0.12], [-62, 0.95, -6, -0.04], [8, 1.12, 0, 0.02], [78, 0.8, -4, 0.07], [140, 0.5, -12, 0.16]];
function stoneCircle(ctx, S, rand) {
  const s = S.s;
  ctx.save(); ctx.translate(S.x, S.y);
  const stones = STONES;
  stones.forEach(([x, k, dy, lean], i) => {
    const sw = 26 * s * (0.8 + k * 0.4), sh = 110 * s * k;
    contactShadow(ctx, x * s, dy * s, sw * 1.6, sw * 0.4, 0.35);
    const g = ctx.createLinearGradient(x * s - sw, 0, x * s + sw, 0);
    g.addColorStop(0, '#9a9a8c'); g.addColorStop(0.45, '#77796e'); g.addColorStop(1, '#3e4038');
    ctx.fillStyle = g;
    const r2 = rng(i * 17 + 3);
    ctx.save(); ctx.translate(x * s, dy * s); ctx.rotate(lean);
    ctx.beginPath();
    ctx.moveTo(-sw * 1.05, 0);
    ctx.lineTo(-sw * (0.95 + r2() * 0.1), -sh * 0.4);
    ctx.lineTo(-sw * (0.8 + r2() * 0.15), -sh * (0.85 + r2() * 0.1));
    ctx.lineTo(-sw * 0.2, -sh * (1 + r2() * 0.06));
    ctx.lineTo(sw * (0.5 + r2() * 0.2), -sh * (0.88 + r2() * 0.1));
    ctx.lineTo(sw * (0.9 + r2() * 0.1), -sh * 0.5);
    ctx.lineTo(sw * 1.05, 0);
    ctx.closePath(); ctx.fill();
    // chipped facets
    ctx.fillStyle = rgba('#ffffff', 0.08); ctx.beginPath(); ctx.moveTo(-sw * 0.8, -sh * 0.85); ctx.lineTo(-sw * 0.2, -sh); ctx.lineTo(-sw * 0.4, -sh * 0.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba('#000000', 0.15); ctx.beginPath(); ctx.moveTo(sw * 0.5, -sh * 0.88); ctx.lineTo(sw * 0.95, -sh * 0.5); ctx.lineTo(sw, 0); ctx.lineTo(sw * 0.4, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
    // lichen + moss
    for (let j = 0; j < 6; j++) { ctx.fillStyle = rgba(j % 2 ? '#9aaa4a' : '#d8d0a0', 0.45); ctx.beginPath(); ctx.ellipse(x * s + (rand() - 0.5) * sw, dy * s - rand() * sh, sw * 0.18, sw * 0.1, 0, 0, TAU); ctx.fill(); }
    // carved # grid rune with X/O
    const cy = dy * s - sh * 0.55, gs = sw * 0.32;
    ctx.strokeStyle = rgba('#3a3c36', 0.8); ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath(); ctx.moveTo(x * s - gs / 3, cy - gs); ctx.lineTo(x * s - gs / 3, cy + gs); ctx.moveTo(x * s + gs / 3, cy - gs); ctx.lineTo(x * s + gs / 3, cy + gs); ctx.moveTo(x * s - gs, cy - gs / 3); ctx.lineTo(x * s + gs, cy - gs / 3); ctx.moveTo(x * s - gs, cy + gs / 3); ctx.lineTo(x * s + gs, cy + gs / 3); ctx.stroke();
    if (i % 2) { pathX(ctx, x * s, cy - sh * 0.25, gs * 0.35); ctx.stroke(); } else { pathO(ctx, x * s, cy - sh * 0.25, gs * 0.35); ctx.stroke(); }
  });
  ctx.restore();
}

function mushroom(ctx, x, y, s, kind, rand) {
  const capC = kind === 0 ? '#d8282a' : kind === 1 ? '#a8703a' : '#e8e0c8';
  const tilt = (rand() - 0.5) * 0.4;
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  contactShadow(ctx, 0, 0, 14 * s, 4 * s, 0.4);
  const sg = ctx.createLinearGradient(-5 * s, 0, 5 * s, 0); sg.addColorStop(0, '#fff8ea'); sg.addColorStop(1, '#c8b898');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(-4 * s, 0); ctx.quadraticCurveTo(-5 * s, -12 * s, -3 * s, -20 * s); ctx.lineTo(3 * s, -20 * s); ctx.quadraticCurveTo(5 * s, -12 * s, 4 * s, 0); ctx.fill();
  if (kind === 0) { ctx.fillStyle = '#f4ecd8'; ctx.beginPath(); ctx.ellipse(0, -13 * s, 5.5 * s, 2 * s, 0, 0, TAU); ctx.fill(); }
  const cg = ctx.createRadialGradient(-4 * s, -26 * s, 1, 0, -20 * s, 16 * s);
  cg.addColorStop(0, shade(capC, 0.35)); cg.addColorStop(1, shade(capC, -0.3));
  ctx.fillStyle = cg;
  ctx.beginPath(); ctx.moveTo(-14 * s, -18 * s); ctx.bezierCurveTo(-13 * s, -34 * s, 13 * s, -34 * s, 14 * s, -18 * s); ctx.quadraticCurveTo(0, -15 * s, -14 * s, -18 * s); ctx.fill();
  if (kind === 0) { // white spots, one ring is an O
    ctx.fillStyle = '#fff6ea';
    [[-7, -24, 2], [2, -28, 2.4], [8, -22, 1.8], [-1, -21, 1.4], [-10, -20, 1.2]].forEach(([a, b, r]) => { ctx.beginPath(); ctx.arc(a * s, b * s, r * s, 0, TAU); ctx.fill(); });
  }
  ctx.restore();
}

function mossyLog(ctx, Lg, rand) {
  const { x0, x1, y, r } = Lg;
  contactShadow(ctx, (x0 + x1) / 2, y + r * 0.9, (x1 - x0) * 0.6, r * 0.5, 0.5);
  const g = ctx.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, '#9a7a52'); g.addColorStop(0.45, '#6a4a2c'); g.addColorStop(1, '#2e1e10');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x0, y - r); ctx.lineTo(x1, y - r * 0.9); ctx.quadraticCurveTo(x1 + r * 0.4, y, x1, y + r * 0.9); ctx.lineTo(x0, y + r); ctx.closePath(); ctx.fill();
  // bark lines
  ctx.strokeStyle = rgba('#2a1a0a', 0.45); ctx.lineWidth = Math.max(1, r * 0.04);
  for (let i = 0; i < 10; i++) { const yy = y - r * 0.8 + i * r * 0.18; ctx.beginPath(); ctx.moveTo(x0 + r * 0.3, yy); ctx.bezierCurveTo(lerp(x0, x1, 0.3), yy + (rand() - 0.5) * r * 0.2, lerp(x0, x1, 0.7), yy + (rand() - 0.5) * r * 0.2, x1 - r * 0.1, yy); ctx.stroke(); }
  // cut end with rings
  ctx.fillStyle = '#c8a072'; ctx.beginPath(); ctx.ellipse(x0, y, r * 0.42, r, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba('#7a5230', 0.7);
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.ellipse(x0, y, r * 0.42 * i / 5, r * i / 5, 0, 0, TAU); ctx.stroke(); }
  // moss blanket on top
  for (let i = 0; i < 40; i++) {
    const k = rand(), mx = lerp(x0 + r * 0.2, x1 - r * 0.2, k), my = y - r * (0.85 + rand() * 0.2);
    ctx.fillStyle = rgba(['#6a9a2a', '#8ab83a', '#4a7a22'][i % 3], 0.8);
    ctx.beginPath(); ctx.ellipse(mx, my, r * (0.2 + rand() * 0.3), r * (0.1 + rand() * 0.12), 0, 0, TAU); ctx.fill();
  }
  // carved initials: X ♥ O
  ctx.strokeStyle = rgba('#2a1608', 0.7); ctx.lineWidth = Math.max(1, r * 0.06); ctx.lineCap = 'round';
  const cx = lerp(x0, x1, 0.55), cy = y + r * 0.1;
  pathX(ctx, cx - r * 0.7, cy, r * 0.18); ctx.stroke();
  pathO(ctx, cx + r * 0.7, cy, r * 0.2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.22); ctx.bezierCurveTo(cx - r * 0.35, cy - r * 0.05, cx - r * 0.15, cy - r * 0.35, cx, cy - r * 0.12); ctx.bezierCurveTo(cx + r * 0.15, cy - r * 0.35, cx + r * 0.35, cy - r * 0.05, cx, cy + r * 0.22); ctx.stroke();
}

// ------------------------------------------------------------------ module helpers

const MUSH = (L, h, w, seed) => memo(`woodsMush|${w}|${h}|${seed}`, () => {
  const r = rng(seed * 31 + 5);
  const out = [];
  for (let i = 0; i < 7; i++) out.push({ x: lerp(L.log.x0 + L.pu * 30, L.log.x1 - L.pu * 20, r()), y: L.log.y + L.log.r * (0.6 + r() * 0.35), s: L.pu * (0.9 + r() * 0.8), k: i % 3 === 2 ? 1 : 0 });
  for (let i = 0; i < 6; i++) out.push({ x: w - L.pu * (60 + r() * 260), y: h * (0.9 + r() * 0.08), s: L.pu * (0.9 + r() * 0.9), k: i % 2 ? 2 : 0 });
  return out;
});

function emissive(ctx, w, h, L, mood, rand, seed) {
  const { u } = L;
  if (mood === 'day') {
    for (let i = 0; i < 6; i++) lightPool(ctx, lerp(w * 0.25, w * 0.75, rand()), lerp(h * 0.68, h * 0.95, rand()), u * (90 + rand() * 120), u * (18 + rand() * 20), '#fff0b0', 0.22);
  }
  if (mood === 'night') {
    // a cold moonbeam onto the stone circle
    const S = L.stones;
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    for (let j = 0; j < 4; j++) {
      const sp = 1 - j * 0.22;
      const g = ctx.createLinearGradient(S.x, 0, S.x, S.y);
      g.addColorStop(0, rgba('#9ab8ff', 0.0)); g.addColorStop(0.3, rgba('#9ab8ff', 0.05)); g.addColorStop(1, rgba('#b8d0ff', 0.09));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(S.x - u * 50 * sp, 0); ctx.lineTo(S.x + u * 10 * sp, 0); ctx.lineTo(S.x + S.s * 200 * sp, S.y); ctx.lineTo(S.x - S.s * 200 * sp, S.y); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    lightPool(ctx, S.x, S.y, S.s * 260, S.s * 50, '#b8d0ff', 0.3);
  }
  const C = L.cabin, s = C.s;
  if (mood !== 'day') {
    // warm cabin window + lantern
    const wx = C.x + 56 * s, wy = C.y - 49 * s;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#ffb44a', 0.85); ctx.fillRect(C.x + 32 * s, C.y - 66 * s, 48 * s, 34 * s);
    ctx.restore();
    bloom(ctx, wx, wy, 90 * s, '#ffb050', 0.55);
    bloom(ctx, C.x - 8 * s, C.y - 67 * s, 60 * s, '#ffd080', 0.7, 0.8);
    lightPool(ctx, C.x + 40 * s, C.y + 30 * s, 160 * s, 30 * s, '#ffa040', 0.3);
  }
  if (mood === 'night' || mood === 'cosmic' || mood === 'boss') {
    // runes in the standing stones
    const S = L.stones, ss = S.s;
    const rc = mood === 'boss' ? '#ff3a5a' : mood === 'cosmic' ? '#ff6ae0' : '#5affd8';
    STONES.forEach(([x, k, dy], i) => {
      const sw = 26 * ss * (0.8 + k * 0.4), sh = 110 * ss * k;
      const cx = S.x + x * ss, cy = S.y + dy * ss - sh * 0.55, gs = sw * 0.32;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(rc, 0.9); ctx.lineWidth = Math.max(1, 2 * ss); ctx.shadowColor = rc; ctx.shadowBlur = 8 * ss;
      ctx.beginPath(); ctx.moveTo(cx - gs / 3, cy - gs); ctx.lineTo(cx - gs / 3, cy + gs); ctx.moveTo(cx + gs / 3, cy - gs); ctx.lineTo(cx + gs / 3, cy + gs); ctx.moveTo(cx - gs, cy - gs / 3); ctx.lineTo(cx + gs, cy - gs / 3); ctx.moveTo(cx - gs, cy + gs / 3); ctx.lineTo(cx + gs, cy + gs / 3); ctx.stroke();
      if (i % 2) { pathX(ctx, cx, cy - sh * 0.25, gs * 0.35); ctx.stroke(); } else { pathO(ctx, cx, cy - sh * 0.25, gs * 0.35); ctx.stroke(); }
      ctx.restore();
      glowAt(ctx, cx, cy, sw * 2.2, rc, 0.35);
    });
    lightPool(ctx, S.x, S.y, 220 * ss, 40 * ss, rc, 0.25);
  }
}

// ------------------------------------------------------------------ animated pieces

function squirrel(ctx, x, y, s, t, dir, hop, col) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * s, s);
  const flick = Math.sin(t * 3) * 0.12 + (hop > 0 ? 0.25 : 0);
  // tail
  ctx.save(); ctx.translate(-14, -10); ctx.rotate(-0.2 + flick);
  const tg = ctx.createLinearGradient(-20, -50, 10, 0); tg.addColorStop(0, shade(col, 0.25)); tg.addColorStop(1, shade(col, -0.2));
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-30, 0, -34, -40, -14, -54); ctx.bezierCurveTo(4, -64, 18, -50, 8, -38); ctx.bezierCurveTo(-4, -44, -14, -34, -6, -20); ctx.quadraticCurveTo(0, -10, 8, -4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(shade(col, 0.5), 0.5); ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-18 + i * 2, -10 - i * 7); ctx.lineTo(-26 + i * 3, -16 - i * 7); ctx.stroke(); }
  ctx.restore();
  // body
  const bg = ctx.createRadialGradient(-2, -16, 2, 0, -12, 18); bg.addColorStop(0, shade(col, 0.2)); bg.addColorStop(1, shade(col, -0.25));
  ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, -12, 13, 11, -0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f4e4c8'; ctx.beginPath(); ctx.ellipse(6, -10, 6, 8, -0.3, 0, TAU); ctx.fill();
  // legs
  ctx.fillStyle = shade(col, -0.2);
  ctx.beginPath(); ctx.ellipse(-4, -2 - hop * 2, 8, 4, 0, 0, TAU); ctx.fill();
  // head
  const nod = hop > 0 ? 0 : Math.max(0, Math.sin(t * 5)) * 2;
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(12, -26 + nod, 9, 8, 0.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(8, -32 + nod); ctx.lineTo(7, -42 + nod); ctx.lineTo(13, -33 + nod); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(15, -28 + nod, 1.8, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(15.6, -28.6 + nod, 0.6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a2010'; ctx.beginPath(); ctx.arc(21, -25 + nod, 1.4, 0, TAU); ctx.fill();
  // acorn in paws while nibbling
  if (hop === 0) { ctx.fillStyle = '#8a5a2a'; ctx.beginPath(); ctx.arc(18, -16, 3, 0, TAU); ctx.fill(); ctx.fillStyle = '#5a3a1a'; ctx.fillRect(15, -20, 6, 2.5); }
  ctx.restore();
}

function rays(ctx, w, h, t, u, col, alpha) {
  // shimmering shafts: a few polygons whose alpha breathes
  const x0 = w * 0.18, y0 = -h * 0.15;
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 5; i++) {
    const a = 1.05 + (i - 2) * 0.13;
    const len = Math.max(w, h) * 1.1;
    const ex = x0 + Math.cos(a) * len, ey = y0 + Math.sin(a) * len;
    const wd = len * (0.03 + (i % 2) * 0.02);
    const al = alpha * (0.5 + 0.5 * Math.sin(t * 0.6 + i * 1.9)) * (0.6 + 0.4 * Math.sin(t * 0.23 + i));
    const g = ctx.createLinearGradient(x0, y0, ex, ey);
    g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.25, rgba(col, al)); g.addColorStop(0.8, rgba(col, al * 0.3)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    const nx = -Math.sin(a), ny = Math.cos(a);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex + nx * wd, ey + ny * wd); ctx.lineTo(ex - nx * wd, ey - ny * wd); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ module

export default {
  id: 'woods',
  name: { en: 'Deep Woods', sv: 'Djupa skogen' },
  palette: { bg: '#1c2a14', accent: '#c8e06a', ink: '#ffffff' },
  musicStyle: 'folk',

  drawBack(ctx, w, h, o = {}) {
    const mood = o.mood || 'day';
    const seed = o.seed || 1;
    const L = layout(w, h);
    const { u, GY } = L;
    const rand = rng(seed * 733 + 3);
    // sky glimpses
    skyFill(ctx, w, 0, h, SKY[mood]);
    if (mood === 'night') { stars(ctx, rand, 0, 0, w, h * 0.4, 160, u); glowAt(ctx, L.moon.x, L.moon.y, u * 300, '#9ab8ff', 0.5); glowAt(ctx, L.moon.x, L.moon.y, u * 40, '#ffffff', 1, 1); }
    if (mood === 'cosmic') { nebula(ctx, rand, 0, 0, w, h * 0.7, u, { n: 14, alpha: 0.55 }); stars(ctx, rand, 0, 0, w, h * 0.55, 260, u); }
    if (mood === 'boss') { glowAt(ctx, w * 0.5, h * 0.45, u * 700, '#ff2a3a', 0.4); }
    if (mood === 'storm') { for (let i = 0; i < 10; i++) softCloud(ctx, rand, rand() * w, rand() * h * 0.3, u * 160, '#7a8a90', '#2a3236', { n: 4 }); }

    gradedLayer(ctx, w, h, GRADE[mood], (c) => {
      // far misty forest wall
      const LAY = [
        { n: Math.ceil(w / (u * 34)), wd: [5, 10], base: GY + u * 4, haze: 0.78, col: '#4a5a3a', can: 0.75 },
        { n: Math.ceil(w / (u * 60)), wd: [9, 16], base: GY + u * 14, haze: 0.6, col: '#3e4a2a', can: 0.85 },
        { n: Math.ceil(w / (u * 110)), wd: [14, 26], base: GY + u * 34, haze: 0.4, col: '#3a3320', can: 1.0 },
        { n: Math.ceil(w / (u * 190)), wd: [24, 40], base: h * 0.7, haze: 0.2, col: '#3a2c1c', can: 1.15 },
      ];
      LAY.forEach((ly, li) => {
        const col = mix(ly.col, FOG, ly.haze);
        // canopy masses above this layer
        canopy(c, w, -u * 40, h * (0.12 + li * 0.05), mix('#3a5a22', FOG, ly.haze * 0.9), Math.ceil(w / (u * 90)), u, rand, ly.can);
        for (let i = 0; i < ly.n; i++) {
          let x = (i + 0.2 + rand() * 0.6) / ly.n * w;
          if (li === 3 && x > w * 0.3 && x < w * 0.7) continue; // keep the centre calm
          if (li >= 2 && (Math.abs(x - L.cabin.x) < L.cabin.s * 190 || Math.abs(x - L.stones.x) < L.stones.s * 200)) continue;
          const wd = u * lerp(ly.wd[0], ly.wd[1], rand());
          trunk(c, x, ly.base + rand() * u * 10, -u * 20, wd, shade(col, (rand() - 0.5) * 0.12), rand, li >= 2);
        }
        if (li === 1) godRays(c, w * 0.18, -h * 0.15, 1.05, 0.55, 9, Math.max(w, h) * 1.1, '#fff4c8', mood === 'day' ? 0.16 : 0.06, rand);
        if (li === 0) ground(c, w, h, L, rand);
        if (li === 1) { cabin(c, L.cabin, rand); stoneCircle(c, L.stones, rand); }
        if (li === 2) stream(c, w, h, L, rand);
        fogBand(c, w, GY - h * 0.5, GY + u * 50 + li * u * 30, FOG, 0.35 - li * 0.07);
      });
      godRays(c, w * 0.18, -h * 0.15, 1.05, 0.45, 6, Math.max(w, h) * 1.2, '#fff8d8', mood === 'day' ? 0.12 : 0.04, rand);
      // big foreground trunks framing the sides
      trunk(c, -u * 10, h * 1.02, -u * 30, u * 95, '#3a2a1a', rand, true);
      trunk(c, w + u * 30, h * 1.02, -u * 30, u * 110, '#35261a', rand, true);
      // foreground canopy
      canopy(c, w, -u * 70, h * 0.08, '#2a4418', Math.ceil(w / (u * 140)), u, rand, 1.4);
      // ferns at the bottom corners and along the path
      const fr = rng(seed * 91);
      for (let i = 0; i < 14; i++) {
        const left = i % 2 === 0;
        const bx = left ? fr() * w * 0.22 : w - fr() * w * 0.22;
        const by = h * (0.9 + fr() * 0.12);
        for (let j = 0; j < 6; j++) {
          const a = -Math.PI / 2 + (j - 2.5) * 0.45 + (fr() - 0.5) * 0.3;
          fern(c, bx, by, u * (90 + fr() * 70), a, j % 2 ? '#4a7a2a' : '#5a8a30', u, fr, Math.cos(a) > 0 ? 0.5 : -0.5);
        }
      }
      mossyLog(c, L.log, rand);
      MUSH(L, h, w, seed).forEach((m) => mushroom(c, m.x, m.y, m.s, m.k, rand));
      vignette(c, w, h, 0.45, '#0a1006', 0.5);
    });
    emissive(ctx, w, h, L, mood, rand, seed);
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    const seed = o.seed || 1;
    const L = layout(w, h);
    const { u, GY } = L;
    // shimmering light shafts
    const rc = mood === 'day' ? '#fff2c0' : mood === 'night' ? '#9ab8ff' : mood === 'cosmic' ? '#d8a8ff' : mood === 'boss' ? '#ff5a4a' : '#a8b8c0';
    rays(ctx, w, h, t, u, rc, mood === 'day' ? 0.16 : mood === 'storm' ? 0.04 : 0.1);
    // stream ripples
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(mc('#eaffff', mood, 0.8), 0.45);
    for (let i = 0; i < 9; i++) {
      const k = ((t * 0.08 + i / 9) % 1);
      const kk = Math.pow(k, 1.1);
      const x = lerp(w * 0.7, w * 1.05, kk) + Math.sin(k * 5) * u * 30 * k;
      const y = lerp(GY + u * 20, h * 0.86, Math.pow(k, 0.9));
      const hw = lerp(u * 8, u * 120, Math.pow(k, 1.3));
      ctx.globalAlpha = Math.sin(k * Math.PI);
      ctx.lineWidth = u * (0.8 + k * 2.5);
      ctx.beginPath(); ctx.moveTo(x - hw * 0.3, y - hw * 0.08); ctx.quadraticCurveTo(x, y - hw * 0.14, x + hw * 0.3, y - hw * 0.05); ctx.stroke();
    }
    ctx.restore();
    // chimney smoke
    const C = L.cabin, s = C.s;
    for (let i = 0; i < 6; i++) {
      const k = ((t * 0.12 + i / 6) % 1);
      const x = C.x + 75 * s + k * 60 * s + Math.sin(t + i) * 8 * s, y = C.y - 195 * s - k * 160 * s;
      const r = (14 + k * 50) * s;
      glowAt(ctx, x, y, r, mc('#d8d8d0', mood, 0.3), (1 - k) * 0.5);
    }
    // glowing mushrooms pulse
    if (mood === 'night' || mood === 'cosmic' || mood === 'boss') {
      const gc = mood === 'boss' ? '#ff4a6a' : mood === 'cosmic' ? '#e07aff' : '#4affd0';
      MUSH(L, h, w, seed).forEach((m, i) => bloom(ctx, m.x, m.y - 24 * m.s, 34 * m.s, gc, 0.45 + 0.3 * Math.sin(t * 1.5 + i)));
    }
    // squirrel on the log
    {
      const cyc = t % 14;
      const A = lerp(L.log.x0, L.log.x1, 0.3), B = lerp(L.log.x0, L.log.x1, 0.8);
      let x, hop = 0, dir;
      if (cyc < 5) { x = A; dir = 1; } else if (cyc < 7) { const k = (cyc - 5) / 2; x = lerp(A, B, k); hop = Math.abs(Math.sin(k * Math.PI * 4)); dir = 1; } else if (cyc < 12) { x = B; dir = -1; } else { const k = (cyc - 12) / 2; x = lerp(B, A, k); hop = Math.abs(Math.sin(k * Math.PI * 4)); dir = -1; }
      squirrel(ctx, x, L.log.y - L.log.r * 0.95 - hop * L.pu * 22, L.pu * 1.5, t, dir, hop, mc('#b8642a', mood, 0.9));
    }
    // drifting ground mist
    const mcol = mood === 'boss' ? '#a02040' : mood === 'cosmic' ? '#a080e0' : mood === 'night' ? '#8aa0d0' : mood === 'storm' ? '#9aa4a8' : '#ffffff';
    mist(ctx, w, h, t, u, { n: 9, y0: GY - u * 10, y1: h * 0.8, color: mcol, alpha: mood === 'day' ? 0.35 : 0.3, speed: 0.008, seed: seed + 3 });
    // fireflies / leaves
    if (mood === 'night' || mood === 'cosmic') {
      fireflies(ctx, t, u, [0, w, h * 0.35, h * 0.95], { n: mood === 'night' ? 46 : 24, color: mood === 'night' ? '#d8ff6a' : '#ff9af0', size: 16, seed: seed + 5 });
    }
    if (mood === 'day' || mood === 'storm') {
      fallingLeaves(ctx, w, h, t, u, { n: mood === 'storm' ? 26 : 14, wind: mood === 'storm' ? 1 : 0.1, mood, seed: seed + 7 });
    }
    moodAnim(ctx, w, h, t, u, mood, { sky: [0, h * 0.2], bolts: false, seed: 6 });
  },

  drawFront(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    const u = unit(w, h);
    moodFront(ctx, w, h, t, u, mood, { floor: [h * 0.8, h], seed: 6, angle: 0.18, rainN: 200 });
  },
};
