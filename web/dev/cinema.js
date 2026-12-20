// Developer preview for the film sequences.
// Query: ?film=intro|boss-10|...|ending  &lang=en|sv  &t=12.5 (freeze at time)  &start=5 (play from)
//        &rm=1 (reduced motion)  &info=0 (hide overlay)  &loop=1
import { playFilm, FILMS, filmDuration } from '../js/cinema.js';

const Q = new URLSearchParams(location.search);
const film = Q.get('film') || 'intro';
const lang = Q.get('lang') === 'sv' ? 'sv' : 'en';
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const info = document.getElementById('info');
if (Q.get('info') === '0') info.classList.add('hide');

let dpr = 1;
function resize() {
  dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();
addEventListener('resize', resize);

const log = [];
const audio = {
  playTrack: (n) => log.push('track:' + n),
  sfx: (n) => log.push('sfx:' + n),
  stopMusic: (f) => log.push('stop:' + f),
};
window.__audioLog = log;

let frames = 0, ms = 0, last = performance.now();
async function run() {
  const ac = new AbortController();
  addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === ' ') ac.abort(); }, { once: true });
  canvas.addEventListener('click', () => ac.abort(), { once: true });
  const freeze = Q.has('t');
  const start = freeze ? +Q.get('t') : +(Q.get('start') || 0);
  const host = {
    canvas, ctx, audio, signal: ac.signal, reducedMotion: Q.get('rm') === '1',
    size: () => ({ w: innerWidth, h: innerHeight, dpr }), lang: () => lang,
  };
  await playFilm(film, host, {
    start, freeze,
    onFrame(t) {
      frames++;
      const now = performance.now(); ms = ms * 0.9 + (now - last) * 0.1; last = now;
      info.textContent = `${film} ${t.toFixed(2)}/${filmDuration(film).toFixed(1)}s  ${lang}  frame ${ms.toFixed(1)}ms  [${FILMS.join(' ')}]`;
      if (frames === 3) window.__cinemaReady = true;
    },
  });
  window.__cinemaDone = true;
  if (Q.get('loop') === '1') run();
}
run();
