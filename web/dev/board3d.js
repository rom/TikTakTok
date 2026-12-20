// Developer preview for the 3D board view (not shipped).
// Query: ?variant=classic|misere|fading|wild|big4|connect4|gomoku|qubic|ultimate
//        &theme=chalk|notebook|neon|marker|wood|candy
//        &moves=N      play N random moves instantly (default: auto demo)
//        &win=1        play random moves until somebody wins, then show the win
//        &seed=S       RNG seed for the random moves
//        &rect=x,y,w,h board rect in CSS px (default: centred 70%)
//        &hover=i &cursor=i   show hover / keyboard cursor
//        &rm=1 reduced motion   &hud=0 hide text   &showrect=1 outline rect
//        &auto=0  disable the self-playing demo
import { Board3D } from '../js/board3d.js';
import { Game, VARIANTS } from '../js/engine.js';
import { THEMES } from '../js/themes.js';

const q = new URLSearchParams(location.search);
const variant = VARIANTS[q.get('variant')] ? q.get('variant') : 'classic';
const theme = THEMES[q.get('theme')] || THEMES.chalk;
let seed = +(q.get('seed') || 7);
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
if (q.get('hud') === '0') document.body.classList.add('nohud');

const bg = document.getElementById('bg'), gl = document.getElementById('gl'), hud = document.getElementById('hud');
const bx = bg.getContext('2d');
const board = new Board3D(gl);
board.setTheme(theme);
board.setVariant(VARIANTS[variant]);
board.setReducedMotion(q.get('rm') === '1');
board.setInteractive(true);

let game = new Game(variant);
let rect;
function layout() {
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  bg.width = W * dpr; bg.height = H * dpr;
  bx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (q.get('rect')) { const [x, y, w, h] = q.get('rect').split(',').map(Number); rect = { x, y, w, h }; }
  else { const s = Math.min(W * 0.92, H * 0.78); rect = { x: (W - s) / 2, y: (H - s) / 2 + H * 0.02, w: s, h: s }; }
  // stand-in for the 2D scene behind the board
  const g = bx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3b3150'); g.addColorStop(0.62, '#6d5a6e'); g.addColorStop(0.63, '#4a3a33'); g.addColorStop(1, '#2a201b');
  bx.fillStyle = g; bx.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) { bx.fillStyle = `rgba(255,220,170,${0.05 + (i % 3) * 0.02})`; bx.beginPath(); bx.arc(W * (0.1 + i * 0.1), H * 0.25, 30 + i * 4, 0, 7); bx.fill(); }
  if (q.get('showrect') === '1') { bx.strokeStyle = '#0f0'; bx.setLineDash([6, 4]); bx.strokeRect(rect.x, rect.y, rect.w, rect.h); bx.setLineDash([]); }
  board.layout(rect);
}
addEventListener('resize', layout);
layout();

function sync() { board.sync(game.viewState()); }
function play(move, animate = true) {
  const rec = game.play(move);
  if (!rec) return null;
  if (animate) board.place(rec.cell, rec.mark);
  sync();
  if (game.winner && game.winner !== 3) board.showWin(game.winCells, game.cells[game.winCells[0]]);
  return rec;
}
function randomMove() {
  const ms = game.legalMoves();
  return ms.length ? ms[Math.floor(rand() * ms.length)] : null;
}

const N = q.get('moves');
if (q.get('win') === '1') {
  for (let tries = 0; tries < 400; tries++) {
    game = new Game(variant);
    while (!game.winner) { const m = randomMove(); game.play(m); }
    if (game.winner !== 3) break;
  }
  const moves = game.serialize().moves;
  game = new Game(variant);
  moves.forEach((m, i) => play(m, i === moves.length - 1));
} else if (N != null) {
  for (let i = 0; i < +N && !game.winner; i++) { const m = randomMove(); if (m == null) break; play(m, i === +N - 1); }
}
sync();
if (q.get('hover')) board.setHover(+q.get('hover'));
if (q.get('cursor')) board.setCursor(+q.get('cursor'));

// auto demo: plays itself unless moves/win given or auto=0
let auto = q.get('auto') !== '0' && N == null && q.get('win') !== '1';
let nextAt = 0.8;

gl.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') board.setHover(board.pick(e.offsetX, e.offsetY)); });
gl.addEventListener('pointerleave', () => board.setHover(-1));
gl.addEventListener('click', (e) => {
  auto = false;
  const i = board.pick(e.offsetX, e.offsetY);
  window.__lastPick = i;
  if (i < 0) return;
  if (game.winner) { game = new Game(variant); board.clearWin(); sync(); return; }
  const c = game.landing(i);
  if (c >= 0 && game.canPlay(c)) {
    play(c);
    setTimeout(() => { if (!game.winner) { const m = randomMove(); if (m != null) play(m); } }, 600);
  }
});
addEventListener('keydown', (e) => {
  if (e.key === 'r') board.resetCamera();
  if (e.key === 'n') { game = new Game(variant); board.clearWin(); sync(); }
});

let paused = false;
let last = performance.now(), t = 0, fps = 0, frames = 0, fpsT = 0;
function step(dt) {
  t += dt;
  if (auto && t > nextAt) {
    if (game.winner) { game = new Game(variant); board.clearWin(); sync(); nextAt = t + 0.8; }
    else { const m = randomMove(); if (m != null) play(m); nextAt = t + (game.winner ? 3.5 : 0.55); }
  }
  board.update(dt);
}
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!paused) { step(dt); board.render(); }
  frames++; fpsT += dt;
  if (fpsT > 0.5) { fps = frames / fpsT; frames = 0; fpsT = 0; hud.textContent = `${variant} · ${theme.id} · ${fps.toFixed(0)} fps · pr ${board.pr} · drag right mouse to orbit, wheel zoom, r reset, n new`; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// test hooks for Playwright
window.__b3d = {
  board, get game() { return game; },
  advance(sec) { const n = Math.ceil(sec / (1 / 60)); for (let i = 0; i < n; i++) step(1 / 60); board.render(); },
  cellToScreen: (i) => board.cellToScreen(i),
  pick: (x, y) => board.pick(x, y),
  rect: () => rect,
  pause(on = true) { paused = on; },
};
window.__ready = true;
