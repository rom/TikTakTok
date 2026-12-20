// Queen Noughtilus — boss of level 20 (beach in a storm).
// A regal octopus sea queen with a spiral nautilus-shell crown (an O!),
// flowing tentacles that curl into O shapes, coral jewellery and a trident.
import {
  TAU, clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeOutBack, bump, rng, mix, shade, rgba,
  contactShadow, glow, ellipse, eye, brow, mouth,
} from '../kit.js';
import {
  L, blendPose, actT, win, hitFx, ink, pathO, impactFlash, puff, twinkle, shockRing, flicker,
  clipAboveFloor, ribbon, sidePoints, spine,
} from './_kitBoss.js';

const C = {
  body: '#6b3fd0', bodyD: '#2a1166', bodyL: '#b48cff', under: '#f6b3d2', underD: '#c76a9c',
  spot: '#62f3ff', ink: '#1c0b33', lip: '#d81b60', shell: '#f7ead0', stripe: '#c25a2a',
  coral: '#ff5a4f', coralD: '#b3261e', gold: '#f4c74f', goldD: '#9a6a12', pearl: '#fdf6ff',
  sea: '#3fb6d8', foam: '#e9fbff', inkCloud: '#2b1640', iris: '#ffbf2e',
};

// hand: left tentacle tip target (x,y) and curl; tr*: trident placement; face params as kit-ish values.
const POSES = {
  idle: { lean: 0, rise: 0, squash: 0, hTilt: 0, hx: -215, hy: -350, hBend: -50, curlL: 1, trX: 172, trY: 0, trA: 0.04,
    spread: 1, wave: 1, tcurl: 1, crown: 0, brow: 0.25, btilt: -0.05, lid: 0.22, squint: 0, mouth: 'smile', open: 0.1,
    glow: 1, heat: 0, lookY: 0, bounce: 0, blush: 0.35 },
  think: { hx: -40, hy: -318, hBend: -70, curlL: 1.4, hTilt: 0.1, brow: 0.55, btilt: -0.2, lid: 0.35, mouth: 'flat',
    open: 0, lookY: -0.7, wave: 0.7, crown: 0.06 },
  happy: { hx: -210, hy: -410, hBend: -30, rise: -10, brow: 0.65, lid: 0, squint: 0.35, mouth: 'grin', open: 0.45,
    glow: 1.3, wave: 1.5, bounce: 1, blush: 0.7, trA: -0.06 },
  sad: { rise: 18, squash: 0.08, hTilt: -0.12, hx: -120, hy: -190, hBend: 30, curlL: 0.4, spread: 0.85, wave: 0.45,
    tcurl: 0.45, brow: 0.35, btilt: -0.4, lid: 0.45, mouth: 'frown', open: 0, glow: 0.5, lookY: 0.6, trA: -0.12, crown: -0.08 },
  angry: { lean: 0.05, rise: 6, hx: -170, hy: -420, hBend: -60, curlL: 1.6, trA: 0.45, trX: 190, trY: -20,
    brow: -0.6, btilt: 0.45, lid: 0.25, mouth: 'teeth', open: 0, glow: 1.4, heat: 1, wave: 1.9, spread: 1.12, blush: 0 },
  taunt: { lean: -0.05, hx: -112, hy: -228, hBend: -60, curlL: 1.5, hTilt: -0.1, brow: 0.5, btilt: 0.25, lid: 0.38,
    mouth: 'smirk', open: 0, crown: 0.12, glow: 1.1, trA: 0.12, blush: 0.5 },
  surprised: { rise: -16, hx: -230, hy: -470, hBend: -20, curlL: 0.3, brow: 1, btilt: -0.1, lid: 0, mouth: 'o', open: 0.6,
    spread: 1.25, tcurl: 0.6, wave: 1.6, glow: 1.5, trA: -0.2, crown: -0.05 },
  win: { rise: -18, hx: -200, hy: -520, hBend: -10, curlL: 1.2, trY: -110, trA: -0.1, trX: 180, brow: 0.8, lid: 0,
    squint: 0.5, mouth: 'grin', open: 0.75, glow: 1.6, wave: 1.7, bounce: 1.3, blush: 0.8 },
  lose: { rise: 26, squash: 0.1, hTilt: 0.18, lean: 0.04, hx: -90, hy: -150, hBend: 40, curlL: 0.2, trA: 0.42, trX: 200,
    spread: 0.8, wave: 0.3, tcurl: 0.3, brow: 0.4, btilt: -0.45, lid: 0.5, mouth: 'wail', open: 0.4, glow: 0.35,
    crown: 0.35, lookY: 0.7 },
};

// ------------------------------------------------------------------ tentacles
/** Draw a tentacle along spine pts with taper. o: {w0, w1, side (underside), q, dark, suck, hp, bandage} */
function tentacle(ctx, pts, o) {
  const n = pts.length, ws = [];
  for (let i = 0; i < n; i++) { const u = i / (n - 1); ws.push(lerp(o.w0, o.w1, Math.pow(u, 0.85))); }
  const base = o.dark ? shade(o.col || C.body, -0.28) : (o.col || C.body);
  const { L: Lft } = ribbon(ctx, pts, ws);
  const p0 = pts[0], pm = pts[Math.floor(n / 2)];
  const g = ctx.createLinearGradient(p0[0] - 60, p0[1] - 60, pm[0] + 80, pm[1] + 80);
  g.addColorStop(0, shade(base, 0.25)); g.addColorStop(0.5, base); g.addColorStop(1, shade(base, -0.3));
  ctx.fillStyle = g; ctx.fill();
  ink(ctx, C.ink, o.lw || 3.5);
  const q = o.q;
  // underside band
  const under = sidePoints(pts, ws, o.side, 0.5);
  const uw = ws.map((w) => w * 0.42);
  ribbon(ctx, under.map((p) => [p[0], p[1]]), uw);
  ctx.fillStyle = o.dark ? shade(C.under, -0.35) : C.under; ctx.fill();
  ink(ctx, rgba(C.ink, 0.6), 1.6);
  // suckers
  if (q > 0) {
    const step = q > 1 ? 1 : 2;
    const sp = sidePoints(pts, ws, o.side, 0.58);
    for (let i = 2; i < n - 2; i += step) {
      const r = ws[i] * 0.17;
      if (r < 1.6) continue;
      ctx.beginPath(); ctx.ellipse(sp[i][0], sp[i][1], r, r * 0.8, sp[i][2], 0, TAU);
      ctx.fillStyle = o.dark ? shade(C.underD, -0.3) : '#ffd9ea'; ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = o.dark ? rgba(C.ink, 0.6) : C.underD; ctx.stroke();
      if (q > 1) { ctx.beginPath(); ctx.arc(sp[i][0], sp[i][1], r * 0.38, 0, TAU); ctx.fillStyle = rgba(C.underD, 0.8); ctx.fill(); }
    }
  }
  // top highlight + glowing spots
  if (q > 0 && !o.dark) {
    const hi = sidePoints(pts, ws, -o.side, 0.55);
    ctx.beginPath();
    const a = Math.floor(n * 0.08), b = Math.floor(n * 0.7);
    ctx.moveTo(hi[a][0], hi[a][1]);
    for (let i = a + 1; i <= b; i++) ctx.lineTo(hi[i][0], hi[i][1]);
    ink(ctx, rgba('#ffffff', 0.35), 2.5);
    if (o.spots) {
      ctx.fillStyle = rgba(C.spot, 0.85 * o.spots);
      const sp2 = sidePoints(pts, ws, -o.side, 0.2);
      ctx.beginPath();
      for (let i = 1; i < n - 3; i += 3) { ctx.moveTo(sp2[i][0] + ws[i] * 0.08 + 1, sp2[i][1]); ctx.arc(sp2[i][0], sp2[i][1], ws[i] * 0.08 + 1, 0, TAU); }
      ctx.fill();
    }
  }
  if (o.bandage) {
    const i = Math.floor(n * 0.6), p = pts[i], w = ws[i];
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(sidePoints(pts, ws, 1, 0)[i][2]);
    ctx.fillStyle = '#f3e3c4'; ctx.fillRect(-7, -w * 0.62, 14, w * 1.24);
    ctx.strokeStyle = '#a58a5e'; ctx.lineWidth = 1.5; ctx.strokeRect(-7, -w * 0.62, 14, w * 1.24);
    ctx.fillStyle = '#c9a77a'; ctx.fillRect(-3, -3, 2, 2); ctx.fillRect(1, 1, 2, 2);
    ctx.restore();
  }
}

/** Bezier arm from a to b with bend, wave and an O-curl at the tip. */
function armPts(a, b, bend, t, phase, curl, curlDir, n = 14) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l, ny = dx / l;
  const c = [(a[0] + b[0]) / 2 + nx * bend, (a[1] + b[1]) / 2 + ny * bend];
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, w = Math.sin(t * 2.2 + phase + u * 5) * 7 * u;
    const x = (1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0];
    const y = (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1];
    pts.push([x + nx * w, y + ny * w]);
  }
  // curl the tip into an O
  if (curl > 0.05) {
    let p = pts[pts.length - 1], q = pts[pts.length - 2];
    let ang = Math.atan2(p[1] - q[1], p[0] - q[0]), seg = l / n * 0.8;
    const k = 7;
    for (let i = 0; i < k; i++) {
      ang += curlDir * curl * 0.75; seg *= 0.84;
      p = [p[0] + Math.cos(ang) * seg, p[1] + Math.sin(ang) * seg];
      pts.push(p);
    }
  }
  return pts;
}

// ------------------------------------------------------------------ crown / trident / jewellery
function shellCrown(ctx, x, y, r, rot, t, s, q) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  // coral tiara spikes behind the shell
  if (q > 0) {
    for (let i = -3; i <= 3; i++) {
      const a = -Math.PI / 2 + i * 0.34, l = r * (0.95 + (i % 2 ? 0 : 0.35));
      ctx.save(); ctx.rotate(a + Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(-6, r * 0.2); ctx.quadraticCurveTo(-4, -l * 0.6, 0, -l * 1.1); ctx.quadraticCurveTo(4, -l * 0.6, 6, r * 0.2);
      ctx.fillStyle = i % 2 ? C.coralD : C.coral; ctx.fill(); ink(ctx, C.ink, 2);
      ctx.beginPath(); ctx.arc(0, -l * 1.1, 5, 0, TAU); ctx.fillStyle = C.pearl; ctx.fill(); ink(ctx, C.ink, 1.5);
      ctx.restore();
    }
  }
  // shell body: an O with a flared aperture
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI * 0.3, Math.PI * 1.45);
  ctx.quadraticCurveTo(r * 0.5, -r * 1.35, r * 1.12, -r * 0.62);
  ctx.closePath();
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.2);
  g.addColorStop(0, '#fffaf0'); g.addColorStop(0.6, C.shell); g.addColorStop(1, '#d9b98a');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // tiger stripes
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.95 + i * 0.32;
    ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
    ctx.quadraticCurveTo(Math.cos(a + 0.4) * r * 0.75, Math.sin(a + 0.4) * r * 0.75, Math.cos(a + 0.25) * r * 1.1, Math.sin(a + 0.25) * r * 1.1);
  }
  ink(ctx, rgba(C.stripe, 0.85), r * 0.11);
  // aperture pearl lining
  const ag = ctx.createRadialGradient(r * 0.75, -r * 0.6, 2, r * 0.6, -r * 0.5, r * 0.6);
  ag.addColorStop(0, '#ffe8f6'); ag.addColorStop(0.5, '#e8a6d6'); ag.addColorStop(1, rgba('#b06ac9', 0));
  ctx.fillStyle = ag; ctx.fillRect(0, -r * 1.3, r * 1.3, r * 1.1);
  // cracks when damaged
  if (s.hp < 0.7) {
    ctx.beginPath(); ctx.moveTo(-r * 0.9, -r * 0.2); ctx.lineTo(-r * 0.6, -r * 0.1); ctx.lineTo(-r * 0.55, r * 0.2); ctx.lineTo(-r * 0.3, r * 0.25);
    if (s.hp < 0.4) { ctx.moveTo(r * 0.2, r * 0.95); ctx.lineTo(r * 0.3, r * 0.6); ctx.lineTo(r * 0.55, r * 0.5); }
    ink(ctx, '#5a3a1a', 2.5);
  }
  ctx.restore();
  // spiral suture (the O)
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = i * 0.24, rr = r * 0.92 * Math.exp(-0.17 * a);
    const px = Math.cos(a + 2.2) * rr, py = Math.sin(a + 2.2) * rr;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ink(ctx, '#7a3c1a', 3);
  ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI * 0.3, Math.PI * 1.45);
  ctx.quadraticCurveTo(r * 0.5, -r * 1.35, r * 1.12, -r * 0.62); ctx.closePath();
  ink(ctx, C.ink, 4);
  // gloss + central pearl
  ctx.beginPath(); ctx.ellipse(-r * 0.45, -r * 0.5, r * 0.28, r * 0.12, -0.7, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.05, r * 0.05, r * 0.16, 0, TAU);
  const pg = ctx.createRadialGradient(-r * 0.02, -r * 0.02, 1, r * 0.05, r * 0.05, r * 0.16);
  pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, '#c9b8e8');
  ctx.fillStyle = pg; ctx.fill(); ink(ctx, C.ink, 2);
  ctx.restore();
}

function trident(ctx, x, y, ang, len, t, gl, s, q) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  // shaft
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len);
  ink(ctx, C.ink, 13);
  const g = ctx.createLinearGradient(-5, 0, 5, 0);
  g.addColorStop(0, C.goldD); g.addColorStop(0.35, '#fff1b8'); g.addColorStop(1, C.goldD);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len); ink(ctx, g, 8);
  // spiral wrap on shaft
  if (q > 0) {
    ctx.beginPath();
    for (let yy = -len * 0.25; yy > -len * 0.75; yy -= 22) { ctx.moveTo(-4, yy); ctx.lineTo(4, yy - 9); }
    ink(ctx, rgba(C.goldD, 0.9), 2);
  }
  // head
  const hy = -len, bent = s.hp < 0.3 ? 0.35 : 0;
  ctx.translate(0, hy);
  if (gl > 0.05) glow(ctx, 0, -40, 110, C.spot, 0.6 * gl);
  ctx.beginPath();
  ctx.moveTo(-40, -18); ctx.quadraticCurveTo(0, 8, 40, -18);
  ink(ctx, C.ink, 14); ink(ctx, g, 8);
  const prong = (px, ph, rot) => {
    ctx.save(); ctx.translate(px, -18); ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-5, 0); ctx.lineTo(-5, -ph + 14); ctx.lineTo(-13, -ph + 20); ctx.lineTo(0, -ph); ctx.lineTo(13, -ph + 20);
    ctx.lineTo(5, -ph + 14); ctx.lineTo(5, 0); ctx.closePath();
    ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 3);
    ctx.restore();
  };
  prong(-38, 56, -0.08); prong(38, 56, 0.08 + bent); prong(0, 82, 0);
  // gem
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(11, -10); ctx.lineTo(0, 4); ctx.lineTo(-11, -10); ctx.closePath();
  const gg = ctx.createLinearGradient(-10, -24, 10, 4);
  gg.addColorStop(0, '#e6ffff'); gg.addColorStop(0.5, C.spot); gg.addColorStop(1, '#1b7f9c');
  ctx.fillStyle = gg; ctx.fill(); ink(ctx, C.ink, 2.5);
  if (gl > 0.3) twinkle(ctx, 4, -16, 14 * gl, '#ffffff', clamp(gl));
  ctx.restore();
}

function necklace(ctx, cx, cy, w, t, s, q) {
  ctx.beginPath(); ctx.moveTo(cx - w, cy - 14); ctx.quadraticCurveTo(cx, cy + 26, cx + w, cy - 14);
  ink(ctx, C.ink, 6); ink(ctx, C.gold, 3);
  const missing = s.hp < 0.5 ? [1, 4] : [];
  for (let i = 0; i < 7; i++) {
    if (missing.includes(i)) continue;
    const u = i / 6, x = lerp(cx - w * 0.85, cx + w * 0.85, u);
    const y = cy - 14 + Math.sin(u * Math.PI) * 18 + 4;
    const sw = Math.sin(t * 2 + i) * 0.12;
    ctx.save(); ctx.translate(x, y); ctx.rotate(sw);
    if (i === 3) {
      // pendant: a big pearl in a coral setting
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-9, 10); ctx.lineTo(0, 30); ctx.lineTo(9, 10); ctx.closePath();
      ctx.fillStyle = C.coral; ctx.fill(); ink(ctx, C.ink, 2);
      ctx.beginPath(); ctx.arc(0, 16, 8, 0, TAU);
      const pg = ctx.createRadialGradient(-2, 13, 1, 0, 16, 8);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, '#bfb0e0');
      ctx.fillStyle = pg; ctx.fill(); ink(ctx, C.ink, 1.8);
    } else {
      // branching coral sprig
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, 14); ctx.moveTo(0, 7); ctx.lineTo(-6, 13); ctx.moveTo(0, 6); ctx.lineTo(6, 11);
      ink(ctx, C.ink, 6); ink(ctx, i % 2 ? C.coral : '#ff8a6b', 3.4);
      if (q > 1) { ctx.fillStyle = '#ffc2b5'; ctx.fillRect(-1, 2, 1.5, 1.5); }
    }
    ctx.restore();
  }
}

// ------------------------------------------------------------------ draw
function draw(ctx, s) {
  const q = s.quality, t = s.t;
  const P = blendPose(s, POSES);
  const hit = hitFx(s);
  const fl = flicker(s, 2);
  const tPlace = actT(s, 'place'), tAtk = actT(s, 'attack'), tCheer = actT(s, 'cheer');
  const tEnter = actT(s, 'enter'), tDef = actT(s, 'defeat');

  let jump = 0, trGlow = 0;
  if (hit.k > 0) { P.mouth = 'o'; P.open = 0.7; P.brow = lerp(P.brow, 1, hit.k); P.lid = 0; P.hx = lerp(P.hx, -240, hit.k); P.hy = lerp(P.hy, -460, hit.k); P.curlL = lerp(P.curlL, 0.3, hit.k); }
  if (tPlace >= 0) {
    const k = bump(tPlace);
    P.hx = lerp(P.hx, -270, k); P.hy = lerp(P.hy, -330, k); P.curlL = lerp(P.curlL, 0.2, k); P.hBend = lerp(P.hBend, -20, k);
    P.mouth = k > 0.3 ? 'smile' : P.mouth; P.lookY = lerp(P.lookY, 0.2, k);
  }
  if (tAtk >= 0) {
    const up = easeInOut(win(tAtk, 0, 0.35)), sw = easeOut(win(tAtk, 0.35, 0.5)), rec = smooth(win(tAtk, 0.7, 1));
    P.trY = lerp(P.trY, -130, up * (1 - sw)) * (1 - rec) + P.trY * rec;
    P.trA = lerp(lerp(P.trA, -0.25, up), 0.85, sw * (1 - rec));
    P.hx = lerp(P.hx, -250, up * (1 - rec)); P.hy = lerp(P.hy, -470, up * (1 - rec));
    P.brow = lerp(P.brow, -0.7, (up) * (1 - rec)); P.btilt = lerp(P.btilt, 0.5, up * (1 - rec));
    P.mouth = up > 0.3 && rec < 0.5 ? 'open' : P.mouth; P.open = lerp(P.open, 1, up * (1 - rec));
    P.wave = lerp(P.wave, 2.4, up * (1 - rec)); P.spread = lerp(P.spread, 1.2, up * (1 - rec));
    P.lean = lerp(P.lean, 0.08, sw * (1 - rec)); P.heat = lerp(P.heat, 0.6, up * (1 - rec));
    trGlow = up * (1 - rec);
  }
  if (tCheer >= 0) {
    const k = bump(tCheer);
    jump = Math.sin(win(tCheer, 0.1, 0.85) * Math.PI) * 60;
    P.hx = lerp(P.hx, -220, k); P.hy = lerp(P.hy, -520, k); P.trY = lerp(P.trY, -100, k);
    P.mouth = 'grin'; P.open = lerp(P.open, 0.8, k); P.spread = lerp(P.spread, 1.3, k); P.squint = lerp(P.squint, 0.5, k);
  }
  let enterY = 0, sinkY = 0;
  if (tEnter >= 0) {
    enterY = (1 - easeOutBack(win(tEnter, 0, 0.85))) * 660;
    P.hy = lerp(-560, P.hy, smooth(win(tEnter, 0.5, 1))); P.hx = lerp(-200, P.hx, smooth(win(tEnter, 0.5, 1)));
    P.mouth = tEnter > 0.5 ? 'grin' : 'o';
  }
  const defK = tDef >= 0 ? tDef : 0;
  if (tDef >= 0) {
    sinkY = easeIn(win(tDef, 0.25, 0.9)) * 680;
    P.mouth = 'wail'; P.brow = 0.4; P.btilt = -0.5; P.lid = Math.max(P.lid, 0.4); P.trA = lerp(P.trA, -1.4, easeIn(win(tDef, 0, 0.5)));
    P.wave = 0.5; P.glow *= 1 - win(tDef, 0, 0.8) * 0.8;
  }

  const dmg = 1 - s.hp;
  const bodyCol = mix(mix(C.body, '#8a6fb0', dmg * 0.45), '#c2185b', P.heat * 0.35);
  const gA = clamp(P.glow * fl, 0, 2);
  const bob = Math.sin(t * 1.4) * 5 + P.bounce * Math.abs(Math.sin(t * 5)) * 10;
  const by = P.rise - jump - bob + hit.dy + s.breath * 2;
  const bx = hit.dx;
  const lean = P.lean + hit.rot + Math.sin(t * 0.8) * 0.015;
  const sq = 1 - P.squash + s.breath * 0.012;

  ctx.save();
  contactShadow(ctx, 0, 0, 280 - jump, 40, 0.42 * (1 - defK * 0.6));
  // puddle / water at the base
  drawPuddle(ctx, t, q, 1 + defK * 0.6);
  if (tEnter >= 0 || tDef >= 0) { ctx.save(); clipAboveFloor(ctx); ctx.translate(0, enterY + sinkY); }

  if (tAtk >= 0) drawWave(ctx, tAtk, t, q, 0);
  ctx.save();
  ctx.translate(bx, by);
  // pivot lean around the body hub
  ctx.translate(0, -240); ctx.rotate(lean); ctx.translate(0, 240);

  const hubY = -236;
  if (q > 0) drawWater(ctx, t, q, 0, s.hp, 1);
  // ---- back tentacles (dark)
  const lower = [];
  const nT = 8;
  for (let i = 0; i < nT; i++) {
    const u = i / (nT - 1), side = u < 0.5 ? -1 : 1, off = (u - 0.5) * 2;
    const back = i % 2 === 1;
    const x0 = off * 70, y0 = hubY + 30 + Math.abs(off) * -6;
    const a0 = Math.PI / 2 - off * 0.45 * P.spread;
    const ph = i * 1.7;
    const len = back ? 20 : 19;
    const pts = spine(x0, y0, a0, len, 16.5, (j, uu) => {
      const out = -side * (0.05 + Math.abs(off) * 0.035) * P.spread * (uu < 0.55 ? 1 : 0.5);
      const w = Math.sin(t * 1.9 + ph - uu * 6) * 0.07 * P.wave * uu;
      const curl = uu > 0.6 ? -side * 0.95 * P.tcurl * Math.pow((uu - 0.6) / 0.4, 1.3) : 0;
      return out + w + curl;
    });
    for (const p of pts) if (p[1] > -by - 8 && tEnter < 0) p[1] = -by - 8 - (p[1] + by + 8) * 0.12;
    lower.push({ pts, back, side, i });
  }
  for (const tn of lower) if (tn.back) tentacle(ctx, tn.pts, { w0: 46, w1: 5, side: tn.side, q, dark: true, col: bodyCol });

  // ---- right arm (behind trident) & trident
  const trX = P.trX, trBaseY = P.trY + 10;
  const trLen = 560;
  const gripY = trBaseY - 300;
  const trCos = Math.cos(P.trA), trSin = Math.sin(P.trA);
  const grip = [trX + trSin * 300, trBaseY - trCos * 300];
  trident(ctx, trX, trBaseY, P.trA, trLen, t, Math.max(trGlow, gA * 0.25) * (1 - defK), s, q);

  // ---- body hub (where tentacles meet)
  ctx.beginPath(); ctx.ellipse(0, hubY, 98, 60, 0, 0, TAU);
  ctx.fillStyle = shade(bodyCol, -0.15); ctx.fill(); ink(ctx, C.ink, 4);

  // ---- front tentacles
  for (const tn of lower) if (!tn.back) {
    tentacle(ctx, tn.pts, { w0: 50, w1: 5, side: tn.side, q, col: bodyCol, spots: gA * 0.8, bandage: s.hp < 0.3 && tn.i === 6 });
  }
  // right arm wraps the trident
  const shR = [70, -282], shL = [-70, -282];
  const armR = armPts(shR, grip, 40, t, 1, 0, 1, 12);
  tentacle(ctx, armR, { w0: 38, w1: 15, side: -1, q, col: bodyCol, spots: gA * 0.6 });
  // wrap coils around the shaft
  ctx.save(); ctx.translate(grip[0], grip[1]); ctx.rotate(P.trA);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(0, -i * 15 + 10, 16, 7, -0.15, 0, TAU);
    ctx.fillStyle = shade(bodyCol, 0.1 - i * 0.08); ctx.fill(); ink(ctx, C.ink, 2.6);
  }
  ctx.restore();

  // ---- regal frilled ruff behind the head
  const hx = 0, hy = -428;
  ruff(ctx, 0, -318, t, q, gA);
  ctx.save();
  ctx.translate(hx, hy + 120); ctx.rotate(P.hTilt * 0.6); ctx.scale(1 + (1 - sq) * 0.5, sq); ctx.translate(-hx, -(hy + 120));
  drawMantle(ctx, hx, hy, bodyCol, t, s, P, gA, q);
  // crown
  const crownTilt = P.crown + (s.hp < 0.3 ? 0.18 : 0) + Math.sin(t * 1.3) * 0.03;
  let crx = hx + 6 + P.crown * 60, cry = hy - 148 + Math.abs(P.crown) * 30;
  if (tDef >= 0) { const k = easeIn(win(tDef, 0, 0.3)); crx += k * 30; }
  shellCrown(ctx, crx, cry, 62, crownTilt, t, s, q);
  ctx.restore();

  // ---- left arm (gesturing, O-curled tip)
  const hand = [P.hx + Math.sin(t * 1.3) * 8, P.hy + Math.cos(t * 1.1) * 6];
  const armL = armPts(shL, hand, P.hBend, t, 0, P.curlL, 1, 14);
  tentacle(ctx, armL, { w0: 38, w1: 6, side: 1, q, col: bodyCol, spots: gA * 0.6 });

  // necklace on the collar (over arm roots)
  necklace(ctx, 0, -288, 84, t, s, q);
  ctx.restore();

  // ---- drips
  if (q > 0) drawWater(ctx, t, q, by, s.hp, 0);

  // ---- effects
  if (tAtk >= 0) drawWave(ctx, tAtk, t, q, 1);
  if (tEnter >= 0 || tDef >= 0) {
    ctx.restore();
    const k = tEnter >= 0 ? tEnter : tDef;
    splash(ctx, t, k, q, tEnter >= 0 ? 1 - win(tEnter, 0.6, 1) : bump(win(tDef, 0.2, 1)));
    if (tDef >= 0) {
      for (let i = 0; i < (q > 0 ? 9 : 4); i++) {
        const R = rng(40 + i), k2 = win(tDef, 0.25 + R() * 0.2, 1);
        puff(ctx, (R() - 0.5) * 360 * (0.4 + k2), -40 - k2 * (80 + R() * 160), 50 + k2 * 70, C.inkCloud, 0.75 * bump(k2 * 0.9 + 0.1));
      }
      if (tDef > 0.75) {
        // the crown left bobbing on the water
        const k3 = win(tDef, 0.75, 1);
        shellCrown(ctx, 60, -26 - Math.sin(t * 3) * 4 - (1 - k3) * 30, 40, 0.5 + Math.sin(t * 2) * 0.15, t, s, q);
      }
    }
  }
  if (hit.flash > 0) {
    impactFlash(ctx, bx + 20, -380, 240, hit.flash, C.spot, 12, 5);
    for (let i = 0; i < 10; i++) {
      const R = rng(70 + i), a = R() * TAU, d = (1 - hit.flash) * (60 + R() * 140);
      ctx.fillStyle = rgba(C.foam, hit.flash);
      ctx.beginPath(); ctx.arc(bx + Math.cos(a) * d, -380 + Math.sin(a) * d, 4 + R() * 5, 0, TAU); ctx.fill();
    }
  }
  if (tCheer >= 0 && tCheer > 0.75) splashRing(ctx, win(tCheer, 0.75, 1), q);
  ctx.restore();
}

function drawMantle(ctx, x, y, col, t, s, P, gA, q) {
  const wob = (i) => Math.sin(t * 1.6 + i * 1.3) * 2.5;
  const pts = [[0, -150], [72, -134], [112, -66], [118, 10], [104, 72], [74, 112], [0, 126], [-74, 112], [-104, 72], [-118, 10], [-112, -66], [-72, -134]]
    .map(([px, py], i) => [x + px + wob(i), y + py + wob(i + 3)]);
  // blob path
  const n = pts.length;
  const path = new Path2D();
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    path.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  const g = ctx.createRadialGradient(x - 40, y - 70, 10, x, y, 160);
  g.addColorStop(0, shade(col, 0.42)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.5));
  ctx.fillStyle = g; ctx.fill(path);
  ctx.save(); ctx.clip(path);
  if (q > 0) {
    // rim light (storm sea) on the right, darker belly at the bottom
    const rg = ctx.createLinearGradient(x + 70, 0, x + 120, 0);
    rg.addColorStop(0, rgba(C.sea, 0)); rg.addColorStop(1, rgba(C.sea, 0.55));
    ctx.fillStyle = rg; ctx.fillRect(x + 60, y - 160, 70, 300);
    // freckle pattern + bioluminescent spots
    ctx.fillStyle = rgba(C.bodyD, 0.3);
    ctx.beginPath();
    const R = rng(5);
    for (let i = 0; i < 18; i++) { const px = x + (R() - 0.5) * 210, py = y - 130 + R() * 110; ctx.moveTo(px, py); ctx.arc(px, py, 3 + R() * 6, 0, TAU); }
    ctx.fill();
    const pulse = 0.6 + 0.4 * Math.sin(t * 2.3);
    ctx.fillStyle = rgba(C.spot, 0.9 * gA * pulse);
    ctx.beginPath();
    for (let i = 0; i < 9; i++) { const a = -2.6 + i * 0.27, px = x + Math.cos(a) * 92, py = y - 10 + Math.sin(a) * 120; ctx.moveTo(px, py); ctx.arc(px, py, 3.5, 0, TAU); }
    ctx.fill();
  }
  ctx.restore();
  ink(ctx, C.ink, 5);
  ctx.lineWidth = 5; ctx.strokeStyle = C.ink; ctx.stroke(path);
  // wet gloss
  if (q > 0) {
    ctx.beginPath(); ctx.ellipse(x - 50, y - 92, 30, 13, -0.6, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(x - 24, y - 116, 8, 4, -0.5, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
  }
  // earrings (pearl drops swinging)
  for (const side of [-1, 1]) {
    const ex = x + side * 112, ey = y + 34, sw = Math.sin(t * 2.4 + side) * 0.25 + (s.action === 'hit' ? Math.sin(t * 30) * 0.4 : 0);
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(sw);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 18); ink(ctx, C.gold, 2.5);
    ctx.beginPath(); ctx.arc(0, 6, 5, 0, TAU); ctx.fillStyle = C.coral; ctx.fill(); ink(ctx, C.ink, 1.5);
    ctx.beginPath(); ctx.ellipse(0, 26, 8, 10, 0, 0, TAU);
    const pg = ctx.createRadialGradient(-3, 22, 1, 0, 26, 10); pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, '#bba8e0');
    ctx.fillStyle = pg; ctx.fill(); ink(ctx, C.ink, 1.8);
    ctx.restore();
  }
  // ---- face
  const fy = y + 42, look = { x: s.look.x, y: clamp(s.look.y + P.lookY, -1, 1) };
  if (P.blush > 0.05) {
    for (const side of [-1, 1]) {
      const gg = ctx.createRadialGradient(x + side * 70, fy + 36, 1, x + side * 70, fy + 36, 24);
      gg.addColorStop(0, rgba('#ff7ab8', 0.55 * P.blush)); gg.addColorStop(1, rgba('#ff7ab8', 0));
      ctx.fillStyle = gg; ctx.fillRect(x + side * 70 - 24, fy + 12, 48, 48);
    }
  }
  for (const side of [-1, 1]) {
    eye(ctx, x + side * 42, fy, {
      r: 28, look, blink: s.blink, lidTop: P.lid, lidAngle: (P.btilt > 0.2 ? P.btilt * 0.5 : 0) * side,
      squint: P.squint, skin: shade(col, 0.1), ink: C.ink, irisColor: C.iris, iris: 0.6, pupil: 0.45, lash: true,
    });
    // eye shadow
    if (q > 0) {
      ctx.beginPath(); ctx.arc(x + side * 42, fy, 34, Math.PI * 1.1, Math.PI * 1.9); ink(ctx, rgba('#3ad0e6', 0.7), 4);
    }
    brow(ctx, x + side * 44, fy - 46, 50, P.brow, P.btilt, side, C.bodyD, 7);
  }
  // beauty spot
  ctx.beginPath(); ctx.arc(x + 62, fy + 52, 3.5, 0, TAU); ctx.fillStyle = C.bodyD; ctx.fill();
  mouth(ctx, x, fy + 56, 50, P.mouth, Math.max(P.open, s.talk), { ink: C.ink, inside: '#4a0f2f', tongue: '#ff7fa6' });
  // lipstick accent on closed mouths
  if (['smile', 'smirk', 'flat', 'frown'].includes(P.mouth) && Math.max(P.open, s.talk) < 0.15) {
    ctx.save(); ctx.globalAlpha *= 0.9;
    mouth(ctx, x, fy + 56, 50, P.mouth, 0, { ink: C.lip });
    ctx.restore();
  }
  // sad: a sea-water tear
  if (P.mouth === 'frown' || P.mouth === 'wail') {
    const life = (t * 0.6) % 1;
    ctx.beginPath(); ctx.ellipse(x - 48, fy + 30 + life * 40, 4, 6, 0, 0, TAU); ctx.fillStyle = rgba(C.spot, 0.85 * (1 - life)); ctx.fill();
  }
  // band-aid when hurt
  if (s.hp < 0.5) {
    ctx.save(); ctx.translate(x + 78, y - 20); ctx.rotate(0.5);
    ctx.fillStyle = '#f3d6b0'; ctx.fillRect(-16, -6, 32, 12); ctx.fillStyle = '#e2b98a'; ctx.fillRect(-5, -6, 10, 12);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.strokeRect(-16, -6, 32, 12);
    ctx.restore();
  }
}

function ruff(ctx, x, y, t, q, gA) {
  const n = 9;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI + 0.15 + (i / (n - 1)) * (Math.PI - 0.3), rr = (pass ? 168 : 200) + Math.sin(t * 1.8 + i) * 5;
      const a0 = a - 0.2, a1 = a + 0.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a0) * rr * 0.9, y + Math.sin(a0) * rr * 0.9);
      ctx.quadraticCurveTo(x + Math.cos(a) * rr * 1.12, y + Math.sin(a) * rr * 1.12, x + Math.cos(a1) * rr * 0.9, y + Math.sin(a1) * rr * 0.9);
      ctx.closePath();
      const g = ctx.createRadialGradient(x, y, 20, x, y, rr);
      g.addColorStop(0, pass ? '#2d1a6a' : '#16314f'); g.addColorStop(0.75, pass ? '#7d4bd8' : '#2a8fb0'); g.addColorStop(1, pass ? '#d9a6ff' : '#7ff0ff');
      ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 2.5);
      if (q > 0) {
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 40, y + Math.sin(a) * 40); ctx.lineTo(x + Math.cos(a) * rr * 0.98, y + Math.sin(a) * rr * 0.98);
        ink(ctx, rgba(pass ? '#f0d8ff' : '#c8fbff', 0.5), 2);
      }
    }
  }
  if (q > 0) {
    ctx.fillStyle = rgba(C.spot, 0.8 * gA);
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const a = -Math.PI + 0.15 + (i / (n - 1)) * (Math.PI - 0.3), px = x + Math.cos(a) * 168, py = y + Math.sin(a) * 168; ctx.moveTo(px + 4, py); ctx.arc(px, py, 4, 0, TAU); }
    ctx.fill();
  }
}

function drawPuddle(ctx, t, q, k) {
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 300 * k);
  g.addColorStop(0, rgba(C.sea, 0.35)); g.addColorStop(0.7, rgba(C.sea, 0.15)); g.addColorStop(1, rgba(C.sea, 0));
  ctx.save(); ctx.scale(1, 0.16); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 300 * k, 0, TAU); ctx.fill(); ctx.restore();
  if (q > 0) for (let i = 0; i < 2; i++) {
    const life = (t * 0.4 + i * 0.5) % 1;
    ctx.beginPath(); ctx.ellipse(0, -2, 120 + life * 180, (120 + life * 180) * 0.14, 0, 0, TAU);
    ctx.lineWidth = 2; ctx.strokeStyle = rgba(C.foam, 0.35 * (1 - life)); ctx.stroke();
  }
}

function drawWater(ctx, t, q, by, hp, layer) {
  if (layer === 0) {
  // drips falling from tentacles / chin
  const n = q > 1 ? 9 : 4;
  for (let i = 0; i < n; i++) {
    const R = rng(90 + i), x = (R() - 0.5) * 380, y0 = -120 - R() * 300 + by, sp = 0.5 + R() * 0.5;
    const life = (t * sp + R()) % 1;
    const y = y0 + life * life * 260;
    if (y > -4) continue;
    ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.quadraticCurveTo(x + 5, y, x, y + 4); ctx.quadraticCurveTo(x - 5, y, x, y - 9);
    ctx.fillStyle = rgba('#c6f6ff', 0.8 * (1 - life * 0.5)); ctx.fill();
  }
  return;
  }
  // bubbles rising (more when hurt)
  const nb = (q > 1 ? 10 : 5) + (hp < 0.4 ? 6 : 0);
  ctx.lineWidth = 1.8;
  const ga0 = ctx.globalAlpha;
  for (let i = 0; i < nb; i++) {
    const R = rng(130 + i), x0 = (R() - 0.5) * 460, sp = 0.15 + R() * 0.25, r = 3 + R() * 7;
    const life = (t * sp + R()) % 1;
    const x = x0 + Math.sin(t * 2 + i) * 8, y = -20 - life * 620;
    ctx.globalAlpha = ga0 * bump(life) * 0.9;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.strokeStyle = '#d8fbff'; ctx.stroke();
    ctx.fillStyle = 'rgba(200,250,255,0.15)'; ctx.fill();
    ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
  }
  ctx.globalAlpha = ga0;
}

function drawWave(ctx, tA, t, q, layer) {
  // charging: water spirals up the trident
  if (tA < 0.4) {
    if (layer === 0) return;
    const k = win(tA, 0.05, 0.38);
    for (let i = 0; i < (q > 0 ? 14 : 6); i++) {
      const a = t * 5 + i * 0.45, y = -100 - ((i * 40 + t * 300) % 560) * k;
      const x = 180 + Math.cos(a) * 30;
      ctx.fillStyle = rgba(C.foam, 0.8 * k); ctx.beginPath(); ctx.arc(x, y, 4 + (i % 3), 0, TAU); ctx.fill();
    }
    return;
  }
  const k = win(tA, 0.38, 1);
  const rise = easeOut(win(k, 0, 0.35)), fall = easeIn(win(k, 0.55, 1));
  const h = 620 * rise * (1 - fall * 0.85), crestX = lerp(-40, 330, easeOut(win(k, 0, 0.8)));
  if (layer === 0) {
  if (h > 4) {
    ctx.save();
    ctx.globalAlpha *= 1 - fall * 0.8;
    // tidal wave body
    ctx.beginPath();
    ctx.moveTo(-340, 0);
    ctx.bezierCurveTo(-260, -h * 0.4, crestX - 260, -h * 1.05, crestX, -h);
    ctx.bezierCurveTo(crestX + 70, -h * 0.98, crestX + 90, -h * 0.75, crestX + 40, -h * 0.66);
    ctx.bezierCurveTo(crestX + 10, -h * 0.75, crestX - 30, -h * 0.68, crestX - 10, -h * 0.55);
    ctx.bezierCurveTo(crestX + 30, -h * 0.3, crestX + 140, -h * 0.1, crestX + 200, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -h, 0, 0);
    g.addColorStop(0, '#b9f4ff'); g.addColorStop(0.3, '#3fc0dd'); g.addColorStop(1, '#14507a');
    ctx.fillStyle = g; ctx.fill(); ink(ctx, '#0b2e4a', 4);
    // foam crest
    ctx.beginPath();
    ctx.moveTo(crestX - 200, -h * 0.92); ctx.quadraticCurveTo(crestX - 60, -h * 1.06, crestX + 40, -h * 0.97);
    ink(ctx, C.foam, 12);
    if (q > 0) {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) { const yy = -h * (0.25 + i * 0.13); ctx.moveTo(-250 + i * 40, yy); ctx.quadraticCurveTo(crestX - 120, yy - 20, crestX - 30 - i * 10, yy + 10); }
      ink(ctx, rgba('#ffffff', 0.35), 3);
    }
    ctx.restore();
  }
  return;
  }
  // spray droplets
  const n = q > 0 ? 22 : 8;
  for (let i = 0; i < n; i++) {
    const R = rng(170 + i), v = 0.5 + R();
    const x = crestX + (R() - 0.3) * 160 + k * 160 * v, y = -h + (R() - 0.5) * 80 - bump(k) * 120 * v + k * k * 200;
    ctx.fillStyle = rgba(C.foam, 0.9 * (1 - k * 0.7)); ctx.beginPath(); ctx.arc(x, y, 3 + R() * 6, 0, TAU); ctx.fill();
  }
  // ink cloud
  for (let i = 0; i < (q > 0 ? 9 : 4); i++) {
    const R = rng(200 + i), kk = win(k, R() * 0.2, 1);
    puff(ctx, 120 + (R() - 0.4) * 160 + kk * 220 * (R() + 0.2), -120 - R() * 140 - kk * 30, 40 + kk * 90, C.inkCloud, 0.85 * bump(kk * 0.85 + 0.15));
  }
  impactFlash(ctx, 230, -480, 200, 1 - win(k, 0, 0.2), C.spot, 10, 7);
}

function splash(ctx, t, k, q, a) {
  if (a <= 0.01) return;
  const n = q > 0 ? 20 : 8;
  for (let i = 0; i < n; i++) {
    const R = rng(300 + i), dir = (R() - 0.5) * 2, v = 0.6 + R() * 0.8;
    const x = dir * (60 + k * 260 * v), y = -k * 400 * v + k * k * 420 * v;
    if (y > 0) continue;
    ctx.fillStyle = rgba(C.foam, 0.9 * a); ctx.beginPath(); ctx.arc(x, y, 4 + R() * 7, 0, TAU); ctx.fill();
  }
  // water column / foam ring at the surface
  ctx.save(); ctx.globalAlpha *= a;
  ctx.beginPath(); ctx.ellipse(0, -4, 260, 34, 0, 0, TAU);
  ctx.fillStyle = rgba(C.sea, 0.55); ctx.fill();
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) { const u = i / 24, x = -260 + u * 520, y = -8 - Math.abs(Math.sin(u * 18 + t * 6)) * 18 * bump(u); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ink(ctx, C.foam, 6);
  ctx.restore();
}

function splashRing(ctx, k, q) {
  shockRing(ctx, 0, -4, 420, k, C.foam, 8);
  for (let i = 0; i < (q > 0 ? 12 : 5); i++) {
    const R = rng(400 + i), dir = (R() - 0.5) * 2;
    ctx.fillStyle = rgba(C.foam, 1 - k);
    ctx.beginPath(); ctx.arc(dir * (80 + k * 200), -bump(k) * 90 * (0.5 + R()), 4 + R() * 4, 0, TAU); ctx.fill();
  }
}

export default {
  id: 'noughtilus',
  name: L('Queen Noughtilus', 'Drottning Nollilus'),
  title: L('Empress of the Stormy Tides', 'Kejsarinna över de stormiga tidvattnen'),
  bio: L(
    'Queen Noughtilus rules the storm-swept shallows from a throne of coral, and her spiral shell crown is the most perfect O in all the seven seas. She has eight arms, so she always thinks she should get eight moves.',
    'Drottning Nollilus härskar över de stormpiskade grunden från en tron av korall, och hennes spiralformade snäckkrona är den mest perfekta nollan i alla sju haven. Hon har åtta armar, så hon tycker att hon borde få åtta drag.',
  ),
  lines: {
    greet: {
      en: ['Kneel before the tide, little landling.', 'Welcome to my royal splash zone.', 'Eight arms, one crown, zero mercy.', 'The sea has spoken: O goes first.', 'Mind the puddles, darling.'],
      sv: ['Böj knä för tidvattnet, lilla landkrabba.', 'Välkommen till min kungliga plaskzon.', 'Åtta armar, en krona, noll nåd.', 'Havet har talat: nollan börjar.', 'Akta pölarna, älskling.'],
    },
    taunt: {
      en: ['Swept away, aren\'t we?', 'Another wave crashes on your hopes.', 'Ink-credible move, if I say so myself.', 'Shell-shocked? You should be.', 'I have more arms than you have ideas.'],
      sv: ['Lite bortspolad, va?', 'Ännu en våg sköljer över dina förhoppningar.', 'Bläck-taculärt drag, om jag får säga det själv.', 'Skalchockad? Det borde du vara.', 'Jag har fler armar än du har idéer.'],
    },
    worried: {
      en: ['Low tide… I do not care for low tide.', 'Who let this landling get so clever?', 'My crown is slipping!', 'Squid-dle me this… how did you do that?', 'Ahem. A queen does not panic. She… bubbles.'],
      sv: ['Lågvatten… jag gillar inte lågvatten.', 'Vem lät den här landkrabban bli så smart?', 'Min krona glider!', 'Bläckfisk och bläckfasa… hur gjorde du det?', 'Ehum. En drottning får inte panik. Hon… bubblar.'],
    },
    lose: {
      en: ['Glub… glub… I shall return with the tide!', 'Abdicating… temporarily!', 'My crown! Somebody fetch my crown!', 'Fine. Have the beach. Keep the sand.', 'This calls for an ink-quiry!'],
      sv: ['Glubb… glubb… jag återvänder med tidvattnet!', 'Jag abdikerar… tillfälligt!', 'Min krona! Någon hämta min krona!', 'Okej. Ta stranden. Behåll sanden.', 'Det här kräver en bläck-utredning!'],
    },
    win: {
      en: ['Bow to the Queen of the Tides!', 'Washed up, washed out, wiped off the board!', 'Another loyal subject for my coral court.', 'The ocean always wins, darling.', 'Long live the O!'],
      sv: ['Buga för tidvattnets drottning!', 'Uppspolad, urtvättad, bortsopad från brädet!', 'Ännu en trogen undersåte till mitt korallhov.', 'Havet vinner alltid, älskling.', 'Länge leve nollan!'],
    },
  },
  color: '#7c4dff',
  boss: true,
  height: 640,
  width: 580,
  head: { x: 0, y: -410, r: 108 },
  draw,
};
