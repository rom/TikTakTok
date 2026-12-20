// Developer preview for scenes beach/woods/jungle/lounge/station.
// URL params: scene, mood, w, h, t (seconds), seed, anim=1, board=0, chars=0, bench=1, info=0
const P = new URLSearchParams(location.search);
const id = P.get('scene') || 'beach';
const mood = P.get('mood') || 'day';
const seed = +(P.get('seed') || 1);
const W = +(P.get('w') || innerWidth), H = +(P.get('h') || innerHeight);
const dpr = +(P.get('dpr') || 1);
const T0 = +(P.get('t') || 3);
const opts = { mood, seed, quality: +(P.get('q') || 2) };
const info = document.getElementById('info');
if (P.get('info') === '0') info.className = 'hide';

const cv = document.getElementById('c');
cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
const ctx = cv.getContext('2d');

function silhouette(x, y, s, col) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.ellipse(0, 0, 90, 16, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(-70, 0); ctx.quadraticCurveTo(-90, -200, -40, -250); ctx.lineTo(40, -250); ctx.quadraticCurveTo(90, -200, 70, 0); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -320, 65, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

async function kbench() {
  const K = await import('../js/art/scenes/_kitB.js');
  const u = K.unit(W, H);
  const fns = {
    bossGlow: (t) => K.moodAnim(ctx, W, H, t, u, 'boss', { embers: 0 }),
    embers: (t) => K.embers(ctx, W, H, t, u, { n: 36 }),
    floorSmoke: (t) => K.floorSmoke(ctx, W, H, t, u, { alpha: 0.42, color: '#2a0a24' }),
    mist9: (t) => K.mist(ctx, W, H, t, u, { n: 9, y0: H * 0.5, y1: H * 0.8 }),
    rain: (t) => K.rain(ctx, W, H, t, u, { n: 240, floor: [H * 0.8, H] }),
    twinkles: (t) => K.twinkles(ctx, t, u, [0, W, 0, H * 0.7], { n: 26 }),
    glyphs: (t) => K.cosmicGlyphs(ctx, W, H, t, u, { n: 12 }),
    fireflies: (t) => K.fireflies(ctx, t, u, [0, W, 0, H], { n: 46 }),
    leaves: (t) => K.fallingLeaves(ctx, W, H, t, u, { n: 20 }),
    spriteRot33: (t) => { const sp = K.sprite('benchspr', 270, 200, (c) => { c.fillStyle = 'rgba(40,140,40,0.8)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.ellipse(20 + i * 6, 100 + Math.sin(i) * 40, 30, 6, i, 0, 6.3); c.fill(); } }); for (let i = 0; i < 33; i++) { ctx.save(); ctx.translate(200 + i * 30, 300); ctx.rotate(i * 0.3 + t); ctx.drawImage(sp, 0, -100, 270, 200); ctx.restore(); } },
    spriteFlat33: (t) => { const sp = K.sprite('benchspr', 270, 200, () => {}); for (let i = 0; i < 33; i++) ctx.drawImage(sp, 200 + i * 30 + Math.round(Math.sin(t) * 3), 300); },
    spriteScaled33: (t) => { const sp = K.sprite('benchspr', 270, 200, () => {}); for (let i = 0; i < 33; i++) ctx.drawImage(sp, 200 + i * 30 + Math.sin(t) * 3, 300, 280, 205); },
    glow20: (t) => { for (let i = 0; i < 20; i++) K.glowAt(ctx, 100 + i * 50, 300, u * 60, '#ffaa00', 0.5); },
  };
  const out = {};
  for (const [k, f] of Object.entries(fns)) {
    const N = 60; let tot = 0;
    for (let i = 0; i < N + 5; i++) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#334'; ctx.fillRect(0, 0, W, H); ctx.getImageData(0, 0, 1, 1);
      const a = performance.now(); f(3 + i / 60); ctx.getImageData(0, 0, 1, 1); if (i >= 5) tot += performance.now() - a;
    }
    out[k] = +(tot / N).toFixed(2);
  }
  window.__stats = out; window.__done = true;
}

async function main() {
  if (P.get('kbench') === '1') return kbench();
  const mod = (await import(`../js/art/scenes/${id}.js`)).default;
  const cache = document.createElement('canvas');
  cache.width = W * dpr; cache.height = H * dpr;
  const cx = cache.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const tb = performance.now();
  mod.drawBack(cx, W, H, opts);
  const backMs = performance.now() - tb;
  const s = Math.min(H / 1000, W / 600) * 0.95;
  const frame = (t) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(cache, 0, 0, W, H);
    const a = performance.now();
    mod.drawAnim(ctx, W, H, t, opts);
    const b = performance.now();
    if (P.get('board') !== '0') {
      const portrait = H > W;
      const bw = portrait ? W * 0.94 : W * 0.55, bh = portrait ? H * 0.45 : H * 0.6;
      ctx.fillStyle = 'rgba(20,16,40,.55)'; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect((W - bw) / 2, (H - bh) / 2, bw, bh, 18); ctx.fill(); ctx.stroke();
    }
    if (P.get('chars') !== '0') {
      silhouette(W * (H > W ? 0.2 : 0.12), H * 0.88, s * 0.7, 'rgba(40,30,60,.85)');
      silhouette(W * (H > W ? 0.8 : 0.88), H * 0.88, s * 0.7, 'rgba(60,30,40,.85)');
    }
    const c = performance.now();
    if (mod.drawFront) mod.drawFront(ctx, W, H, t, opts);
    const d = performance.now();
    return [b - a, d - c];
  };
  if (P.get('bench') === '1') {
    // Frame cost with a forced flush (getImageData), with and without the scene's animated layers.
    const N = 90;
    const run = (withScene) => {
      const st = performance.now();
      for (let i = 0; i < N; i++) {
        const t = T0 + i / 60;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.drawImage(cache, 0, 0, W, H);
        if (withScene) { mod.drawAnim(ctx, W, H, t, opts); if (mod.drawFront) mod.drawFront(ctx, W, H, t, opts); }
        ctx.getImageData(0, 0, 1, 1);
      }
      return (performance.now() - st) / N;
    };
    run(true); run(false);
    const base = run(false), full = run(true);
    if (globalThis.__M) { const acc = {}; const M = globalThis.__M; for (let i = 0; i < M.length - 1; i++) { if (M[i][0] === 'end') continue; acc[M[i][0]] = (acc[M[i][0]] || 0) + M[i + 1][1] - M[i][1]; } const n = M.filter((m) => m[0] === 'end').length; for (const k in acc) acc[k] = +(acc[k] / n).toFixed(2); window.__parts = acc; }
    window.__stats = { parts: window.__parts, back: +backMs.toFixed(1), frameBase: +base.toFixed(2), frameScene: +full.toFixed(2), animFront: +(full - base).toFixed(2) };
    info.textContent = JSON.stringify(window.__stats);
    window.__done = true;
    return;
  }
  frame(T0);
  info.textContent = `${id}/${mood} ${W}x${H} back ${backMs.toFixed(1)}ms`;
  window.__done = true;
  if (P.get('anim') === '1') {
    const st = performance.now();
    const loop = () => { frame(T0 + (performance.now() - st) / 1000); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
}
main().catch((e) => { console.error(e); info.textContent = 'ERROR ' + e.message; window.__done = true; });
