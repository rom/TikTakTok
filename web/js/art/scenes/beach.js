// Tropical beach: sky with cumulus, islands, rolling sea with foam, sand with
// shells, palms, umbrella + towel, lifeguard tower, sandcastle.
// Boss combination: storm (Queen Noughtilus) -> black squall, waterspout,
// lighthouse beam, giant breakers.
import {
  unit, dprOf, memo, sprite, blit, makeCanvas, glowAt, bloom, gradedLayer, GRADE, mc, vignette, lightPool,
  skyFill, stars, nebula, planet, moon, cloud, softCloud, godRays, moodAnim, moodFront, twinkles,
  grassTuft, pathX, pathO, rng, clamp, lerp, mix, shade, rgba, TAU, noise1,
} from './_kitB.js';
import { curve, contactShadow } from '../kit.js';

const SKY = {
  day: [[0, '#3a86d6'], [0.5, '#84c2ee'], [0.86, '#d4ecf5'], [1, '#fbe6c2']],
  night: [[0, '#03081a'], [0.55, '#0f1a42'], [1, '#2a3a6c']],
  storm: [[0, '#0e1418'], [0.55, '#24343a'], [1, '#5a7270']],
  boss: [[0, '#0e020c'], [0.45, '#3c0826'], [0.82, '#9a1c3a'], [1, '#ff6a3a']],
  cosmic: [[0, '#05021a'], [0.5, '#1a0c48'], [1, '#55307e']],
};

function layout(w, h) {
  const u = unit(w, h);
  const HY = h * (h > w ? 0.46 : 0.5);
  const SY = h * 0.7;
  const reach = Math.min(u * 230, w * 0.26);
  const pu = u * Math.min(1, w / u / 1300); // props shrink on narrow screens
  return {
    pu,
    u, HY, SY,
    sun: { x: w * (h > w ? 0.5 : 0.64), y: h * 0.1, r: u * 52 },
    palms: [
      { bx: u * 70, by: h * 0.82, tx: u * 70 + reach, ty: h * 0.13, wd: u * 34, sz: 1.1, ph: 0 },
      { bx: w - u * 100, by: h * 0.83, tx: w - u * 100 - reach * 0.95, ty: h * 0.1, wd: u * 32, sz: 1.05, ph: 2 },
      { bx: w - u * 10, by: h * 0.86, tx: w - u * 10 - reach * 0.35, ty: h * 0.33, wd: u * 26, sz: 0.85, ph: 4 },
    ],
    tower: { x: Math.max(pu * 250, w * 0.14 + pu * 40), y: h * 0.735, s: pu * 0.78 },
    umb: { x: w - pu * 270, y: h * 0.905, s: pu },
    castle: { x: pu * 270, y: h * 0.935, s: pu },
    torches: [{ x: pu * 420, y: h * 0.905, s: pu }, { x: w - pu * 530, y: h * 0.915, s: pu }],
    lighthouse: { x: w * 0.13, y: HY - u * 36, s: u * 0.5 },
  };
}

// ------------------------------------------------------------------ static pieces

function drawSky(ctx, w, h, L, mood, rand) {
  const { u, HY } = L;
  skyFill(ctx, w, 0, HY + 2, SKY[mood]);
  if (mood === 'day') {
    glowAt(ctx, L.sun.x, L.sun.y, u * 520, '#fff2c8', 0.55);
    glowAt(ctx, L.sun.x, L.sun.y, u * 170, '#ffffff', 0.8, 1);
    ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(L.sun.x, L.sun.y, L.sun.r * 0.55, 0, TAU); ctx.fill();
    for (let i = 0; i < 11; i++) {
      const k = rand();
      const y = lerp(h * 0.07, HY * 0.86, k);
      const s = u * lerp(95, 34, k) * (0.7 + rand() * 0.5);
      cloud(ctx, rand, rand() * w, y, s, '#ffffff', '#f2f6fb', '#b9c8dc');
    }
  } else if (mood === 'night') {
    stars(ctx, rand, 0, 0, w, HY * 0.95, Math.round(260 * w / 1440 + 80), u);
    moon(ctx, L.sun.x, L.sun.y, u * 34, '#f3efd8', '#b8ccff', 0.55);
    for (let i = 0; i < 7; i++) {
      const k = rand();
      softCloud(ctx, rand, rand() * w, lerp(h * 0.14, HY * 0.85, k), u * lerp(110, 45, k), '#6a7ab0', '#1a2450', { n: 5, alpha: 0.7, lit: 0.6 });
    }
  } else if (mood === 'storm') {
    // Queen Noughtilus' squall: towering soft storm cells with pale rims
    for (let layer = 0; layer < 4; layer++) {
      const n = Math.ceil(w / (u * 240)) + 2;
      for (let i = 0; i < n; i++) {
        const x = (i + rand() * 0.8) / n * w * 1.1 - w * 0.05;
        const y = lerp(HY * 0.05, HY * 0.8, layer / 4 + rand() * 0.12);
        const s = u * (150 + rand() * 110) * (1.15 - layer * 0.18);
        const D = ['#3a4550', '#2c353e', '#222a31', '#323c44'][layer];
        softCloud(ctx, rand, x, y, s, shade(D, 0.85), D, { n: 6, lit: layer === 3 ? 0.5 : 0.9 });
      }
    }
    // pale light breaking through under the cloud base
    const lb = ctx.createLinearGradient(0, HY * 0.78, 0, HY);
    lb.addColorStop(0, rgba('#c8e0d8', 0)); lb.addColorStop(0.7, rgba('#c8e0d8', 0.35)); lb.addColorStop(1, rgba('#e8f4ec', 0.1));
    ctx.fillStyle = lb; ctx.fillRect(0, HY * 0.78, w, HY * 0.22);
    // dark shelf cloud over the horizon
    const sg = ctx.createLinearGradient(0, HY * 0.55, 0, HY);
    sg.addColorStop(0, rgba('#1a2026', 0)); sg.addColorStop(0.5, rgba('#1a2026', 0.5)); sg.addColorStop(0.75, rgba('#1a2026', 0)); 
    ctx.fillStyle = sg; ctx.fillRect(0, HY * 0.55, w, HY * 0.45);
    // rain curtains over the sea
    ctx.save(); ctx.globalAlpha = 0.25;
    for (let i = 0; i < 7; i++) {
      const x = rand() * w, ww = u * (60 + rand() * 140);
      const g = ctx.createLinearGradient(0, HY * 0.4, 0, HY);
      g.addColorStop(0, rgba('#8a98a8', 0)); g.addColorStop(1, rgba('#8a98a8', 0.8));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x, HY * 0.4); ctx.lineTo(x + ww, HY * 0.4); ctx.lineTo(x + ww - u * 60, HY); ctx.lineTo(x - u * 60, HY); ctx.fill();
    }
    ctx.restore();
  } else if (mood === 'boss') {
    stars(ctx, rand, 0, 0, w, HY * 0.4, 90, u, '#ffd0d8');
    // eclipse
    const { x, y } = L.sun;
    glowAt(ctx, x, y, u * 600, '#ff3a3a', 0.45);
    godRays(ctx, x, y, Math.PI / 2, Math.PI * 1.6, 14, Math.max(w, h) * 0.7, '#ff3a4a', 0.12, rand);
    glowAt(ctx, x, y, u * 150, '#ffb070', 0.9, 1);
    ctx.fillStyle = '#12020a'; ctx.beginPath(); ctx.arc(x, y, u * 46, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba('#ffd2a0', 0.9); ctx.lineWidth = u * 2.5; ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const k = rand();
      softCloud(ctx, rand, rand() * w, lerp(h * 0.16, HY * 0.9, k), u * lerp(140, 50, k), '#ff6a4a', '#2a0618', { n: 6, lit: 0.8 });
    }

  } else if (mood === 'cosmic') {
    nebula(ctx, rand, 0, 0, w, HY, u, { n: 18, alpha: 0.6 });
    stars(ctx, rand, 0, 0, w, HY, Math.round(320 * w / 1440 + 80), u);
    planet(ctx, w * 0.17, HY - u * 150, u * 62, '#8c5cff', '#ffcf9a', -0.3);
    moon(ctx, w * 0.82, h * 0.12, u * 22, '#ffd9f0', '#ff7ad8', 0.6);
  }
}

function islands(ctx, w, L, mood, rand) {
  const { u, HY } = L;
  const haze = { day: '#a9d3e4', night: '#a9d3e4', storm: '#7e8e98', boss: '#a9d3e4', cosmic: '#a9d3e4' }[mood];
  const hill = (x0, x1, hgt, col, sd) => {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x0, HY + 1);
    for (let i = 0; i <= 40; i++) {
      const k = i / 40, x = lerp(x0, x1, k);
      const env = Math.pow(Math.sin(k * Math.PI), 0.7);
      ctx.lineTo(x, HY - env * hgt * (0.75 + 0.25 * noise1(k * 6, sd)));
    }
    ctx.lineTo(x1, HY + 1); ctx.closePath(); ctx.fill();
  };
  // far mountain island
  hill(w * 0.0, w * 0.3, u * 70, mix(haze, '#6d9fb4', 0.35), 3);
  hill(w * 0.06, w * 0.24, u * 42, mix(haze, '#3c7a6a', 0.45), 5);
  hill(w * 0.64, w * 0.98, u * 46, mix(haze, '#6d9fb4', 0.3), 7);
  hill(w * 0.76, w * 0.94, u * 30, mix(haze, '#3c7a6a', 0.5), 9);
  // tiny palms on the near islands
  ctx.strokeStyle = mix(haze, '#2a5a4a', 0.6); ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = Math.max(1, u * 1.6);
  for (let i = 0; i < 9; i++) {
    const right = i > 4;
    const x = right ? lerp(w * 0.79, w * 0.9, rand()) : lerp(w * 0.15, w * 0.22, rand());
    const y = HY - u * (right ? 22 : 30) - rand() * u * 6, hh = u * (14 + rand() * 10);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + u * 3, y - hh * 0.5, x + u * 2, y - hh); ctx.stroke();
    for (let f = 0; f < 5; f++) { const a = -Math.PI + f * Math.PI / 4; ctx.beginPath(); ctx.moveTo(x + u * 2, y - hh); ctx.quadraticCurveTo(x + u * 2 + Math.cos(a) * u * 6, y - hh + Math.sin(a) * u * 6 - u * 2, x + u * 2 + Math.cos(a) * u * 10, y - hh + Math.sin(a) * u * 4 + u * 3); ctx.stroke(); }
  }
  // lighthouse on the right island
  const lh = L.lighthouse, s = lh.s;
  ctx.save(); ctx.translate(lh.x, lh.y);
  ctx.fillStyle = '#f2efe6';
  ctx.beginPath(); ctx.moveTo(-14 * s, 0); ctx.lineTo(-9 * s, -90 * s); ctx.lineTo(9 * s, -90 * s); ctx.lineTo(14 * s, 0); ctx.fill();
  ctx.fillStyle = '#c8312e';
  for (let i = 0; i < 3; i++) { const y0 = -18 * s - i * 26 * s; ctx.beginPath(); ctx.moveTo(-13.2 * s + i * 1.5 * s, y0); ctx.lineTo(-11.7 * s + i * 1.5 * s, y0 - 12 * s); ctx.lineTo(11.7 * s - i * 1.5 * s, y0 - 12 * s); ctx.lineTo(13.2 * s - i * 1.5 * s, y0); ctx.fill(); }
  ctx.fillStyle = '#2a2a30'; ctx.fillRect(-12 * s, -96 * s, 24 * s, 6 * s);
  ctx.fillStyle = '#fff6c0'; ctx.fillRect(-7 * s, -110 * s, 14 * s, 14 * s);
  ctx.fillStyle = '#c8312e'; ctx.beginPath(); ctx.moveTo(-10 * s, -110 * s); ctx.lineTo(0, -122 * s); ctx.lineTo(10 * s, -110 * s); ctx.fill();
  ctx.fillStyle = rgba('#000000', 0.15); ctx.fillRect(0, -90 * s, 14 * s, 90 * s);
  ctx.restore();
}

function sea(ctx, w, h, L, mood, rand) {
  const { u, HY, SY } = L;
  const storm = mood === 'storm';
  const stops = storm
    ? [[0, '#5a6c74'], [0.25, '#2c4a54'], [0.7, '#1e3e46'], [1, '#3a6a6a']]
    : [[0, '#a7dcec'], [0.12, '#5ab8d6'], [0.45, '#1f93bd'], [0.8, '#2bb8c4'], [1, '#7fe3d4']];
  skyFill(ctx, w, HY, SY + u * 4, stops);
  // horizon haze line
  const hz = ctx.createLinearGradient(0, HY - u * 6, 0, HY + u * 26);
  hz.addColorStop(0, rgba('#ffffff', 0)); hz.addColorStop(0.3, rgba(storm ? '#9aa8b0' : '#f4fbff', 0.55)); hz.addColorStop(1, rgba('#ffffff', 0));
  ctx.fillStyle = hz; ctx.fillRect(0, HY - u * 6, w, u * 32);
  // swell texture in perspective
  const n = Math.round(900 * (w / 1440) + 200);
  for (let i = 0; i < n; i++) {
    const k = Math.pow(rand(), 1.7);
    const y = HY + u * 2 + (SY - HY - u * 6) * k;
    const x = rand() * w;
    const len = u * (5 + k * 70) * (0.5 + rand());
    const th = Math.max(0.5, u * (0.4 + k * 2.6));
    const light = rand() < 0.55;
    ctx.fillStyle = light ? rgba('#e8fbff', (storm ? 0.25 : 0.2) + k * 0.15) : rgba('#06384e', 0.12 + k * 0.1);
    ctx.beginPath(); ctx.ellipse(x, y, len, th, 0, 0, TAU); ctx.fill();
  }
  // whitecaps in storm
  if (storm) {
    for (let i = 0; i < 160; i++) {
      const k = Math.pow(rand(), 1.3), y = HY + (SY - HY) * k, x = rand() * w, len = u * (6 + k * 50);
      ctx.fillStyle = rgba('#e6eef0', 0.5);
      ctx.beginPath(); ctx.moveTo(x - len, y); ctx.quadraticCurveTo(x, y - u * (2 + k * 8), x + len, y); ctx.quadraticCurveTo(x, y - u * (1 + k * 3), x - len, y); ctx.fill();
    }
  }
  // shallow-water reef shading near the shore
  ctx.save(); ctx.globalAlpha = 0.22;
  for (let i = 0; i < 18; i++) {
    const x = rand() * w, y = lerp(SY - u * 60, SY - u * 10, rand());
    ctx.fillStyle = rand() < 0.5 ? '#0f7a8a' : '#c9f2e6';
    ctx.beginPath(); ctx.ellipse(x, y, u * (40 + rand() * 120), u * (4 + rand() * 8), 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function sand(ctx, w, h, L, mood, rand) {
  const { u, SY } = L;
  skyFill(ctx, w, SY, h, [[0, '#b49a72'], [0.05, '#cdb084'], [0.16, '#ecd3a4'], [0.6, '#f2dcae'], [1, '#e2c08a']]);
  // wet sand sheen
  const g = ctx.createLinearGradient(0, SY, 0, SY + u * 55);
  g.addColorStop(0, rgba('#8fb8c0', 0.55)); g.addColorStop(0.5, rgba('#d9e9e6', 0.18)); g.addColorStop(1, rgba('#ffffff', 0));
  ctx.fillStyle = g; ctx.fillRect(0, SY, w, u * 55);
  // ripples
  ctx.lineCap = 'round';
  const nr = Math.round(260 * w / 1440 + 60);
  for (let i = 0; i < nr; i++) {
    const k = Math.pow(rand(), 0.8);
    const y = SY + u * 50 + (h - SY - u * 40) * k, x = rand() * w;
    const len = u * (14 + k * 50);
    ctx.strokeStyle = rgba(rand() < 0.5 ? '#ffffff' : '#a88458', 0.16 + k * 0.08);
    ctx.lineWidth = Math.max(0.6, u * (0.8 + k * 1.4));
    ctx.beginPath(); ctx.moveTo(x - len, y); ctx.quadraticCurveTo(x, y - u * (2 + k * 4), x + len, y + u * 1); ctx.stroke();
  }
  // speckles
  const ns = Math.round(2200 * w / 1440 + 400);
  for (let i = 0; i < ns; i++) {
    const k = rand();
    const y = SY + u * 30 + (h - SY) * k, x = rand() * w;
    ctx.fillStyle = rgba(rand() < 0.5 ? '#8a6a44' : '#fff8e8', 0.25 + rand() * 0.3);
    const r = Math.max(0.5, u * (0.5 + k * 1.4) * rand());
    ctx.fillRect(x, y, r, r);
  }
  // footprints trail towards the sea
  for (let i = 0; i < 14; i++) {
    const k = i / 13;
    const x = lerp(w * 0.08, w * 0.27, k) + (i % 2 ? u * 8 : -u * 8) * (1 - k * 0.5);
    const y = lerp(h * 0.985, SY + u * 30, Math.pow(k, 0.8));
    const s = u * lerp(1, 0.35, k);
    ctx.fillStyle = rgba('#a6845a', 0.45);
    ctx.beginPath(); ctx.ellipse(x, y, 7 * s, 3.2 * s, -0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba('#fff4dc', 0.35);
    ctx.beginPath(); ctx.ellipse(x + 1.5 * s, y + 2 * s, 6 * s, 1.4 * s, -0.3, 0, Math.PI); ctx.fill();
  }
}

function shell(ctx, x, y, s, kind, rand) {
  ctx.save(); ctx.translate(x, y);
  contactShadow(ctx, 0, 2 * s, 16 * s, 5 * s, 0.3);
  if (kind === 0) { // scallop
    ctx.rotate((rand() - 0.5) * 0.6);
    const g = ctx.createLinearGradient(0, -16 * s, 0, 4 * s);
    g.addColorStop(0, '#ffe4d4'); g.addColorStop(1, '#e09a7a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, 4 * s);
    for (let i = 0; i <= 8; i++) { const a = Math.PI + i * Math.PI / 8; ctx.lineTo(Math.cos(a) * 15 * s, Math.sin(a) * 14 * s - 1 * s); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba('#b0644a', 0.6); ctx.lineWidth = Math.max(0.6, s);
    ctx.beginPath(); for (let i = 1; i < 8; i++) { const a = Math.PI + i * Math.PI / 8; ctx.moveTo(0, 3 * s); ctx.lineTo(Math.cos(a) * 14 * s, Math.sin(a) * 13 * s); } ctx.stroke();
  } else if (kind === 1) { // nautilus spiral (an O!)
    const g = ctx.createRadialGradient(-3 * s, -9 * s, 1, 0, -6 * s, 14 * s);
    g.addColorStop(0, '#fff8ec'); g.addColorStop(1, '#d8b48c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -6 * s, 12 * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#a0704a'; ctx.lineWidth = Math.max(0.7, 1.4 * s);
    ctx.beginPath();
    for (let i = 0; i < 60; i++) { const a = i * 0.22, r = 11 * s * Math.exp(-a * 0.12); const px = Math.cos(a) * r, py = -6 * s + Math.sin(a) * r; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    ctx.strokeStyle = rgba('#b06a3a', 0.5);
    ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i * 0.9; ctx.moveTo(Math.cos(a) * 5 * s, -6 * s + Math.sin(a) * 5 * s); ctx.lineTo(Math.cos(a) * 11.5 * s, -6 * s + Math.sin(a) * 11.5 * s); } ctx.stroke();
  } else { // starfish
    ctx.rotate(rand() * TAU);
    ctx.fillStyle = '#ff8a4a';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? 5 : 15) * s; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.6) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.6); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd0a0';
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; for (let j = 1; j < 4; j++) { ctx.beginPath(); ctx.arc(Math.cos(a) * j * 3.5 * s, Math.sin(a) * j * 2.1 * s, 0.9 * s, 0, TAU); ctx.fill(); } }
  }
  ctx.restore();
}

function palmTrunk(ctx, p, rand) {
  const { bx, by, tx, ty, wd } = p;
  const cx = lerp(bx, tx, 0.15) + (tx - bx) * 0.05, cy = lerp(by, ty, 0.55);
  const N = 30;
  const pt = (k) => { const a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k; return [a * bx + b * cx + c * tx, a * by + b * cy + c * ty]; };
  contactShadow(ctx, bx + wd, by + wd * 0.1, wd * 3.4, wd * 0.6, 0.35);
  for (let i = 0; i < N; i++) {
    const k0 = i / N, k1 = (i + 1) / N;
    const [x0, y0] = pt(k0), [x1, y1] = pt(k1);
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const w0 = wd * (1 - k0 * 0.45) * (i === 0 ? 1.4 : 1), w1 = wd * (1 - k1 * 0.45) * 1.06;
    const g = ctx.createLinearGradient(x0 + nx * w0, y0 + ny * w0, x0 - nx * w0, y0 - ny * w0);
    const base = i % 2 ? '#9a7650' : '#8c6a46';
    g.addColorStop(0, shade(base, -0.45)); g.addColorStop(0.35, base); g.addColorStop(0.75, shade(base, 0.25)); g.addColorStop(1, shade(base, -0.2));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * w0 / 2, y0 + ny * w0 / 2); ctx.lineTo(x1 + nx * w1 / 2 + dx * 0.25, y1 + ny * w1 / 2 + dy * 0.25);
    ctx.quadraticCurveTo(x1 + dx * 0.4, y1 + dy * 0.4, x1 - nx * w1 / 2 + dx * 0.25, y1 - ny * w1 / 2 + dy * 0.25);
    ctx.lineTo(x0 - nx * w0 / 2, y0 - ny * w0 / 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba('#3a2614', 0.55); ctx.lineWidth = Math.max(0.6, wd * 0.05);
    ctx.beginPath(); ctx.moveTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2); ctx.quadraticCurveTo(x1 + dx * 0.35, y1 + dy * 0.35, x1 - nx * w1 / 2, y1 - ny * w1 / 2); ctx.stroke();
    // fibre scratches
    ctx.strokeStyle = rgba('#e8cc9a', 0.25); ctx.lineWidth = Math.max(0.5, wd * 0.03);
    ctx.beginPath(); const f = (rand() - 0.5) * 0.6; ctx.moveTo(x0 + nx * w0 * f, y0 + ny * w0 * f); ctx.lineTo(x1 + nx * w1 * f, y1 + ny * w1 * f); ctx.stroke();
  }
  // fibrous crown base
  ctx.fillStyle = '#5a4026';
  ctx.beginPath(); ctx.ellipse(tx, ty + wd * 0.2, wd * 0.75, wd * 0.5, 0, 0, TAU); ctx.fill();
}

function tower(ctx, T, rand) {
  const s = T.s;
  ctx.save(); ctx.translate(T.x, T.y);
  contactShadow(ctx, 10 * s, 2 * s, 110 * s, 14 * s, 0.3);
  const wood = '#d8c2a0', dark = '#8a6e4c';
  // legs with X bracing
  ctx.strokeStyle = dark; ctx.lineCap = 'round';
  ctx.lineWidth = 7 * s;
  const legs = [[-60, 0, -46, -150], [60, 0, 46, -150], [-36, -6, -30, -150], [36, -6, 30, -150]];
  legs.forEach(([a, b, c, d], i) => { ctx.strokeStyle = i > 1 ? shade(dark, -0.25) : wood; ctx.beginPath(); ctx.moveTo(a * s, b * s); ctx.lineTo(c * s, d * s); ctx.stroke(); });
  ctx.lineWidth = 4 * s; ctx.strokeStyle = shade(wood, -0.15);
  ctx.beginPath(); ctx.moveTo(-58 * s, -10 * s); ctx.lineTo(48 * s, -140 * s); ctx.moveTo(58 * s, -10 * s); ctx.lineTo(-48 * s, -140 * s); ctx.stroke();
  // ramp
  ctx.fillStyle = shade(wood, -0.1);
  ctx.beginPath(); ctx.moveTo(-50 * s, -150 * s); ctx.lineTo(-30 * s, -150 * s); ctx.lineTo(-150 * s, 6 * s); ctx.lineTo(-175 * s, 6 * s); ctx.fill();
  ctx.strokeStyle = rgba(dark, 0.7); ctx.lineWidth = 1.5 * s;
  ctx.beginPath(); for (let i = 1; i < 10; i++) { const k = i / 10; ctx.moveTo(lerp(-50, -175, k) * s, lerp(-150, 6, k) * s); ctx.lineTo(lerp(-30, -150, k) * s, lerp(-150, 6, k) * s); } ctx.stroke();
  // platform
  ctx.fillStyle = shade(wood, -0.2); ctx.fillRect(-78 * s, -160 * s, 156 * s, 12 * s);
  // railing
  ctx.strokeStyle = '#f4f0e8'; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(-78 * s, -186 * s); ctx.lineTo(78 * s, -186 * s); for (let i = 0; i <= 8; i++) { ctx.moveTo((-78 + i * 19.5) * s, -186 * s); ctx.lineTo((-78 + i * 19.5) * s, -160 * s); } ctx.stroke();
  // hut
  const hg = ctx.createLinearGradient(-55 * s, 0, 55 * s, 0);
  hg.addColorStop(0, '#f6f2ea'); hg.addColorStop(1, '#c8c0b4');
  ctx.fillStyle = hg; ctx.fillRect(-55 * s, -250 * s, 110 * s, 92 * s);
  ctx.fillStyle = '#d33a32'; ctx.fillRect(-55 * s, -196 * s, 110 * s, 14 * s);
  ctx.fillStyle = '#2b4a66'; ctx.fillRect(-40 * s, -238 * s, 80 * s, 34 * s);
  ctx.fillStyle = rgba('#bfe6ff', 0.5); ctx.beginPath(); ctx.moveTo(-40 * s, -238 * s); ctx.lineTo(-12 * s, -238 * s); ctx.lineTo(-30 * s, -204 * s); ctx.lineTo(-40 * s, -204 * s); ctx.fill();
  // roof
  ctx.fillStyle = '#c42e2a';
  ctx.beginPath(); ctx.moveTo(-72 * s, -246 * s); ctx.lineTo(0, -280 * s); ctx.lineTo(72 * s, -246 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.25); ctx.beginPath(); ctx.moveTo(-72 * s, -246 * s); ctx.lineTo(0, -280 * s); ctx.lineTo(0, -272 * s); ctx.lineTo(-62 * s, -246 * s); ctx.fill();
  // red cross sign -> an X, of course
  ctx.strokeStyle = '#d33a32'; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
  pathX(ctx, 0, -172 * s, 6 * s); ctx.stroke();
  // lifebuoy (an O)
  ctx.lineWidth = 7 * s; ctx.strokeStyle = '#ff6a2a';
  ctx.beginPath(); ctx.arc(58 * s, -210 * s, 12 * s, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.setLineDash([5 * s, 7 * s]); ctx.stroke(); ctx.setLineDash([]);
  // flag pole
  ctx.strokeStyle = '#d8d8d8'; ctx.lineWidth = 2.5 * s;
  ctx.beginPath(); ctx.moveTo(0, -280 * s); ctx.lineTo(0, -340 * s); ctx.stroke();
  ctx.restore();
}

function umbrella(ctx, U, w, h, rand) {
  const s = U.s;
  ctx.save(); ctx.translate(U.x, U.y);
  // shade on the sand
  ctx.fillStyle = rgba('#5a3a20', 0.22);
  ctx.beginPath(); ctx.ellipse(40 * s, 6 * s, 170 * s, 36 * s, 0, 0, TAU); ctx.fill();
  // towel (perspective) with stripes and an X/O motif
  ctx.save(); ctx.translate(-130 * s, 12 * s);
  ctx.beginPath(); ctx.moveTo(-90 * s, 0); ctx.lineTo(80 * s, -16 * s); ctx.lineTo(120 * s, 40 * s); ctx.lineTo(-70 * s, 60 * s); ctx.closePath();
  ctx.fillStyle = '#2a7fd0'; ctx.fill();
  ctx.save(); ctx.clip();
  for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#ffcc33'; const k = i / 9; ctx.beginPath(); ctx.moveTo(lerp(-90, -70, k) * s - 5 * s, lerp(0, 60, k) * s); ctx.lineTo(lerp(80, 120, k) * s + 5 * s, lerp(-16, 40, k) * s); ctx.lineTo(lerp(80, 120, k + 0.05) * s + 5 * s, lerp(-16, 40, k + 0.05) * s); ctx.lineTo(lerp(-90, -70, k + 0.05) * s - 5 * s, lerp(0, 60, k + 0.05) * s); ctx.fill(); }
  ctx.lineWidth = 4 * s; ctx.strokeStyle = '#e83a5a'; ctx.lineCap = 'round';
  pathX(ctx, -10 * s, 22 * s, 10 * s); ctx.stroke();
  ctx.strokeStyle = '#1a4aa0'; ctx.beginPath(); ctx.ellipse(32 * s, 18 * s, 11 * s, 9 * s, -0.1, 0, TAU); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = rgba('#000000', 0.12); ctx.beginPath(); ctx.moveTo(-70 * s, 60 * s); ctx.lineTo(120 * s, 40 * s); ctx.lineTo(120 * s, 44 * s); ctx.lineTo(-70 * s, 64 * s); ctx.fill();
  ctx.restore();
  // beach ball
  const bx = 120 * s, by = 22 * s, br = 22 * s;
  contactShadow(ctx, bx + 6 * s, by + br * 0.9, br * 1.4, br * 0.4, 0.35);
  ['#ff4a4a', '#ffffff', '#3a7aff', '#ffffff', '#ffd23a', '#ffffff'].forEach((c, i) => {
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(bx, by); ctx.arc(bx, by, br, i * TAU / 6 - 0.3, (i + 1) * TAU / 6 - 0.3); ctx.fill();
  });
  const sh = ctx.createRadialGradient(bx - br * 0.4, by - br * 0.4, br * 0.1, bx, by, br);
  sh.addColorStop(0, rgba('#ffffff', 0.5)); sh.addColorStop(0.6, rgba('#ffffff', 0)); sh.addColorStop(1, rgba('#000000', 0.3));
  ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill();
  // cooler
  ctx.fillStyle = '#2f8fd8'; ctx.fillRect(60 * s, -40 * s, 56 * s, 38 * s);
  ctx.fillStyle = '#f4f4f4'; ctx.fillRect(56 * s, -50 * s, 64 * s, 12 * s);
  ctx.fillStyle = rgba('#000000', 0.2); ctx.fillRect(92 * s, -40 * s, 24 * s, 38 * s);
  // pole
  ctx.strokeStyle = '#efe6d6'; ctx.lineWidth = 5 * s;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(18 * s, -300 * s); ctx.stroke();
  // canopy: gores from the apex to a scalloped hem, seen slightly from below
  ctx.translate(18 * s, -300 * s); ctx.rotate(0.08);
  const R = 175 * s, Hh = 70 * s, segs = 10, ry = 26 * s;
  const hem = (a) => [Math.cos(a) * R, Math.sin(a) * ry + 12 * s];
  // underside visible below the front hem
  ctx.fillStyle = '#9a2232';
  ctx.beginPath(); ctx.ellipse(0, 12 * s, R, ry, 0, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = rgba('#5a1020', 0.6); ctx.lineWidth = 1.5 * s;
  ctx.beginPath(); for (let i = 0; i <= segs; i++) { const a = (i / segs) * Math.PI; const [x, y] = hem(a); ctx.moveTo(0, -4 * s); ctx.lineTo(x, y); } ctx.stroke();
  for (let i = 0; i < segs; i++) {
    const a0 = Math.PI + (i / segs) * Math.PI, a1 = Math.PI + ((i + 1) / segs) * Math.PI;
    const [x0, y0] = hem(Math.PI - (a0 - Math.PI)), [x1, y1] = hem(Math.PI - (a1 - Math.PI));
    ctx.beginPath(); ctx.moveTo(0, -Hh);
    ctx.quadraticCurveTo((x0) * 0.55, -Hh * 0.25, x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + 10 * s, x1, y1);
    ctx.quadraticCurveTo(x1 * 0.55, -Hh * 0.25, 0, -Hh);
    const lit = 0.3 - (i / segs) * 0.6;
    ctx.fillStyle = shade(i % 2 ? '#fff8f0' : '#e8344a', lit * 0.55);
    ctx.fill();
  }
  const dg = ctx.createRadialGradient(-R * 0.35, -Hh * 0.6, 0, -R * 0.2, -Hh * 0.2, R * 0.9);
  dg.addColorStop(0, rgba('#ffffff', 0.35)); dg.addColorStop(1, rgba('#ffffff', 0));
  ctx.fillStyle = dg; ctx.beginPath(); ctx.moveTo(0, -Hh); ctx.lineTo(-R, 12 * s); ctx.lineTo(R, 12 * s); ctx.fill();
  ctx.fillStyle = '#efe6d6'; ctx.beginPath(); ctx.arc(0, -Hh, 5 * s, 0, TAU); ctx.fill();
  ctx.restore();
}

function castle(ctx, C) {
  const s = C.s;
  ctx.save(); ctx.translate(C.x, C.y);
  const sandC = '#e2bf86', lit = '#f4d8a4', dk = '#b8925c';
  // moat (O)
  ctx.strokeStyle = rgba('#3aa6c0', 0.7); ctx.lineWidth = 7 * s;
  ctx.beginPath(); ctx.ellipse(0, 0, 120 * s, 26 * s, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.4); ctx.lineWidth = 1.5 * s; ctx.stroke();
  const block = (x, y, bw, bh, crenel) => {
    const g = ctx.createLinearGradient(x - bw / 2, 0, x + bw / 2, 0);
    g.addColorStop(0, lit); g.addColorStop(0.6, sandC); g.addColorStop(1, dk);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - bw / 2, y); ctx.lineTo(x - bw * 0.45, y - bh); ctx.lineTo(x + bw * 0.45, y - bh); ctx.lineTo(x + bw / 2, y); ctx.fill();
    if (crenel) for (let i = 0; i < 3; i++) ctx.fillRect(x - bw * 0.45 + i * bw * 0.36, y - bh - 8 * s, bw * 0.18, 8 * s);
  };
  block(0, 0, 150 * s, 40 * s, false);
  block(-50 * s, -36 * s, 40 * s, 70 * s, true);
  block(50 * s, -36 * s, 40 * s, 62 * s, true);
  block(0, -36 * s, 54 * s, 100 * s, true);
  ctx.fillStyle = '#6a4a2a'; ctx.beginPath(); ctx.arc(0, -8 * s, 13 * s, Math.PI, 0); ctx.lineTo(13 * s, 0); ctx.lineTo(-13 * s, 0); ctx.fill();
  ctx.fillStyle = rgba('#6a4a2a', 0.8); ctx.fillRect(-4 * s, -110 * s, 8 * s, 12 * s); ctx.fillRect(-54 * s, -88 * s, 7 * s, 10 * s);
  // shell decorations
  ctx.fillStyle = '#fff0f0'; [[-30, -14], [28, -16], [-62, -50], [60, -48]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x * s, y * s, 3.5 * s, 0, TAU); ctx.fill(); });
  // flag with an X
  ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(0, -144 * s); ctx.lineTo(0, -190 * s); ctx.stroke();
  ctx.fillStyle = '#ff4a6a'; ctx.beginPath(); ctx.moveTo(0, -190 * s); ctx.lineTo(30 * s, -182 * s); ctx.lineTo(0, -172 * s); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6 * s; pathX(ctx, 10 * s, -181.5 * s, 3.5 * s); ctx.stroke();
  // bucket and spade
  ctx.fillStyle = '#ffcc2a'; ctx.beginPath(); ctx.moveTo(115 * s, -36 * s); ctx.lineTo(150 * s, -36 * s); ctx.lineTo(145 * s, 0); ctx.lineTo(120 * s, 0); ctx.fill();
  ctx.fillStyle = rgba('#000000', 0.15); ctx.fillRect(135 * s, -36 * s, 15 * s, 36 * s);
  ctx.strokeStyle = '#e0302a'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(-150 * s, 4 * s); ctx.lineTo(-108 * s, -40 * s); ctx.stroke();
  ctx.fillStyle = '#e0302a'; ctx.beginPath(); ctx.ellipse(-152 * s, 6 * s, 10 * s, 6 * s, -0.8, 0, TAU); ctx.fill();
  ctx.restore();
}

function sandGrid(ctx, x, y, s) {
  // a tic-tac-toe drawn in the sand with a stick
  ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.42);
  const g = 34 * s;
  const groove = (draw) => {
    ctx.strokeStyle = rgba('#9a7448', 0.55); ctx.lineWidth = 4 * s; draw();
    ctx.save(); ctx.translate(0, 3 * s); ctx.strokeStyle = rgba('#fff4dc', 0.5); ctx.lineWidth = 2 * s; draw(); ctx.restore();
  };
  ctx.lineCap = 'round';
  groove(() => { ctx.beginPath(); ctx.moveTo(-g * 0.5, -g * 1.5); ctx.lineTo(-g * 0.5, g * 1.5); ctx.moveTo(g * 0.5, -g * 1.5); ctx.lineTo(g * 0.5, g * 1.5); ctx.moveTo(-g * 1.5, -g * 0.5); ctx.lineTo(g * 1.5, -g * 0.5); ctx.moveTo(-g * 1.5, g * 0.5); ctx.lineTo(g * 1.5, g * 0.5); ctx.stroke(); });
  groove(() => { pathX(ctx, -g, -g, g * 0.3); ctx.stroke(); pathX(ctx, 0, 0, g * 0.3); ctx.stroke(); pathO(ctx, g, -g, g * 0.32); ctx.stroke(); pathO(ctx, -g, g, g * 0.32); ctx.stroke(); });
  ctx.restore();
}

function torchPole(ctx, T) {
  const s = T.s;
  ctx.save(); ctx.translate(T.x, T.y);
  contactShadow(ctx, 0, 0, 22 * s, 6 * s, 0.35);
  const g = ctx.createLinearGradient(-5 * s, 0, 5 * s, 0); g.addColorStop(0, '#5a3a1a'); g.addColorStop(0.5, '#9a6a3a'); g.addColorStop(1, '#4a2a10');
  ctx.fillStyle = g; ctx.fillRect(-4 * s, -170 * s, 8 * s, 170 * s);
  ctx.fillStyle = '#6a4a26'; ctx.beginPath(); ctx.moveTo(-12 * s, -200 * s); ctx.lineTo(12 * s, -200 * s); ctx.lineTo(7 * s, -168 * s); ctx.lineTo(-7 * s, -168 * s); ctx.fill();
  ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 1.5 * s; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(-11 * s + i, -196 * s + i * 8 * s); ctx.lineTo(11 * s - i, -192 * s + i * 8 * s); } ctx.stroke();
  ctx.restore();
}

function grass(ctx, w, h, L, rand) {
  const { u } = L;
  for (let i = 0; i < 6; i++) grassTuft(ctx, rand() * u * 120, h * (0.95 + rand() * 0.06), u * 60, 9, '#8a9a4a', u, rand, 0.2);
  for (let i = 0; i < 6; i++) grassTuft(ctx, w - rand() * u * 120, h * (0.96 + rand() * 0.05), u * 60, 9, '#8a9a4a', u, rand, -0.2);
}


function waterspout(ctx, w, L) {
  const { u, HY } = L;
  const sx = w * 0.81, top = HY * 0.35, bot = HY + u * 4;
  const N = 18;
  const P = (k, side) => { const y = lerp(top, bot, k), wd = lerp(u * 70, u * 8, Math.pow(k, 0.55)) * (1 + 0.15 * Math.sin(k * 20)); return [sx + Math.sin(k * 4.2 + 1) * u * 30 * k + side * wd, y]; };
  const g = ctx.createLinearGradient(sx - u * 60, 0, sx + u * 60, 0);
  g.addColorStop(0, rgba('#2a343a', 0.85)); g.addColorStop(0.45, rgba('#7a8a90', 0.75)); g.addColorStop(1, rgba('#1e262c', 0.85));
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const [x, y] = P(i / N, -1); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  for (let i = N; i >= 0; i--) { const [x, y] = P(i / N, 1); ctx.lineTo(x, y); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba('#c8d4da', 0.18); ctx.lineWidth = u * 2;
  for (let j = 0; j < 6; j++) { ctx.beginPath(); for (let i = 0; i <= N; i++) { const k = i / N; const [x0] = P(k, -1), [x1, y] = P(k, 1); const x = lerp(x0, x1, 0.5 + 0.45 * Math.sin(k * 9 + j * 1.1)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
  // spray skirt at the sea
  const [bx] = P(1, 0);
  for (let i = 0; i < 6; i++) glowAt(ctx, bx + (i - 2.5) * u * 14, bot - u * 8, u * (40 + i * 6), '#b8c8ce', 0.45);
  // funnel cloud lowering
  glowAt(ctx, sx, top, u * 160, '#20282e', 0.8);
}

// ------------------------------------------------------------------ emissive (after grading)

function emissive(ctx, w, h, L, mood, rand) {
  const { u, HY, SY } = L;
  if (mood === 'day') {
    // sun glitter column
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 160; i++) {
      const k = Math.pow(rand(), 1.4), y = HY + (SY - HY) * k;
      const x = L.sun.x + (rand() - 0.5) * u * (30 + k * 260);
      ctx.fillStyle = rgba('#fff6d8', 0.25 + rand() * 0.4);
      ctx.beginPath(); ctx.ellipse(x, y, u * (3 + k * 18), Math.max(0.6, u * (0.5 + k * 1.5)), 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
    lightPool(ctx, L.sun.x, HY + u * 30, u * 220, u * 40, '#fff2c8', 0.35);
  } else if (mood === 'night' || mood === 'boss' || mood === 'cosmic') {
    const col = mood === 'night' ? '#c8dcff' : mood === 'boss' ? '#ff5a3a' : '#e080ff';
    const mx = mood === 'cosmic' ? w * 0.17 : L.sun.x;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 140; i++) {
      const k = Math.pow(rand(), 1.3), y = HY + (SY - HY) * k;
      const x = mx + (rand() - 0.5) * u * (20 + k * 200);
      ctx.fillStyle = rgba(col, 0.15 + rand() * 0.3);
      ctx.beginPath(); ctx.ellipse(x, y, u * (3 + k * 16), Math.max(0.6, u * (0.4 + k * 1.3)), 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
    // village lights on the islands
    for (let i = 0; i < 12; i++) {
      const right = i > 6;
      const x = right ? lerp(w * 0.7, w * 0.92, rand()) : lerp(w * 0.04, w * 0.24, rand());
      const y = HY - u * (2 + rand() * 14);
      bloom(ctx, x, y, u * 6, '#ffcf7a', 0.7, 0.8);
    }
    // lighthouse lamp + torch pools
    bloom(ctx, L.lighthouse.x, L.lighthouse.y - 103 * L.lighthouse.s, u * 30, '#fff2b0', 0.9, 1);
    L.torches.forEach((T) => lightPool(ctx, T.x, T.y, u * 200, u * 50, mood === 'boss' ? '#ff4a20' : '#ffa040', 0.35));
    // lifeguard hut lamp
    bloom(ctx, L.tower.x, L.tower.y - 220 * L.tower.s, u * 60, '#ffd890', 0.45);
  } else if (mood === 'storm') {
    bloom(ctx, L.lighthouse.x, L.lighthouse.y - 103 * L.lighthouse.s, u * 26, '#fff2b0', 0.9, 1);
  }
}

// ------------------------------------------------------------------ animated layer data

function palmSprites(L, mood, dpr) {
  const key = `beachFronds|${mood}|${Math.round(L.u * 1000)}|${dpr}`;
  return memo(key, () => {
    const out = [];
    for (let v = 0; v < 4; v++) {
      const len = L.u * 250 * dpr;
      const pad = Math.ceil(len * 0.05), W = Math.ceil(len + pad * 2), H = Math.ceil(len * 0.75);
      const col = mc(v < 2 ? '#3f8a2c' : '#2f6e22', mood, 0.2);
      const spr = sprite(`frond|${key}|${v}`, W, H, (c) => {
        const r = rng(500 + v * 31);
        const oy = H * 0.28;
        const droop = len * (0.32 + r() * 0.14);
        const P = (k) => [pad + k * len, oy + droop * k * k];
        const N = 26;
        for (let i = 2; i < N; i++) {
          const k = i / N;
          const [x, y] = P(k);
          const [x2, y2] = P(k + 0.01);
          const ra = Math.atan2(y2 - y, x2 - x);
          const Lf = len * 0.3 * Math.sin(Math.min(1, k * 1.1 + 0.12) * Math.PI * 0.92) * (0.75 + r() * 0.35);
          for (const s of [-1, 1]) {
            if (r() < 0.07) continue;
            const a = ra + s * (0.95 - k * 0.3) + 0.5 * (1 - k * 0.4) + (r() - 0.5) * 0.15;
            const ex = x + Math.cos(a) * Lf, ey = y + Math.sin(a) * Lf + Lf * 0.3;
            const mx = (x + ex) / 2, my = (y + ey) / 2 - Lf * 0.14;
            const wd = Lf * 0.13;
            const nx = -Math.sin(a), ny = Math.cos(a);
            c.beginPath(); c.moveTo(x, y);
            c.quadraticCurveTo(mx + nx * wd, my + ny * wd, ex, ey);
            c.quadraticCurveTo(mx - nx * wd * 0.6, my - ny * wd * 0.6, x, y);
            const lit = s < 0 ? 0.1 + r() * 0.12 : -0.2 - r() * 0.12;
            c.fillStyle = shade(col, lit);
            c.fill();
            c.strokeStyle = rgba(shade(col, lit + 0.25), 0.5); c.lineWidth = Math.max(0.6, Lf * 0.012);
            c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, ex, ey); c.stroke();
          }
        }
        c.strokeStyle = shade(col, 0.35); c.lineWidth = Math.max(1, len * 0.012); c.lineCap = 'round';
        c.beginPath(); for (let i = 0; i <= 20; i++) { const [x, y] = P(i / 20); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
      });
      out.push({ spr, len: len / dpr, pad: pad / dpr, oy: H * 0.28 / dpr, W: W / dpr, H: H / dpr });
    }
    return out;
  });
}

const FRONDS = [-2.95, -2.55, -2.1, -1.65, -1.2, -0.75, -0.3, 0.15, 2.9, 0.55, 2.55];

/** Pre-render each palm crown as two layers (back fronds + coconuts, front fronds). */
function crownSprites(L, p, pi, mood, dpr, sprs, wind) {
  return memo(`beachCrown|${mood}|${Math.round(L.u * 1000)}|${dpr}|${pi}|${Math.round(p.tx)}|${Math.round(p.ty)}`, () => {
    const R = sprs[0].len * p.sz * 1.25 + 4;
    const size = Math.ceil(R * 2 * dpr);
    const layer = (which) => {
      const c = makeCanvas(size, size), g = c.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.translate(R, R);
      FRONDS.forEach((a, i) => {
        const back = i % 3 === 1;
        if ((which === 0) !== back) return;
        const sp = sprs[(i + (back ? 2 : 0)) % 4];
        const ang = a - wind * 0.25 * (Math.cos(a) > 0 ? 1 : -0.4);
        const flip = Math.cos(ang) < 0 ? -1 : 1;
        const s = p.sz * (0.8 + ((i * 37) % 10) / 40);
        g.save(); g.rotate(ang); g.scale(s, s * flip);
        g.drawImage(sp.spr, -sp.pad, -sp.oy, sp.W, sp.H);
        g.restore();
      });
      if (which === 0) {
        const cr = p.wd * 0.42;
        const nut = mc('#6a4a22', mood, 0.2), hl = mc('#a07a44', mood, 0.2);
        [[-0.6, 0.6], [0.5, 0.7], [0, 1.1]].forEach(([dx, dy]) => {
          const x = dx * cr * 1.4, y = dy * cr * 1.2;
          g.fillStyle = nut; g.beginPath(); g.arc(x, y, cr, 0, TAU); g.fill();
          g.fillStyle = hl; g.beginPath(); g.arc(x - cr * 0.3, y - cr * 0.3, cr * 0.4, 0, TAU); g.fill();
        });
      }
      return c;
    };
    return { back: layer(0), front: layer(1), R };
  });
}

function drawCrown(ctx, L, p, pi, t, mood, sprs, wind, dpr) {
  const C = crownSprites(L, p, pi, mood, dpr, sprs, wind);
  const u = L.u, amp = u * (2.5 + wind * 6);
  const bx = Math.sin(t * 0.8 + p.ph) * amp + Math.sin(t * 2.3 + p.ph) * wind * u * 2;
  const by = Math.sin(t * 1.1 + p.ph) * amp * 0.35;
  const fx = Math.sin(t * 0.95 + p.ph + 1.3) * amp * 1.4 + Math.sin(t * 2.9 + p.ph) * wind * u * 3;
  const fy = Math.sin(t * 1.3 + p.ph + 0.7) * amp * 0.45;
  blit(ctx, C.back, p.tx - C.R + bx, p.ty - C.R + by);
  blit(ctx, C.front, p.tx - C.R + fx, p.ty - C.R + fy);
}

const GULLS = memo('beachGulls', () => { const r = rng(42); return Array.from({ length: 6 }, () => ({ x: r(), y: r(), s: 0.6 + r() * 0.6, sp: 0.01 + r() * 0.015, ph: r() * TAU, dir: r() < 0.5 ? -1 : 1 })); });
function gull(ctx, x, y, s, flap, col) {
  const wy = Math.sin(flap) * 10 * s;
  ctx.fillStyle = col; ctx.strokeStyle = shade(col, -0.6); ctx.lineWidth = Math.max(0.8, 1.4 * s); ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-26 * s, -2 * s + wy); ctx.quadraticCurveTo(-12 * s, -10 * s + wy * 0.5, 0, 0);
  ctx.quadraticCurveTo(12 * s, -10 * s + wy * 0.5, 26 * s, -2 * s + wy);
  ctx.quadraticCurveTo(12 * s, -3 * s + wy * 0.3, 0, 4 * s);
  ctx.quadraticCurveTo(-12 * s, -3 * s + wy * 0.3, -26 * s, -2 * s + wy);
  ctx.fill();
  ctx.strokeStyle = rgba('#202020', 0.8); ctx.beginPath(); ctx.moveTo(-26 * s, -2 * s + wy); ctx.lineTo(-20 * s, -4 * s + wy * 0.8); ctx.moveTo(26 * s, -2 * s + wy); ctx.lineTo(20 * s, -4 * s + wy * 0.8); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 1 * s, 8 * s, 3 * s, 0, 0, TAU); ctx.fill();
}

function crab(ctx, x, y, s, t, moving, col) {
  ctx.save(); ctx.translate(x, y);
  contactShadow(ctx, 0, 2 * s, 22 * s, 5 * s, 0.35);
  ctx.strokeStyle = shade(col, -0.25); ctx.lineWidth = 2.2 * s; ctx.lineCap = 'round';
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
    const ph = moving ? Math.sin(t * 18 + i * 2 + (sd > 0 ? 1 : 0)) * 3 * s : 0;
    ctx.beginPath(); ctx.moveTo(sd * 8 * s, -4 * s + i * 2 * s); ctx.lineTo(sd * (16 + i * 2) * s, -10 * s + i * 3 * s + ph); ctx.lineTo(sd * (20 + i * 3) * s, 1 * s + ph * 0.3); ctx.stroke();
  }
  // claws
  const snap = Math.max(0, Math.sin(t * 3)) * 0.4;
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sd * 9 * s, -8 * s); ctx.lineTo(sd * 15 * s, -18 * s); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(sd * 16 * s, -22 * s, 5 * s, 4 * s, sd * 0.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = shade(col, -0.4); ctx.lineWidth = 1.3 * s; ctx.beginPath(); ctx.moveTo(sd * 16 * s, -22 * s); ctx.lineTo(sd * 20 * s, -26 * s - snap * 6 * s); ctx.stroke();
    ctx.lineWidth = 2.2 * s; ctx.strokeStyle = shade(col, -0.25);
  }
  const g = ctx.createRadialGradient(-3 * s, -10 * s, 1, 0, -6 * s, 13 * s);
  g.addColorStop(0, shade(col, 0.35)); g.addColorStop(1, shade(col, -0.2));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -6 * s, 12 * s, 8 * s, 0, 0, TAU); ctx.fill();
  // eyes on stalks
  for (const sd of [-1, 1]) {
    ctx.strokeStyle = shade(col, -0.2); ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(sd * 3 * s, -12 * s); ctx.lineTo(sd * 4 * s, -19 * s); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sd * 4 * s, -20 * s, 2.6 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(sd * 4.4 * s, -20 * s, 1.3 * s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function flame(ctx, x, y, s, t, ph, col) {
  const f = Math.sin(t * 13 + ph) * 0.12 + Math.sin(t * 7.3 + ph * 2) * 0.1;
  bloom(ctx, x, y - 14 * s, 70 * s, col, 0.55 + f * 0.6);
  ctx.save(); ctx.translate(x, y);
  const layer = (sc, c) => {
    ctx.fillStyle = c; ctx.beginPath();
    ctx.moveTo(-9 * sc * s, 0);
    ctx.bezierCurveTo(-12 * sc * s, -18 * sc * s, (f * 20 - 2) * s, -26 * sc * s, f * 30 * s, -44 * sc * s * (1 + f));
    ctx.bezierCurveTo((4 + f * 10) * s, -24 * sc * s, 12 * sc * s, -16 * sc * s, 9 * sc * s, 0);
    ctx.closePath(); ctx.fill();
  };
  layer(1, rgba('#ff5a1a', 0.9)); layer(0.7, rgba('#ffb03a', 0.95)); layer(0.38, rgba('#fff4c0', 1));
  ctx.restore();
}

function waveLine(ctx, w, y, amp, u, t, ph, seed) {
  const n = Math.max(12, Math.ceil(w / (u * 50)));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * (w + u * 40) - u * 20;
    pts.push([x, y + Math.sin(x / (u * 90) + t * 0.9 + ph) * amp + noise1(x / (u * 140) + seed, seed) * amp * 1.5]);
  }
  return pts;
}

// ------------------------------------------------------------------ module

export default {
  id: 'beach',
  name: { en: 'Tropical Beach', sv: 'Tropisk strand' },
  palette: { bg: '#0d4a66', accent: '#ffc94a', ink: '#ffffff' },
  musicStyle: 'tropical',

  drawBack(ctx, w, h, o = {}) {
    const mood = o.mood || 'day';
    const L = layout(w, h);
    const rand = rng((o.seed || 1) * 1013 + 7);
    drawSky(ctx, w, h, L, mood, rand);
    gradedLayer(ctx, w, h, GRADE[mood], (c) => {
      islands(c, w, L, mood, rand);
      sea(c, w, h, L, mood, rand);
      if (mood === 'storm') waterspout(c, w, L);
      sand(c, w, h, L, mood, rand);
      tower(c, L.tower, rand);
      L.palms.forEach((p) => palmTrunk(c, p, rand));
      castle(c, L.castle);
      sandGrid(c, w * (h > w ? 0.5 : 0.36), h * 0.94, L.u);
      L.torches.forEach((T) => torchPole(c, T));
      umbrella(c, L.umb, w, h, rand);
      // shells along the sides
      const sr = rng((o.seed || 1) * 77);
      for (let i = 0; i < 9; i++) {
        const left = i % 2 === 0;
        const x = left ? sr() * w * 0.3 : w - sr() * w * 0.3;
        const y = h * (0.8 + sr() * 0.18);
        shell(c, x, y, L.u * (0.7 + (y / h - 0.8) * 2.5), i % 3, sr);
      }
      grass(c, w, h, L, rand);
      // atmospheric bottom vignette
      vignette(c, w, h, mood === 'day' ? 0.22 : 0.4, '#000000', 0.55);
    });
    emissive(ctx, w, h, L, mood, rand);
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    const L = layout(w, h);
    const { u, HY, SY } = L;
    const dpr = dprOf(ctx);
    const storm = mood === 'storm';
    const wind = storm ? 1 : 0;
    const my = (y) => clamp(y / h);

    if (storm) moodAnim(ctx, w, h, t, u, mood, { sky: [0, HY * 0.95], seed: 4, period: 6 });
    // sparkles on water
    if (mood === 'day') twinkles(ctx, t, u, [L.sun.x - u * 160, L.sun.x + u * 160, HY + u * 4, SY - u * 10], { n: 26, size: 9, color: '#fffbe0', yPow: 1.5 });
    else if (mood === 'night' || mood === 'cosmic') twinkles(ctx, t, u, [(mood === 'cosmic' ? w * 0.17 : L.sun.x) - u * 120, (mood === 'cosmic' ? w * 0.17 : L.sun.x) + u * 120, HY + u * 4, SY - u * 10], { n: 18, size: 7, color: mood === 'cosmic' ? '#ffb0ff' : '#dbe8ff', yPow: 1.5 });

    if (storm) {
      // lighthouse beam
      const lh = L.lighthouse, lx = lh.x, ly = lh.y - 103 * lh.s;
      const a = t * 1.4;
      const reach = Math.cos(a);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const len = u * 600 * Math.abs(reach) + u * 30;
      const dir = reach > 0 ? -1 : 1;
      const bg = ctx.createLinearGradient(lx, ly, lx + dir * len, ly);
      bg.addColorStop(0, rgba('#fff4c0', 0.55)); bg.addColorStop(1, rgba('#fff4c0', 0));
      ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(lx, ly - u * 2); ctx.lineTo(lx + dir * len, ly - u * 26); ctx.lineTo(lx + dir * len, ly + u * 22); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (mood === 'night') {
      const lh = L.lighthouse, lx = lh.x, ly = lh.y - 103 * lh.s;
      const reach = Math.cos(t * 1.1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const len = u * 500 * Math.abs(reach) + u * 20, dir = reach > 0 ? -1 : 1;
      const bg = ctx.createLinearGradient(lx, ly, lx + dir * len, ly);
      bg.addColorStop(0, rgba('#fff4c0', 0.4)); bg.addColorStop(1, rgba('#fff4c0', 0));
      ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(lx, ly - u * 2); ctx.lineTo(lx + dir * len, ly - u * 20); ctx.lineTo(lx + dir * len, ly + u * 18); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // sailboat drifting along the horizon
    if (!storm) {
      const k = ((t * 0.006 + 0.15) % 1);
      const bx = lerp(-u * 60, w + u * 60, k), by = HY + u * 14, s = u * 0.55;
      const bob = Math.sin(t * 1.5) * u * 1.2;
      ctx.save(); ctx.translate(bx, by + bob); ctx.rotate(Math.sin(t * 1.2) * 0.03);
      const hull = mc('#7a4a2a', mood, 0.5), sail = mc('#fffaf0', mood, 0.5), sail2 = mc('#ff7a5a', mood, 0.5);
      ctx.fillStyle = hull; ctx.beginPath(); ctx.moveTo(-40 * s, 0); ctx.lineTo(42 * s, 0); ctx.lineTo(30 * s, 12 * s); ctx.lineTo(-32 * s, 12 * s); ctx.fill();
      ctx.fillStyle = sail; ctx.beginPath(); ctx.moveTo(-2 * s, -4 * s); ctx.lineTo(-2 * s, -88 * s); ctx.quadraticCurveTo(-28 * s, -40 * s, -36 * s, -4 * s); ctx.fill();
      ctx.fillStyle = sail2; ctx.beginPath(); ctx.moveTo(2 * s, -6 * s); ctx.lineTo(2 * s, -74 * s); ctx.quadraticCurveTo(26 * s, -36 * s, 36 * s, -6 * s); ctx.fill();
      ctx.globalAlpha = 0.25; ctx.scale(1, -0.5); ctx.translate(0, -26 * s);
      ctx.fillStyle = sail; ctx.beginPath(); ctx.moveTo(-2 * s, -4 * s); ctx.lineTo(-2 * s, -60 * s); ctx.lineTo(-30 * s, -4 * s); ctx.fill();
      ctx.restore();
    }

    // rolling wave crests moving towards the shore
    const waveCol = storm ? '#dfe8ea' : '#ffffff';
    for (let i = 0; i < 3; i++) {
      const k = ((t / (storm ? 4 : 6.5)) + i / 3) % 1;
      const y = lerp(SY - u * (storm ? 120 : 80), SY - u * 6, Math.pow(k, 1.6));
      const amp = u * (storm ? 6 : 3) * (0.4 + k);
      const pts = waveLine(ctx, w, y, amp, u, t, i * 2.1, i * 3 + 1);
      const a = Math.sin(k * Math.PI) * (storm ? 0.75 : 0.55);
      // shadowed face beneath the crest
      ctx.save();
      ctx.beginPath(); curve(ctx, pts); ctx.lineTo(w + u * 20, y + u * 14 * (0.5 + k)); ctx.lineTo(-u * 20, y + u * 14 * (0.5 + k)); ctx.closePath();
      ctx.fillStyle = rgba(mc(storm ? '#16323a' : '#0f6e8a', mood, 0.65), a * 0.35); ctx.fill();
      ctx.restore();
      curve(ctx, pts);
      ctx.strokeStyle = rgba(mc(waveCol, mood, 0.65), a); ctx.lineWidth = u * (1.5 + k * (storm ? 5 : 3)); ctx.lineCap = 'round'; ctx.stroke();
    }

    // swash: thin sheet of water + lacy foam edge sliding up and down the sand
    const sw = Math.sin(t * 0.55) * 0.5 + 0.5;
    const edgeY = SY + u * (6 + sw * (storm ? 46 : 30));
    const pts = waveLine(ctx, w, edgeY, u * 4, u, t * 0.3, 0.5, 7);
    ctx.beginPath(); ctx.moveTo(-u * 20, SY - u * 4); ctx.lineTo(w + u * 20, SY - u * 4);
    for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = rgba(mc(storm ? '#7a9aa0' : '#9ff0e6', mood, my(SY)), 0.45); ctx.fill();
    curve(ctx, pts);
    ctx.strokeStyle = rgba(mc('#ffffff', mood, my(SY)), 0.85); ctx.lineWidth = u * 3.5; ctx.stroke();
    ctx.save(); ctx.translate(0, -u * 5);
    ctx.setLineDash([u * 6, u * 9, u * 2, u * 7]); ctx.lineDashOffset = -t * u * 6;
    curve(ctx, pts); ctx.strokeStyle = rgba(mc('#ffffff', mood, my(SY)), 0.55); ctx.lineWidth = u * 2; ctx.stroke();
    ctx.setLineDash([]); ctx.restore();

    // palms (crowns sway; storms bend them)
    const sprs = palmSprites(L, mood, dpr);
    L.palms.forEach((p, i) => drawCrown(ctx, L, p, i, t, mood, sprs, wind, dpr));

    // lifeguard flag
    {
      const T = L.tower, s = T.s, fx = T.x, fy = T.y - 340 * s;
      ctx.fillStyle = mc(storm ? '#e03030' : '#f2d23a', mood, 0.3);
      ctx.beginPath(); ctx.moveTo(fx, fy);
      const fl = 42 * s * (storm ? 1.15 : 1);
      for (let i = 0; i <= 8; i++) ctx.lineTo(fx + (i / 8) * fl, fy + Math.sin(t * (storm ? 12 : 5) - i * 0.8) * 3 * s * (i / 8));
      for (let i = 8; i >= 0; i--) ctx.lineTo(fx + (i / 8) * fl, fy + 22 * s + Math.sin(t * (storm ? 12 : 5) - i * 0.8) * 3 * s * (i / 8));
      ctx.fill();
    }

    // gulls
    if (mood === 'day' || mood === 'cosmic' || mood === 'night') {
      const gc = mc('#ffffff', mood, 0.2);
      for (const g of GULLS) {
        const k = (g.x + t * g.sp * g.dir + 10) % 1;
        const x = lerp(-u * 60, w + u * 60, k), y = h * (0.08 + g.y * 0.26) + Math.sin(t * 0.7 + g.ph) * u * 16;
        gull(ctx, x, y, u * g.s * 0.8, t * 6 * g.s + g.ph, gc);
      }
    }

    // crabs scuttling sideways in the foreground
    const cc = mc('#e2482a', mood, 0.95);
    [[0.04, 0.24, 0.965, 0], [0.7, 0.95, 0.975, 3]].forEach(([a, b, yy, ph]) => {
      const cyc = (t * 0.12 + ph * 0.1) % 2;
      const k = cyc < 1 ? cyc : 2 - cyc;
      const kk = clamp((Math.sin(k * Math.PI * 3) * 0.5 + 0.5));
      const pos = lerp(a, b, (k + kk * 0.05));
      crab(ctx, w * pos, h * yy, u * 0.9, t, Math.abs(Math.cos(k * Math.PI * 3)) > 0.2, cc);
    });

    // torches
    if (mood === 'night' || mood === 'boss' || mood === 'cosmic') {
      L.torches.forEach((T, i) => flame(ctx, T.x, T.y - 198 * T.s, T.s, t, i * 3, mood === 'boss' ? '#ff3a1a' : mood === 'cosmic' ? '#d060ff' : '#ff9a3a'));
    }

    if (!storm) moodAnim(ctx, w, h, t, u, mood, { sky: [0, HY * 0.95], seed: 4, period: 6 });
  },

  drawFront(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    const u = unit(w, h);
    moodFront(ctx, w, h, t, u, mood, { floor: [h * 0.74, h], seed: 4, period: 6, angle: 0.35, rainN: 240 });
  },
};
