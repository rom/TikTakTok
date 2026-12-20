// Developer preview for the boss characters: moods, actions, damage states and portraits.
const IDS = ['golem', 'noughtilus', 'baron', 'xoxo'];
const ALL = {};
for (const id of IDS) {
  try { ALL[id] = (await import(`../js/art/chars/${id}.js`)).default; } catch (e) { console.warn('missing', id, e.message); }
}
const Q = new URLSearchParams(location.search);
const only = Q.get('b');
const CELL = +(Q.get('cell') || 250);
const T0 = +(Q.get('t') || 2.3);
const QUAL = Q.has('q') ? +Q.get('q') : 2;
const ANIM = Q.get('anim') === '1';
const MOODS = ['idle', 'think', 'happy', 'sad', 'angry', 'taunt', 'surprised', 'win', 'lose'];
const ACTIONS = [
  ['place', 0.5], ['hit', 0.15], ['hit', 0.4], ['attack', 0.3], ['attack', 0.52], ['attack', 0.75],
  ['cheer', 0.45], ['enter', 0.35], ['enter', 0.75], ['defeat', 0.45], ['defeat', 1],
];
const HPS = [[1, 'idle'], [0.5, 'idle'], [0.15, 'idle'], [0.15, 'angry'], [0.15, 'sad']];
const PORTRAITS = ['idle', 'happy', 'angry', 'sad', 'surprised', 'taunt'];

function state(over) {
  return Object.assign({
    t: T0, mood: 'idle', moodT: 3, prevMood: 'idle', blink: 0, look: { x: 0.3, y: -0.1 },
    talk: 0, breath: Math.sin(T0 * 1.7), action: null, actionT: 0, hp: 1, quality: QUAL,
  }, over);
}

function cellCanvas(cols, rows, w = CELL * 0.82, h = CELL) {
  const c = document.createElement('canvas');
  c.width = Math.round(cols * w); c.height = Math.round(rows * h);
  return c;
}

function drawCell(ctx, art, s, cx, cy, w, h, label) {
  ctx.save();
  // floor
  const fy = cy + h * 0.9;
  ctx.fillStyle = '#1d1630'; ctx.fillRect(cx, fy, w, h * 0.1);
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.strokeRect(cx + 0.5, cy + 0.5, w - 1, h - 1);
  ctx.beginPath(); ctx.rect(cx, cy, w, h); ctx.clip();
  const sc = (h * 0.8) / art.height;
  ctx.translate(cx + w / 2, fy);
  ctx.scale(sc, sc);
  try { art.draw(ctx, s); } catch (e) { console.error(art.id, e); }
  ctx.restore();
  ctx.fillStyle = '#bfb3d9'; ctx.font = '11px system-ui'; ctx.fillText(label, cx + 5, cy + 13);
}

function drawPortrait(ctx, art, s, cx, cy, r) {
  const hd = art.head, sc = r / (hd.r * 2.1);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = '#2a2140'; ctx.fill(); ctx.clip();
  ctx.translate(cx, cy + r * 0.15);
  ctx.scale(sc, sc);
  ctx.translate(-hd.x, -hd.y);
  try { art.draw(ctx, s); } catch (e) { console.error(art.id, e); }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.strokeStyle = art.color; ctx.lineWidth = 3; ctx.stroke();
}

function section(id, art) {
  const out = document.getElementById('out');
  const h2 = document.createElement('h2');
  h2.textContent = `${art.name.en} — ${art.title.en} / ${art.name.sv} — ${art.title.sv}  (${art.color})`;
  out.appendChild(h2);
  const w = CELL * 0.82, h = CELL;
  const cols = Math.max(MOODS.length, ACTIONS.length);
  const c = cellCanvas(cols, 3);
  out.appendChild(c);
  const ctx = c.getContext('2d');
  const paint = (t) => {
    ctx.clearRect(0, 0, c.width, c.height);
    MOODS.forEach((m, i) => drawCell(ctx, art, state({ t, mood: m, prevMood: 'idle', blink: m === 'idle' ? 0 : 0 }), i * w, 0, w, h, m));
    ACTIONS.forEach(([a, at], i) => drawCell(ctx, art, state({ t, action: a, actionT: at, mood: a === 'defeat' ? 'lose' : a === 'cheer' ? 'win' : a === 'attack' ? 'angry' : a === 'hit' ? 'surprised' : 'idle' }), i * w, h, w, h, `${a} ${at}`));
    HPS.forEach(([hp, m], i) => drawCell(ctx, art, state({ t, hp, mood: m }), i * w, 2 * h, w, h, `hp ${hp} ${m}`));
    const pr = h * 0.2;
    PORTRAITS.forEach((m, i) => {
      const px = HPS.length * w + (i % 3) * pr * 2.3 + pr + 10, py = 2 * h + (i < 3 ? pr + 12 : pr * 3.4 + 12);
      drawPortrait(ctx, art, state({ t, mood: m }), px, py, pr);
    });
  };
  paint(T0);
  if (ANIM) {
    const start = performance.now();
    const loop = () => { paint(T0 + (performance.now() - start) / 1000); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  // performance
  const pc = document.createElement('canvas'); pc.width = 400; pc.height = 500;
  const px = pc.getContext('2d');
  const res = [];
  for (const q of [2, 0]) {
    const N = 120; let t = 1;
    const moods = MOODS;
    // warm up
    for (let i = 0; i < 10; i++) { px.save(); px.translate(200, 480); px.scale(0.6, 0.6); art.draw(px, state({ t: i, quality: q })); px.restore(); }
    const t0 = performance.now();
    for (let i = 0; i < N; i++) {
      t += 0.016;
      px.save(); px.translate(200, 480); px.scale(0.6, 0.6);
      art.draw(px, state({ t, quality: q, mood: moods[i % 9], action: i % 3 === 0 ? 'attack' : null, actionT: (i % 50) / 50, hp: (i % 7) / 7 }));
      px.restore();
    }
    px.getImageData(0, 0, 1, 1);
    res.push(`q${q} ${((performance.now() - t0) / N).toFixed(2)} ms`);
  }
  const line = `${id}: ${res.join(', ')}`;
  document.getElementById('perf').textContent += line + '\n';
  console.log('PERF ' + line);
}

for (const [id, art] of Object.entries(ALL)) {
  if (only && only !== id) continue;
  section(id, art);
}
