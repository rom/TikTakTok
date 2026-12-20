// Dev preview for the character art of vinnie, rosa, pierre, pixel, purrkins.
// Query: ?c=vinnie (single character, bigger), ?anim=1 (animate), ?t=1.3 (time), ?q=0..2, ?bench=1
import vinnie from '../js/art/chars/vinnie.js';
import rosa from '../js/art/chars/rosa.js';
import pierre from '../js/art/chars/pierre.js';
import pixel from '../js/art/chars/pixel.js';
import purrkins from '../js/art/chars/purrkins.js';

const ALL = { vinnie, rosa, pierre, pixel, purrkins };
const Q = new URLSearchParams(location.search);
const ids = Q.get('c') ? Q.get('c').split(',') : Object.keys(ALL);
const anim = Q.get('anim') === '1';
const quality = Q.has('q') ? +Q.get('q') : 2;
const baseT = Q.has('t') ? +Q.get('t') : 1.3;
const MOODS = ['idle', 'think', 'happy', 'sad', 'angry', 'taunt', 'surprised', 'win', 'lose'];
const ACTS = [['place', 0.5], ['hit', 0.18], ['cheer', 0.45], ['attack', 0.48], ['enter', 0.55], ['defeat', 1]];
let cols = [...MOODS.map((m) => ({ mood: m })), ...ACTS.map(([a, at]) => ({ mood: 'idle', action: a, actionT: at })), { mood: 'idle', portrait: true }, { mood: 'happy', talk: 0.8 }];
if (Q.get('m')) cols = Q.get('m').split(',').map((m) => { const a = ACTS.find((x) => x[0] === m); return m === 'portrait' ? { mood: 'idle', portrait: true } : a ? { mood: 'idle', action: a[0], actionT: a[1] } : { mood: m }; });
const big = ids.length === 1;
const zoom = Q.has('z') ? +Q.get('z') : 1;
const cw = (big ? 240 : 132) * zoom, ch = (big ? 300 : 165) * zoom;
const perRow = big ? 6 : cols.length;
const rowsPer = Math.ceil(cols.length / perRow);
const cv = document.getElementById('c');
document.body.style.margin = '0';
document.body.style.background = '#2a2433';
const W = cw * perRow, H = ch * rowsPer * ids.length;
cv.width = W; cv.height = H;
const ctx = cv.getContext('2d');

function state(col, t) {
  return {
    t, mood: col.mood, moodT: Q.has('mt') ? +Q.get('mt') : 3, prevMood: Q.get('pm') || 'idle', blink: 0, look: { x: 0.25, y: 0.05 }, talk: col.talk || 0,
    breath: Math.sin(t * 1.7), action: col.action || null, actionT: col.actionT || 0, hp: 1, quality,
  };
}

function frame(now) {
  const t = anim ? now / 1000 : baseT;
  ctx.fillStyle = '#2a2433'; ctx.fillRect(0, 0, W, H);
  ids.forEach((id, r) => {
    const art = ALL[id];
    cols.forEach((col, i) => {
      const cx = (i % perRow) * cw, cy = (r * rowsPer + Math.floor(i / perRow)) * ch;
      const g = ctx.createLinearGradient(0, cy, 0, cy + ch);
      g.addColorStop(0, '#5a4f6b'); g.addColorStop(0.86, '#8a7d96'); g.addColorStop(0.861, '#6b5e57'); g.addColorStop(1, '#4b403c');
      ctx.fillStyle = g; ctx.fillRect(cx + 1, cy + 1, cw - 2, ch - 2);
      const s = state(col, t + i * 0.37);
      ctx.save();
      ctx.beginPath(); ctx.rect(cx + 1, cy + 1, cw - 2, ch - 2); ctx.clip();
      if (col.portrait) {
        const r0 = cw * 0.38, px = cx + cw / 2, py = cy + ch * 0.45;
        ctx.fillStyle = art.color; ctx.beginPath(); ctx.arc(px, py, r0 + 4, 0, 7); ctx.fill();
        ctx.fillStyle = '#eee'; ctx.beginPath(); ctx.arc(px, py, r0, 0, 7); ctx.fill();
        const hd = art.head, sc = r0 / (hd.r * 2.1);
        ctx.save(); ctx.beginPath(); ctx.arc(px, py, r0, 0, Math.PI * 2); ctx.clip();
        ctx.translate(px, py + r0 * 0.15); ctx.scale(sc, sc); ctx.translate(-hd.x, -hd.y);
        art.draw(ctx, s); ctx.restore();
      } else {
        const sc = (ch * 0.84) / art.height;
        ctx.translate(cx + cw / 2, cy + ch * 0.86 + 6); ctx.scale(sc, sc);
        art.draw(ctx, s);
      }
      ctx.restore();
      ctx.fillStyle = '#fff'; ctx.font = '11px sans-serif';
      ctx.fillText(col.portrait ? 'portrait' : col.action ? col.action + ' ' + col.actionT : col.talk ? 'talk' : col.mood, cx + 5, cy + 13);
    });
  });
  if (anim) requestAnimationFrame(frame);
}
frame(0);

if (Q.get('other')) {
  for (const o of Q.get('other').split(',')) ALL[o] = (await import(`../js/art/chars/${o}.js`)).default;
}
if (Q.get('bench') === '1') {
  const oc = document.createElement('canvas'); oc.width = 400; oc.height = 500;
  const o = oc.getContext('2d');
  for (const id of [...ids, ...(Q.get('other') ? Q.get('other').split(',') : [])]) {
    const art = ALL[id];
    for (const m of MOODS) { const s = state({ mood: m }, 1); for (let i = 0; i < 20; i++) art.draw(o, s); }
    const N = 300, t0 = performance.now();
    for (let i = 0; i < N; i++) {
      o.setTransform(1, 0, 0, 1, 200, 480);
      art.draw(o, state({ mood: MOODS[i % 9] }, i * 0.05));
    }
    o.getImageData(0, 0, 1, 1);
    const cnt = {}; const proto = CanvasRenderingContext2D.prototype; const names = ['fill', 'stroke', 'clip', 'createLinearGradient', 'createRadialGradient', 'arc', 'ellipse', 'fillRect', 'save'];
    const orig = names.map((n) => proto[n]);
    names.forEach((n, i) => { proto[n] = function (...a) { cnt[n] = (cnt[n] || 0) + 1; return orig[i].apply(this, a); }; });
    art.draw(o, state({ mood: 'idle' }, 1));
    names.forEach((n, i) => { proto[n] = orig[i]; });
    console.log(`calls ${id}: ${JSON.stringify(cnt)}`);
    console.log(`bench ${id}: ${((performance.now() - t0) / N).toFixed(3)} ms/draw`);
  }
}
