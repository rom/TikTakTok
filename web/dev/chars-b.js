// Dev preview for character set B: every mood, the actions at fixed times and a portrait.
const ALL = {};
for (const id of ['sunny', 'fenn', 'macaw', 'lux', 'conductor']) {
  try { ALL[id] = (await import(`../js/art/chars/${id}.js`)).default; } catch (e) { console.warn('missing', id, e.message); }
}
const params = new URLSearchParams(location.search);
const only = params.get('c');
const quality = +(params.get('q') ?? 2);
const T = +(params.get('t') ?? 1.3);
const live = params.has('live');
const chars = (only ? only.split(',').map((k) => ALL[k]) : Object.values(ALL)).filter(Boolean);

const MOODS = ['idle', 'think', 'happy', 'sad', 'angry', 'taunt', 'surprised', 'win', 'lose'];
const ACTIONS = [['place', 0.45], ['hit', 0.14], ['cheer', 0.45], ['enter', 0.35], ['defeat', 1], ['attack', 0.5]];
const CW = +(params.get('w') ?? 200), CH = Math.round(CW * 1.35), PER = +(params.get('per') ?? 8);
const cells = [];
for (const c of chars) {
  for (const m of MOODS) cells.push({ c, mood: m, label: m });
  for (const [a, at] of ACTIONS) cells.push({ c, mood: a === 'defeat' ? 'lose' : a === 'cheer' ? 'win' : a === 'hit' ? 'sad' : 'idle', action: a, actionT: at, label: a + ' ' + at });
  cells.push({ c, portrait: true, label: 'portrait' });
}
const pick = params.get('cells');
if (pick) { const keep = pick.split(','); for (let i = cells.length - 1; i >= 0; i--) if (!keep.some((k) => cells[i].label.startsWith(k))) cells.splice(i, 1); }
const cv = document.getElementById('c');
const rows = Math.ceil(cells.length / PER);
cv.width = PER * CW; cv.height = rows * CH;
const ctx = cv.getContext('2d');

function state(cell, t) {
  return {
    t, mood: cell.mood, moodT: +(params.get('mt') ?? 5), prevMood: params.get('pm') ?? 'idle', blink: 0, look: { x: 0.2, y: 0 }, talk: 0,
    breath: Math.sin(t * 1.7), action: cell.action || null, actionT: params.has('aT') && cell.action ? +params.get('aT') : (cell.actionT || 0), hp: 1, quality,
  };
}
function render(t) {
  ctx.fillStyle = '#2b2633'; ctx.fillRect(0, 0, cv.width, cv.height);
  cells.forEach((cell, i) => {
    const x = (i % PER) * CW, y = Math.floor(i / PER) * CH;
    const g = ctx.createLinearGradient(0, y, 0, y + CH);
    g.addColorStop(0, '#5d7fa8'); g.addColorStop(0.8, '#c9b48a'); g.addColorStop(1, '#a8916a');
    ctx.fillStyle = g; ctx.fillRect(x + 2, y + 2, CW - 4, CH - 4);
    const a = cell.c, s = state(cell, t);
    ctx.save();
    ctx.beginPath(); ctx.rect(x + 2, y + 2, CW - 4, CH - 4); ctx.clip();
    if (cell.portrait) {
      const r = CW * 0.38, cx = x + CW / 2, cy = y + CH / 2;
      ctx.fillStyle = a.color; ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#efe6d8'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
      const hd = a.head, sc = r / (hd.r * 2.1);
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
      ctx.translate(cx, cy + r * 0.15); ctx.scale(sc, sc); ctx.translate(-hd.x, -hd.y);
      a.draw(ctx, s); ctx.restore();
    } else {
      const h = CH * 0.72, sc = h / a.height;
      ctx.translate(x + CW / 2, y + CH - 22); ctx.scale(sc, sc);
      a.draw(ctx, s);
    }
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.fillText(a.id + ' · ' + cell.label, x + 8, y + 16);
  });
}
render(T);
// perf
const perf = {};
for (const a of chars) {
  const s = state({ mood: 'happy' }, 1);
  const off = document.createElement('canvas'); off.width = 300; off.height = 400;
  const c2 = off.getContext('2d');
  for (let i = 0; i < 20; i++) { c2.save(); c2.translate(150, 390); c2.scale(0.9, 0.9); a.draw(c2, s); c2.restore(); }
  const n = 200, t0 = performance.now();
  for (let i = 0; i < n; i++) { s.t = i * 0.016; c2.save(); c2.translate(150, 390); c2.scale(0.9, 0.9); a.draw(c2, s); c2.restore(); }
  perf[a.id] = ((performance.now() - t0) / n).toFixed(3);
}
document.getElementById('perf').textContent = JSON.stringify(perf);
window.__perf = perf;
if (live) { const st = performance.now(); const loop = () => { render((performance.now() - st) / 1000); requestAnimationFrame(loop); }; loop(); }
