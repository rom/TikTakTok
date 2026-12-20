// XOXO the Infinite — megaboss of level 40 (cosmic lounge).
// A colossal cosmic dragon whose scales are tiny X and O glyphs: a nebula
// body coiled on the floor, starry wings, horns, glowing slit eyes, a crown of
// light and orbiting X/O constellations.
import {
  TAU, clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeOutBack, bump, rng, mix, shade, rgba,
  contactShadow, glow,
} from '../kit.js';
import {
  L, blendPose, actT, win, hitFx, ink, pathX, pathO, pathCrack, impactFlash, puff, twinkle, shockRing,
  flicker, clipAboveFloor, ribbon, sidePoints,
} from './_kitBoss.js';

const C = {
  deep: '#120a33', base: '#3a1f8f', mid: '#6a34d6', light: '#a77bff', mag: '#ff5ad9', cyan: '#46e8ff',
  ink: '#0b0620', belly: '#f3c9ff', bellyD: '#9a6ad6', horn: '#f6efe2', hornD: '#9b8bb8', gold: '#ffd86b',
  eye: '#7ff8ff', hot: '#ff4a6a', white: '#ffffff',
};

const POSES = {
  idle: { hx: 0, hy: 0, hTilt: 0, jaw: 0.05, curve: 0.35, brow: 0, btilt: 0.15, lid: 0.2, squint: 0, eye: 1,
    pupil: 1, wing: 0.85, flap: 1, shL: 0.5, elL: 1.9, shR: 0.5, elR: 1.9, glow: 1, heat: 0, cool: 0, crown: 1,
    lookY: 0, bounce: 0, sway: 1, coil: 0 },
  think: { hx: -24, hTilt: -0.14, shR: -0.2, elR: 2.5, brow: 0.5, btilt: -0.15, lid: 0.35, curve: 0, lookY: -0.7,
    wing: 0.6, flap: 0.6, crown: 0.9 },
  happy: { hy: -12, jaw: 0.4, curve: 1, brow: 0.5, btilt: -0.1, lid: 0, squint: 0.45, wing: 1.1, flap: 1.6,
    glow: 1.3, crown: 1.3, bounce: 1, shL: 1.0, elL: 1.2, shR: 1.0, elR: 1.2 },
  sad: { hy: 46, hx: 10, hTilt: 0.14, jaw: 0.05, curve: -0.8, brow: 0.3, btilt: -0.45, lid: 0.5, wing: 0.35,
    flap: 0.3, glow: 0.55, cool: 1, crown: 0.4, lookY: 0.7, shL: 0.15, elL: 0.6, shR: 0.15, elR: 0.6, sway: 0.5 },
  angry: { hy: 26, hx: 8, jaw: 0.55, curve: -0.6, brow: -0.7, btilt: 0.55, lid: 0.25, pupil: 0.6, wing: 1.25,
    flap: 2, glow: 1.45, heat: 1, crown: 1.2, shL: 1.1, elL: 2.2, shR: 1.1, elR: 2.2 },
  taunt: { hx: 16, hTilt: 0.15, jaw: 0.1, curve: 0.75, brow: 0.2, btilt: 0.3, lid: 0.4, shL: 0.9, elL: 2.6,
    wing: 0.95, crown: 1.1 },
  surprised: { hy: -34, jaw: 0.8, curve: 0, brow: 1, btilt: -0.15, lid: 0, eye: 1.35, pupil: 1.6, wing: 1.35,
    flap: 1.8, glow: 1.4, shL: 1.5, elL: 0.8, shR: 1.5, elR: 0.8, crown: 1.3 },
  win: { hy: -50, hTilt: -0.05, jaw: 0.95, curve: 0.8, brow: 0.7, btilt: -0.1, lid: 0, squint: 0.55, wing: 1.45,
    flap: 2.2, glow: 1.7, crown: 1.8, bounce: 1.2, shL: 2.2, elL: 0.6, shR: 2.2, elR: 0.6, coil: 1 },
  lose: { hy: 80, hx: -14, hTilt: -0.25, jaw: 0.35, curve: -1, brow: 0.35, btilt: -0.5, lid: 0.6, wing: 0.25,
    flap: 0.2, glow: 0.35, cool: 0.8, crown: 0.2, lookY: 0.8, shL: 0.05, elL: 0.3, shR: 0.05, elR: 0.3, sway: 0.3 },
};

// ------------------------------------------------------------------ helpers
function bez(p0, p1, p2, p3, n, out) {
  for (let i = 0; i <= n; i++) {
    const u = i / n, v = 1 - u;
    out.push([v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0],
      v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1]]);
  }
  return out;
}

/** Nebula tube with glyph scales. */
function tube(ctx, pts, ws, o) {
  const q = o.q, n = pts.length;
  const path = new Path2D();
  {
    const Lp = sidePoints(pts, ws, 1, 1), Rp = sidePoints(pts, ws, -1, 1);
    path.moveTo(Lp[0][0], Lp[0][1]);
    for (let i = 1; i < n - 1; i++) path.quadraticCurveTo(Lp[i][0], Lp[i][1], (Lp[i][0] + Lp[i + 1][0]) / 2, (Lp[i][1] + Lp[i + 1][1]) / 2);
    path.lineTo(Lp[n - 1][0], Lp[n - 1][1]);
    const tip = pts[n - 1], pr = pts[n - 2], tl = Math.hypot(tip[0] - pr[0], tip[1] - pr[1]) || 1, ce = ws[n - 1] * 0.7 / tl;
    path.bezierCurveTo(Lp[n - 1][0] + (tip[0] - pr[0]) * ce, Lp[n - 1][1] + (tip[1] - pr[1]) * ce, Rp[n - 1][0] + (tip[0] - pr[0]) * ce, Rp[n - 1][1] + (tip[1] - pr[1]) * ce, Rp[n - 1][0], Rp[n - 1][1]);
    for (let i = n - 2; i > 0; i--) path.quadraticCurveTo(Rp[i][0], Rp[i][1], (Rp[i][0] + Rp[i - 1][0]) / 2, (Rp[i][1] + Rp[i - 1][1]) / 2);
    path.lineTo(Rp[0][0], Rp[0][1]);
    // rounded start cap
    const a = pts[0], b = pts[1], al = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ae = ws[0] * 0.7 / al;
    path.bezierCurveTo(Rp[0][0] - (b[0] - a[0]) * ae, Rp[0][1] - (b[1] - a[1]) * ae, Lp[0][0] - (b[0] - a[0]) * ae, Lp[0][1] - (b[1] - a[1]) * ae, Lp[0][0], Lp[0][1]);
    path.closePath();
  }
  const g = ctx.createLinearGradient(o.gx0 ?? -200, o.gy0 ?? -600, o.gx1 ?? 200, o.gy1 ?? 0);
  g.addColorStop(0, o.c0); g.addColorStop(0.5, o.c1); g.addColorStop(1, o.c2);
  ctx.fillStyle = g; ctx.fill(path);
  ctx.save(); ctx.clip(path);
  if (q > 1 && o.nebula) {
    for (const [px, py, r, c] of o.nebula) {
      const ng = ctx.createRadialGradient(px, py, 0, px, py, r);
      ng.addColorStop(0, rgba(c, 0.45 * o.ga)); ng.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = ng; ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
  // shadow side + rim side
  if (q > 0) {
    const sh = sidePoints(pts, ws, o.shadeSide || 1, 0.75);
    ctx.beginPath(); ctx.moveTo(sh[0][0], sh[0][1]); for (let i = 1; i < n; i++) ctx.lineTo(sh[i][0], sh[i][1]);
    ctx.lineWidth = ws[0] * 0.5; ctx.strokeStyle = rgba(C.deep, 0.45); ctx.lineCap = 'round'; ctx.stroke();
    const rm = sidePoints(pts, ws, -(o.shadeSide || 1), 0.86);
    ctx.beginPath(); ctx.moveTo(rm[0][0], rm[0][1]); for (let i = 1; i < n; i++) ctx.lineTo(rm[i][0], rm[i][1]);
    ctx.lineWidth = 5; ctx.strokeStyle = rgba(C.cyan, 0.6 * o.ga); ctx.stroke();
  }
  // belly plates
  if (o.belly) {
    const bw = ws.map((w) => w * 0.46);
    ribbon(ctx, pts.slice(o.belly[0], o.belly[1]), bw.slice(o.belly[0], o.belly[1]));
    const bg = ctx.createLinearGradient(-60, 0, 60, 0);
    bg.addColorStop(0, C.bellyD); bg.addColorStop(0.45, C.belly); bg.addColorStop(1, C.bellyD);
    ctx.fillStyle = bg; ctx.fill(); ink(ctx, rgba(C.ink, 0.6), 2);
    ctx.beginPath();
    const bl = sidePoints(pts, bw, 1, 1), br = sidePoints(pts, bw, -1, 1);
    for (let i = o.belly[0] + 1; i < o.belly[1] - 1; i++) {
      const a = bl[i], b = br[i];
      ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((a[0] + b[0]) / 2 + 0, (a[1] + b[1]) / 2 + 6, b[0], b[1]);
    }
    ink(ctx, rgba(C.bellyD, 0.9), 2);
  }
  // X / O glyph scales
  if (q > 0) {
    const xs = new Path2D(), os = new Path2D();
    const fr = o.belly ? [-0.78, -0.6, 0.6, 0.78] : [-0.66, -0.33, 0, 0.33, 0.66];
    const step = q > 1 ? 1 : 2;
    for (let i = 1; i < n - 1; i += step) {
      const p = pts[i], a = pts[i - 1], b = pts[i + 1];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      for (let j = 0; j < fr.length; j++) {
        const f = fr[j] + ((i % 2) ? 0.1 : -0.1) * (o.belly ? 0 : 1);
        const w = ws[i] / 2 * f;
        const x = p[0] - dy * w, y = p[1] + dx * w, r = ws[i] * 0.055 * (1 - Math.abs(f) * 0.35);
        if (r < 1.2) continue;
        if ((i + j) % 2) { xs.moveTo(x - r, y - r); xs.lineTo(x + r, y + r); xs.moveTo(x + r, y - r); xs.lineTo(x - r, y + r); }
        else { os.moveTo(x + r, y); os.arc(x, y, r, 0, TAU); }
      }
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = 2; ctx.strokeStyle = rgba(C.cyan, 0.5 * o.ga + 0.15); ctx.stroke(xs);
    ctx.strokeStyle = rgba(C.mag, 0.5 * o.ga + 0.15); ctx.stroke(os);
  }
  // stars inside the body
  if (q > 1) {
    const R = rng(o.seed);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    for (let i = 0; i < n; i += 2) { const p = pts[i]; const r = 0.8 + R() * 1.4; ctx.rect(p[0] + (R() - 0.5) * ws[i] * 0.7, p[1] + (R() - 0.5) * ws[i] * 0.5, r, r); }
    ctx.fill();
  }
  // cosmic cracks when damaged
  if (o.cracks > 0) {
    ctx.beginPath();
    for (let c = 0; c < o.cracks; c++) {
      const i = Math.floor(((c * 0.37 + 0.2) % 0.9) * n);
      pathCrack(ctx, o.seed * 7 + c, pts[i][0], pts[i][1], 1 + c, ws[i] * 0.7, 2);
    }
    ctx.lineWidth = 7; ctx.strokeStyle = rgba(C.cyan, 0.35); ctx.lineJoin = 'round'; ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = o.lw || 4; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.stroke(path);
}

function constellation(ctx, x, y, s, type, t, a, seed) {
  if (a <= 0.02) return;
  const pts = [];
  if (type === 'X') { for (const [px, py] of [[-1, -1], [-0.5, -0.5], [0, 0], [0.5, 0.5], [1, 1], [1, -1], [0.5, -0.5], [-0.5, 0.5], [-1, 1]]) pts.push([px, py]); }
  else { for (let i = 0; i < 8; i++) pts.push([Math.cos(i / 8 * TAU), Math.sin(i / 8 * TAU)]); }
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath();
  if (type === 'X') { ctx.moveTo(-40, -40); ctx.lineTo(40, 40); ctx.moveTo(40, -40); ctx.lineTo(-40, 40); }
  else { ctx.arc(0, 0, 40, 0, TAU); }
  ctx.lineWidth = 1.5 / s; ctx.strokeStyle = rgba('#bfe9ff', 0.4 * a); ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const r = (i % 3 === 0 ? 9 : 6) * (0.6 + 0.4 * Math.sin(t * 3 + i * 1.7 + seed)), x = pts[i][0] * 40, y = pts[i][1] * 40;
    ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
  }
  ctx.fillStyle = rgba('#e6fbff', a); ctx.fill();
  ctx.restore();
}

function glyph(ctx, x, y, r, type, rot, color, a, lw = 3) {
  if (a <= 0.02) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  if (type) pathX(ctx, 0, 0, r * 0.75); else pathO(ctx, 0, 0, r * 0.8);
  ctx.globalAlpha *= a;
  ctx.lineCap = 'round';
  ctx.lineWidth = lw * 2.6; ctx.strokeStyle = rgba(color, 0.35); ctx.stroke();
  ctx.lineWidth = lw; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ draw
function draw(ctx, s) {
  const q = s.quality, t = s.t;
  const P = blendPose(s, POSES);
  const hit = hitFx(s);
  const fl = flicker(s, 4);
  const tPlace = actT(s, 'place'), tAtk = actT(s, 'attack'), tCheer = actT(s, 'cheer');
  const tEnter = actT(s, 'enter'), tDef = actT(s, 'defeat');
  let rise = 0, breath = 0, place = 0;
  if (tPlace >= 0) {
    place = bump(tPlace);
    P.shR = lerp(P.shR, 1.5, place); P.elR = lerp(P.elR, 0.4, place); P.hx = lerp(P.hx, 14, place); P.curve = lerp(P.curve, 0.7, place);
  }
  if (hit.k > 0) { P.eye = lerp(P.eye, 1.3, hit.k); P.jaw = lerp(P.jaw, 0.6, hit.k); P.hx += -hit.k * 30; P.brow = lerp(P.brow, 1, hit.k); }
  if (tAtk >= 0) {
    const rear = easeInOut(win(tAtk, 0, 0.32)), lunge = easeOut(win(tAtk, 0.32, 0.42)), rec = smooth(win(tAtk, 0.85, 1));
    const a = 1 - rec;
    P.hy = lerp(P.hy, lerp(-70, 30, lunge), rear * a); P.hx = lerp(P.hx, lerp(-30, 40, lunge), rear * a);
    P.hTilt = lerp(P.hTilt, lerp(-0.2, 0.18, lunge), rear * a);
    P.jaw = lerp(P.jaw, lerp(0.1, 1.1, lunge), rear * a); P.brow = lerp(P.brow, -0.7, rear * a); P.btilt = lerp(P.btilt, 0.55, rear * a);
    P.wing = lerp(P.wing, 1.5, rear * a); P.flap = lerp(P.flap, 2.2, rear * a); P.glow = lerp(P.glow, 1.9, rear * a);
    P.crown = lerp(P.crown, 2, rear * a); P.curve = lerp(P.curve, -0.3, rear * a);
    breath = lunge * a;
  }
  if (tCheer >= 0) {
    const k = bump(tCheer);
    rise = Math.sin(win(tCheer, 0.05, 0.9) * Math.PI) * 40;
    P.wing = lerp(P.wing, 1.55, k); P.flap = lerp(P.flap, 3, k); P.jaw = lerp(P.jaw, 0.9, k); P.curve = lerp(P.curve, 1, k);
    P.squint = lerp(P.squint, 0.5, k); P.shL = lerp(P.shL, 2.3, k); P.shR = lerp(P.shR, 2.3, k); P.elL = lerp(P.elL, 0.6, k); P.elR = lerp(P.elR, 0.6, k);
    P.crown = lerp(P.crown, 2, k); P.hy -= k * 30;
  }
  let enterY = 0;
  if (tEnter >= 0) {
    enterY = (1 - easeOut(win(tEnter, 0.15, 0.9))) * 760;
    P.wing = lerp(0.2, P.wing, smooth(win(tEnter, 0.55, 1))); P.jaw = tEnter > 0.6 ? lerp(1, P.jaw, win(tEnter, 0.8, 1)) : 0.2;
  }
  const defK = tDef >= 0 ? win(tDef, 0.2, 1) : 0;
  if (tDef >= 0) {
    const k = smooth(win(tDef, 0, 0.4));
    P.hy = lerp(P.hy, 110, k); P.hTilt = lerp(P.hTilt, -0.3, k); P.lid = lerp(P.lid, 0.75, k); P.wing = lerp(P.wing, 0.15, k);
    P.jaw = 0.4; P.curve = -1; P.btilt = -0.5; P.glow *= 1 - k * 0.6; P.crown *= 1 - k; P.cool = 1;
  }

  const dmg = 1 - s.hp;
  const gA = clamp(P.glow * fl, 0, 2.2);
  const c1 = mix(mix(C.mid, '#5a5a8a', P.cool * 0.5 + dmg * 0.2), C.hot, P.heat * 0.3);
  const c0 = mix(C.mag, C.hot, P.heat * 0.5), c2 = C.deep;
  const bob = Math.sin(t * 1.1) * 6 + P.bounce * Math.abs(Math.sin(t * 4.5)) * 10;
  const by = -rise + hit.dy;
  const bx = hit.dx * 0.6;
  const sway = Math.sin(t * 0.9) * 14 * P.sway;
  const H = [P.hx + sway + bx + hit.dx * 0.6, -522 + P.hy - bob - rise + hit.dy];

  ctx.save();
  contactShadow(ctx, 0, 0, 320, 50, 0.5 * (1 - defK));
  if (tEnter >= 0) portal(ctx, t, tEnter, q);
  // floor glow under the coil
  if (q > 0) { ctx.save(); ctx.scale(1, 0.2); glow(ctx, 0, -60, 340, C.mag, 0.25 * gA * (1 - defK)); ctx.restore(); }

  ctx.save();
  if (tEnter >= 0) { clipAboveFloor(ctx, 1600, 2000); ctx.translate(0, enterY); }
  if (defK > 0) ctx.globalAlpha *= 1 - easeIn(win(defK, 0.15, 0.95));

  // ---- constellations behind
  drawConst(ctx, s, -1, gA, defK);
  // ---- crown halo behind head
  // ---- wings
  const chest = [bx + sway * 0.3, -372 - bob * 0.5 + by];
  for (const side of [-1, 1]) wing(ctx, s, P, side, chest, q, dmg, gA);

  // ---- coil body
  const cy = -100 + by, rx = 205, ry = 52;
  const coilPts = (a0, a1, n) => {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const a = lerp(a0, a1, i / n);
      out.push([bx * 0.4 + Math.cos(a) * rx * (1 + P.coil * 0.05), cy + Math.sin(a) * ry + Math.sin(t * 1.3 + a * 2) * 3]);
    }
    return out;
  };
  const crackN = s.hp < 0.75 ? Math.ceil((0.75 - s.hp) * 6) : 0;
  const tubeO = (seed, extra = {}) => Object.assign({ q, c0: mix(c0, c1, 0.4), c1, c2, ga: gA, seed, gy0: -640, gy1: 20, cracks: 0 }, extra);
  const backPts = coilPts(Math.PI * 0.97, TAU + 0.05, 26);
  tube(ctx, backPts, backPts.map(() => 84), tubeO(11, { c1: shade(c1, -0.15), shadeSide: -1, cracks: crackN > 2 ? 1 : 0, nebula: [[0, cy - 50, 120, C.cyan]] }));

  // ---- rising body / neck
  const body = [];
  const neckTop = [H[0] * 0.92, H[1] + 84];
  bez([bx * 0.4 + 10, cy + 10], [-170 + bx, cy - 50], [140 + sway * 0.3, -320 + by], chest, 12, body);
  body.pop();
  bez(chest, [chest[0] - 40, chest[1] - 60], [neckTop[0] + 30, neckTop[1] + 60], neckTop, 6, body);
  const bw = body.map((p, i) => lerp(128, 78, Math.pow(i / (body.length - 1), 1.3)));
  tube(ctx, body, bw, tubeO(13, { belly: [1, body.length - 1], shadeSide: -1, cracks: crackN, nebula: [[-40, -250, 140, C.mag], [40, -380, 110, C.cyan]] }));

  spikes(ctx, body, bw, 3, body.length - 3, q);
  // ---- front coil (left, covering the base of the body)
  const leftPts = coilPts(Math.PI * 0.5, Math.PI, 12).reverse();
  tube(ctx, leftPts, leftPts.map(() => 94), tubeO(12, { shadeSide: 1 }));
  // ---- front coil (right) + tail curling into an O
  const front = coilPts(TAU, TAU + 0.95, 10);
  const last = front.pop();
  const tsw = Math.sin(t * 1.5) * 10;
  bez(last, [last[0] - 40, last[1] + 50], [last[0] + 150, last[1] + 60], [last[0] + 190 + tsw, last[1] - 20], 10, front);
  let ang = -1.1, p = front[front.length - 1], seg = 15;
  for (let i = 0; i < 9; i++) { ang -= 0.6 + Math.sin(t * 2) * 0.05; seg *= 0.86; p = [p[0] + Math.cos(ang) * seg, p[1] + Math.sin(ang) * seg]; front.push(p); }
  const fw = front.map((pp, i) => (i < 10 ? 94 : lerp(90, 9, Math.pow((i - 10) / (front.length - 11), 0.9))));
  tube(ctx, front, fw, tubeO(14, { shadeSide: 1, cracks: crackN > 1 ? 1 : 0 }));
  const tip = front[front.length - 1];
  if (q > 0) { glow(ctx, tip[0], tip[1], 50, C.cyan, 0.7 * gA); glyph(ctx, tip[0] + 4, tip[1], 10, 1, t, C.cyan, 0.9); }

  // ---- arms with claws
  for (const side of [-1, 1]) {
    const sh = side < 0 ? P.shL : P.shR, el = side < 0 ? P.elL : P.elR;
    const th = sh + Math.sin(t * 1.4 + side) * 0.05;
    const S = [chest[0] + side * 40, chest[1] + 40];
    const U = [side * Math.sin(th), Math.cos(th)];
    const E = [S[0] + U[0] * 62, S[1] + U[1] * 62];
    const tf = th - el, Fv = [side * Math.sin(tf), Math.cos(tf)];
    const W = [E[0] + Fv[0] * 56, E[1] + Fv[1] * 56];
    ctx.beginPath(); ctx.moveTo(S[0], S[1]); ctx.lineTo(E[0], E[1]); ctx.lineTo(W[0], W[1]);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = 32; ctx.strokeStyle = C.ink; ctx.stroke();
    const ag = ctx.createLinearGradient(S[0], S[1] - 20, W[0], W[1] + 20); ag.addColorStop(0, c1); ag.addColorStop(1, C.deep);
    ctx.lineWidth = 25; ctx.strokeStyle = ag; ctx.stroke();
    if (q > 0) { ctx.beginPath(); pathX(ctx, (S[0] + E[0]) / 2, (S[1] + E[1]) / 2, 4); pathO(ctx, (E[0] + W[0]) / 2, (E[1] + W[1]) / 2, 4); ink(ctx, rgba(C.cyan, 0.7), 1.6); }
    // claws
    for (let i = -1; i <= 1; i++) {
      const ca = Math.atan2(Fv[1], Fv[0]) + i * 0.45;
      const c0x = W[0] + Math.cos(ca) * 8, c0y = W[1] + Math.sin(ca) * 8;
      const c1x = W[0] + Math.cos(ca) * 30, c1y = W[1] + Math.sin(ca) * 30;
      ctx.beginPath(); ctx.moveTo(c0x - Math.sin(ca) * 6, c0y + Math.cos(ca) * 6);
      ctx.quadraticCurveTo(c1x, c1y, c1x + Math.cos(ca + side * 1.2) * 8, c1y + Math.sin(ca + side * 1.2) * 8);
      ctx.lineTo(c0x + Math.sin(ca) * 6, c0y - Math.cos(ca) * 6); ctx.closePath();
      ctx.fillStyle = C.horn; ctx.fill(); ink(ctx, C.ink, 2.2);
    }
    ctx.beginPath(); ctx.arc(W[0], W[1], 13, 0, TAU); ctx.fillStyle = c1; ctx.fill(); ink(ctx, C.ink, 2.5);
    if (side > 0 && place > 0.2) {
      const gp = [W[0] + Fv[0] * 50, W[1] + Fv[1] * 50];
      glow(ctx, gp[0], gp[1], 70, C.cyan, 0.8 * place);
      glyph(ctx, gp[0], gp[1], 22 * place, Math.floor(t) % 2, t * 2, C.cyan, place, 4);
    }
  }

  // ---- head
  ctx.save();
  ctx.translate(H[0], H[1]); ctx.rotate(P.hTilt); ctx.scale(1.22, 1.22);
  drawHead(ctx, s, P, q, dmg, gA, c1, breath);
  ctx.restore();

  // ---- constellations in front, flaking scales
  drawConst(ctx, s, 1, gA, defK);
  if (dmg > 0.2 && q > 0) {
    const n = Math.round(dmg * (q > 1 ? 22 : 10));
    for (let i = 0; i < n; i++) {
      const R = rng(500 + i), life = (t * (0.15 + R() * 0.2) + R()) % 1;
      const src = body[Math.floor(R() * body.length)];
      glyph(ctx, src[0] + (R() - 0.5) * 60 + life * (R() - 0.3) * 120, src[1] - life * 160, 5 + R() * 4, i % 2, t * (R() - 0.5) * 4, i % 2 ? C.cyan : C.mag, bump(life) * 0.9, 1.8);
    }
  }
  ctx.restore();

  // ---- effects
  if (tAtk >= 0) breathFx(ctx, s, tAtk, H, P, q);
  if (defK > 0) {
    const n = q > 0 ? 40 : 14;
    for (let i = 0; i < n; i++) {
      const R = rng(700 + i), k = clamp(defK * 1.4 - R() * 0.4);
      if (k <= 0 || k >= 1) continue;
      const x0 = (R() - 0.5) * 420, y0 = -60 - R() * 480;
      glyph(ctx, x0 + Math.sin(t + i) * 20 * k, y0 - k * 220, 4 + R() * 7, i % 2, t * 2 + i, i % 3 ? C.cyan : C.mag, bump(k), 2);
    }
    // stardust pile
    ctx.save(); ctx.scale(1, 0.25);
    glow(ctx, 0, -20, 260 * smooth(defK), C.mag, 0.55 * smooth(defK));
    ctx.restore();
    if (q > 0) for (let i = 0; i < 12; i++) { const R = rng(800 + i); twinkle(ctx, (R() - 0.5) * 300, -8 - R() * 30, 6 * smooth(defK) * (0.5 + 0.5 * Math.sin(t * 5 + i)), '#ffffff', smooth(defK)); }
  }
  if (hit.flash > 0) {
    impactFlash(ctx, H[0], H[1] + 40, 300, hit.flash, C.cyan, 14, 8);
    for (let i = 0; i < 14; i++) {
      const R = rng(900 + i), a = R() * TAU, d = (1 - hit.flash) * (80 + R() * 200);
      glyph(ctx, chest[0] + Math.cos(a) * d, chest[1] + Math.sin(a) * d, 7, i % 2, a, C.mag, hit.flash, 2);
    }
  }
  if (tCheer >= 0 && q > 0) for (let i = 0; i < 12; i++) {
    const R = rng(950 + i), k = win(tCheer, 0.1 + R() * 0.2, 1);
    twinkle(ctx, (R() - 0.5) * 600, -300 - R() * 400 - k * 80, 14 * bump(k), i % 2 ? C.gold : C.cyan, bump(k));
  }
  ctx.restore();
}

function spikes(ctx, pts, ws, a, b, q) {
  ctx.beginPath();
  for (let i = a; i < b; i += 1) {
    const p = pts[i], n = pts[i + 1];
    const dx = n[0] - p[0], dy = n[1] - p[1], l = Math.hypot(dx, dy) || 1;
    const nx = dy / l, ny = -dx / l; // outer (right) side
    const w = ws[i] / 2;
    const bx = p[0] + nx * w * 0.92, byy = p[1] + ny * w * 0.92, h = 12 + w * 0.22;
    ctx.moveTo(bx - dx / l * 7, byy - dy / l * 7);
    ctx.lineTo(bx + nx * h + dx / l * 4, byy + ny * h + dy / l * 4);
    ctx.lineTo(bx + dx / l * 7, byy + dy / l * 7);
  }
  ctx.fillStyle = C.mag; ctx.fill(); ink(ctx, C.ink, 2);
}

function wing(ctx, s, P, side, chest, q, dmg, gA) {
  const t = s.t;
  const flap = Math.sin(t * (0.9 + P.flap * 0.6)) * 0.12 * P.flap;
  const sp = P.wing;
  const root = [chest[0] + side * 34, chest[1] - 10];
  const armA = -Math.PI / 2 + side * (0.75 + sp * 0.45 + flap);
  const W = [root[0] + Math.cos(armA) * 160 * (0.6 + sp * 0.4), root[1] + Math.sin(armA) * 160 * (0.6 + sp * 0.4)];
  const tips = [];
  for (let i = 0; i < 4; i++) {
    const a = armA + side * (-0.55 + i * 0.5 + sp * 0.12 * i) + flap * 0.5;
    const len = (200 - i * 30) * (0.55 + sp * 0.45);
    tips.push([W[0] + Math.cos(a) * len, W[1] + Math.sin(a) * len]);
  }
  const lowRoot = [chest[0] + side * 30, chest[1] + 90];
  // membrane
  const m = new Path2D();
  m.moveTo(root[0], root[1]); m.lineTo(W[0], W[1]); m.lineTo(tips[0][0], tips[0][1]);
  for (let i = 0; i < 3; i++) {
    const a = tips[i], b = tips[i + 1];
    const mx = (a[0] + b[0]) / 2 + (W[0] - (a[0] + b[0]) / 2) * (dmg > 0.6 && i === 1 ? 0.55 : 0.25);
    const my = (a[1] + b[1]) / 2 + (W[1] - (a[1] + b[1]) / 2) * (dmg > 0.6 && i === 1 ? 0.55 : 0.25);
    m.quadraticCurveTo(mx, my, b[0], b[1]);
  }
  m.quadraticCurveTo((tips[3][0] + lowRoot[0]) / 2 + side * 10, (tips[3][1] + lowRoot[1]) / 2 - 10, lowRoot[0], lowRoot[1]);
  m.closePath();
  const g = ctx.createRadialGradient(W[0], W[1], 10, W[0], W[1], 260 * (0.6 + sp * 0.4));
  g.addColorStop(0, rgba(C.mag, 0.85)); g.addColorStop(0.45, rgba(C.mid, 0.75)); g.addColorStop(1, rgba(C.deep, 0.85));
  ctx.fillStyle = g; ctx.fill(m);
  if (q > 0) {
    ctx.save(); ctx.clip(m);
    const R = rng(30 + side);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let i = 0; i < (q > 1 ? 40 : 15); i++) {
      const x = W[0] + (R() - 0.5) * 460, y = W[1] + (R() - 0.3) * 360, r = R() < 0.1 ? 2.4 : 1.1;
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
    if (q > 1) { const ng = ctx.createRadialGradient(tips[1][0], tips[1][1], 0, tips[1][0], tips[1][1], 140); ng.addColorStop(0, rgba(C.cyan, 0.4 * Math.min(1, gA))); ng.addColorStop(1, rgba(C.cyan, 0)); ctx.fillStyle = ng; ctx.fillRect(tips[1][0] - 140, tips[1][1] - 140, 280, 280); }
    ctx.restore();
  }
  ctx.lineWidth = 2.5; ctx.strokeStyle = rgba(C.cyan, 0.7); ctx.stroke(m);
  // bones
  ctx.beginPath(); ctx.moveTo(root[0], root[1]); ctx.lineTo(W[0], W[1]);
  for (const tp of tips) { ctx.moveTo(W[0], W[1]); ctx.lineTo(tp[0], tp[1]); }
  ctx.lineCap = 'round';
  ctx.lineWidth = 9; ctx.strokeStyle = C.ink; ctx.stroke();
  ctx.lineWidth = 5; ctx.strokeStyle = C.light; ctx.stroke();
  // claw at the wrist + glowing tips
  ctx.beginPath(); ctx.moveTo(W[0], W[1]); ctx.lineTo(W[0] + side * 6, W[1] - 22); ctx.lineTo(W[0] + side * 12, W[1] - 2); ctx.closePath();
  ctx.fillStyle = C.horn; ctx.fill(); ink(ctx, C.ink, 2);
  if (q > 0) for (const tp of tips) twinkle(ctx, tp[0], tp[1], 9, '#e0fbff', 0.9);
}

function drawConst(ctx, s, layer, gA, defK) {
  const t = s.t, q = s.quality;
  const n = q > 0 ? 5 : 2;
  for (let i = 0; i < n; i++) {
    const a = t * 0.18 + i * (TAU / n);
    const d = Math.sin(a);
    if ((d >= 0 ? 1 : -1) !== layer) continue;
    const x = Math.cos(a) * 360, y = -400 + i * 28 - 60 + d * 70;
    constellation(ctx, x, y, (0.55 + d * 0.12) * (i % 2 ? 0.8 : 1), i % 2 ? 'O' : 'X', t, (0.55 + 0.45 * d * layer) * Math.min(1, gA) * (1 - defK), i);
  }
}

function drawHead(ctx, s, P, q, dmg, gA, c1, breath) {
  const t = s.t;
  const look = { x: s.look.x, y: clamp(s.look.y + P.lookY, -1, 1) };
  const eyeCol = mix(mix(C.eye, C.hot, P.heat), '#9fb0ff', P.cool * 0.5);
  // ---- crown of light (halo ring + rays) behind
  const cr = P.crown * (1 - dmg * 0.4) * flickerC(s);
  if (cr > 0.02) {
    ctx.save();
    ctx.translate(0, -122);
    if (q > 0) glow(ctx, 0, -20, 170, C.gold, 0.35 * Math.min(1.5, cr));
    const rays = 9 - (dmg > 0.5 ? 3 : 0);
    for (let i = 0; i < rays; i++) {
      const a = -Math.PI / 2 + (i - (rays - 1) / 2) * 0.28, len = (i % 2 ? 60 : 92) * (0.8 + 0.2 * Math.sin(t * 3 + i));
      ctx.save(); ctx.rotate(a + Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(0, -8 - len); ctx.lineTo(9, -8); ctx.closePath();
      const rg = ctx.createLinearGradient(0, -8, 0, -8 - len);
      rg.addColorStop(0, rgba('#fff6d0', 0.95 * Math.min(1, cr))); rg.addColorStop(1, rgba(C.gold, 0));
      ctx.fillStyle = rg; ctx.fill();
      ctx.restore();
    }
    ctx.beginPath(); ctx.ellipse(0, 0, 92, 20, 0, 0, TAU);
    ctx.lineWidth = 12; ctx.strokeStyle = rgba(C.gold, 0.35 * Math.min(1, cr)); ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = rgba('#fffbe6', 0.95 * Math.min(1, cr)); ctx.stroke();
    // orbiting jewels
    for (let i = 0; i < 6; i++) {
      const a = t * 0.9 + i * TAU / 6, x = Math.cos(a) * 92, y = Math.sin(a) * 20;
      glyph(ctx, x, y - 4, 9 + Math.sin(a) * 2, i % 2, 0, i % 2 ? C.cyan : C.mag, Math.min(1, cr) * (0.6 + 0.4 * (Math.sin(a) + 1) / 2), 2.5);
    }
    ctx.restore();
  }
  // ---- horns (behind skull)
  for (const side of [-1, 1]) {
    horn(ctx, side * 46, -46, side, 1, t, q, gA);
    horn(ctx, side * 72, -14, side, 0.6, t, q, gA);
  }
  // ---- cheek frills
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(side * 76, 12); ctx.scale(side, 1); ctx.rotate(Math.sin(t * 2 + side) * 0.05);
    ctx.beginPath(); ctx.moveTo(0, -26);
    const tipsF = [[58, -52], [72, -14], [66, 22], [40, 46]];
    for (let i = 0; i < tipsF.length; i++) { const p = tipsF[i]; ctx.quadraticCurveTo(p[0] * 0.6 + 6, p[1] * 0.6 + 8, p[0], p[1]); }
    ctx.lineTo(0, 30); ctx.closePath();
    const fg = ctx.createLinearGradient(0, 0, 70, 0); fg.addColorStop(0, C.mid); fg.addColorStop(1, rgba(C.cyan, 0.8));
    ctx.fillStyle = fg; ctx.fill(); ink(ctx, C.ink, 2.5);
    ctx.beginPath(); for (const p of tipsF) { ctx.moveTo(4, 0); ctx.lineTo(p[0] * 0.95, p[1] * 0.95); } ink(ctx, rgba('#ffffff', 0.45), 1.6);
    ctx.restore();
  }
  // ---- lower jaw (drops when open)
  const open = clamp(Math.max(P.jaw, s.talk * 0.55));
  const mY = 60, c = P.curve;
  const y0 = mY - 4 - c * 12, upC = mY + 4 + c * 10, upMid = (y0 + upC) / 2;
  const lowMid = upMid + 3 + open * 58, lowC = 2 * lowMid - y0;
  const qy = (ctrl, x) => { const u = (x + 54) / 108; return (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * ctrl + u * u * y0; };
  ctx.beginPath();
  ctx.moveTo(-54, mY - 18); ctx.quadraticCurveTo(-54, lowMid + 10, 0, lowMid + 16);
  ctx.quadraticCurveTo(54, lowMid + 10, 54, mY - 18); ctx.closePath();
  const jg = ctx.createLinearGradient(0, mY, 0, mY + 90); jg.addColorStop(0, c1); jg.addColorStop(1, C.deep);
  ctx.fillStyle = jg; ctx.fill(); ink(ctx, C.ink, 3.5);
  // chin plate
  ctx.beginPath(); ctx.moveTo(-22, lowMid + 6); ctx.quadraticCurveTo(0, lowMid + 14, 22, lowMid + 6);
  ink(ctx, rgba(C.belly, 0.6), 3);
  // ---- skull + muzzle
  const sk = new Path2D();
  sk.moveTo(0, -74);
  sk.bezierCurveTo(40, -74, 66, -58, 78, -24);
  sk.bezierCurveTo(88, 6, 74, 24, 56, 40);
  sk.bezierCurveTo(54, 62, 40, 74, 0, 76);
  sk.bezierCurveTo(-40, 74, -54, 62, -56, 40);
  sk.bezierCurveTo(-74, 24, -88, 6, -78, -24);
  sk.bezierCurveTo(-66, -58, -40, -74, 0, -74);
  const g = ctx.createRadialGradient(-24, -40, 8, 0, 0, 110);
  g.addColorStop(0, mix(C.light, C.mag, 0.3)); g.addColorStop(0.55, c1); g.addColorStop(1, C.deep);
  ctx.fillStyle = g; ctx.fill(sk);
  ctx.save(); ctx.clip(sk);
  if (q > 0) {
    // muzzle plate
    ctx.beginPath(); ctx.ellipse(0, 46, 46, 34, 0, 0, TAU);
    const mg = ctx.createRadialGradient(-8, 34, 4, 0, 46, 50); mg.addColorStop(0, mix(C.light, '#ffffff', 0.2)); mg.addColorStop(1, rgba(c1, 0));
    ctx.fillStyle = mg; ctx.fill();
    // scale glyphs on the forehead and cheeks
    const xs = new Path2D(), os = new Path2D();
    const R = rng(3);
    for (let i = 0; i < (q > 1 ? 26 : 12); i++) {
      const x = (R() - 0.5) * 150, y = -60 + R() * 70, r = 3 + R() * 2;
      if (Math.abs(x) < 26 && y > -50) continue;
      if (i % 2) { xs.moveTo(x - r, y - r); xs.lineTo(x + r, y + r); xs.moveTo(x + r, y - r); xs.lineTo(x - r, y + r); } else { os.moveTo(x + r, y); os.arc(x, y, r, 0, TAU); }
    }
    ctx.lineWidth = 1.6; ctx.strokeStyle = rgba(C.cyan, 0.55); ctx.stroke(xs); ctx.strokeStyle = rgba(C.mag, 0.6); ctx.stroke(os);
    // rim light
    const rg = ctx.createLinearGradient(60, 0, 88, 0); rg.addColorStop(0, rgba(C.cyan, 0)); rg.addColorStop(1, rgba(C.cyan, 0.7));
    ctx.fillStyle = rg; ctx.fillRect(56, -80, 40, 160);
    if (dmg > 0.4) { ctx.beginPath(); pathCrack(ctx, 41, -40, -60, 1.3, 50, 2); ctx.lineWidth = 6; ctx.strokeStyle = rgba(C.cyan, 0.4); ctx.stroke(); ctx.lineWidth = 1.8; ctx.strokeStyle = '#fff'; ctx.stroke(); }
  }
  ctx.restore();
  ctx.lineWidth = 4.5; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.stroke(sk);
  // forehead rune: an X inside an O
  if (q > 0) glow(ctx, 0, -44, 40, C.gold, 0.6 * Math.min(1, gA));
  ctx.beginPath(); pathO(ctx, 0, -44, 11); pathX(ctx, 0, -44, 6);
  ink(ctx, C.ink, 5); ink(ctx, C.gold, 2.6);
  // ---- eyes (glowing, slit pupils)
  for (const side of [-1, 1]) {
    const ex = side * 42, ey = -8;
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(side * -0.22);
    const rx = 23 * (0.9 + P.eye * 0.1), ry = 12 * P.eye;
    const ep = new Path2D();
    ep.moveTo(-rx, 2); ep.quadraticCurveTo(-rx * 0.2, -ry * 1.9, rx, -2); ep.quadraticCurveTo(rx * 0.1, ry * 1.6, -rx, 2);
    ctx.fillStyle = C.ink; ctx.fill(ep);
    if (q > 0) glow(ctx, 0, 0, 52, eyeCol, 0.5 * Math.min(1.3, gA));
    ctx.save(); ctx.clip(ep);
    const eg = ctx.createRadialGradient(look.x * 6, look.y * 4, 1, 0, 0, rx);
    eg.addColorStop(0, '#ffffff'); eg.addColorStop(0.35, mix(eyeCol, '#ffffff', 0.4)); eg.addColorStop(1, shade(eyeCol, -0.3));
    const ga0 = ctx.globalAlpha; ctx.globalAlpha = ga0 * clamp(0.4 + gA * 0.6); ctx.fillStyle = eg; ctx.fillRect(-rx, -ry * 2, rx * 2, ry * 4); ctx.globalAlpha = ga0;
    // slit pupil
    ctx.beginPath(); ctx.ellipse(look.x * 8, look.y * 5, 3.5 * P.pupil, ry * 1.1, side * 0.22, 0, TAU);
    ctx.fillStyle = C.ink; ctx.fill();
    ctx.beginPath(); ctx.arc(look.x * 8 - 7, look.y * 5 - 5, 3, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
    // lids
    const closed = clamp(Math.max(s.blink, P.lid));
    if (closed > 0.01) {
      const ly = -ry * 1.4 + closed * ry * 2.6;
      ctx.fillStyle = c1; ctx.fillRect(-rx - 2, -ry * 3, rx * 2 + 4, ly + ry * 3);
      ctx.beginPath(); ctx.moveTo(-rx, ly); ctx.lineTo(rx, ly); ink(ctx, C.ink, 2.5);
    }
    if (P.squint > 0) {
      const ly = ry * 1.3 - P.squint * ry * 1.4;
      ctx.fillStyle = c1; ctx.fillRect(-rx - 2, ly, rx * 2 + 4, ry * 3);
      ctx.beginPath(); ctx.moveTo(-rx, ly); ctx.quadraticCurveTo(0, ly - 5, rx, ly); ink(ctx, C.ink, 2.5);
    }
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = C.ink; ctx.stroke(ep);
    ctx.restore();
  }
  // ---- brow ridges (spiky, expressive)
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 42, -34 - P.brow * 9);
    ctx.rotate(-P.btilt * side * 0.7);
    ctx.beginPath();
    ctx.moveTo(-side * 28, 6); ctx.quadraticCurveTo(0, -10, side * 30, -6); ctx.lineTo(side * 46, -18); ctx.lineTo(side * 34, 4);
    ctx.quadraticCurveTo(0, 0, -side * 28, 12); ctx.closePath();
    const bg = ctx.createLinearGradient(0, -14, 0, 12); bg.addColorStop(0, C.light); bg.addColorStop(1, C.deep);
    ctx.fillStyle = bg; ctx.fill(); ink(ctx, C.ink, 2.8);
    ctx.restore();
  }
  // ---- nostrils
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 15, 36, 4, 7, side * 0.5, 0, TAU); ctx.fillStyle = C.ink; ctx.fill();
    if (P.heat > 0.4 && q > 0) for (let i = 0; i < 2; i++) { const life = (t * 1.2 + i * 0.5 + (side > 0 ? 0.25 : 0)) % 1; puff(ctx, side * (18 + life * 20), 30 - life * 40, 6 + life * 14, '#ff9ad0', 0.5 * (1 - life)); }
  }
  // ---- mouth cavity + teeth
  const cav = new Path2D();
  cav.moveTo(-54, y0); cav.quadraticCurveTo(0, upC, 54, y0);
  cav.quadraticCurveTo(0, lowC, -54, y0);
  ctx.fillStyle = '#1a0630'; ctx.fill(cav);
  ctx.save(); ctx.clip(cav);
  const cg = ctx.createRadialGradient(0, (upMid + lowMid) / 2, 2, 0, (upMid + lowMid) / 2, 60);
  cg.addColorStop(0, rgba('#ffffff', Math.min(1, 0.3 + breath + open * 0.5))); cg.addColorStop(0.35, rgba(C.mag, 0.8)); cg.addColorStop(1, rgba(C.deep, 0.2));
  ctx.fillStyle = cg; ctx.fillRect(-60, mY - 40, 120, 150);
  // teeth (upper fangs and lower fangs)
  ctx.fillStyle = '#fffaf2';
  ctx.beginPath();
  for (let i = -4; i <= 4; i++) {
    const x = i * 11, ty = qy(upC, x) - 1;
    const h = (Math.abs(i) === 2 ? 14 : 7) * (0.6 + open * 0.4);
    ctx.moveTo(x - 4.5, ty); ctx.lineTo(x, ty + h); ctx.lineTo(x + 4.5, ty);
  }
  if (open > 0.15) for (let i = -3; i <= 3; i++) {
    const x = i * 12, ty = qy(lowC, x) + 1;
    const h = (Math.abs(i) === 2 ? 13 : 6);
    ctx.moveTo(x - 4.5, ty); ctx.lineTo(x, ty - h); ctx.lineTo(x + 4.5, ty);
  }
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 3.5; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.stroke(cav);
  // ---- glowing whiskers / feelers
  if (q > 0) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      const x0 = side * 50, y0w = 44;
      ctx.moveTo(x0, y0w);
      const w1 = Math.sin(t * 1.7 + side) * 20, w2 = Math.sin(t * 1.3 + side * 2) * 26;
      const ex = side * (150 + w2 * 0.3), ey = 120 + w2;
      ctx.bezierCurveTo(side * 100, 40 + w1, side * 90, 110 - w1, ex, ey);
      ctx.lineCap = 'round';
      ctx.lineWidth = 9; ctx.strokeStyle = rgba(C.cyan, 0.25); ctx.stroke();
      ctx.lineWidth = 3.5; ctx.strokeStyle = rgba('#d9fbff', 0.95); ctx.stroke();
      twinkle(ctx, ex, ey, 10, '#ffffff', 0.9);
    }
  }
  // gathering breath light
  if (breath > 0.01 || (s.action === 'attack' && s.actionT < 0.32)) {
    const k = s.action === 'attack' && s.actionT < 0.32 ? win(s.actionT, 0.05, 0.32) : breath;
    glow(ctx, 0, mY + 26, 80 + k * 40, C.cyan, 0.8 * k);
  }
}

function flickerC(s) { return s.hp < 0.3 ? 0.6 + 0.4 * Math.abs(Math.sin(s.t * 17) * Math.sin(s.t * 5.3)) : 1; }

function horn(ctx, x, y, side, sc, t, q, gA) {
  const pts = [], ws = [];
  let a = -Math.PI / 2 + side * 0.25, px = x, py = y;
  const n = 9;
  for (let i = 0; i <= n; i++) {
    pts.push([px, py]); ws.push(lerp(26, 3, i / n) * sc);
    a += side * 0.17; px += Math.cos(a) * 15 * sc; py += Math.sin(a) * 15 * sc;
  }
  ribbon(ctx, pts, ws);
  const g = ctx.createLinearGradient(x, y, pts[n][0], pts[n][1]);
  g.addColorStop(0, C.hornD); g.addColorStop(0.5, C.horn); g.addColorStop(1, mix(C.cyan, '#ffffff', 0.4));
  ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 3);
  if (q > 0) {
    ctx.beginPath();
    const hl = sidePoints(pts, ws, 1, 0.9), hr = sidePoints(pts, ws, -1, 0.9);
    for (let i = 1; i < n - 1; i++) { ctx.moveTo(hl[i][0], hl[i][1]); ctx.lineTo(hr[i][0], hr[i][1]); }
    ink(ctx, rgba(C.hornD, 0.9), 1.6);
    glow(ctx, pts[n][0], pts[n][1], 26 * sc, C.cyan, 0.6 * Math.min(1, gA));
  }
}

function breathFx(ctx, s, tA, H, P, q) {
  const t = s.t;
  const mouth = [H[0], H[1] + 105];
  if (tA < 0.34) {
    const k = win(tA, 0.05, 0.32);
    for (let i = 0; i < (q > 0 ? 12 : 5); i++) {
      const a = i * 0.52 + t * 2, r = (1 - ((t * 0.8 + i * 0.083) % 1)) * 200 * k + 20;
      glyph(ctx, mouth[0] + Math.cos(a) * r, mouth[1] - 20 + Math.sin(a) * r * 0.7, 6, i % 2, a, i % 2 ? C.cyan : C.mag, k, 2);
    }
    return;
  }
  const k = win(tA, 0.36, 0.95);
  const amp = bump(clamp(k * 1.1));
  const dir = Math.atan2(0.55, 1);
  // cone of light
  ctx.save();
  ctx.translate(mouth[0], mouth[1]); ctx.rotate(dir);
  const len = 560 * easeOut(win(tA, 0.36, 0.5));
  const cg = ctx.createLinearGradient(0, 0, len, 0);
  cg.addColorStop(0, rgba('#ffffff', 0.9 * amp)); cg.addColorStop(0.25, rgba(C.cyan, 0.55 * amp)); cg.addColorStop(1, rgba(C.mag, 0));
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(len, -len * 0.26); ctx.lineTo(len, len * 0.26); ctx.lineTo(0, 12); ctx.closePath();
  ctx.fillStyle = cg; ctx.fill();
  // glyph stream
  const n = q > 0 ? 34 : 12;
  for (let i = 0; i < n; i++) {
    const R = rng(600 + i);
    const u = (i / n + t * 1.4) % 1;
    const d = u * len;
    const off = Math.sin(i * 2.3 + t * 3) * d * 0.2;
    glyph(ctx, d, off, 6 + u * 20 * (0.6 + R() * 0.6), i % 2, t * 3 * (R() - 0.5), i % 3 ? C.cyan : C.mag, amp * (1 - u * 0.6), 2 + u * 2);
  }
  ctx.restore();
  impactFlash(ctx, mouth[0], mouth[1], 140, amp * 0.8, C.cyan, 10, 11);
}

function portal(ctx, t, tE, q) {
  const k = easeOut(win(tE, 0, 0.4)), out = 1 - smooth(win(tE, 0.8, 1));
  const a = k * out;
  if (a <= 0.01) return;
  ctx.save();
  ctx.translate(0, -6); ctx.scale(1, 0.24);
  glow(ctx, 0, 0, 380 * k, C.mag, 0.7 * a);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.arc(0, 0, (300 - i * 60) * k, t * (2 + i) + i, t * (2 + i) + i + 4.2);
    ctx.lineWidth = 14 - i * 2; ctx.strokeStyle = rgba(i % 2 ? C.cyan : C.mag, 0.8 * a); ctx.lineCap = 'round'; ctx.stroke();
  }
  ctx.restore();
  if (q > 0) for (let i = 0; i < 16; i++) {
    const R = rng(990 + i), life = (t * 0.7 + R()) % 1;
    glyph(ctx, Math.cos(i + t) * 280 * (1 - life), -life * 500, 7, i % 2, t, i % 2 ? C.cyan : C.mag, a * bump(life), 2);
  }
  shockRing(ctx, 0, -6, 700, win(tE, 0.75, 1), C.cyan, 12);
}

export default {
  id: 'xoxo',
  name: L('XOXO the Infinite', 'XOXO den Oändlige'),
  title: L('Cosmic Dragon at the End of the Board', 'Kosmisk drake vid brädets ände'),
  bio: L(
    'Older than the first grid and bigger than the last, XOXO is a dragon woven from every X and O ever drawn. It coils around the cosmic lounge waiting for the one player who can finally get three in a row against infinity.',
    'Äldre än det första rutnätet och större än det sista är XOXO en drake vävd av varje kryss och nolla som någonsin ritats. Den ligger hoprullad i den kosmiska loungen och väntar på den spelare som till slut kan få tre i rad mot oändligheten.',
  ),
  lines: {
    greet: {
      en: ['SO. YOU HAVE COME TO THE END OF THE BOARD.', 'Every X. Every O. All of them are… me.', 'Welcome, little star. Shall we play forever?', 'I have watched you for forty levels.', 'Hugs and kisses? No. Crosses and noughts.'],
      sv: ['SÅ. DU HAR KOMMIT TILL BRÄDETS ÄNDE.', 'Varje kryss. Varje nolla. Alla är… jag.', 'Välkommen, lilla stjärna. Ska vi spela för evigt?', 'Jag har sett dig i fyrtio nivåer.', 'Kramar och pussar? Nej. Kryss och nollor.'],
    },
    taunt: {
      en: ['Infinity is very patient.', 'Did you feel the universe shift? That was me.', 'A supernova of a move.', 'Your constellation is… rather small.', 'XOXO always wins. It is in the name.'],
      sv: ['Oändligheten är väldigt tålmodig.', 'Kände du universum skaka? Det var jag.', 'Ett supernovadrag.', 'Din stjärnbild är… ganska liten.', 'XOXO vinner alltid. Det står i namnet.'],
    },
    worried: {
      en: ['Impossible… a crack in infinity?', 'My scales… they itch.', 'Hmm. That was not in the stars.', 'Wait. Let me recount eternity.', 'You are brighter than I calculated.'],
      sv: ['Omöjligt… en spricka i oändligheten?', 'Mina fjäll… de kliar.', 'Hmm. Det stod inte i stjärnorna.', 'Vänta. Låt mig räkna om evigheten.', 'Du lyser starkare än jag räknat med.'],
    },
    lose: {
      en: ['I… return… to stardust…', 'Three in a row. Against infinity. Remarkable.', 'Very well. The cosmos is yours.', 'Even dragons must sleep. Goodnight, champion.', 'Hugs and kisses… you win.'],
      sv: ['Jag… återvänder… till stjärnstoft…', 'Tre i rad. Mot oändligheten. Märkvärdigt.', 'Nåväl. Kosmos är ditt.', 'Även drakar måste sova. God natt, mästare.', 'Kramar och pussar… du vinner.'],
    },
    win: {
      en: ['THE BOARD IS ETERNAL. SO AM I.', 'Back to level one, little comet!', 'Another star for my crown.', 'Infinity: 1. You: almost.', 'XOXO! XOXO! XOXO!'],
      sv: ['BRÄDET ÄR EVIGT. DET ÄR JAG OCKSÅ.', 'Tillbaka till nivå ett, lilla komet!', 'Ännu en stjärna till min krona.', 'Oändligheten: 1. Du: nästan.', 'XOXO! XOXO! XOXO!'],
    },
  },
  color: '#b452ff',
  boss: true,
  height: 700,
  width: 620,
  head: { x: 0, y: -530, r: 120 },
  draw,
};
