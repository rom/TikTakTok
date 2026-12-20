// TikTakTok: application shell. Boot, render loop, layout, layers and the
// match flow (campaign rounds, quick games, two players, demo mode).
import { Game, VARIANTS, VARIANT_IDS, X, O, DRAW, WILD_O } from './engine.js';
import { DIFFICULTY_SKILL } from './ai.js';
import * as C from './campaign.js';
import { Board2D } from './board2d.js';
import { THEMES, resolveTheme } from './themes.js';
import { Character } from './art/character.js';
import { CHARACTERS, REGULAR } from './art/characters.js';
import { Stage, SCENES, SCENE_IDS } from './art/scenes.js';
import { loadLanguages, detectLanguage, setLanguage, getLanguage, onLanguage, t, tr } from './i18n.js';
import { Store } from './store.js';
import { Input } from './input.js';
import { framed, exitToArcade } from './arcade.js';
import { audio } from './audio.js';
import * as UI from './ui.js';
import { Fx } from './fx.js';

const $ = (s) => document.querySelector(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];

class App {
  constructor() {
    this.params = new URLSearchParams(location.search);
    this.framed = framed;
    this.time = 0;
    this.stage = new Stage();
    this.board2d = new Board2D();
    this.board3d = null;
    this.view = '2d';
    this.chars = { left: null, right: null };
    this.match = null;
    this.mode = 'menu';            // menu | play | demo | film
    this.screen = null;
    this.fx = new Fx();
    this.frameTimes = [];
    this.qualityLevel = 2;
    this.bubbles = [];
    this.aiReq = 0;
  }

  async boot() {
    const progress = (p, msg) => { $('#boot .boot-bar i').style.width = Math.round(p * 100) + '%'; if (msg) $('#boot .boot-msg').textContent = msg; };
    progress(0.1, 'Loading…');
    let server = {};
    try { server = await (await fetch('api/config', { cache: 'no-store' })).json(); } catch { server = {}; }
    this.server = server;
    this.canExit = this.framed || !!server.exitUrl;
    this.store = new Store(server);
    await loadLanguages();
    progress(0.4);
    const s = this.store.settings;
    const urlLang = this.params.get('lang');
    setLanguage(urlLang || (s.language === 'auto' ? detectLanguage() : s.language));
    onLanguage(() => { UI.refresh(this); document.title = t('app.title'); });
    document.title = t('app.title');
    this.view = this.params.get('view') || s.view || '2d';

    // canvases
    this.bg = $('#bg'); this.bgx = this.bg.getContext('2d');
    this.gl = $('#gl');
    this.fg = $('#fg'); this.fgx = this.fg.getContext('2d');
    window.addEventListener('resize', () => this.resize());
    this.resize();

    this.input = new Input(() => this.store.settings.keys);
    this.input.on((a, e) => this.onAction(a, e));
    this._pointer();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { audio.setMuted(true); if (this.mode === 'play') UI.pause(this); }
      else audio.setMuted(!!this.store.settings.muted);
    });
    const unlock = () => { audio.unlock(); this.applyAudio(); };
    window.addEventListener('pointerdown', unlock, { once: false, passive: true });
    window.addEventListener('keydown', unlock, { once: false });
    this.applyAudio();
    this.applyTheme();
    progress(0.8);

    this.stage.set('club', 'night', 3);
    this.setCharacters('vinnie', 'lux');
    requestAnimationFrame((ts) => this.loop(ts));
    progress(1);
    await sleep(250);
    $('#boot').classList.add('gone');
    setTimeout(() => $('#boot').remove(), 800);

    if (this.params.get('demo') === '1' || server.demo) return this.startDemo();
    const film = this.params.get('film');
    if (film) { await this.film(film); return UI.title(this); }
    if (this.params.get('screen')) return UI.open(this, this.params.get('screen'));
    if (!this.store.progress.introSeen && !s.skipIntro && !server.skipIntro && this.params.get('skipintro') !== '1') {
      UI.title(this, { pressStart: true });
      return;
    }
    UI.title(this);
  }

  // ------------------------------------------------------------ settings

  applyAudio() {
    const s = this.store.settings;
    audio.setVolumes({ master: s.masterVolume, music: s.musicVolume, sfx: s.sfxVolume });
    audio.setMuted(!!s.muted);
  }
  applyTheme() {
    const s = this.store.settings;
    this.theme = resolveTheme(s.theme, s);
    document.documentElement.dataset.theme = this.theme.id;
    document.documentElement.style.setProperty('--accent', this.theme.accent);
    document.documentElement.style.setProperty('--x', this.theme.xColor);
    document.documentElement.style.setProperty('--o', this.theme.oColor);
    document.documentElement.classList.toggle('reduced', !!s.reducedMotion);
    this.board2d.setTheme(this.theme);
    this.board2d.setReducedMotion(!!s.reducedMotion);
    if (this.board3d) { this.board3d.setTheme(this.theme); this.board3d.setReducedMotion?.(!!s.reducedMotion); }
    $('#fps').hidden = !s.showFps;
    this.qualityPref = s.quality;
  }
  saveSettings() { this.store.save(); this.applyTheme(); this.applyAudio(); }
  sfx(n, o) { try { audio.sfx(n, o); } catch { /* audio not ready */ } }

  // ------------------------------------------------------------ layout

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w * h * dpr * dpr > 9e6) dpr = Math.max(1, Math.sqrt(9e6 / (w * h)));
    this.w = w; this.h = h; this.dpr = dpr;
    for (const c of [this.bg, this.fg]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px'; }
    this.portrait = w / h < 0.9;
    this.layout();
  }

  layout() {
    const { w, h } = this;
    const hudTop = this.portrait ? Math.min(118, h * 0.15) : Math.min(96, h * 0.12);
    const hudBottom = this.portrait ? Math.min(150, h * 0.2) : Math.min(80, h * 0.1);
    const v = this.match ? this.match.game.v : VARIANTS.classic;
    const wide = !this.portrait && w / h > 1.25;
    let bw, bh;
    if (this.portrait) {
      bw = w * 0.96; bh = h - hudTop - hudBottom - h * 0.05;
    } else {
      bw = Math.min(w * 0.56, w - 2 * Math.max(170, w * 0.2)); bh = h - hudTop - hudBottom - 10;
      if (!wide) bw = w * 0.62;
    }
    const asp = v.layers > 1 ? (bw / bh > 2.2 ? 3.9 : 1) : v.w / (v.h + (v.gravity ? 0.6 : 0));
    if (bw / bh > asp) bw = bh * asp; else bh = bw / asp;
    const by = this.portrait ? hudTop + h * 0.02 : hudTop + (h - hudTop - hudBottom - bh) / 2;
    this.boardRect = { x: (w - bw) / 2, y: by, w: bw, h: bh };
    this.board2d.layout(this.boardRect);
    if (this.board3d) {
      const r3 = this.portrait ? this.boardRect : { x: w * 0.18, y: hudTop * 0.6, w: w * 0.64, h: h - hudTop * 0.6 - hudBottom * 0.6 };
      this.board3d.layout(r3);
    }
    // characters
    if (this.portrait) {
      this.charPos = { left: { x: w * 0.17, y: h * 0.995, h: h * 0.27 }, right: { x: w * 0.83, y: h * 0.995, h: h * 0.27 } };
    } else {
      const ch = Math.min(h * 0.62, w * 0.3);
      const side = Math.max(w * 0.12, (w - bw) / 4);
      this.charPos = { left: { x: side, y: h * 0.9, h: ch }, right: { x: w - side, y: h * 0.9, h: ch } };
    }
    if (this.mode === 'menu' && !this.match) {
      const ch = this.portrait ? h * 0.3 : Math.min(h * 0.66, w * 0.32);
      this.charPos = { left: { x: w * (this.portrait ? 0.2 : 0.16), y: h * (this.portrait ? 0.99 : 0.92), h: ch }, right: { x: w * (this.portrait ? 0.8 : 0.84), y: h * (this.portrait ? 0.99 : 0.92), h: ch } };
    }
  }

  async setView(view) {
    this.view = view;
    this.store.settings.view = view; this.store.save();
    if (view === '3d' && !this.board3d) {
      try {
        const { Board3D } = await import('./board3d.js');
        this.board3d = new Board3D(this.gl);
        this.board3d.setTheme(this.theme);
        this.board3d.setReducedMotion?.(!!this.store.settings.reducedMotion);
      } catch (e) {
        console.error('3D board unavailable', e);
        this.toast(t('toast.no3d'));
        this.view = '2d';
        return;
      }
    }
    this.gl.hidden = this.view !== '3d';
    if (this.match && this.view === '3d') {
      this.board3d.setVariant(this.match.game.v);
      this.match._ownerColors();
      this.layout();
      this.board3d.sync(this.match.game.viewState());
      if (this.match.game.winner && this.match.game.winCells.length) this.board3d.showWin(this.match.game.winCells, this.match.winMark);
    }
    this.layout();
    UI.hudRefresh(this);
  }
  get board() { return this.view === '3d' && this.board3d ? this.board3d : this.board2d; }

  // ------------------------------------------------------------ characters

  setCharacters(left, right) {
    const q = this.qualityLevel;
    this.chars.left = left ? new Character(left, { quality: q }) : null;
    this.chars.right = right ? new Character(right, { quality: q }) : null;
    this.bubbles = [];
    UI.clearBubbles();
  }

  /** Show a speech bubble with a line of the given kind for side 'left'|'right'. */
  say(side, kind, text) {
    const ch = this.chars[side];
    if (!ch || !this.store.settings.bubbles) return;
    const lines = ch.art.lines && ch.art.lines[kind];
    const msg = text || (lines ? pick(tr(lines) || []) : '');
    if (!msg) return;
    ch.say(Math.min(2.4, 0.5 + msg.length * 0.045));
    UI.bubble(this, side, msg, ch.art.color);
  }

  // ------------------------------------------------------------ loop

  loop(ts) {
    requestAnimationFrame((t2) => this.loop(t2));
    const now = ts / 1000;
    const dt = Math.min(0.05, this.lastTs ? now - this.lastTs : 0.016);
    this.lastTs = now;
    this.time += dt;
    this.input.poll(ts);
    this._quality(dt);
    if (this.mode === 'film') return;
    const { bgx: x, w, h, dpr } = this;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.stage.drawBack(x, w, h, this.time, dpr, dt);
    // characters
    for (const side of ['left', 'right']) {
      const ch = this.chars[side], p = this.charPos && this.charPos[side];
      if (!ch || !p) continue;
      ch.update(dt);
      ch.draw(x, p.x, p.y, p.h, false);
    }
    // board
    if (this.match) {
      if (this.view === '3d' && this.board3d) {
        this.board3d.update(dt);
        this.board3d.render();
      } else {
        this.board2d.update(dt);
        this.board2d.draw(x);
      }
    }
    // foreground
    const f = this.fgx;
    f.setTransform(dpr, 0, 0, dpr, 0, 0);
    f.clearRect(0, 0, w, h);
    this.stage.drawFront(f, w, h, this.time);
    this.fx.update(dt);
    this.fx.draw(f, w, h);
    UI.tick(this, dt);
    if (this.mode === 'menu' && this.screen === 'title') this._idleDemo();
  }

  _quality(dt) {
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 90) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes = [];
    $('#fps').textContent = Math.round(1 / avg) + ' fps';
    const pref = this.qualityPref || 'auto';
    let q = pref === 'low' ? 0 : pref === 'medium' ? 1 : pref === 'high' ? 2 : this.qualityLevel;
    if (pref === 'auto') { if (avg > 0.026 && q > 0) q--; else if (avg < 0.0175 && q < 2) q++; }
    if (q !== this.qualityLevel) {
      this.qualityLevel = q;
      for (const c of Object.values(this.chars)) c && c.setQuality(q);
      this.stage.setQuality(q);
    }
  }

  _idleDemo() {
    const idle = this.server.demoIdle ?? 90;
    if (idle > 0 && performance.now() - this.input.lastInput > idle * 1000 && !document.querySelector('#ui .dialog')) this.startDemo();
  }

  // ------------------------------------------------------------ pointer

  _pointer() {
    const target = $('#app');
    const toCell = (e) => {
      if (!this.match) return -1;
      return this.board.pick(e.clientX, e.clientY);
    };
    let drag = null;
    target.addEventListener('pointermove', (e) => {
      if (drag && this.view === '3d' && this.board3d) { this.board3d.orbit?.(e.clientX - drag.x, e.clientY - drag.y); drag = { x: e.clientX, y: e.clientY, moved: true }; return; }
      if (!this.match || e.target.closest('#ui button, #hud button')) return;
      const c = toCell(e);
      this.board.setHover(this.match.canHumanPlay() ? c : -1);
    });
    target.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, input, select, .dialog, .hud-card')) return;
      if (this.mode === 'demo') { this.stopDemo(); return; }
      if (!this.match) return;
      if (this.view === '3d' && (e.button === 2 || e.pointerType === 'touch' && e.isPrimary === false)) { drag = { x: e.clientX, y: e.clientY }; return; }
      const c = toCell(e);
      if (c >= 0) { this.board.setCursor(-1); this.match.humanMove(c); }
    });
    window.addEventListener('pointerup', () => { drag = null; });
    target.addEventListener('contextmenu', (e) => { if (this.match) e.preventDefault(); });
    target.addEventListener('wheel', (e) => { if (this.view === '3d' && this.board3d && this.match) this.board3d.zoom?.(Math.exp(-e.deltaY * 0.0015)); }, { passive: true });
  }

  // ------------------------------------------------------------ actions

  onAction(a, e) {
    if (this.mode === 'film') { if (a === 'pause' || a === 'place') this.filmAbort?.abort(); return true; }
    if (this.mode === 'demo') { this.stopDemo(); return true; }
    if (a === 'mute') { this.store.settings.muted = !this.store.settings.muted; this.saveSettings(); this.toast(t(this.store.settings.muted ? 'toast.muted' : 'toast.unmuted')); return true; }
    if (a === 'fullscreen') { this.toggleFullscreen(); return true; }
    if (a === 'help') { UI.help(this); return true; }
    if (UI.handleAction(this, a, e)) return true;
    const m = this.match;
    if (!m || !m.active) return false;
    const v = m.game.v;
    const n = v.w * v.h * v.layers;
    let c = this._cursor ?? -1;
    const move = (dx, dy, dz = 0) => {
      if (c < 0) c = Math.floor(v.h / 2) * v.w + Math.floor(v.w / 2);
      else {
        let x = c % v.w, y = Math.floor(c / v.w) % v.h, z = Math.floor(c / (v.w * v.h));
        x = (x + dx + v.w) % v.w; y = (y + dy + v.h) % v.h; z = (z + dz + v.layers) % v.layers;
        c = z * v.w * v.h + y * v.w + x;
      }
      this._cursor = Math.min(n - 1, c);
      this.board.setCursor(this._cursor);
      this.sfx('hover');
    };
    switch (a) {
      case 'up': move(0, -1); return true;
      case 'down': move(0, 1); return true;
      case 'left': move(-1, 0); return true;
      case 'right': move(1, 0); return true;
      case 'layerUp': move(0, 0, 1); return true;
      case 'layerDown': move(0, 0, -1); return true;
      case 'place': if (c >= 0) m.humanMove(c); else move(0, 0); return true;
      case 'hint': m.hint(); return true;
      case 'undo': m.undo(); return true;
      case 'view': this.setView(this.view === '3d' ? '2d' : '3d'); return true;
      case 'mark': m.toggleWildMark(); return true;
      case 'pause': UI.pause(this); return true;
    }
    return false;
  }

  toggleFullscreen() {
    if (this.framed) return;
    if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  toast(msg, ms) { UI.toast(msg, ms); }

  exit() {
    audio.stopMusic(0.6);
    if (this.framed) { setTimeout(() => exitToArcade('menu'), 400); return; }
    if (this.server.exitUrl) setTimeout(() => { location.href = this.server.exitUrl; }, 400);
  }

  // ------------------------------------------------------------ films

  async film(id) {
    let mod;
    try { mod = await import('./cinema.js'); } catch (e) { console.error(e); return; }
    const prevMode = this.mode;
    this.mode = 'film';
    UI.hideAll(this);
    $('#film').hidden = false;
    const cv = $('#film');
    cv.width = Math.round(this.w * this.dpr); cv.height = Math.round(this.h * this.dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.filmAbort = new AbortController();
    const skip = () => this.filmAbort.abort();
    cv.addEventListener('pointerdown', skip);
    try {
      await mod.playFilm(id, {
        canvas: cv, ctx, size: () => ({ w: this.w, h: this.h, dpr: this.dpr }), audio, lang: getLanguage,
        signal: this.filmAbort.signal, reducedMotion: !!this.store.settings.reducedMotion,
      });
    } catch (e) { console.error('film', id, e); }
    cv.removeEventListener('pointerdown', skip);
    cv.hidden = true;
    this.store.progress.seenFilms[id] = true; this.store.save();
    this.mode = prevMode === 'film' ? 'menu' : prevMode;
    UI.showAll(this);
  }

  // ------------------------------------------------------------ matches

  /** Start a match. opts: {type:'campaign'|'quick'|'duo'|'demo', ...} */
  startMatch(opts) {
    this.stopMatch();
    this.mode = opts.type === 'demo' ? 'demo' : 'play';
    this.match = new Match(this, opts);
    this.match.begin();
  }
  stopMatch() {
    if (this.match) this.match.stop();
    this.match = null;
    this._cursor = -1;
    this.board2d.setCursor(-1);
    this.gl.hidden = true;
    UI.clearBubbles();
  }
  toMenu(screen = 'title') {
    this.stopMatch();
    this.mode = 'menu';
    UI.open(this, screen);
  }

  // ------------------------------------------------------------ demo

  startDemo() {
    const r = Math.random;
    const scene = pick(SCENE_IDS);
    const variant = pick(['classic', 'connect4', 'gomoku', 'ultimate', 'qubic', 'fading', 'big4', 'wild']);
    const [a, b] = shuffle(REGULAR.slice()).slice(0, 2);
    this.startMatch({ type: 'demo', variant, scene, mood: pick(['day', 'day', 'night', 'storm']), left: a, right: b, skillA: 0.5 + r() * 0.5, skillB: 0.5 + r() * 0.5 });
  }
  stopDemo() {
    this.toMenu('title');
    this.input.lastInput = performance.now();
  }
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ============================================================== Match

/**
 * One match: a series of rounds between two seats. Seat 'left' is the
 * player (or player 1 in duo), seat 'right' the opponent.
 */
class Match {
  constructor(app, o) {
    this.app = app;
    this.o = o;
    this.type = o.type;
    this.round = 0;
    this.active = false;
    this.wildMark = X;
    this.stopped = false;
    this.history = [];
    this.score = { left: 0, right: 0, draws: 0 };
    const st = app.store.progress.stats;
    if (this.type === 'campaign') {
      this.L = C.LEVELS[o.level - 1];
      this.maxHearts = C.hearts(st);
      this.heartsLeft = this.maxHearts;
      this.hp = this.L.hp; this.maxHp = this.L.hp;
      this.dmg = C.damage(st);
      this.hintsLeft = C.hints(st);
      this.undosLeft = C.undos(st);
      this.lostRound = false;
      this.skill = C.levelSkill(o.level, o.difficulty);
      this.variants = this.L.variants;
    } else {
      this.variants = [o.variant];
      this.skill = DIFFICULTY_SKILL[o.difficulty] ?? 0.45;
      this.hintsLeft = Infinity; this.undosLeft = Infinity;
    }
    this.seats = {
      left: { kind: this.type === 'demo' ? 'ai' : 'human', char: o.left, skill: o.skillA ?? 0.8, name: this.type === 'duo' ? t('duo.player1') : (app.store.settings.name || t('hud.you')) },
      right: { kind: this.type === 'duo' ? 'human' : 'ai', char: o.right, skill: o.skillB ?? this.skill, name: tr(CHARACTERS[o.right].name) },
    };
    if (this.type === 'duo') this.seats.right.name = t('duo.player2');
    this.worker = null;
    this.started = Date.now();
  }

  get game() { return this.g; }

  begin() {
    const a = this.app, o = this.o;
    a.stage.set(o.scene || this.L?.scene || 'club', o.mood || this.L?.mood || 'day', (o.level || 7) * 13 + 1);
    a.setCharacters(o.left, o.right);
    a.chars.left.act('enter'); a.chars.right.act('enter');
    a.chars.left.lookAt(0.7, 0); a.chars.right.lookAt(-0.7, 0);
    if (this.L && this.L.boss) a.chars.right.setRestMood('taunt');
    try {
      if (this.type === 'campaign') audio.playLevel(this.L.level, SCENES[this.L.scene].musicStyle, this.L.boss);
      else if (this.type === 'demo') audio.playTrack('demo');
      else audio.playStyle(SCENES[o.scene]?.musicStyle || 'jazz', VARIANT_IDS.indexOf(o.variant) + 3);
    } catch { /* audio unavailable */ }
    UI.hud(a, this);
    setTimeout(() => { if (!this.stopped && this.type !== 'demo') a.say('right', 'greet'); }, 900);
    this.nextRound();
  }

  stop() {
    this.stopped = true; this.active = false;
    if (this.worker) { this.worker.terminate(); this.worker = null; }
    clearTimeout(this.timer);
    UI.hudRemove();
  }

  /** Seat whose turn it is ('left'|'right'). */
  seatOf(player) { return player === this.first ? (this.firstSeat) : (this.firstSeat === 'left' ? 'right' : 'left'); }
  get turnSeat() { return this.seatOf(this.g.turn); }
  markOfSeat(seat) { return seat === this.firstSeat ? X : O; }

  /** Player 1/2 → colour of the character in that seat (used for the wild owner tags). */
  _ownerColors() {
    const a = this.app, col = (p) => a.chars[this.seatOf(p)]?.art.color || '#ffffff';
    const colors = { 1: col(1), 2: col(2) };
    a.board2d.setOwnerColors?.(colors);
    a.board3d?.setOwnerColors?.(colors);
  }

  canHumanPlay() { return this.active && !this.thinking && this.seats[this.turnSeat].kind === 'human'; }

  nextRound() {
    if (this.stopped) return;
    const a = this.app;
    this.round++;
    const variant = this.variants[(this.round - 1) % this.variants.length];
    this.g = new Game(variant);
    this.first = 1;
    this.firstSeat = this.round % 2 === 1 ? 'left' : 'right';
    if (this.type === 'demo' || this.type === 'duo') this.firstSeat = this.round % 2 === 1 ? 'left' : 'right';
    this.wildMark = X;
    this.hintCell = -1;
    a._cursor = -1;
    a.board2d.setVariant(this.g.v);
    a.board2d.setGhost(this.markOfSeat('left'));
    if (a.view === '3d' && !a.board3d) { a.setView('3d'); }
    if (a.board3d) a.board3d.setVariant(this.g.v);
    this._ownerColors();
    a.gl.hidden = a.view !== '3d';
    a.layout();
    a.board.sync(this.g.viewState());
    a.board.setCursor(-1);
    this.active = true;
    a.sfx('page');
    UI.hudRefresh(a);
    UI.banner(a, t('round.title', { n: this.round }), t('variant.' + variant), 1.6);
    // first wild round ever: explain that both players may use either mark
    const seen = a.store.progress.seenRules || (a.store.progress.seenRules = {});
    if (this.g.v.wild && this.type !== 'demo' && !seen.wild) { seen.wild = true; a.store.save(); setTimeout(() => a.toast(t('toast.wildIntro'), 9000), 1500); }
    this.timer = setTimeout(() => this.turn(), this.type === 'demo' ? 900 : 1300);
  }

  turn() {
    if (this.stopped || !this.active) return;
    const a = this.app, seat = this.turnSeat;
    UI.hudRefresh(a);
    if (this.type !== 'duo') a.board2d.setGhost(this.g.v.wild ? this.wildMark : this.markOfSeat('left'));
    else a.board2d.setGhost(this.g.v.wild ? this.wildMark : this.markOfSeat(seat));
    if (this.seats[seat].kind === 'ai') this.think(seat);
    else {
      a.chars[seat].setRestMood('idle');
      const other = seat === 'left' ? 'right' : 'left';
      if (this.seats[other].kind === 'ai') a.chars[other].setMood('idle');
    }
  }

  _worker() {
    if (!this.worker) {
      this.worker = new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' });
    }
    return this.worker;
  }

  /** Ask the worker for a move. Resolves {move}. */
  ask(skill, timeMs) {
    const id = ++this.app.aiReq;
    return new Promise((res) => {
      const w = this._worker();
      const onMsg = (e) => { if (e.data.id !== id) return; w.removeEventListener('message', onMsg); res(e.data); };
      w.addEventListener('message', onMsg);
      w.postMessage({ id, game: this.g.serialize(), skill, timeMs, seed: (Math.random() * 1e9) | 0 });
    });
  }

  async think(seat) {
    const a = this.app;
    this.thinking = true;
    UI.hudRefresh(a);
    a.chars[seat].setMood('think');
    const speed = a.store.settings.aiSpeed || 1;
    const t0 = performance.now();
    const skill = this.seats[seat].skill;
    const res = await this.ask(skill, (150 + 1500 * skill) * Math.min(2, speed));
    if (this.stopped) return;
    const minDelay = (this.type === 'demo' ? 500 : 520 + Math.random() * 500) * speed;
    const wait = minDelay - (performance.now() - t0);
    if (wait > 0) await sleep(wait);
    if (this.stopped || !this.active) return;
    this.thinking = false;
    if (res.error || res.move < 0) { console.error('AI', res.error); const l = this.g.legalMoves(); res.move = l[0]; }
    a.chars[seat].setMood('idle');
    this.apply(res.move, seat);
  }

  humanMove(cell) {
    if (!this.canHumanPlay()) return;
    const g = this.g;
    let c = g.landing(cell);
    if (c < 0 || !g.canPlay(c)) { this.app.sfx('error'); return; }
    const move = g.v.wild && this.wildMark === O ? c + WILD_O : c;
    this.apply(move, this.turnSeat);
  }

  apply(move, seat) {
    const a = this.app, g = this.g;
    const rec = g.play(move);
    if (!rec) return;
    this.hintCell = -1;
    const other = seat === 'left' ? 'right' : 'left';
    a.board.place(rec.cell, rec.mark);
    a.board.sync(g.viewState());
    a.board.setHover(-1);
    a.sfx(rec.mark === X ? 'place-x' : 'place-o', { pan: seat === 'left' ? -0.3 : 0.3 });
    if (rec.removed >= 0) setTimeout(() => a.sfx('page'), 150);
    const ch = a.chars[seat];
    ch.act('place');
    // gaze towards the move
    const r = a.board2d.cellRect(rec.cell);
    for (const s of ['left', 'right']) { const p = a.charPos[s]; a.chars[s].lookAt((r.cx - p.x) / (a.w * 0.4), (r.cy - (p.y - p.h * 0.8)) / (a.h * 0.5)); }
    if (g.winner) return this.endRound();
    this._tension(other, seat);
    UI.hudRefresh(a);
    this.timer = setTimeout(() => this.turn(), 120);
  }

  /** React to threats: does the side to move have an immediate win? */
  _tension(toMove, justMoved) {
    const a = this.app, g = this.g;
    if (g.v.misere || g.geo.n > 100) { audio.setIntensity?.(Math.min(1, g.count / g.geo.n)); return; }
    const winsFor = () => {
      let n = 0;
      for (const m of g.legalMoves()) { const c = g.clone(); c.play(m); if (c.winner && c.winner !== DRAW && c.winner === g.turn) { n++; if (n > 1) break; } }
      return n;
    };
    const threat = winsFor();
    try { audio.setIntensity(threat ? 0.9 : Math.min(0.6, g.count / g.geo.n)); } catch { /* */ }
    if (threat && this.type !== 'demo') {
      const opp = a.chars[justMoved];
      if (this.seats[toMove].kind === 'ai' && Math.random() < 0.5) a.chars[toMove].setMood('surprised', 1.2);
      if (this.seats[justMoved].kind === 'ai' && Math.random() < 0.35) { opp.setMood('taunt', 1.6); a.say(justMoved, 'taunt'); }
    }
  }

  toggleWildMark() {
    if (!this.g.v.wild || !this.canHumanPlay()) return;
    this.wildMark = this.wildMark === X ? O : X;
    this.app.board2d.setGhost(this.wildMark);
    this.app.sfx('toggle');
    UI.hudRefresh(this.app);
  }
  setWildMark(m) { if (this.g.v.wild) { this.wildMark = m; this.app.board2d.setGhost(m); UI.hudRefresh(this.app); } }

  async hint() {
    if (!this.canHumanPlay()) return;
    const a = this.app;
    if (this.hintsLeft <= 0) { a.sfx('error'); a.toast(t('toast.noHints')); return; }
    this.hintsLeft--;
    UI.hudRefresh(a);
    a.sfx('thinking');
    this.thinking = true;
    const res = await this.ask(0.92, 900);
    this.thinking = false;
    if (this.stopped || res.move == null || res.move < 0) return;
    const c = res.move & 4095;
    if (this.g.v.wild) this.setWildMark(res.move & WILD_O ? O : X);
    a._cursor = c;
    a.board.setCursor(c);
    this.hintCell = c;
    a.sfx('bell');
    a.toast(t('toast.hint'));
    UI.hudRefresh(a);
  }

  undo() {
    const a = this.app, g = this.g;
    if (!this.active || this.thinking || !g.moves.length) return;
    if (this.undosLeft <= 0) { a.sfx('error'); a.toast(t('toast.noUndos')); return; }
    // undo back to the human's previous turn
    const human = this.type === 'duo' ? null : 'left';
    let n = 0;
    do { g.undo(); n++; } while (g.moves.length && human && this.turnSeat !== human);
    if (human && this.turnSeat !== human) { // the AI moved first: replay its move
      a.board.sync(g.viewState());
      this.turn();
    }
    this.undosLeft--;
    a.board.sync(g.viewState());
    a.sfx('back');
    UI.hudRefresh(a);
  }

  async endRound() {
    const a = this.app, g = this.g;
    this.active = false;
    const w = g.winner;
    const winSeat = w === DRAW ? null : this.seatOf(w);
    this.winMark = winSeat ? (g.v.wild || g.v.misere ? g.moves[g.moves.length - 1].mark : this.markOfSeat(winSeat)) : 0;
    if (winSeat && g.winCells.length) { a.board.showWin(g.winCells, this.winMark); a.sfx('line'); }
    try { audio.setIntensity(0); } catch { /* */ }
    await sleep(700);
    if (this.stopped) return;
    const L = a.chars.left, R = a.chars.right;
    this.history.push(w);
    if (winSeat === 'left') this.score.left++; else if (winSeat === 'right') this.score.right++; else this.score.draws++;
    if (!winSeat) {
      a.sfx('draw');
      L.setMood('surprised', 1.5); R.setMood('surprised', 1.5);
      UI.banner(a, t('round.draw'), '', 1.5);
    } else {
      a.sfx(this.type === 'campaign' && winSeat === 'right' ? 'lose' : 'win');
      a.chars[winSeat].setMood('happy', 2.2); a.chars[winSeat].act('cheer');
      const loser = winSeat === 'left' ? 'right' : 'left';
      a.chars[loser].setMood(this.type === 'campaign' ? 'sad' : 'sad', 2.2);
      if (winSeat === 'left' && this.type !== 'demo') { a.fx.confetti(a.w, a.h, [a.theme.xColor, a.theme.oColor, a.theme.accent]); a.sfx('confetti'); }
      const who = this.type === 'campaign' || this.type === 'quick' ? (winSeat === 'left' ? t('round.youWin') : t('round.theyWin', { name: this.seats.right.name })) : t('round.wins', { name: this.seats[winSeat].name });
      UI.banner(a, who, '', 1.6);
      if (this.type !== 'demo' && this.seats[winSeat].kind === 'ai') a.say(winSeat, 'taunt');
      if (this.type !== 'demo' && this.seats[loser].kind === 'ai') a.say(loser, 'worried');
    }
    if (this.type === 'campaign') return this._campaignRound(winSeat);
    if (this.type === 'demo') { this.timer = setTimeout(() => (this.round >= 3 ? a.startDemo() : this.nextRound()), 2600); return; }
    await sleep(1400);
    if (this.stopped) return;
    UI.roundOver(a, this);
  }

  async _campaignRound(winSeat) {
    const a = this.app;
    await sleep(700);
    if (this.stopped) return;
    if (winSeat === 'left' || !winSeat) {
      const d = winSeat ? this.dmg : this.dmg * 0.5;
      this.hp = Math.max(0, this.hp - d);
      a.chars.right.setHP(this.hp / this.maxHp);
      a.chars.right.act('hit');
      a.sfx('hit');
      a.fx.hit(a.charPos.right.x, a.charPos.right.y - a.charPos.right.h * 0.6, '−' + (Math.round(d * 10) / 10));
    } else {
      this.heartsLeft--;
      this.lostRound = true;
      a.sfx('heart-lost');
      if (this.L.boss) a.chars.right.act('attack');
      a.fx.hit(a.charPos.left.x, a.charPos.left.y - a.charPos.left.h * 0.6, '−♥', '#ff4d6d');
    }
    UI.hudRefresh(a);
    await sleep(1300);
    if (this.stopped) return;
    if (this.hp <= 0) return this._levelWon();
    if (this.heartsLeft <= 0) return this._levelLost();
    this.nextRound();
  }

  async _levelWon() {
    const a = this.app, L = this.L, p = a.store.progress;
    a.chars.right.act('defeat');
    a.chars.right.setRestMood('lose');
    a.say('right', 'lose');
    a.chars.left.setRestMood('win'); a.chars.left.act('cheer');
    const practice = !!this.o.practice || !p.run;
    const run = practice ? C.newRun(this.o.difficulty) : p.run;
    const flawless = !this.lostRound;
    const pts = C.levelScore(L.level, run.difficulty, this.heartsLeft, flawless);
    const gain = C.gains(L.level);
    const before = { ...p.stats };
    if (!practice) { p.stats.xp += gain.xp; p.stats.stamina += gain.stamina; p.stats.strength += gain.strength; }
    const stars = C.stars(this.heartsLeft, this.maxHearts, flawless);
    p.stars[L.level] = Math.max(p.stars[L.level] || 0, stars);
    if (!practice) {
      run.score += pts; run.wins += this.score.left; run.losses += this.score.right;
      run.best = Math.max(run.best, L.level);
      run.seconds += Math.round((Date.now() - this.started) / 1000);
      run.level = Math.min(40, L.level + 1);
    }
    if (L.level >= p.unlocked) p.unlocked = Math.min(40, L.level + 1);
    a.store.save();
    a.sfx('levelup');
    a.fx.confetti(a.w, a.h, [a.theme.xColor, a.theme.oColor, '#ffd166', '#ffffff'], 2);
    try { audio.playTrack('victory'); } catch { /* */ }
    await sleep(2200);
    if (this.stopped) return;
    if (L.boss && L.level < 40 && !practice) await a.film('victory-' + L.level);
    if (L.level === 40 && !practice) await a.film('ending');
    UI.levelComplete(a, { level: L.level, pts, gain, before, after: { ...p.stats }, stars, flawless, hearts: this.heartsLeft, maxHearts: this.maxHearts, final: L.level === 40 && !practice });
  }

  async _levelLost() {
    const a = this.app, p = a.store.progress, practice = !!this.o.practice || !p.run;
    const run = practice ? { lives: 1 } : p.run;
    a.chars.right.setRestMood('win'); a.chars.right.act('cheer');
    a.say('right', 'win');
    a.chars.left.setRestMood('sad');
    if (!practice) {
      run.lives--; run.wins += this.score.left; run.losses += this.score.right;
      run.seconds += Math.round((Date.now() - this.started) / 1000);
    }
    a.store.save();
    try { audio.playTrack('defeat'); } catch { /* */ }
    await sleep(2000);
    if (this.stopped) return;
    UI.levelFailed(a, { level: this.L.level, lives: run.lives });
  }
}

const app = new App();
window.__tiktaktok = app; // for debugging and the screenshot script
app.boot().catch((e) => {
  console.error(e);
  const m = document.querySelector('#boot .boot-msg');
  if (m) m.textContent = 'Error: ' + e.message;
});

export { App, Match };
