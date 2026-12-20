// Dev preview for scene pack A. URL params: scene, mood, w, h, t, seed, live=1, board=0, info=0, dpr
const NAMES = ['club', 'garden', 'cafe', 'gameroom', 'livingroom'];
const q = new URLSearchParams(location.search);
const name = NAMES.includes(q.get('scene')) ? q.get('scene') : 'club';
const sc = (await import(`../js/art/scenes/${name}.js`)).default;
const mood = q.get('mood') || 'day';
const W = +q.get('w') || innerWidth, H = +q.get('h') || innerHeight;
const dpr = +q.get('dpr') || 1;
const seed = +(q.get('seed') || 1);
const o = { mood, seed, quality: 2 };
const cv = document.getElementById('c');
cv.width = W * dpr; cv.height = H * dpr;
cv.style.width = W + 'px'; cv.style.height = H + 'px';
const ctx = cv.getContext('2d');
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

const back = document.createElement('canvas');
back.width = W * dpr; back.height = H * dpr;
const bx = back.getContext('2d');
bx.setTransform(dpr, 0, 0, dpr, 0, 0);
let t0 = performance.now();
sc.drawBack(bx, W, H, o);
const backMs = performance.now() - t0;

function placeholders(c) {
  if (q.get('board') === '0') return;
  const portrait = H > W;
  const bw = portrait ? W * 0.94 : W * 0.55, bh = portrait ? H * 0.5 : H * 0.6;
  const x = (W - bw) / 2, y = portrait ? H * 0.22 : (H - bh) / 2 - H * 0.04;
  c.fillStyle = 'rgba(20,20,40,0.55)';
  c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2;
  c.fillRect(x, y, bw, bh); c.strokeRect(x, y, bw, bh);
  const fy = H * 0.88, ch = Math.min(H * 0.42, W * 0.5);
  for (const cx of [portrait ? W * 0.15 : W * 0.12, portrait ? W * 0.85 : W * 0.88]) {
    c.fillStyle = 'rgba(30,20,50,0.7)';
    c.beginPath(); c.ellipse(cx, fy - ch * 0.82, ch * 0.13, ch * 0.13, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(cx - ch * 0.17, fy); c.lineTo(cx - ch * 0.2, fy - ch * 0.62); c.quadraticCurveTo(cx, fy - ch * 0.75, cx + ch * 0.2, fy - ch * 0.62); c.lineTo(cx + ch * 0.17, fy); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(cx, fy, ch * 0.2, ch * 0.03, 0, 0, Math.PI * 2); c.fill();
  }
}

function frame(t) {
  ctx.drawImage(back, 0, 0, W, H);
  sc.drawAnim && sc.drawAnim(ctx, W, H, t, o);
  placeholders(ctx);
  sc.drawFront && sc.drawFront(ctx, W, H, t, o);
}
const T = +(q.get('t') || 3);
frame(T);
// measure
const N = 60;
ctx.getImageData(0, 0, 1, 1);
t0 = performance.now();
for (let i = 0; i < N; i++) { if (q.get('noanim') === '1') { ctx.fillStyle = 'rgba(0,0,0,0.01)'; ctx.fillRect(0, 0, 2, 2); } else sc.drawAnim && sc.drawAnim(ctx, W, H, T + i * 0.016, o); }
ctx.getImageData(0, 0, 1, 1);
const animMs = (performance.now() - t0) / N;
t0 = performance.now();
for (let i = 0; i < N; i++) sc.drawFront && sc.drawFront(ctx, W, H, T + i * 0.016, o);
ctx.getImageData(0, 0, 1, 1);
const frontMs = (performance.now() - t0) / N;
frame(T);
const info = document.getElementById('info');
info.textContent = `${sc.id} ${mood} ${W}x${H} back ${backMs.toFixed(1)}ms anim ${animMs.toFixed(2)}ms front ${frontMs.toFixed(2)}ms`;
if (q.get('info') === '0') info.classList.add('hide');
window.__perf = { backMs, animMs, frontMs };
if (q.get('live') === '1') {
  const st = performance.now();
  const loop = () => { frame(T + (performance.now() - st) / 1000); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
window.__ready = true;
