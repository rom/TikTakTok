// Elegant cocktail lounge / sky bar high above the city: floor-to-ceiling
// windows with a skyline, backlit bottle shelves and a bar, a crystal
// chandelier, a grand piano, a velvet chesterfield and a polished marble
// floor with a brass tic-tac-toe inlay.
// Boss combination: cosmic (XOXO megaboss) -> the sky outside tears open into
// a galaxy with a ringed planet and X/O constellations; violet interior light.
import {
  unit, dprOf, memo, makeCanvas, glowAt, bloom, gradedLayer, mc, vignette, lightPool, godRays,
  skyFill, stars, nebula, planet, moon, softCloud, cloud, moodAnim, moodFront, twinkles, lightning,
  drawBolt, glyphSprite, pathX, pathO, rng, clamp, lerp, mix, shade, rgba, TAU,
} from './_kitB.js';
import { contactShadow, roundRect, curve } from '../kit.js';

const SKY = {
  day: [[0, '#3a7ac8'], [0.55, '#9ac8ec'], [1, '#f4dcc0']],
  night: [[0, '#02040e'], [0.5, '#0a1434'], [1, '#2a2a5a']],
  storm: [[0, '#101418'], [0.5, '#262e36'], [1, '#46505a']],
  boss: [[0, '#0e0208'], [0.5, '#4a0820'], [1, '#c02a3a']],
  cosmic: [[0, '#04010f'], [0.45, '#1a0840'], [1, '#5a1a6a']],
};
// interior grade (multiply) per mood – night interiors are warm, not blue
const IGRADE = {
  day: null,
  night: [[0, '#6a5a6a'], [1, '#4a3a44']],
  storm: [[0, '#5a6070'], [1, '#40444e']],
  boss: [[0, '#7a2a40'], [1, '#4a1424']],
  cosmic: [[0, '#6a4a9a'], [1, '#3e2a66']],
};
const LIT = { day: 0.0, night: 1, storm: 0.7, boss: 0.8, cosmic: 0.9 };

function layout(w, h) {
  const u = unit(w, h);
  const pu = u * Math.min(1, w / u / 1300);
  const CEIL = h * 0.1, WB = h * 0.64;
  const wallR = Math.max(pu * 280, w * 0.14);
  return {
    u, pu, CEIL, WB, HZ: lerp(CEIL, WB, 0.5),
    wallR, // left wall (back bar) right edge
    paneW: Math.max(u * 170, (w - wallR) / Math.max(3, Math.round((w - wallR) / (u * 230)))),
    chand: { x: w / 2, y: h * 0.125, s: u * (h > w ? 0.7 : 1) },
    bar: { x1: Math.max(pu * 520, w * 0.24), top: h * 0.7, bot: h * 0.87 },
    piano: { x: w - Math.max(pu * 330, w * 0.16), y: h * 0.84, s: pu },
    sofa: { x: w - Math.max(pu * 560, w * 0.3), y: h * 0.72, s: pu * 0.8 },
  };
}

// ------------------------------------------------------------------ outside view

function buildings(ctx, w, L, mood, rand, layer) {
  const { u, HZ, WB } = L;
  const lit = LIT[mood];
  const cfg = [
    { base: HZ + u * 10, hmin: 20, hmax: 110, wmin: 20, wmax: 60, col: '#8aa0c0', haze: 0.65, win: 0.5 },
    { base: lerp(HZ, WB, 0.45), hmin: 60, hmax: 240, wmin: 40, wmax: 90, col: '#6a7a98', haze: 0.4, win: 0.8 },
    { base: WB + u * 10, hmin: 90, hmax: 420, wmin: 60, wmax: 140, col: '#5a6a84', haze: 0.28, win: 1.2 },
  ][layer];
  const hazeCol = { day: '#c8dcf0', night: '#1a2450', storm: '#4a5662', boss: '#6a1830', cosmic: '#3a1a6a' }[mood];
  const dayCol = { day: cfg.col, night: '#141a30', storm: '#2a323c', boss: '#200810', cosmic: '#140a2a' }[mood];
  const base = mix(dayCol, hazeCol, cfg.haze);
  const tops = [];
  let x = -u * 20;
  while (x < w + u * 20) {
    const bw = u * lerp(cfg.wmin, cfg.wmax, rand());
    let bh = u * lerp(cfg.hmin, cfg.hmax, Math.pow(rand(), 1.6));
    // tall towers near the sides, shorter in the middle (calm centre)
    const c = 1 - Math.abs((x + bw / 2) / w - 0.5) * 2;
    if (layer === 2) bh *= 1 - c * 0.55;
    if (mood === 'cosmic') bh *= 0.6;
    const top = cfg.base - bh;
    const g = ctx.createLinearGradient(x, 0, x + bw, 0);
    g.addColorStop(0, shade(base, mood === 'day' ? 0.12 : 0.06)); g.addColorStop(0.6, base); g.addColorStop(1, shade(base, -0.25));
    ctx.fillStyle = g;
    ctx.fillRect(x, top, bw, cfg.base - top + u * 400);
    // roof shapes
    const kind = rand();
    ctx.fillStyle = shade(base, -0.1);
    if (kind < 0.18) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + bw / 2, top - bw * 0.6); ctx.lineTo(x + bw, top); ctx.fill(); }
    else if (kind < 0.35) { ctx.fillRect(x + bw * 0.15, top - u * 14, bw * 0.7, u * 14); ctx.fillRect(x + bw * 0.3, top - u * 26, bw * 0.4, u * 12); }
    else if (kind < 0.5) { ctx.fillRect(x + bw / 2 - u, top - u * 40, u * 2, u * 40); tops.push([x + bw / 2, top - u * 40]); }
    else if (kind < 0.6) { ctx.beginPath(); ctx.arc(x + bw / 2, top, bw / 2, Math.PI, 0); ctx.fill(); }
    if (layer === 2 && bh > u * 250) tops.push([x + bw / 2, top - (kind < 0.18 ? bw * 0.6 : 0)]);
    // window grid
    const cols = Math.max(2, Math.floor(bw / (u * (7 + layer * 3)))), rows = Math.floor((cfg.base - top) / (u * (8 + layer * 4)));
    const cw = bw / cols, rh = u * (8 + layer * 4);
    const isOffice = rand() < 0.5;
    for (let r = 1; r < rows; r++) {
      for (let cI = 0; cI < cols; cI++) {
        const wx = x + cI * cw + cw * 0.22, wy = top + r * rh;
        const on = rand() < (isOffice ? 0.55 : 0.35);
        if (mood === 'day') {
          ctx.fillStyle = rgba(rand() < 0.5 ? '#e8f4ff' : '#3a4a6a', 0.25 + layer * 0.1);
        } else {
          if (!on) { ctx.fillStyle = rgba('#000000', 0.15); }
          else ctx.fillStyle = rgba(mood === 'cosmic' ? (rand() < 0.5 ? '#ff8ae0' : '#9ae0ff') : mood === 'boss' ? '#ff8a5a' : (rand() < 0.7 ? '#ffd890' : '#dff0ff'), (0.5 + rand() * 0.5) * cfg.win * Math.max(0.4, lit));
        }
        ctx.fillRect(wx, wy, cw * 0.56, rh * 0.5);
      }
    }
    x += bw + u * rand() * 6;
  }
  return tops;
}

function outside(ctx, w, h, L, mood, rand) {
  const { u, CEIL, HZ, WB } = L;
  // sky down to the window bottom
  skyFill(ctx, w, 0, WB + u * 4, SKY[mood].map(([o, c]) => [o * 0.85, c]).concat([[1, SKY[mood][SKY[mood].length - 1][1]]]));
  if (mood === 'day') {
    glowAt(ctx, w * 0.78, HZ - u * 40, u * 500, '#fff0c8', 0.6);
    for (let i = 0; i < 7; i++) cloud(ctx, rand, rand() * w, lerp(CEIL + u * 40, HZ - u * 40, rand()), u * (30 + rand() * 50), '#ffffff', '#f0f4fa', '#c0cce0');
  } else if (mood === 'night') {
    stars(ctx, rand, 0, 0, w, HZ, 220, u);
    moon(ctx, w * 0.82, CEIL + (HZ - CEIL) * 0.35, u * 26, '#f4f0dc', '#b8ccff', 0.5);
  } else if (mood === 'storm') {
    for (let i = 0; i < 16; i++) softCloud(ctx, rand, rand() * w, lerp(0, HZ, rand()), u * (110 + rand() * 90), '#6a7684', '#1c2228', { n: 5 });
  } else if (mood === 'boss') {
    glowAt(ctx, w * 0.5, HZ, u * 800, '#ff3a3a', 0.5);
    for (let i = 0; i < 10; i++) softCloud(ctx, rand, rand() * w, lerp(0, HZ, rand()), u * (110 + rand() * 90), '#ff5a4a', '#2a0612', { n: 5 });
  } else if (mood === 'cosmic') {
    nebula(ctx, rand, 0, 0, w, WB, u, { n: 22, alpha: 0.7 });
    stars(ctx, rand, 0, 0, w, WB, 520, u);
    galaxy(ctx, w * 0.86, CEIL + (HZ - CEIL) * 0.3, u * 260, rand);
    galaxy(ctx, w * 0.35, CEIL + (HZ - CEIL) * 0.2, u * 160, rand);
    planet(ctx, w * 0.84, HZ - u * 20, u * 85, '#ff5ab0', '#9af0ff', -0.3);
    planet(ctx, w * 0.17, CEIL + (HZ - CEIL) * 0.35, u * 30, '#5ad0ff', '#ffd0f0', 0.4);
    constellations(ctx, w, L, rand);
  }
  // horizon glow
  const hg = ctx.createLinearGradient(0, HZ - u * 60, 0, HZ + u * 30);
  const hc = { day: '#fff4e0', night: '#5a5aa0', storm: '#8a98a8', boss: '#ff6a3a', cosmic: '#ff6ad0' }[mood];
  hg.addColorStop(0, rgba(hc, 0)); hg.addColorStop(0.7, rgba(hc, 0.4)); hg.addColorStop(1, rgba(hc, 0.1));
  ctx.fillStyle = hg; ctx.fillRect(0, HZ - u * 60, w, u * 90);
  const tops = [];
  for (let layer = 0; layer < 3; layer++) {
    tops.push(...buildings(ctx, w, L, mood, rand, layer));
    if (layer < 2) {
      const fg = ctx.createLinearGradient(0, HZ - u * 80, 0, WB);
      const fc = { day: '#c8dcf0', night: '#1a2450', storm: '#4a5662', boss: '#6a1830', cosmic: '#3a1a6a' }[mood];
      fg.addColorStop(0, rgba(fc, 0)); fg.addColorStop(1, rgba(fc, 0.35));
      ctx.fillStyle = fg; ctx.fillRect(0, HZ - u * 80, w, WB - HZ + u * 80);
    }
  }
  return tops;
}

function galaxy(ctx, x, y, r, rand) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, 0.42); ctx.rotate(-0.3);
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, 0, 0, r * 0.55, '#ffe0f4', 0.75, 1);
  for (let arm = 0; arm < 2; arm++) {
    for (let i = 0; i < 260; i++) {
      const k = rand();
      const a = arm * Math.PI + k * 4.2 + (rand() - 0.5) * 0.5;
      const d = r * (0.08 + k * 0.95);
      glowAt(ctx, Math.cos(a) * d, Math.sin(a) * d, r * (0.04 + (1 - k) * 0.05), rand() < 0.5 ? '#c08aff' : '#ff9ad8', 0.18);
    }
  }
  ctx.restore();
}

function constellations(ctx, w, L, rand) {
  const { u, CEIL, HZ } = L;
  ctx.save();
  ctx.strokeStyle = rgba('#e8d8ff', 0.45); ctx.lineWidth = Math.max(1, u * 1.2);
  const star = (x, y) => { glowAt(ctx, x, y, u * 10, '#ffffff', 0.9, 1); };
  // an X and an O drawn in stars
  const cx = w * 0.28, cy = CEIL + (HZ - CEIL) * 0.3, r = u * 40;
  const xs = [[-1, -1], [-0.5, -0.5], [0, 0], [0.5, 0.5], [1, 1], [1, -1], [0.5, -0.5], [-0.5, 0.5], [-1, 1]];
  ctx.beginPath(); ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r); ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r); ctx.stroke();
  xs.forEach(([a, b]) => star(cx + a * r, cy + b * r));
  const ox = w * 0.66, oy = CEIL + (HZ - CEIL) * 0.22, orad = u * 36;
  ctx.beginPath(); ctx.arc(ox, oy, orad, 0, TAU); ctx.stroke();
  for (let i = 0; i < 7; i++) { const a = i * TAU / 7; star(ox + Math.cos(a) * orad, oy + Math.sin(a) * orad); }
  ctx.restore();
}

// ------------------------------------------------------------------ interior

function ceiling(ctx, w, L) {
  const { u, CEIL } = L;
  const g = ctx.createLinearGradient(0, 0, 0, CEIL);
  g.addColorStop(0, '#1a1210'); g.addColorStop(1, '#3a2a22');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, CEIL);
  // coffers
  const n = Math.ceil(w / (u * 160));
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * w / n;
    ctx.fillStyle = rgba('#000000', 0.25); ctx.fillRect(x - w / n * 0.4, CEIL * 0.15, w / n * 0.8, CEIL * 0.55);
    ctx.fillStyle = rgba('#8a6a4a', 0.25); ctx.fillRect(x - w / n * 0.4, CEIL * 0.7, w / n * 0.8, 2);
  }
  // brass trim + cove
  ctx.fillStyle = '#b08a4a'; ctx.fillRect(0, CEIL - u * 6, w, u * 3);
  ctx.fillStyle = '#2a1c14'; ctx.fillRect(0, CEIL - u * 3, w, u * 5);
}

function windowFrames(ctx, w, L) {
  const { u, CEIL, WB, wallR, paneW } = L;
  const col = '#2a2420';
  ctx.fillStyle = col;
  for (let x = wallR; x <= w + 1; x += paneW) {
    ctx.fillRect(x - u * 5, CEIL, u * 10, WB - CEIL);
    ctx.fillStyle = rgba('#d8b880', 0.35); ctx.fillRect(x - u * 5, CEIL, u * 2, WB - CEIL); ctx.fillStyle = col;
  }
  // transom
  const ty = lerp(CEIL, WB, 0.18);
  ctx.fillRect(wallR, ty - u * 3, w - wallR, u * 6);
  // sill / skirting
  const sg = ctx.createLinearGradient(0, WB - u * 14, 0, WB + u * 6);
  sg.addColorStop(0, '#3a2c24'); sg.addColorStop(1, '#14100c');
  ctx.fillStyle = sg; ctx.fillRect(0, WB - u * 14, w, u * 20);
  ctx.fillStyle = '#b08a4a'; ctx.fillRect(0, WB - u * 14, w, u * 2);
  // static glass reflections
  ctx.save();
  ctx.beginPath(); ctx.rect(wallR, CEIL, w - wallR, WB - CEIL - u * 14); ctx.clip();
  ctx.globalCompositeOperation = 'screen';
  for (let x = wallR; x < w; x += paneW) {
    const g = ctx.createLinearGradient(x, CEIL, x + paneW, WB);
    g.addColorStop(0, rgba('#ffffff', 0)); g.addColorStop(0.42, rgba('#ffffff', 0)); g.addColorStop(0.45, rgba('#ffffff', 0.07)); g.addColorStop(0.52, rgba('#ffffff', 0.03)); g.addColorStop(0.56, rgba('#ffffff', 0));
    ctx.fillStyle = g; ctx.fillRect(x, CEIL, paneW, WB - CEIL);
  }
  ctx.restore();
}

function backBar(ctx, w, h, L, rand) {
  const { u, pu, CEIL, WB, wallR } = L;
  // wall panel (walnut with fluting)
  const g = ctx.createLinearGradient(0, 0, wallR, 0);
  g.addColorStop(0, '#2a1a12'); g.addColorStop(1, '#4a2e1e');
  ctx.fillStyle = g; ctx.fillRect(0, CEIL, wallR, WB - CEIL);
  ctx.strokeStyle = rgba('#000000', 0.25); ctx.lineWidth = u;
  for (let x = u * 8; x < wallR; x += u * 10) { ctx.beginPath(); ctx.moveTo(x, CEIL); ctx.lineTo(x, WB); ctx.stroke(); }
  // backlit niche with shelves
  const nx = wallR * 0.08, nw = wallR * 0.84, ny = CEIL + (WB - CEIL) * 0.08, nh = (WB - CEIL) * 0.72;
  const ng = ctx.createLinearGradient(0, ny, 0, ny + nh);
  ng.addColorStop(0, '#d89a4a'); ng.addColorStop(0.5, '#f4c070'); ng.addColorStop(1, '#a8682a');
  ctx.fillStyle = ng; ctx.fillRect(nx, ny, nw, nh);
  ctx.strokeStyle = '#b08a4a'; ctx.lineWidth = u * 3; ctx.strokeRect(nx, ny, nw, nh);
  const shelves = 4;
  for (let sI = 1; sI <= shelves; sI++) {
    const sy = ny + nh * sI / (shelves + 0.3);
    // bottles
    let bx = nx + u * 6;
    while (bx < nx + nw - u * 14) {
      const bw = u * (8 + rand() * 7), bh = u * (30 + rand() * 26);
      const col = ['#2a6a2a', '#8a4a1a', '#d8c8a8', '#4a1a2a', '#c87a1a', '#3a5a8a', '#e8e0d0'][Math.floor(rand() * 7)];
      const bgr = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      bgr.addColorStop(0, rgba(shade(col, -0.3), 0.95)); bgr.addColorStop(0.35, rgba(shade(col, 0.35), 0.85)); bgr.addColorStop(1, rgba(shade(col, -0.45), 0.95));
      ctx.fillStyle = bgr;
      roundRect(ctx, bx, sy - bh * 0.7, bw, bh * 0.7, bw * 0.3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx + bw * 0.2, sy - bh * 0.68); ctx.quadraticCurveTo(bx + bw * 0.3, sy - bh * 0.85, bx + bw * 0.35, sy - bh); ctx.lineTo(bx + bw * 0.65, sy - bh); ctx.quadraticCurveTo(bx + bw * 0.7, sy - bh * 0.85, bx + bw * 0.8, sy - bh * 0.68); ctx.fill();
      ctx.fillStyle = rgba('#f4f0e0', 0.8); ctx.fillRect(bx + bw * 0.15, sy - bh * 0.45, bw * 0.7, bh * 0.16);
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(bx + bw * 0.33, sy - bh - u * 3, bw * 0.34, u * 3);
      bx += bw + u * (3 + rand() * 5);
    }
    ctx.fillStyle = rgba('#ffffff', 0.5); ctx.fillRect(nx, sy, nw, u * 2);
    ctx.fillStyle = rgba('#000000', 0.35); ctx.fillRect(nx, sy + u * 2, nw, u * 2);
  }
  // mirror strip under niche + wall sconces
  ctx.fillStyle = rgba('#a8b4c0', 0.35); ctx.fillRect(nx, ny + nh + u * 8, nw, (WB - CEIL) * 0.12);
}

function marbleFloor(ctx, w, h, L, rand) {
  const { u, WB } = L;
  const vx = w / 2, vy = WB - (h - WB) * 1.4;
  skyFill(ctx, w, WB, h, [[0, '#b8aca0'], [1, '#8a7e74']]);
  // perspective tiles
  const rows = 12;
  const ys = [];
  for (let i = 0; i <= rows; i++) { const k = i / rows; ys.push(WB + (h - WB) * (Math.pow(1.28, i) - 1) / (Math.pow(1.28, rows) - 1)); }
  const cols = Math.ceil(w / (u * 70)) * 2 + 12;
  const xAt = (j, y) => vx + (j - cols / 2) * u * 95 * ((y - vy) / (h - vy));
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      if ((i + j) % 2) continue;
      const y0 = ys[i], y1 = ys[i + 1];
      ctx.fillStyle = '#4a3e38';
      ctx.beginPath(); ctx.moveTo(xAt(j, y0), y0); ctx.lineTo(xAt(j + 1, y0), y0); ctx.lineTo(xAt(j + 1, y1), y1); ctx.lineTo(xAt(j, y1), y1); ctx.closePath(); ctx.fill();
    }
  }
  // veins
  ctx.lineCap = 'round';
  for (let i = 0; i < Math.round(140 * w / 1440 + 40); i++) {
    const y = lerp(WB, h, Math.pow(rand(), 0.8)), x = rand() * w, k = (y - WB) / (h - WB);
    ctx.strokeStyle = rgba(rand() < 0.5 ? '#ffffff' : '#8a8078', 0.18 + k * 0.15); ctx.lineWidth = Math.max(0.5, u * (0.4 + k * 1.4));
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + u * 40 * (0.3 + k), y + u * (rand() - 0.5) * 10 * k, x + u * 60 * (0.3 + k), y + u * (rand() - 0.5) * 16 * k, x + u * 110 * (0.3 + k), y + u * (rand() - 0.5) * 8 * k); ctx.stroke();
  }
  // brass inlay medallion: a tic-tac-toe grid with X and O
  const my = h * 0.915, mrx = u * 250, mry = u * 56;
  ctx.save(); ctx.translate(vx, my); ctx.scale(1, mry / mrx);
  ctx.strokeStyle = '#c89a4a'; ctx.lineWidth = u * 4;
  ctx.beginPath(); ctx.arc(0, 0, mrx, 0, TAU); ctx.stroke();
  ctx.lineWidth = u * 2; ctx.beginPath(); ctx.arc(0, 0, mrx * 0.92, 0, TAU); ctx.stroke();
  const gs = mrx * 0.55;
  ctx.lineWidth = u * 5;
  ctx.beginPath(); for (const k of [-1, 1]) { ctx.moveTo(k * gs / 3, -gs); ctx.lineTo(k * gs / 3, gs); ctx.moveTo(-gs, k * gs / 3); ctx.lineTo(gs, k * gs / 3); } ctx.stroke();
  ctx.lineWidth = u * 6; ctx.lineCap = 'round';
  pathX(ctx, -gs * 2 / 3, -gs * 2 / 3, gs * 0.2); ctx.stroke(); pathX(ctx, 0, 0, gs * 0.2); ctx.stroke(); pathX(ctx, gs * 2 / 3, gs * 2 / 3, gs * 0.2); ctx.stroke();
  pathO(ctx, gs * 2 / 3, -gs * 2 / 3, gs * 0.22); ctx.stroke(); pathO(ctx, -gs * 2 / 3, gs * 2 / 3, gs * 0.22); ctx.stroke();
  ctx.restore();
  // polish sheen
  const sg = ctx.createLinearGradient(0, WB, 0, h);
  sg.addColorStop(0, rgba('#ffffff', 0.18)); sg.addColorStop(0.3, rgba('#ffffff', 0.03)); sg.addColorStop(1, rgba('#000000', 0.15));
  ctx.fillStyle = sg; ctx.fillRect(0, WB, w, h - WB);
}

function barCounter(ctx, w, h, L, rand) {
  const { u, pu } = L;
  const B = L.bar;
  contactShadow(ctx, B.x1 * 0.5, B.bot, B.x1 * 0.7, u * 16, 0.45);
  // front panel: fluted walnut with brass foot rail
  const g = ctx.createLinearGradient(0, B.top, 0, B.bot);
  g.addColorStop(0, '#5a3420'); g.addColorStop(1, '#2a160c');
  ctx.fillStyle = g; ctx.fillRect(-u * 10, B.top, B.x1 + u * 10, B.bot - B.top);
  for (let x = u * 6; x < B.x1; x += u * 14) {
    ctx.fillStyle = rgba('#000000', 0.25); ctx.fillRect(x, B.top + u * 18, u * 5, B.bot - B.top - u * 22);
    ctx.fillStyle = rgba('#d8a070', 0.12); ctx.fillRect(x + u * 5, B.top + u * 18, u * 2, B.bot - B.top - u * 22);
  }
  // rounded end
  ctx.fillStyle = '#3a2014'; ctx.beginPath(); ctx.ellipse(B.x1, (B.top + B.bot) / 2, u * 22, (B.bot - B.top) / 2, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
  // marble top
  const tg = ctx.createLinearGradient(0, B.top - u * 18, 0, B.top + u * 4);
  tg.addColorStop(0, '#f4f0ea'); tg.addColorStop(1, '#b8b0a6');
  ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(-u * 10, B.top - u * 16); ctx.lineTo(B.x1 - u * 6, B.top - u * 16); ctx.quadraticCurveTo(B.x1 + u * 30, B.top - u * 6, B.x1 + u * 22, B.top + u * 4); ctx.lineTo(-u * 10, B.top + u * 4); ctx.fill();
  ctx.fillStyle = '#c89a4a'; ctx.fillRect(-u * 10, B.top + u * 4, B.x1 + u * 30, u * 3);
  ctx.strokeStyle = '#d8aa5a'; ctx.lineWidth = u * 4; ctx.beginPath(); ctx.moveTo(-u * 10, B.bot - u * 12); ctx.lineTo(B.x1 + u * 10, B.bot - u * 12); ctx.stroke();
  // glasses & shaker on the bar
  const glass = (x, kind) => {
    const y = B.top - u * 16;
    ctx.strokeStyle = rgba('#ffffff', 0.7); ctx.lineWidth = u * 1.3;
    if (kind === 0) { // martini
      ctx.fillStyle = rgba('#7ad8c0', 0.5); ctx.beginPath(); ctx.moveTo(x - u * 12, y - u * 30); ctx.lineTo(x + u * 12, y - u * 30); ctx.lineTo(x, y - u * 16); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - u * 16); ctx.lineTo(x, y); ctx.moveTo(x - u * 7, y); ctx.lineTo(x + u * 7, y); ctx.stroke();
      ctx.fillStyle = '#6a9a2a'; ctx.beginPath(); ctx.arc(x + u * 3, y - u * 26, u * 2.5, 0, TAU); ctx.fill();
    } else if (kind === 1) { // tumbler
      ctx.fillStyle = rgba('#d8902a', 0.55); ctx.fillRect(x - u * 8, y - u * 12, u * 16, u * 12);
      ctx.strokeRect(x - u * 8, y - u * 20, u * 16, u * 20);
      ctx.fillStyle = rgba('#e8f8ff', 0.8); ctx.fillRect(x - u * 4, y - u * 14, u * 7, u * 6);
    } else { // shaker
      const sg = ctx.createLinearGradient(x - u * 9, 0, x + u * 9, 0); sg.addColorStop(0, '#8a8a8a'); sg.addColorStop(0.4, '#f4f4f4'); sg.addColorStop(1, '#6a6a6a');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(x - u * 9, y); ctx.lineTo(x - u * 7, y - u * 34); ctx.lineTo(x + u * 7, y - u * 34); ctx.lineTo(x + u * 9, y); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - u * 6, y - u * 34); ctx.lineTo(x - u * 3, y - u * 44); ctx.lineTo(x + u * 3, y - u * 44); ctx.lineTo(x + u * 6, y - u * 34); ctx.fill();
    }
  };
  glass(B.x1 * 0.25, 2); glass(B.x1 * 0.5, 0); glass(B.x1 * 0.62, 1); glass(B.x1 * 0.86, 0);
  // bar stools
  for (let i = 0; i < 3; i++) {
    const x = B.x1 * (0.25 + i * 0.32), y = h * 0.95, s = u;
    if (x > B.x1 + u * 20) continue;
    contactShadow(ctx, x, y, 40 * s, 8 * s, 0.45);
    ctx.fillStyle = '#c89a4a'; ctx.fillRect(x - 2.5 * s, y - 110 * s, 5 * s, 110 * s);
    ctx.beginPath(); ctx.ellipse(x, y, 26 * s, 6 * s, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#c89a4a'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.ellipse(x, y - 45 * s, 18 * s, 4 * s, 0, 0, TAU); ctx.stroke();
    const vg = ctx.createLinearGradient(0, y - 128 * s, 0, y - 108 * s); vg.addColorStop(0, '#b02a4a'); vg.addColorStop(1, '#5a0a20');
    ctx.fillStyle = vg; ctx.beginPath(); ctx.ellipse(x, y - 112 * s, 30 * s, 9 * s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7a1a34'; ctx.fillRect(x - 30 * s, y - 112 * s, 60 * s, 8 * s);
    ctx.beginPath(); ctx.ellipse(x, y - 104 * s, 30 * s, 6 * s, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.18); ctx.beginPath(); ctx.ellipse(x - 8 * s, y - 115 * s, 14 * s, 3 * s, 0, 0, TAU); ctx.fill();
  }
}

function sofa(ctx, S) {
  const s = S.s;
  ctx.save(); ctx.translate(S.x, S.y);
  contactShadow(ctx, 0, 4 * s, 190 * s, 16 * s, 0.45);
  const vel = '#1e6a6a';
  const back = ctx.createLinearGradient(0, -130 * s, 0, -40 * s); back.addColorStop(0, shade(vel, 0.2)); back.addColorStop(1, shade(vel, -0.35));
  ctx.fillStyle = back; roundRect(ctx, -170 * s, -130 * s, 340 * s, 95 * s, 20 * s); ctx.fill();
  // tufting: diamond (X) grid of buttons
  ctx.strokeStyle = rgba('#000000', 0.25); ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  for (let i = -6; i <= 6; i++) { ctx.moveTo(i * 26 * s - 30 * s, -122 * s); ctx.lineTo(i * 26 * s + 30 * s, -50 * s); ctx.moveTo(i * 26 * s + 30 * s, -122 * s); ctx.lineTo(i * 26 * s - 30 * s, -50 * s); }
  ctx.save(); roundRect(ctx, -160 * s, -124 * s, 320 * s, 80 * s, 16 * s); ctx.clip(); ctx.stroke(); ctx.restore();
  for (let r = 0; r < 3; r++) for (let i = -5; i <= 5; i++) { const x = i * 26 * s + (r % 2) * 13 * s, y = -112 * s + r * 25 * s; if (Math.abs(x) > 150 * s) continue; ctx.fillStyle = shade(vel, -0.5); ctx.beginPath(); ctx.arc(x, y, 2.6 * s, 0, TAU); ctx.fill(); }
  // seat
  const sg = ctx.createLinearGradient(0, -55 * s, 0, -20 * s); sg.addColorStop(0, shade(vel, 0.3)); sg.addColorStop(1, shade(vel, -0.2));
  ctx.fillStyle = sg; roundRect(ctx, -165 * s, -58 * s, 330 * s, 34 * s, 12 * s); ctx.fill();
  ctx.fillStyle = shade(vel, -0.35); ctx.fillRect(-165 * s, -28 * s, 330 * s, 18 * s);
  ctx.strokeStyle = rgba('#000000', 0.25); ctx.beginPath(); ctx.moveTo(0, -56 * s); ctx.lineTo(0, -26 * s); ctx.stroke();
  // rolled arms
  for (const sd of [-1, 1]) {
    const ag = ctx.createLinearGradient(sd * 170 * s, -90 * s, sd * 200 * s, 0); ag.addColorStop(0, shade(vel, 0.15)); ag.addColorStop(1, shade(vel, -0.4));
    ctx.fillStyle = ag; roundRect(ctx, sd > 0 ? 150 * s : -200 * s, -92 * s, 50 * s, 82 * s, 16 * s); ctx.fill();
    ctx.fillStyle = shade(vel, 0.25); ctx.beginPath(); ctx.ellipse(sd * 175 * s, -90 * s, 27 * s, 12 * s, 0, 0, TAU); ctx.fill();
  }
  // legs
  ctx.fillStyle = '#c89a4a'; for (const x of [-185, -150, 150, 185]) ctx.fillRect(x * s - 3 * s, -10 * s, 6 * s, 12 * s);
  // cushions with X and O embroidery
  const cush = (x, col, glyph) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 30 * s, -60 * s); ctx.quadraticCurveTo(x, -66 * s, x + 30 * s, -60 * s); ctx.quadraticCurveTo(x + 36 * s, -85 * s, x + 26 * s, -110 * s); ctx.quadraticCurveTo(x, -104 * s, x - 26 * s, -110 * s); ctx.quadraticCurveTo(x - 36 * s, -85 * s, x - 30 * s, -60 * s); ctx.fill();
    ctx.strokeStyle = '#f4d08a'; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
    if (glyph === 'x') pathX(ctx, x, -85 * s, 9 * s); else pathO(ctx, x, -85 * s, 10 * s);
    ctx.stroke();
  };
  cush(-110 * s, '#c8a04a', 'x'); cush(110 * s, '#8a2a4a', 'o');
  ctx.restore();
}

function piano(ctx, P) {
  const s = P.s;
  ctx.save(); ctx.translate(P.x, P.y);
  contactShadow(ctx, 20 * s, 2 * s, 220 * s, 22 * s, 0.5);
  const black = '#0e0c10';
  // legs
  const leg = (x, y, hh) => { const g = ctx.createLinearGradient(x - 8 * s, 0, x + 8 * s, 0); g.addColorStop(0, '#2a2830'); g.addColorStop(0.4, '#5a5864'); g.addColorStop(1, '#0a080c'); ctx.fillStyle = g; ctx.fillRect(x - 7 * s, y - hh, 14 * s, hh); ctx.fillStyle = '#c89a4a'; ctx.fillRect(x - 8 * s, y - 6 * s, 16 * s, 6 * s); };
  leg(-140 * s, 0, 120 * s); leg(150 * s, -10 * s, 110 * s); leg(40 * s, -40 * s, 90 * s);
  // case body (side view with curved tail)
  const body = () => { ctx.beginPath(); ctx.moveTo(-170 * s, -120 * s); ctx.lineTo(-170 * s, -165 * s); ctx.lineTo(60 * s, -175 * s); ctx.bezierCurveTo(140 * s, -178 * s, 120 * s, -210 * s, 200 * s, -200 * s); ctx.bezierCurveTo(240 * s, -192 * s, 230 * s, -130 * s, 190 * s, -118 * s); ctx.closePath(); };
  body();
  const cg = ctx.createLinearGradient(0, -200 * s, 0, -115 * s); cg.addColorStop(0, '#3a3842'); cg.addColorStop(0.35, black); cg.addColorStop(1, '#1a181e');
  ctx.fillStyle = cg; ctx.fill();
  // gloss highlight
  ctx.strokeStyle = rgba('#ffffff', 0.35); ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(-165 * s, -160 * s); ctx.lineTo(60 * s, -170 * s); ctx.bezierCurveTo(140 * s, -173 * s, 120 * s, -205 * s, 200 * s, -195 * s); ctx.stroke();
  // raised lid + prop stick
  ctx.strokeStyle = '#2a2830'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(40 * s, -176 * s); ctx.lineTo(90 * s, -300 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-150 * s, -172 * s); ctx.lineTo(10 * s, -330 * s); ctx.bezierCurveTo(90 * s, -350 * s, 130 * s, -330 * s, 210 * s, -205 * s); ctx.lineTo(60 * s, -178 * s); ctx.closePath();
  const lg = ctx.createLinearGradient(-150 * s, -330 * s, 210 * s, -180 * s); lg.addColorStop(0, '#2a2830'); lg.addColorStop(0.5, '#0a080c'); lg.addColorStop(1, '#3a3844');
  ctx.fillStyle = lg; ctx.fill();
  ctx.strokeStyle = rgba('#ffffff', 0.2); ctx.lineWidth = 2 * s; ctx.stroke();
  // gold harp glint inside
  ctx.fillStyle = rgba('#c89a4a', 0.65); ctx.beginPath(); ctx.moveTo(-120 * s, -174 * s); ctx.lineTo(50 * s, -180 * s); ctx.lineTo(180 * s, -200 * s); ctx.lineTo(60 * s, -184 * s); ctx.closePath(); ctx.fill();
  // keyboard
  ctx.fillStyle = '#f8f4ea'; ctx.fillRect(-205 * s, -150 * s, 70 * s, 22 * s);
  ctx.fillStyle = black; ctx.fillRect(-210 * s, -128 * s, 80 * s, 10 * s); ctx.fillRect(-212 * s, -160 * s, 10 * s, 40 * s);
  ctx.strokeStyle = rgba('#8a8478', 0.7); ctx.lineWidth = s;
  for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(-202 * s + i * 5.6 * s, -150 * s); ctx.lineTo(-202 * s + i * 5.6 * s, -128 * s); ctx.stroke(); }
  ctx.fillStyle = black; for (let i = 0; i < 12; i++) if ([1, 2, 4, 5, 6, 8, 9, 11].includes(i)) ctx.fillRect(-203.5 * s + i * 5.6 * s, -150 * s, 3 * s, 12 * s);
  // music stand with sheet
  ctx.fillStyle = '#1a181e'; ctx.beginPath(); ctx.moveTo(-160 * s, -168 * s); ctx.lineTo(-150 * s, -205 * s); ctx.lineTo(-90 * s, -208 * s); ctx.lineTo(-96 * s, -170 * s); ctx.fill();
  ctx.fillStyle = '#f4ecd8'; ctx.beginPath(); ctx.moveTo(-150 * s, -172 * s); ctx.lineTo(-143 * s, -200 * s); ctx.lineTo(-100 * s, -202 * s); ctx.lineTo(-104 * s, -174 * s); ctx.fill();
  ctx.strokeStyle = rgba('#3a3a3a', 0.6); ctx.lineWidth = 0.8 * s; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-146 * s, -194 * s + i * 6 * s); ctx.lineTo(-104 * s, -196 * s + i * 6 * s); ctx.stroke(); }
  // bench
  ctx.fillStyle = '#1a181e'; ctx.fillRect(-250 * s, -70 * s, 70 * s, 12 * s);
  ctx.fillStyle = '#5a0a20'; roundRect(ctx, -252 * s, -78 * s, 74 * s, 10 * s, 4 * s); ctx.fill();
  ctx.fillStyle = '#1a181e'; ctx.fillRect(-248 * s, -58 * s, 6 * s, 58 * s); ctx.fillRect(-190 * s, -58 * s, 6 * s, 58 * s);
  ctx.restore();
}

function sideTable(ctx, x, y, s) {
  contactShadow(ctx, x, y, 40 * s, 8 * s, 0.4);
  ctx.fillStyle = '#c89a4a'; ctx.fillRect(x - 2 * s, y - 60 * s, 4 * s, 60 * s); ctx.beginPath(); ctx.ellipse(x, y, 18 * s, 4 * s, 0, 0, TAU); ctx.fill();
  const g = ctx.createLinearGradient(0, y - 66 * s, 0, y - 58 * s); g.addColorStop(0, '#f4f0ea'); g.addColorStop(1, '#a8a098');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - 62 * s, 32 * s, 7 * s, 0, 0, TAU); ctx.fill();
  // candle glass
  ctx.fillStyle = rgba('#ffd8a0', 0.5); ctx.fillRect(x - 6 * s, y - 78 * s, 12 * s, 14 * s);
}

function plant(ctx, x, y, s, rand) {
  contactShadow(ctx, x, y, 50 * s, 10 * s, 0.4);
  const pg = ctx.createLinearGradient(x - 30 * s, 0, x + 30 * s, 0); pg.addColorStop(0, '#d8d0c4'); pg.addColorStop(1, '#8a8278');
  ctx.fillStyle = pg; ctx.beginPath(); ctx.moveTo(x - 32 * s, y - 70 * s); ctx.lineTo(x + 32 * s, y - 70 * s); ctx.lineTo(x + 24 * s, y); ctx.lineTo(x - 24 * s, y); ctx.fill();
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + (rand() - 0.5) * 2.2, len = (80 + rand() * 110) * s;
    ctx.strokeStyle = '#3a5a22'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(x, y - 70 * s); const ex = x + Math.cos(a) * len, ey = y - 70 * s + Math.sin(a) * len; ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = shade('#3a7a2a', (rand() - 0.5) * 0.3);
    ctx.beginPath(); ctx.ellipse(ex, ey, 22 * s, 13 * s, a + 0.4, 0, TAU); ctx.fill();
  }
}

function chandelier(ctx, C, mood, rand) {
  const s = C.s;
  const lit = mood !== 'day';
  const crystal = mood === 'cosmic' ? '#f0c8ff' : mood === 'boss' ? '#ffb0b0' : '#eef6ff';
  ctx.save(); ctx.translate(C.x, C.y);
  // chain
  ctx.strokeStyle = '#a8803a'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(0, -C.y); ctx.lineTo(0, -40 * s); ctx.stroke();
  if (lit) glowAt(ctx, 0, 0, 260 * s, mood === 'cosmic' ? '#d08aff' : mood === 'boss' ? '#ff5a4a' : '#ffd8a0', 0.4);
  const tiers = [[150, 22, 26], [108, 0, 20], [66, -22, 14]];
  tiers.forEach(([r, y, n], ti) => {
    // drop strands
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const x = Math.cos(a) * r * s, z = Math.sin(a);
      const yy = y * s + z * 12 * s;
      const len = (34 + (i % 3) * 10 + ti * 6) * s;
      ctx.strokeStyle = rgba(crystal, 0.35 + z * 0.2); ctx.lineWidth = 1 * s;
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x, yy + len); ctx.stroke();
      for (let k = 1; k <= 3; k++) { ctx.fillStyle = rgba(crystal, 0.55 + z * 0.25); ctx.beginPath(); ctx.arc(x, yy + len * k / 3, (1.5 + k * 0.5) * s, 0, TAU); ctx.fill(); }
      ctx.fillStyle = rgba('#ffffff', 0.9); ctx.beginPath(); ctx.moveTo(x, yy + len); ctx.lineTo(x - 3 * s, yy + len + 6 * s); ctx.lineTo(x, yy + len + 14 * s); ctx.lineTo(x + 3 * s, yy + len + 6 * s); ctx.closePath(); ctx.fill();
    }
    // brass ring
    ctx.strokeStyle = '#c89a4a'; ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.ellipse(0, y * s, r * s, 12 * s, 0, 0, TAU); ctx.stroke();
    // candle bulbs on the ring
    for (let i = 0; i < 8 - ti * 2; i++) {
      const a = (i / (8 - ti * 2)) * TAU + 0.2;
      const x = Math.cos(a) * r * s, yy = y * s + Math.sin(a) * 12 * s;
      ctx.fillStyle = '#f4ece0'; ctx.fillRect(x - 3 * s, yy - 22 * s, 6 * s, 20 * s);
      ctx.fillStyle = lit ? '#fff0c0' : '#f8f4ea'; ctx.beginPath(); ctx.ellipse(x, yy - 28 * s, 4 * s, 7 * s, 0, 0, TAU); ctx.fill();
      if (lit) glowAt(ctx, x, yy - 28 * s, 26 * s, '#ffd890', 0.7, 0.9);
    }
  });
  // central stem + finial drop
  ctx.fillStyle = '#c89a4a'; ctx.beginPath(); ctx.ellipse(0, -40 * s, 10 * s, 4 * s, 0, 0, TAU); ctx.fill(); ctx.fillRect(-4 * s, -40 * s, 8 * s, 90 * s);
  ctx.fillStyle = rgba(crystal, 0.9); ctx.beginPath(); ctx.moveTo(0, 50 * s); ctx.lineTo(-10 * s, 70 * s); ctx.lineTo(0, 100 * s); ctx.lineTo(10 * s, 70 * s); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ animated data

const CITY = (w, h, seed) => memo(`loungeCity|${w}|${h}|${seed}`, () => {
  const L = layout(w, h);
  const r = rng(seed * 97 + 1);
  const tw = Array.from({ length: 90 }, () => ({ x: L.wallR + r() * (w - L.wallR), y: lerp(L.HZ - L.u * 60, L.WB - L.u * 20, Math.pow(r(), 0.7)), ph: r() * TAU, sp: 0.3 + r() * 2, c: r() < 0.7 ? '#ffd890' : '#dff0ff' }));
  const drops = Array.from({ length: 60 }, () => ({ x: L.wallR + r() * (w - L.wallR), p: r(), sp: 0.05 + r() * 0.15, s: 0.6 + r() * 0.8 }));
  return { tw, drops };
});

// ------------------------------------------------------------------ module

export default {
  id: 'lounge',
  name: { en: 'Sky Lounge', sv: 'Takbaren' },
  palette: { bg: '#1a1020', accent: '#e0b060', ink: '#ffffff' },
  musicStyle: 'lounge',

  drawBack(ctx, w, h, o = {}) {
    const mood = o.mood || 'day';
    const seed = o.seed || 1;
    const L = layout(w, h);
    const { u, pu, CEIL, WB } = L;
    const rand = rng(seed * 331 + 17);
    const tops = outside(ctx, w, h, L, mood, rand);
    // aircraft warning lights (static part; blink in drawAnim)
    memo(`loungeTops|${w}|${h}|${seed}|${mood}`, () => tops);
    // snapshot of the view for the floor reflection
    const snap = makeCanvas(ctx.canvas.width, ctx.canvas.height);
    snap.getContext('2d').drawImage(ctx.canvas, 0, 0);

    gradedLayer(ctx, w, h, IGRADE[mood], (c) => {
      ceiling(c, w, L);
      windowFrames(c, w, L);
      backBar(c, w, h, L, rand);
      marbleFloor(c, w, h, L, rand);
    });
    // floor reflection of the windows (flipped, fading)
    {
      const fh = h - WB;
      const tmp = makeCanvas(ctx.canvas.width, ctx.canvas.height);
      const tc = tmp.getContext('2d');
      tc.setTransform(ctx.getTransform());
      tc.save(); tc.translate(0, WB * 2); tc.scale(1, -1);
      tc.drawImage(snap, 0, 0, w, h);
      tc.restore();
      tc.globalCompositeOperation = 'destination-in';
      const g = tc.createLinearGradient(0, WB, 0, WB + fh * 0.6);
      g.addColorStop(0, 'rgba(0,0,0,0.4)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      tc.fillStyle = g; tc.fillRect(0, 0, w, h);
      tc.globalCompositeOperation = 'destination-out';
      tc.fillRect(0, 0, w, WB);
      ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(tmp, 0, 0);
      ctx.restore();
    }
    gradedLayer(ctx, w, h, IGRADE[mood], (c) => {
      sofa(c, L.sofa);
      sideTable(c, L.sofa.x - 230 * L.sofa.s, L.sofa.y + 4 * pu, pu);
      plant(c, w - pu * 60, h * 0.7, pu * 0.9, rand);
      piano(c, L.piano);
      barCounter(c, w, h, L, rand);
    });
    // emissive interior light
    const lit = LIT[mood];
    const warm = mood === 'cosmic' ? '#c87aff' : mood === 'boss' ? '#ff4a3a' : '#ffc070';
    // backlit shelves
    const nx = L.wallR * 0.08, nw = L.wallR * 0.84, ny = CEIL + (WB - CEIL) * 0.08, nh = (WB - CEIL) * 0.72;
    if (mood !== 'day') { bloom(ctx, nx + nw / 2, ny + nh / 2, Math.max(nw, nh) * 0.7, warm, 0.35 * lit); lightPool(ctx, L.bar.x1 * 0.5, L.bar.top - u * 10, L.bar.x1 * 0.6, u * 14, warm, 0.4); }
    chandelier(ctx, L.chand, mood, rand);
    if (mood !== 'day') {
      lightPool(ctx, w / 2, h * 0.86, u * 520, u * 90, warm, 0.25 * lit);
      // recessed downlights
      const n = Math.ceil(w / (u * 320));
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * w / n;
        if (Math.abs(x - w / 2) < u * 200) continue;
        bloom(ctx, x, CEIL - u * 4, u * 26, '#fff0d0', 0.8, 1);
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        const g = ctx.createLinearGradient(0, CEIL, 0, h * 0.9);
        g.addColorStop(0, rgba(warm, 0.18 * lit)); g.addColorStop(1, rgba(warm, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - u * 8, CEIL); ctx.lineTo(x + u * 8, CEIL); ctx.lineTo(x + u * 110, h * 0.9); ctx.lineTo(x - u * 110, h * 0.9); ctx.closePath(); ctx.fill();
        ctx.restore();
        lightPool(ctx, x, h * 0.9, u * 120, u * 22, warm, 0.25 * lit);
      }
      // piano lamp
      lightPool(ctx, L.piano.x - 170 * L.piano.s, L.piano.y - 190 * L.piano.s, 70 * L.piano.s, 30 * L.piano.s, '#ffd890', 0.5);
    } else {
      // daylight spilling through the windows onto the marble
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      for (let x = L.wallR; x < w; x += L.paneW) {
        const g = ctx.createLinearGradient(0, WB, 0, h);
        g.addColorStop(0, rgba('#fff4dc', 0.12)); g.addColorStop(1, rgba('#fff4dc', 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(x + u * 8, WB); ctx.lineTo(x + L.paneW - u * 8, WB); ctx.lineTo(x + L.paneW * 1.5, h); ctx.lineTo(x + L.paneW * 0.6, h); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    vignette(ctx, w, h, mood === 'day' ? 0.3 : 0.5, '#080408', 0.5);
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    const seed = o.seed || 1;
    const L = layout(w, h);
    const { u, CEIL, WB, wallR } = L;
    const D = CITY(w, h, seed);
    const clipWin = (c) => { c.beginPath(); c.rect(wallR, CEIL, w - wallR, WB - CEIL - u * 14); c.clip(); };
    ctx.save();
    clipWin(ctx);
    if (mood !== 'day') {
      // twinkling city lights
      const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
      for (const d of D.tw) {
        const a = Math.max(0, Math.sin(t * d.sp + d.ph));
        if (a < 0.05) continue;
        ctx.fillStyle = rgba(mood === 'cosmic' ? '#ff9ae8' : mood === 'boss' ? '#ff8a5a' : d.c, a * 0.9);
        ctx.fillRect(d.x, d.y, u * 2.4, u * 1.6);
      }
      // aircraft warning lights
      const tops = memo(`loungeTops|${w}|${h}|${seed}|${mood}`, () => []);
      const blink = (Math.sin(t * 3) > 0.6) ? 1 : 0.15;
      tops.forEach(([x, y], i) => glowAt(ctx, x, y, u * 10, '#ff2a2a', blink * (i % 2 ? 1 : 0.8), 1));
      ctx.globalCompositeOperation = op;
    }
    // traffic far below: streams of head/tail lights along two avenues
    {
      const lanes = [[WB - u * 30, 1, '#fff4d0'], [WB - u * 24, -1, '#ff3a2a'], [WB - u * 62, 1, '#fff4d0'], [WB - u * 58, -1, '#ff3a2a']];
      const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
      lanes.forEach(([y, dir, col], li) => {
        const n = Math.ceil(w / (u * 40));
        ctx.fillStyle = rgba(mood === 'day' ? '#ffffff' : col, mood === 'day' ? 0.35 : 0.9);
        for (let i = 0; i < n; i++) {
          const k = ((i / n) + dir * t * (0.012 + li * 0.003) + li * 0.37 + ((i * 0.618) % 0.03)) % 1;
          const x = ((k + 1) % 1) * (w + u * 40) - u * 20;
          ctx.fillRect(x, y, u * 3 * (li < 2 ? 1 : 0.7), u * 1.3);
        }
      });
      ctx.globalCompositeOperation = op;
    }
    // storm: lightning behind the city, rain running down the glass
    if (mood === 'storm') {
      const Lg = lightning(t, 5, 6);
      if (Lg.bolt) drawBolt(ctx, lerp(wallR, w, Lg.x), CEIL, L.HZ + u * 20, Lg.k, u, 1);
      if (Lg.f > 0.01) { ctx.fillStyle = rgba('#c8d4ff', Lg.f * 0.3); ctx.fillRect(wallR, CEIL, w - wallR, WB - CEIL); }
      ctx.strokeStyle = rgba('#dfe8f4', 0.35); ctx.lineCap = 'round';
      for (const d of D.drops) {
        const k = (d.p + t * d.sp) % 1;
        const y = lerp(CEIL, WB, k);
        ctx.lineWidth = u * 1.2 * d.s;
        ctx.beginPath(); ctx.moveTo(d.x, y - u * 40 * d.s); ctx.lineTo(d.x + Math.sin(k * 20) * u, y); ctx.stroke();
        ctx.fillStyle = rgba('#ffffff', 0.5); ctx.beginPath(); ctx.arc(d.x, y, u * 2.2 * d.s, 0, TAU); ctx.fill();
      }
    }
    // a slow reflection sweeping across the glass
    {
      const k = ((t * 0.03) % 1.4) - 0.2;
      const x = lerp(wallR, w, k);
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      const g = ctx.createLinearGradient(x - u * 120, 0, x + u * 120, 0);
      g.addColorStop(0, rgba('#ffffff', 0)); g.addColorStop(0.5, rgba('#ffffff', 0.08)); g.addColorStop(1, rgba('#ffffff', 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - u * 60, CEIL); ctx.lineTo(x + u * 120, CEIL); ctx.lineTo(x + u * 20, WB); ctx.lineTo(x - u * 160, WB); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // chandelier sparkle
    const C = L.chand;
    twinkles(ctx, t, u, [C.x - 160 * C.s, C.x + 160 * C.s, C.y - 10 * C.s, C.y + 90 * C.s], { n: 22, size: 8, color: mood === 'cosmic' ? '#ffd0ff' : '#ffffff', seed: 77 });
    // floor glints of the chandelier
    twinkles(ctx, t * 0.7, u, [w * 0.3, w * 0.7, WB + u * 10, WB + (h - WB) * 0.3], { n: 10, size: 6, color: '#fff4dc', seed: 78, alpha: mood === 'day' ? 0.4 : 0.8 });
    // candle flicker on the side table
    if (mood !== 'day') {
      const x = L.sofa.x - 230 * L.sofa.s, y = L.sofa.y + 4 * L.pu - 72 * L.pu;
      const f = 0.75 + 0.25 * Math.sin(t * 11) * Math.sin(t * 7.3);
      bloom(ctx, x, y, L.pu * 50 * f, '#ffb050', 0.6);
      ctx.fillStyle = '#fff0b0'; ctx.beginPath(); ctx.ellipse(x, y - L.pu * 2, L.pu * 2.2, L.pu * 5 * f, 0, 0, TAU); ctx.fill();
    }
    if (mood === 'cosmic') {
      // the megaboss sky pulses
      const p = 0.5 + 0.5 * Math.sin(t * 0.9);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glowAt(ctx, w * 0.86, L.CEIL + (L.HZ - L.CEIL) * 0.3, u * 300, '#c050ff', 0.12 + p * 0.12);
      ctx.restore();
    }
    if (mood !== 'storm') moodAnim(ctx, w, h, t, u, mood, { seed: 9, glyphs: 14 });
  },

  drawFront(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    const u = unit(w, h);
    if (mood === 'storm') {
      const f = lightning(t, 5, 6).f;
      if (f > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba('#c8d4ff', f * 0.12); ctx.fillRect(0, 0, w, h); ctx.restore(); }
    } else moodFront(ctx, w, h, t, u, mood, {});
  },
};
