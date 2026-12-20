// The Grid Golem — boss of level 10 (woods at night).
// A hulking mossy stone golem built from carved blocks, a glowing # grid in
// its chest, rune eyes, moss, mushrooms and drifting pebbles.
import {
  TAU, clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeOutBack, bump, rng, mix, shade, rgba,
  contactShadow, glow,
} from '../kit.js';
import {
  L, blendPose, actT, win, hitFx, ink, pathX, pathO, pathCrack, impactFlash, puff, twinkle, shockRing,
  flicker, clipAboveFloor,
} from './_kitBoss.js';

const C = {
  stone: '#8b9189', stoneL: '#cfd2c2', stoneD: '#3b423f', fresh: '#c9c3a8',
  ink: '#1a1f1d', moss: '#4f8a2a', mossL: '#a6d64e', mossD: '#2b4d18',
  glow: '#5dffc4', hot: '#ff7a2e', cold: '#5aa8ff', rim: '#b9d4ff',
};

// ------------------------------------------------------------------ poses
// sh*/el*: shoulder swing (rad from hanging, + = outwards/up) and elbow flex (+ = forearm inwards/up).
const POSES = {
  idle: { lean: 0, crouch: 0, shL: 0.14, elL: 0.3, shR: 0.14, elR: 0.3, hTilt: 0, hDX: 0, hDY: 0,
    bTilt: 0, bUpL: 0, bUpR: 0, eye: 1, lid: 0.1, squint: 0, curve: 0.2, open: 0, mw: 1, skew: 0, grit: 0,
    glow: 1, heat: 0, cool: 0, lift: 0, shake: 0, lookY: 0, bounce: 0 },
  think: { shR: -0.55, elR: 2.05, shL: 0.12, elL: 1.25, hTilt: 0.12, hDX: 8, bTilt: 0.15, bUpL: 0.8, bUpR: -0.3,
    lid: 0.35, curve: -0.2, mw: 0.7, skew: 0.5, lookY: -0.7, glow: 0.9 },
  happy: { shL: 0.55, elL: 0.6, shR: 0.55, elR: 0.6, curve: 1, open: 0.55, eye: 0.85, squint: 0.45,
    bUpL: 0.6, bUpR: 0.6, bTilt: -0.15, glow: 1.3, lift: 0.5, bounce: 1 },
  sad: { crouch: 20, hDY: 24, hTilt: -0.12, shL: 0.03, elL: 0.06, shR: 0.03, elR: 0.06, bTilt: -0.5, bUpL: 0.3,
    bUpR: 0.3, lid: 0.5, curve: -0.85, mw: 0.85, glow: 0.6, cool: 1, lift: -0.4, lookY: 0.6 },
  angry: { crouch: 12, shL: 0.6, elL: 1.95, shR: 0.6, elR: 1.95, bTilt: 0.6, bUpL: -0.7, bUpR: -0.7, lid: 0.28,
    curve: -0.55, open: 0.35, grit: 1, glow: 1.35, heat: 1, shake: 1, lift: 0.3 },
  taunt: { lean: -0.06, shR: 0.42, elR: 2.4, shL: 0.75, elL: 2.2, hTilt: -0.12, bTilt: 0.35, bUpL: 0.9,
    bUpR: -0.4, lid: 0.38, curve: 0.65, skew: 1, mw: 0.9, glow: 1.15, lift: 0.2 },
  surprised: { hDY: -10, shL: 0.85, elL: 0.5, shR: 0.85, elR: 0.5, bUpL: 1, bUpR: 1, bTilt: -0.2, eye: 1.45,
    lid: 0, curve: 0, open: 0.85, mw: 0.5, glow: 1.45, lift: 1.2 },
  win: { crouch: -6, shL: 2.3, elL: -0.3, shR: 2.3, elR: -0.3, curve: 1, open: 0.8, squint: 0.5, eye: 0.9,
    bUpL: 0.8, bUpR: 0.8, bTilt: -0.15, glow: 1.6, lift: 1.5, bounce: 1.4 },
  lose: { crouch: 28, hDY: 32, hTilt: 0.2, lean: 0.05, shL: 0, elL: 0, shR: 0, elR: 0.02, bTilt: -0.55,
    bUpL: 0.4, bUpR: 0.4, lid: 0.6, curve: -1, open: 0.45, mw: 0.8, glow: 0.35, cool: 0.7, lift: -0.6, lookY: 0.8 },
};

// ------------------------------------------------------------------ stone helpers
function polyPath(pts, r) {
  const p = new Path2D(), n = pts.length;
  p.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    p.arcTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r);
  }
  p.closePath();
  return p;
}
function bbox(pts) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return [x0, y0, x1, y1];
}
/** Replace corner i by a jagged break (missing chunk). Returns [pts, breakFace]. */
function notch(pts, i, d, seed) {
  const n = pts.length, p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
  const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]);
  const fa = Math.min(0.7, d / da), fb = Math.min(0.7, d / db);
  const A = [lerp(p[0], a[0], fa), lerp(p[1], a[1], fa)], B = [lerp(p[0], b[0], fb), lerp(p[1], b[1], fb)];
  const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
  const R = rng(seed);
  const m1 = [lerp(A[0], cx, 0.25 + R() * 0.15), lerp(A[1], cy, 0.25 + R() * 0.15)];
  const m2 = [lerp(lerp(A[0], B[0], 0.6), cx, 0.15 + R() * 0.15), lerp(lerp(A[1], B[1], 0.6), cy, 0.15 + R() * 0.15)];
  const out = pts.slice();
  out.splice(i, 1, A, m1, m2, B);
  return [out, [A, m1, m2, B, [lerp(A[0], B[0], 0.5), lerp(A[1], B[1], 0.5)]]];
}

/**
 * Draw a carved stone block. pts in current coords. o: {seed, r, base, cracks, gc (glow col), ga (glow amt),
 * moss (top moss bool), q, rim (bool), notch: [corner, size]}
 */
function block(ctx, pts, o) {
  const q = o.q, base = o.base || C.stone;
  let face = null;
  if (o.notch) [pts, face] = notch(pts, o.notch[0], o.notch[1], o.seed + 7);
  const path = polyPath(pts, o.r ?? 9);
  const [x0, y0, x1, y1] = bbox(pts);
  const g = ctx.createLinearGradient(x0, y0, x1 * 0.4 + x0 * 0.6, y1);
  g.addColorStop(0, shade(base, 0.32));
  g.addColorStop(0.45, base);
  g.addColorStop(1, shade(base, -0.42));
  ctx.fillStyle = g;
  ctx.fill(path);
  const R = rng(o.seed);
  const needClip = q > 0 || o.cracks > 0;
  if (needClip) { ctx.save(); ctx.clip(path); }
  if (q > 0) {
    // stone grain specks + lichen
    const area = (x1 - x0) * (y1 - y0);
    const n = q > 1 ? Math.min(20, 4 + area / 1100) : 4;
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const r = 1 + R() * 2.4; ctx.rect(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), r, r); }
    ctx.fillStyle = 'rgba(20,26,22,0.35)'; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < n * 0.6; i++) { const r = 1 + R() * 2; ctx.rect(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), r, r); }
    ctx.fillStyle = 'rgba(235,240,225,0.35)'; ctx.fill();
    if (q > 1) {
      for (let i = 0; i < 2; i++) {
        const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), r = 4 + R() * 9;
        ctx.fillStyle = 'rgba(190,205,90,0.28)';
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.arc(x + r * 0.9, y + r * 0.3, r * 0.6, 0, TAU); ctx.fill();
      }
      // chisel marks
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), l = 6 + R() * 14, a = R() * 1.2 - 0.6;
        ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      }
      ink(ctx, 'rgba(25,30,28,0.35)', 1.6);
    }
    // glow bounce light from the chest/eyes
    if (o.ga > 0.02) {
      const gg = ctx.createLinearGradient(0, y0, 0, y1);
      gg.addColorStop(0, rgba(o.gc, 0));
      gg.addColorStop(1, rgba(o.gc, 0.1 * o.ga));
      ctx.fillStyle = gg; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    // bevel: lit top-left edge, dark lower edge
    const bg = ctx.createLinearGradient(x0, y0, x0 + (x1 - x0) * 0.3, y1);
    bg.addColorStop(0, 'rgba(255,255,240,0.55)');
    bg.addColorStop(0.5, 'rgba(255,255,240,0)');
    bg.addColorStop(0.75, 'rgba(0,0,0,0)');
    bg.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.lineWidth = 10; ctx.strokeStyle = bg; ctx.stroke(path);
    // moonlight rim on the right
    if (o.rim !== false) {
      const rg = ctx.createLinearGradient(x1 - 18, 0, x1, 0);
      rg.addColorStop(0, rgba(C.rim, 0)); rg.addColorStop(1, rgba(C.rim, 0.4));
      ctx.fillStyle = rg; ctx.fillRect(x1 - 18, y0, 18, y1 - y0);
    }
  }
  // cracks
  if (o.cracks > 0) {
    ctx.beginPath();
    for (let i = 0; i < o.cracks; i++) {
      const x = x0 + (0.2 + R() * 0.6) * (x1 - x0), y = y0 + R() * 0.4 * (y1 - y0);
      pathCrack(ctx, o.seed * 13 + i, x, y, 1.2 + R() * 0.8, (y1 - y0) * (0.5 + R() * 0.4), 2);
    }
    ctx.save(); ctx.translate(1.5, 1.5); ink(ctx, 'rgba(240,240,220,0.35)', 2); ctx.restore();
    ink(ctx, C.ink, 3);
    if (o.ga > 0.05 && o.crackGlow) ink(ctx, rgba(o.gc, 0.55 * o.ga), 1.2);
  }
  if (needClip) ctx.restore();
  // break face of a missing chunk (fresh, lighter stone)
  if (face) {
    ctx.beginPath(); ctx.moveTo(face[0][0], face[0][1]);
    for (let i = 1; i < 4; i++) ctx.lineTo(face[i][0], face[i][1]);
    ctx.lineTo(face[4][0], face[4][1]); ctx.closePath();
    ctx.fillStyle = rgba(C.fresh, 0.55); ctx.fill();
  }
  ctx.lineWidth = o.lw || 4; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.stroke(path);
  return pts;
}

/** Box block stretched between a and b (limb segment). */
function boxAlong(ctx, a, b, w0, w1, o) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l, ny = dx / l, ex = dx / l * 6, ey = dy / l * 6;
  const pts = [
    [a[0] + nx * w0 / 2 - ex, a[1] + ny * w0 / 2 - ey], [b[0] + nx * w1 / 2 + ex, b[1] + ny * w1 / 2 + ey],
    [b[0] - nx * w1 / 2 + ex, b[1] - ny * w1 / 2 + ey], [a[0] - nx * w0 / 2 - ex, a[1] - ny * w0 / 2 - ey],
  ];
  return block(ctx, pts, o);
}

/** Irregular boulder (shoulders, fists, elbows, pebbles). */
function boulderPts(x, y, r, seed, n = 9) {
  const R = rng(seed), pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R() * 0.3;
    const rr = r * (0.86 + R() * 0.2);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.94]);
  }
  return pts;
}

/** Moss clump along a top edge from (x0,y) to (x1,y). */
function moss(ctx, x0, x1, y, h, seed, t, q, hang = 0) {
  const R = rng(seed), n = Math.max(3, Math.round((x1 - x0) / 14));
  ctx.beginPath();
  ctx.moveTo(x0, y + h * 0.3);
  const bumps = [];
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n), r = h * (0.45 + R() * 0.55);
    bumps.push([x, y - r * 0.3, r]);
  }
  for (const [x, yy, r] of bumps) ctx.arc(x, yy, r, Math.PI, 0);
  ctx.lineTo(x1, y + h * 0.4);
  // ragged bottom edge
  for (let i = n; i >= 0; i--) ctx.lineTo(lerp(x0, x1, i / n) + (R() - 0.5) * 6, y + h * (0.3 + R() * 0.5));
  ctx.closePath();
  const g = ctx.createLinearGradient(0, y - h, 0, y + h * 0.6);
  g.addColorStop(0, C.mossL); g.addColorStop(0.55, C.moss); g.addColorStop(1, C.mossD);
  ctx.fillStyle = g; ctx.fill();
  ink(ctx, C.mossD, 2.2);
  if (q > 1) {
    for (const [x, yy, r] of bumps) {
      ctx.fillStyle = 'rgba(220,255,140,0.55)';
      ctx.beginPath(); ctx.arc(x - r * 0.3, yy - r * 0.45, r * 0.22, 0, TAU); ctx.fill();
    }
  }
  if (hang > 0 && q > 0) {
    // hanging moss strands with secondary sway
    ctx.beginPath();
    for (let i = 0; i < hang; i++) {
      const x = lerp(x0 + 8, x1 - 8, (i + 0.5) / hang) + (R() - 0.5) * 8, len = h * (1.2 + R() * 1.8);
      const sw = Math.sin(t * 1.6 + i * 1.7 + seed) * 5;
      ctx.moveTo(x, y + h * 0.3);
      ctx.quadraticCurveTo(x + sw * 0.4, y + len * 0.6, x + sw, y + len);
    }
    ink(ctx, C.moss, 3.2);
    ink(ctx, rgba(C.mossL, 0.5), 1.2);
  }
}

function mushroom(ctx, x, y, h, r, cap, t, tilt = 0, glowing = false, q = 2) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(tilt + Math.sin(t * 2 + x) * 0.04);
  if (glowing && q > 0) glow(ctx, 0, -h, r * 3.2, cap, 0.45);
  // stem
  ctx.beginPath();
  ctx.moveTo(-r * 0.28, 0); ctx.quadraticCurveTo(-r * 0.4, -h * 0.5, -r * 0.22, -h);
  ctx.lineTo(r * 0.22, -h); ctx.quadraticCurveTo(r * 0.4, -h * 0.5, r * 0.28, 0); ctx.closePath();
  ctx.fillStyle = '#f1e6cc'; ctx.fill(); ink(ctx, C.ink, 1.6);
  // cap
  ctx.beginPath();
  ctx.moveTo(-r, -h + r * 0.1);
  ctx.bezierCurveTo(-r, -h - r * 1.1, r, -h - r * 1.1, r, -h + r * 0.1);
  ctx.quadraticCurveTo(0, -h + r * 0.4, -r, -h + r * 0.1);
  const g = ctx.createRadialGradient(-r * 0.3, -h - r * 0.6, r * 0.1, 0, -h, r * 1.2);
  g.addColorStop(0, shade(cap, 0.45)); g.addColorStop(0.6, cap); g.addColorStop(1, shade(cap, -0.4));
  ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 1.8);
  if (q > 0) {
    ctx.fillStyle = glowing ? 'rgba(230,255,255,0.9)' : '#fff6e6';
    for (const [dx, dy, rr] of [[-0.45, -0.45, 0.16], [0.15, -0.7, 0.13], [0.5, -0.3, 0.11], [-0.05, -0.25, 0.09]]) {
      ctx.beginPath(); ctx.arc(dx * r, -h + dy * r, rr * r, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ crumble (defeat)
function crumble(ctx, k, cx, cy, restY, seed) {
  if (k <= 0) return;
  const R = rng(seed * 31 + 5);
  const delay = R() * 0.3, kk = clamp((k - delay) / (1 - delay));
  const f = easeIn(kk) * 1.0, land = kk > 0.85 ? Math.sin((kk - 0.85) / 0.15 * Math.PI) * 6 : 0;
  const dx = (R() - 0.5) * 140 * f, dy = (restY - cy) * Math.min(1, f) - land;
  ctx.translate(cx + dx, cy + dy);
  ctx.rotate((R() - 0.5) * 1.6 * f);
  ctx.translate(-cx, -cy);
}

// ------------------------------------------------------------------ draw
function draw(ctx, s) {
  const q = s.quality, t = s.t;
  const P = blendPose(s, POSES);
  const hit = hitFx(s);
  const fl = flicker(s, 1);
  const tPlace = actT(s, 'place'), tAtk = actT(s, 'attack'), tCheer = actT(s, 'cheer');
  const tEnter = actT(s, 'enter'), tDef = actT(s, 'defeat');
  const dmg = 1 - s.hp;

  // ---- action overrides on the pose
  let jump = 0, slam = 0, rumble = 0;
  if (tPlace >= 0) {
    const k = bump(win(tPlace, 0, 1));
    P.shR = lerp(P.shR, 1.25, k); P.elR = lerp(P.elR, 0.35, k); P.lean = lerp(P.lean, 0.05, k);
    P.curve = lerp(P.curve, 0.6, k);
  }
  if (tAtk >= 0) {
    const up = easeInOut(win(tAtk, 0, 0.38)), down = easeIn(win(tAtk, 0.38, 0.48)), rec = smooth(win(tAtk, 0.65, 1));
    const raise = up * (1 - down);
    P.shL = lerp(lerp(P.shL, 2.6, raise), 0.25, down * (1 - rec)); P.elL = lerp(lerp(P.elL, -0.7, raise), 0.25, down * (1 - rec));
    P.shR = P.shL; P.elR = P.elL;
    P.crouch = lerp(P.crouch, -14, raise) + down * (1 - rec) * 70;
    P.lean = lerp(P.lean, 0, up);
    P.bTilt = lerp(P.bTilt, 0.7, up * (1 - rec)); P.bUpL = P.bUpR = lerp(P.bUpL, -0.8, up * (1 - rec));
    P.open = lerp(P.open, 1, up * (1 - rec)); P.curve = lerp(P.curve, -0.4, up * (1 - rec)); P.mw = lerp(P.mw, 1.1, up * (1 - rec));
    P.glow = lerp(P.glow, 1.9, up * (1 - rec)); P.heat = lerp(P.heat, 1, up * (1 - rec));
    P.lift = lerp(P.lift, 2, raise);
    slam = tAtk >= 0.46 ? win(tAtk, 0.46, 1) : 0;
    rumble = tAtk >= 0.46 && tAtk < 0.7 ? (1 - win(tAtk, 0.46, 0.7)) : raise * 0.25;
  }
  if (tCheer >= 0) {
    const k = bump(tCheer);
    P.shL = lerp(P.shL, 2.3, k); P.shR = lerp(P.shR, 2.3, k); P.elL = lerp(P.elL, -0.3, k); P.elR = lerp(P.elR, -0.3, k);
    P.curve = lerp(P.curve, 1, k); P.open = lerp(P.open, 0.8, k); P.glow = lerp(P.glow, 1.6, k);
    jump = Math.sin(win(tCheer, 0.1, 0.8) * Math.PI) * 50;
    P.crouch += (tCheer < 0.1 ? tCheer / 0.1 : tCheer > 0.8 ? 1 - (tCheer - 0.8) / 0.2 : 0) * 18;
  }
  let enterY = 0, enterGlow = 1;
  if (tEnter >= 0) {
    enterY = (1 - easeOut(win(tEnter, 0, 0.8))) * 640;
    enterGlow = smooth(win(tEnter, 0.6, 0.9));
    rumble = Math.max(rumble, 1 - win(tEnter, 0.7, 1));
    P.shL = lerp(2.4, P.shL, easeOutBack(win(tEnter, 0.55, 1))); P.shR = P.shL;
  }
  if (hit.k > 0) { P.eye = lerp(P.eye, 1.4, hit.k); P.open = lerp(P.open, 0.8, hit.k); P.mw = lerp(P.mw, 0.55, hit.k); P.bUpL = P.bUpR = lerp(P.bUpL, 1, hit.k); P.curve = lerp(P.curve, 0, hit.k); }
  const defK = tDef >= 0 ? win(tDef, 0.18, 0.95) : 0;
  if (tDef >= 0) {
    const w0 = win(tDef, 0, 0.2);
    P.crouch += w0 * 26; P.hDY += w0 * 20; P.glow *= 1 - smooth(win(tDef, 0, 0.6)) * 0.85;
    P.cool = 1; P.heat = 0;
    P.curve = -1; P.open = 0.6; P.bTilt = -0.5; P.lid = Math.max(P.lid, 0.5 + win(tDef, 0.2, 0.7) * 0.4);
  }

  // glow colour & strength
  const gc = mix(mix(C.glow, C.cold, P.cool), C.hot, P.heat);
  const gA = clamp(P.glow * fl * enterGlow, 0, 2) * (0.55 + 0.45 * s.hp);
  const crackN = s.hp < 0.9 ? Math.ceil((0.9 - s.hp) * 4.5) : 0;
  const shk = (P.shake * 1.6 + rumble * 5) * Math.sin(t * 61);
  const bounce = P.bounce * Math.abs(Math.sin(t * 5)) * 8;
  const hipX = hit.dx + shk, hipY = -178 + P.crouch + s.breath * 2.5 - jump - bounce + hit.dy;
  const lean = P.lean + hit.rot + Math.sin(t * 0.9) * 0.012;
  const cl = Math.cos(lean), sl = Math.sin(lean);
  const RT = (x, y) => [hipX + x * cl - y * sl, hipY + x * sl + y * cl];
  const breathUp = s.breath * 3;

  ctx.save();
  // ---------- floor: contact shadow, enter / slam cracks
  contactShadow(ctx, 0, 0, 270 - jump * 1.2, 42, 0.5 * (1 - defK * 0.2));
  if (tEnter >= 0 || slam > 0) drawGroundCracks(ctx, s, tEnter >= 0 ? win(tEnter, 0, 0.4) : easeOut(slam * 3), tEnter >= 0 ? 1 - win(tEnter, 0.75, 1) : 1 - win(slam, 0.6, 1), gc, q);
  if (tEnter >= 0) {
    ctx.save();
    clipAboveFloor(ctx);
    ctx.translate(0, enterY);
  }
  if (rumble > 0) ctx.translate(Math.sin(t * 70) * rumble * 3, 0);

  // ---------- pebbles (behind)
  const pebbles = q > 0 ? 8 : 3;
  drawPebbles(ctx, s, P, gc, gA, pebbles, -1, tAtk, defK);

  // ---------- legs
  const legs = [];
  for (const side of [-1, 1]) {
    const H = RT(side * 70, 8);
    const F = [side * 96 + hit.dx * 0.3, -42];
    const mid = [(H[0] + F[0]) / 2 + side * (P.crouch * 0.5 + 6), (H[1] + F[1]) / 2];
    legs.push({ side, H, F, mid });
  }
  for (const lg of legs) {
    const { side, H, F, mid } = lg;
    ctx.save(); crumble(ctx, defK, mid[0], mid[1], -40, 10 + side);
    boxAlong(ctx, H, mid, 96, 90, { seed: 20 + side, q, cracks: crackN > 2 ? 1 : 0, gc, ga: gA });
    boxAlong(ctx, mid, F, 92, 108, { seed: 24 + side, q, cracks: crackN > 1 ? 1 : 0, gc, ga: gA });
    ctx.restore();
    // foot slab with toes
    ctx.save(); crumble(ctx, defK * 0.6, F[0], -22, -24, 30 + side);
    block(ctx, [[F[0] - 72, -44], [F[0] + 72, -44], [F[0] + 82, 0], [F[0] - 82, 0]], { seed: 32 + side, q, r: 12, gc, ga: gA, cracks: crackN > 3 ? 1 : 0 });
    for (let i = -1; i <= 1; i++) {
      const tx = F[0] + i * 46 + side * 8;
      block(ctx, boulderPts(tx, -10, 20, 40 + i + side * 3, 7), { seed: 44 + i, q: 0, r: 6, lw: 3, gc, ga: 0, rim: false });
    }
    if (q > 0) moss(ctx, F[0] - 60, F[0] - 10, -44, 9, 50 + side, t, q, 0);
    ctx.restore();
  }

  // ---------- torso (pelvis, belly, chest) in the leaning frame
  const torsoC = RT(0, -140);
  ctx.save();
  crumble(ctx, defK, torsoC[0], torsoC[1], -110, 60);
  ctx.translate(hipX, hipY); ctx.rotate(lean);
  block(ctx, [[-122, -34], [122, -34], [110, 22], [-110, 22]], { seed: 61, q, r: 14, gc, ga: gA, cracks: crackN > 2 ? 1 : 0 });
  block(ctx, [[-114, -96 - breathUp * 0.3], [-4, -96 - breathUp * 0.3], [-8, -26], [-106, -30]], { seed: 62, q, r: 10, gc, ga: gA, cracks: crackN > 1 ? 1 : 0 });
  block(ctx, [[4, -96 - breathUp * 0.3], [114, -96 - breathUp * 0.3], [106, -30], [8, -26]], { seed: 63, q, r: 10, gc, ga: gA, cracks: crackN > 3 ? 1 : 0, notch: s.hp < 0.3 ? [2, 26] : null });
  const chest = [[-162, -258 - breathUp], [162, -258 - breathUp], [152, -150], [120, -86], [-120, -86], [-152, -150]];
  block(ctx, chest, { seed: 64, q, r: 20, gc, ga: gA, cracks: crackN, crackGlow: true, notch: s.hp < 0.55 ? [1, 46] : null, lw: 5 });
  drawChestGrid(ctx, s, gc, gA, q, breathUp);
  if (q > 0) moss(ctx, -150, 40, -258 - breathUp, 15, 70, t, q, q > 1 ? 6 : 3);
  if (q > 0 && s.hp > 0.3) mushroom(ctx, -118, -268 - breathUp, 18, 11, '#d9472b', t, -0.2, false, q);
  ctx.restore();

  // ---------- head
  const neck = RT(0, -268 - breathUp);
  const hx = neck[0] + P.hDX + Math.sin(t * 0.7) * 1.5, hy = neck[1] - 46 + P.hDY;
  const headDrawn = () => {
    ctx.save();
    crumble(ctx, defK, hx, hy, -62, 80);
    ctx.translate(hx, hy); ctx.rotate(P.hTilt + lean * 0.6);
    drawHead(ctx, s, P, gc, gA, q, crackN);
    ctx.restore();
  };
  if (defK <= 0) headDrawn();

  // ---------- arms
  for (const side of [-1, 1]) {
    const sh = side < 0 ? P.shL : P.shR, el = side < 0 ? P.elL : P.elR;
    const swing = Math.sin(t * 1.1 + side) * 0.03 + s.breath * 0.015;
    const th = sh + swing - side * lean;
    const S = RT(side * 165, -236 - breathUp);
    const U = [side * Math.sin(th), Math.cos(th)];
    const E = [S[0] + U[0] * 118, S[1] + U[1] * 118];
    const tf = th - el;
    const Fv = [side * Math.sin(tf), Math.cos(tf)];
    const W = [E[0] + Fv[0] * 112, E[1] + Fv[1] * 112];
    const Fi = [W[0] + Fv[0] * 30, W[1] + Fv[1] * 30];
    const seedA = 100 + side * 10;
    ctx.save(); crumble(ctx, defK, (S[0] + E[0]) / 2, (S[1] + E[1]) / 2, -44, seedA);
    boxAlong(ctx, S, E, 84, 76, { seed: seedA + 1, q, gc, ga: gA, cracks: crackN > 1 ? 1 : 0 });
    block(ctx, boulderPts(E[0], E[1], 42, seedA + 2), { seed: seedA + 2, q, r: 12, gc, ga: gA });
    ctx.restore();
    ctx.save(); crumble(ctx, defK, (E[0] + W[0]) / 2, (E[1] + W[1]) / 2, -46, seedA + 3);
    boxAlong(ctx, E, W, 80, 104, { seed: seedA + 3, q, gc, ga: gA, cracks: crackN > 2 ? 1 : 0, notch: side > 0 && s.hp < 0.4 ? [1, 30] : null });
    if (q > 0) moss(ctx, Math.min(E[0], W[0]) - 10, Math.min(E[0], W[0]) + 34, Math.min(E[1], W[1]) + 10, 9, seedA + 4, t, q, Math.abs(Fv[1]) > 0.6 ? 0 : 3);
    ctx.restore();
    ctx.save(); crumble(ctx, defK, Fi[0], Fi[1], -50, seedA + 5);
    drawFist(ctx, Fi[0], Fi[1], tf, side, seedA + 5, q, gc, gA, crackN);
    ctx.restore();
    // shoulder boulder on top, with moss cap
    ctx.save(); crumble(ctx, defK, S[0], S[1], -60, seedA + 6);
    block(ctx, boulderPts(S[0], S[1] - 6, 66, seedA + 6, 10), { seed: seedA + 6, q, r: 16, gc, ga: gA, cracks: crackN > 1 ? 1 : 0, notch: side < 0 && s.hp < 0.55 ? [6, 34] : null, lw: 5 });
    if (q > 0) moss(ctx, S[0] - 52, S[0] + 46, S[1] - 50, 14, seedA + 7, t, q, q > 1 ? 4 : 2);
    if (side < 0 && q > 0) {
      mushroom(ctx, S[0] - 24, S[1] - 58, 22, 13, '#e2522f', t, -0.25, false, q);
      mushroom(ctx, S[0] - 4, S[1] - 60, 13, 8, '#f08a3a', t, 0.15, false, q);
    }
    if (side > 0 && q > 0) mushroom(ctx, S[0] + 20, S[1] - 58, 16, 9, '#6ad8ff', t, 0.2, true, q);
    ctx.restore();
    // place: little glowing spark at the reaching fist
    if (side > 0 && tPlace >= 0) {
      const k = bump(win(tPlace, 0.3, 0.9));
      if (k > 0) { glow(ctx, Fi[0] + Fv[0] * 40, Fi[1] + Fv[1] * 40, 60, gc, 0.8 * k); twinkle(ctx, Fi[0] + Fv[0] * 40, Fi[1] + Fv[1] * 40, 26 * k, '#ffffff', k); }
    }
  }
  if (defK > 0) headDrawn();

  // ---------- pebbles (front), spores, damage
  drawPebbles(ctx, s, P, gc, gA, pebbles, 1, tAtk, defK);
  if (q > 1) {
    for (let i = 0; i < 10; i++) {
      const life = (t * 0.25 + i * 0.137) % 1;
      const x = Math.sin(i * 7.7) * 200 + Math.sin(t * 0.8 + i) * 14, y = -120 - life * 460;
      ctx.fillStyle = rgba(i % 3 ? C.mossL : gc, 0.7 * bump(life));
      ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, TAU); ctx.fill();
    }
  }
  if (s.hp < 0.5 && defK <= 0 && q > 0) {
    // dust trickling out of the cracks
    for (let i = 0; i < 6; i++) {
      const life = (t * 0.6 + i * 0.31) % 1;
      const x = RT((i - 2.5) * 46, -160)[0], y = RT(0, -170)[1] + life * 140;
      ctx.fillStyle = rgba('#d8d2bd', 0.7 * (1 - life));
      ctx.fillRect(x, y, 3, 3);
    }
  }
  // rubble lying around at low hp
  if (s.hp < 0.6 && q > 0) {
    for (let i = 0; i < (s.hp < 0.3 ? 4 : 2); i++) {
      const x = [-200, 170, 225, -150][i], r = [18, 14, 10, 12][i];
      block(ctx, boulderPts(x, -r * 0.8, r, 200 + i, 6), { seed: 200 + i, q: 1, r: 4, lw: 3, ga: 0, gc });
    }
  }
  // ---------- action effects
  if (tAtk >= 0) drawSlamFx(ctx, s, tAtk, slam, gc, q);
  if (tEnter >= 0) {
    ctx.restore();
    // dust rising from the hole
    const k = win(tEnter, 0, 1);
    for (let i = 0; i < (q > 0 ? 9 : 4); i++) {
      const R = rng(300 + i), a = R();
      puff(ctx, (a - 0.5) * 420, -20 - k * (40 + R() * 120), 40 + R() * 50 + k * 30, '#7d7568', 0.55 * (1 - k));
    }
  }
  if (tCheer >= 0 && tCheer > 0.8) for (let i = 0; i < 6; i++) puff(ctx, (i - 2.5) * 70, -14, 30 + (tCheer - 0.8) * 160, '#8a8272', 0.5 * (1 - win(tCheer, 0.8, 1)));
  if (hit.flash > 0) {
    const c = RT(0, -170);
    impactFlash(ctx, c[0] + 30, c[1] - 40, 220, hit.flash, gc, 12, 9);
    for (let i = 0; i < 8; i++) {
      const R = rng(400 + i), a = -Math.PI * (0.1 + R() * 0.8), d = (1 - hit.flash) * (80 + R() * 160);
      block(ctx, boulderPts(c[0] + Math.cos(a) * d, c[1] - 40 + Math.sin(a) * d + (1 - hit.flash) ** 2 * 120, 6 + R() * 6, 410 + i, 5), { seed: 1, q: 0, r: 2, lw: 2, ga: 0, gc });
    }
  }
  if (defK > 0) {
    for (let i = 0; i < (q > 0 ? 10 : 4); i++) {
      const R = rng(500 + i), k = clamp(defK * 1.3 - R() * 0.3);
      puff(ctx, (R() - 0.5) * 380, -30 - k * (60 + R() * 200), 30 + k * 70, '#8b8476', 0.5 * bump(k));
    }
  }
  ctx.restore();
}

function drawHead(ctx, s, P, gc, gA, q, crackN) {
  const t = s.t;
  // back moss "hair" and mushrooms
  const head = [[-58, -62], [58, -62], [70, -14], [62, 50], [36, 64], [-36, 64], [-62, 50], [-70, -14]];
  block(ctx, head, { seed: 90, q, r: 18, gc, ga: gA * 1.5, cracks: crackN > 1 ? crackN - 1 : 0, crackGlow: true, notch: s.hp < 0.3 ? [1, 22] : null, lw: 5 });
  // cheek facets
  if (q > 0) {
    ctx.beginPath();
    ctx.moveTo(-60, 4); ctx.lineTo(-40, 30); ctx.lineTo(-30, 58);
    ctx.moveTo(60, 4); ctx.lineTo(40, 30); ctx.lineTo(30, 58);
    ink(ctx, 'rgba(25,30,28,0.45)', 2.4);
  }
  const eyeGlow = gA;
  // eye sockets + glowing rune eyes
  const lookX = s.look.x * 5, lookY = (s.look.y + P.lookY) * 4;
  for (const side of [-1, 1]) {
    const ex = side * 29, ey = -12;
    const ry = 11 * P.eye, rx = 17 + (P.eye - 1) * 3;
    ctx.beginPath(); ctx.ellipse(ex, ey, rx + 6, ry + 6, 0, 0, TAU);
    ctx.fillStyle = '#141917'; ctx.fill();
    // almond eye
    const eyeP = new Path2D();
    eyeP.moveTo(ex - rx, ey);
    eyeP.quadraticCurveTo(ex, ey - ry * 1.7, ex + rx, ey);
    eyeP.quadraticCurveTo(ex, ey + ry * 1.5, ex - rx, ey);
    const g = ctx.createRadialGradient(ex + lookX, ey + lookY, 1, ex, ey, rx);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, mix(gc, '#ffffff', 0.5)); g.addColorStop(1, shade(gc, -0.35));
    ctx.save();
    const ga0 = ctx.globalAlpha;
    ctx.globalAlpha = ga0 * clamp(0.25 + eyeGlow * 0.75);
    ctx.fillStyle = g; ctx.fill(eyeP);
    ctx.globalAlpha = ga0;
    ctx.clip(eyeP);
    // rune pupil: small diamond + tick marks
    const px = ex + lookX, py = ey + lookY;
    ctx.beginPath();
    ctx.moveTo(px, py - 6); ctx.lineTo(px + 4, py); ctx.lineTo(px, py + 6); ctx.lineTo(px - 4, py); ctx.closePath();
    ctx.fillStyle = rgba('#0c2a22', 0.85); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(px - 1, py - 2, 2, 2);
    // stone lids
    const closed = clamp(Math.max(s.blink, P.lid));
    if (closed > 0.01) {
      const ly = ey - ry * 1.2 + closed * ry * 2.4;
      ctx.fillStyle = shade(C.stone, -0.1); ctx.fillRect(ex - rx - 4, ey - ry * 2, rx * 2 + 8, ly - (ey - ry * 2));
      ctx.beginPath(); ctx.moveTo(ex - rx, ly); ctx.lineTo(ex + rx, ly); ink(ctx, C.ink, 2.5);
    }
    if (P.squint > 0) {
      const ly = ey + ry * 1.2 - P.squint * ry * 1.3;
      ctx.fillStyle = shade(C.stone, -0.2); ctx.fillRect(ex - rx - 4, ly, rx * 2 + 8, ry * 2);
      ctx.beginPath(); ctx.moveTo(ex - rx, ly); ctx.quadraticCurveTo(ex, ly - 4, ex + rx, ly); ink(ctx, C.ink, 2.5);
    }
    ctx.restore();
    if (q > 0) glow(ctx, ex, ey, 46, gc, 0.5 * eyeGlow * (1 - Math.max(s.blink, P.lid) * 0.6));
  }
  // nose wedge
  block(ctx, [[-9, -16], [9, -16], [14, 14], [0, 18], [-14, 14]], { seed: 91, q: 0, r: 4, lw: 3, gc, ga: 0, rim: false });
  // heavy brow stones
  for (const side of [-1, 1]) {
    const up = side < 0 ? P.bUpL : P.bUpR;
    ctx.save();
    ctx.translate(side * 30, -34 - up * 9);
    ctx.rotate(P.bTilt * side * 0.6);
    block(ctx, [[-30, -9], [30, -9], [33, 8], [-33, 8]], { seed: 92 + side, q: Math.min(q, 1), r: 6, lw: 3.5, gc, ga: 0 });
    ctx.restore();
  }
  // carved mouth
  const my = 36, mw = 30 * P.mw, c = P.curve, open = Math.max(P.open, s.talk * 0.6);
  const skew = P.skew;
  const lx = -mw, rx = mw, ly = my - c * 9 + skew * 5, ry2 = my - c * 9 - skew * 7;
  const cy = my + c * 12;
  const gap = 3 + open * 26;
  const mp = new Path2D();
  mp.moveTo(lx, ly);
  mp.quadraticCurveTo(0, cy - open * 6, rx, ry2);
  mp.quadraticCurveTo(0, cy + gap * 1.6, lx, ly);
  ctx.fillStyle = '#101513'; ctx.fill(mp);
  ctx.save(); ctx.clip(mp);
  const mg = ctx.createRadialGradient(0, cy + gap * 0.6, 1, 0, cy + gap * 0.5, mw * 1.1);
  mg.addColorStop(0, rgba('#ffffff', 0.9 * gA)); mg.addColorStop(0.3, rgba(gc, 0.85 * gA)); mg.addColorStop(1, rgba(gc, 0.1));
  ctx.fillStyle = mg; ctx.fillRect(-mw - 4, my - 30, mw * 2 + 8, 80);
  if (open > 0.15 || P.grit > 0.5) {
    // blocky stone teeth
    ctx.fillStyle = '#d9d8c8';
    for (let i = -2; i <= 2; i++) {
      const tx = i * mw * 0.36, ty = (cy - open * 6) * 0.5 + (i * i) * -c * 0.9 + (ly + ry2) * 0.25 - 2;
      ctx.fillRect(tx - mw * 0.15, ty - 3, mw * 0.3, 9 + P.grit * 2);
      if (P.grit > 0.5) ctx.fillRect(tx - mw * 0.15, ty + 9, mw * 0.3, 7);
    }
  }
  ctx.restore();
  ctx.lineWidth = 3.5; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.stroke(mp);
  // head moss crown with mushrooms and a sprout
  if (q > 0) {
    moss(ctx, -60, 52, -62, 16, 95, t, q, q > 1 ? 2 : 0);
    mushroom(ctx, -34, -74, 26, 15, '#d8402a', t, -0.3, false, q);
    mushroom(ctx, -14, -72, 14, 8, '#f39b3c', t, 0.1, false, q);
    mushroom(ctx, 38, -70, 18, 10, '#6ad8ff', t, 0.35, true, q);
    // sprout
    const sw = Math.sin(t * 2.3) * 0.15;
    ctx.save(); ctx.translate(12, -76); ctx.rotate(sw);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-3, -14, 0, -26); ink(ctx, C.mossD, 3);
    for (const d of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(d * 10, -36, d * 18, -28); ctx.quadraticCurveTo(d * 9, -22, 0, -24);
      ctx.fillStyle = C.mossL; ctx.fill(); ink(ctx, C.mossD, 1.6);
    }
    ctx.restore();
  }
  // angry steam / sad drip
  if (P.heat > 0.3 && q > 0) {
    for (let i = 0; i < 3; i++) {
      const life = (t * 0.9 + i / 3) % 1;
      puff(ctx, (i - 1) * 34 + Math.sin(t * 3 + i) * 6, -86 - life * 60, 10 + life * 16, '#cfc6bb', 0.45 * P.heat * (1 - life));
    }
  }
  if (P.cool > 0.5) {
    const life = (t * 0.5) % 1;
    ctx.fillStyle = rgba(C.cold, 0.85 * (1 - life) * P.cool);
    ctx.beginPath(); ctx.arc(-38, 2 + life * 50, 4, 0, TAU); ctx.moveTo(-38, -4 + life * 50); ctx.fill();
  }
}

function drawFist(ctx, x, y, ang, side, seed, q, gc, gA, crackN) {
  block(ctx, boulderPts(x, y, 58, seed, 10), { seed, q, r: 16, gc, ga: gA, cracks: crackN > 2 ? 1 : 0, lw: 5 });
  // knuckle grooves facing the direction of the forearm
  const dx = side * Math.sin(ang), dy = Math.cos(ang);
  const nx = -dy, ny = dx;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    const bx = x + dx * 22 + nx * i * 22, by = y + dy * 22 + ny * i * 22;
    ctx.moveTo(bx - dx * 20, by - dy * 20); ctx.lineTo(bx + dx * 24, by + dy * 24);
  }
  ink(ctx, 'rgba(20,24,22,0.7)', 3.2);
  // thumb
  const tx = x - nx * side * 34 - dx * 6, ty = y - ny * side * 34 - dy * 6;
  block(ctx, boulderPts(tx, ty, 20, seed + 50, 7), { seed: seed + 50, q: 0, r: 6, lw: 3, gc, ga: 0 });
}

function drawChestGrid(ctx, s, gc, gA, q, breathUp) {
  const cx = 0, cy = -172 - breathUp * 0.5, sp = 44, ext = 68, t = s.t;
  const R = rng(77);
  // carved grooves
  ctx.beginPath();
  for (const d of [-0.5, 0.5]) {
    ctx.moveTo(cx + d * sp, cy - ext); ctx.lineTo(cx + d * sp, cy + ext);
    ctx.moveTo(cx - ext, cy + d * sp); ctx.lineTo(cx + ext, cy + d * sp);
  }
  ink(ctx, '#151a18', 15);
  ctx.save(); ctx.translate(2, 2); ink(ctx, 'rgba(230,240,220,0.25)', 3); ctx.restore();
  if (gA <= 0.02) return;
  if (q > 0) glow(ctx, cx, cy, 170, gc, 0.42 * Math.min(1, gA));
  // glowing segments (some die at low hp)
  const pulse = 0.8 + 0.2 * Math.sin(t * 3);
  const segs = [];
  for (const d of [-0.5, 0.5]) for (let i = 0; i < 3; i++) {
    const a = -ext + i * (ext * 2 / 3), b = a + ext * 2 / 3;
    segs.push([cx + d * sp, cy + a, cx + d * sp, cy + b]);
    segs.push([cx + a, cy + d * sp, cx + b, cy + d * sp]);
  }
  const lit = new Path2D(), dim = new Path2D();
  for (const sg of segs) {
    const dead = R() < (1 - s.hp) * 0.75;
    const p = dead ? dim : lit;
    p.moveTo(sg[0], sg[1]); p.lineTo(sg[2], sg[3]);
  }
  ctx.lineCap = 'round';
  ctx.lineWidth = 9; ctx.strokeStyle = rgba(gc, 0.55 * Math.min(1, gA) * pulse); ctx.stroke(lit);
  ctx.lineWidth = 4; ctx.strokeStyle = rgba(mix(gc, '#ffffff', 0.4), Math.min(1, gA)); ctx.stroke(lit);
  ctx.lineWidth = 1.6; ctx.strokeStyle = rgba('#ffffff', 0.9 * Math.min(1, gA)); ctx.stroke(lit);
  ctx.lineWidth = 3; ctx.strokeStyle = rgba(gc, 0.18); ctx.stroke(dim);
  // a game in progress, carved and glowing: X centre, O corner, X corner
  ctx.beginPath();
  pathX(ctx, cx, cy, 12); pathX(ctx, cx + sp, cy - sp, 11);
  ink(ctx, rgba(gc, 0.85 * Math.min(1, gA)), 5);
  ctx.beginPath(); pathO(ctx, cx - sp, cy + sp, 12); pathO(ctx, cx + sp, cy + sp, 12);
  ink(ctx, rgba(mix(gc, '#ffffff', 0.5), 0.75 * Math.min(1, gA)), 4);
}

function drawPebbles(ctx, s, P, gc, gA, n, layer, tAtk, defK) {
  const t = s.t;
  for (let i = 0; i < n; i++) {
    const R = rng(600 + i);
    const sp = 0.25 + R() * 0.25, ph = R() * TAU;
    const a = t * sp + ph;
    const depth = Math.sin(a);
    if ((depth >= 0 ? 1 : -1) !== layer) continue;
    const rx = 230 + R() * 70, by = -150 - R() * 340;
    let x = Math.cos(a) * rx, y = by + depth * 26 + Math.sin(t * 1.7 + i) * 10 - P.lift * (20 + R() * 30);
    if (tAtk >= 0.46) { const k = win(tAtk, 0.46, 0.8); y -= bump(k) * 120 * (0.5 + R()); }
    if (defK > 0) { y = lerp(y, -8 - R() * 6, easeIn(clamp(defK * 1.5 - R() * 0.4))); }
    const r = (8 + R() * 10) * (1 + depth * 0.15);
    if (s.quality > 0 && defK < 0.8) glow(ctx, x, y + r * 0.8, r * 2.6, gc, 0.3 * Math.min(1, gA));
    block(ctx, boulderPts(x, y, r, 610 + i, 6), { seed: 610 + i, q: 0, r: 3, lw: 2.5, gc, ga: 0, rim: false });
  }
}

function drawGroundCracks(ctx, s, grow, alpha, gc, q) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.scale(1, 0.24);
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3;
    pathCrack(ctx, 700 + i, Math.cos(a) * 60, Math.sin(a) * 60, a, 150 + grow * 260, 2);
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineWidth = 7; ctx.strokeStyle = '#120f0c'; ctx.lineJoin = 'round'; ctx.stroke();
  if (q > 0) { ctx.lineWidth = 4; ctx.strokeStyle = rgba(gc, 0.8); ctx.stroke(); }
  ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.restore();
}

function drawSlamFx(ctx, s, tA, slam, gc, q) {
  // charge glow between raised fists
  if (tA < 0.46) {
    const k = win(tA, 0.15, 0.42);
    if (k > 0) {
      glow(ctx, 0, -640, 120 * k + 30, gc, 0.9 * k);
      for (let i = 0; i < 6; i++) {
        const a = s.t * 4 + i * 1.05, r = 90 * (1 - k) + 20;
        twinkle(ctx, Math.cos(a) * r, -640 + Math.sin(a) * r, 10, '#ffffff', k);
      }
    }
    return;
  }
  const k = slam;
  impactFlash(ctx, 0, -40, 320, 1 - win(k, 0, 0.25), gc, 14, 4);
  shockRing(ctx, 0, -4, 620, win(k, 0, 0.7), gc, 14);
  shockRing(ctx, 0, -4, 420, win(k, 0.1, 0.8), '#ffffff', 6);
  const n = q > 0 ? 14 : 6;
  for (let i = 0; i < n; i++) {
    const R = rng(800 + i), dir = (R() - 0.5) * 2;
    const v = 300 + R() * 380, kk = win(k, 0, 0.9);
    const x = dir * 80 + dir * v * kk * 0.8, y = -30 - (v * kk - 520 * kk * kk) * 1.1;
    if (y > 0) continue;
    block(ctx, boulderPts(x, y, 7 + R() * 12, 820 + i, 6), { seed: 820 + i, q: 0, r: 3, lw: 2.5, ga: 0, gc });
  }
  for (let i = 0; i < (q > 0 ? 8 : 3); i++) {
    const R = rng(900 + i), d = (i / 7 - 0.5) * 2;
    puff(ctx, d * (120 + k * 260), -30 - k * 40 * R(), 50 + k * 70, '#857c6c', 0.55 * (1 - k));
  }
}

export default {
  id: 'golem',
  name: L('The Grid Golem', 'Rutnätsgolemen'),
  title: L('Mossy Guardian of the Night Woods', 'Nattskogens mossiga väktare'),
  bio: L(
    'Carved from a thousand-year-old boulder, the Grid Golem woke up when someone drew the first noughts and crosses in the forest soil. Ever since, the glowing grid in its chest has burned for one thing: a really, really slow game.',
    'Uthuggen ur ett tusenårigt flyttblock vaknade Rutnätsgolemen när någon ritade det första luffarschacket i skogsjorden. Sedan dess brinner rutnätet i dess bröst för en enda sak: ett riktigt, riktigt långsamt parti.',
  ),
  lines: {
    greet: {
      en: ['ROCK… AND… ROLL.', 'You stand on my moss. Bold.', 'A thousand years I waited. Your move.', 'Three in a row? I AM a row.', 'Mushrooms, watch this.'],
      sv: ['STEN… OCH… RULL.', 'Du står på min mossa. Modigt.', 'Tusen år har jag väntat. Ditt drag.', 'Tre i rad? Jag ÄR en rad.', 'Svampar, titta nu.'],
    },
    taunt: {
      en: ['Rock solid move.', 'Heh. Pebble-brained.', 'I crush. Gently. Mostly.', 'Moss grows faster than you think.', 'Stone cold strategy.'],
      sv: ['Stenhårt drag.', 'Heh. Grushjärna.', 'Jag krossar. Försiktigt. Oftast.', 'Mossan växer fortare än du tänker.', 'Stenkall strategi.'],
    },
    worried: {
      en: ['Hmm. Crack in plan.', 'Wait. Let golem think… slowly.', 'My pebbles are nervous.', 'That move… felt it in my bedrock.', 'Uh-oh. Erosion.'],
      sv: ['Hmm. Spricka i planen.', 'Vänta. Låt golem tänka… långsamt.', 'Mina småsten är nervösa.', 'Det draget… kändes ända ner i berggrunden.', 'Oj. Erosion.'],
    },
    lose: {
      en: ['Golem… crumbles…', 'Back to gravel I go.', 'Tell the mushrooms… I tried.', 'Well played, tiny one. Rock on.', 'I need a long nap. Few centuries.'],
      sv: ['Golem… smular…', 'Tillbaka till grus.', 'Säg till svamparna… att jag försökte.', 'Bra spelat, lilla du. Rock on.', 'Jag behöver en lång tupplur. Några sekler.'],
    },
    win: {
      en: ['STONE WINS!', 'Paper? Never heard of it.', 'Ha! Rock beats everything.', 'Come back when you are a mountain.', 'The grid glows for me tonight!'],
      sv: ['STEN VINNER!', 'Påse? Aldrig hört talas om.', 'Ha! Sten slår allt.', 'Kom tillbaka när du är ett berg.', 'Rutnätet lyser för mig i natt!'],
    },
  },
  color: '#3fe0a4',
  boss: true,
  height: 600,
  width: 580,
  head: { x: 0, y: -476, r: 74 },
  draw,
};
