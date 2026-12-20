// Film sequences ("cinema"): the intro legend, boss entrances, boss defeats
// and the ending. A tiny timeline engine renders every frame as a pure
// function of film time (shots with tweened cameras, actors with moods and
// actions, text cards, particles), so films can be skipped, sought or frozen.
//
//   await playFilm('intro', host)  // see docs/CONTRACTS.md and FILMS below
//
// The actors are the regular character art modules, driven directly with a
// deterministic animation state (blinking, gaze, lip flap, breathing).
import { CHARACTERS, REGULAR, BOSSES } from './art/characters.js';
import { Stage } from './art/scenes.js';
import * as FX from './cinema-fx.js';

const { track, step, hash, win, clamp, lerp, easeOut, easeIn, easeInOut, easeOutBack, smooth, TAU } = FX;

export const FILMS = ['intro', 'boss-10', 'boss-20', 'boss-30', 'boss-40', 'victory-10', 'victory-20', 'victory-30', 'ending'];

const ACTION_LEN = { place: 0.7, hit: 0.6, attack: 1.4, cheer: 1.2, enter: 1.1, defeat: 1.6 };
const WHITE = '#f4f1e8';

// ------------------------------------------------------------------ localised text

const TXT = {
  skip: { en: 'Skip ›', sv: 'Hoppa över ›' },
  i1: { en: 'Long ago, someone drew four little lines on a blackboard…', sv: 'För länge sedan drog någon fyra små streck på en svart tavla…' },
  i2: { en: '…and X and O came to life!', sv: '…och X och O vaknade till liv!' },
  i3: { en: 'Soon the whole world wanted to play: in smoky jazz clubs…', sv: 'Snart ville hela världen spela: på rökiga jazzklubbar…' },
  i4: { en: '…in blooming gardens…', sv: '…i blommande trädgårdar…' },
  i5: { en: '…and on busy railway platforms.', sv: '…och på livliga perronger.' },
  i6: { en: 'Forty levels. Ten wondrous places. Many clever rivals.', sv: 'Fyrtio nivåer. Tio underbara platser. Många listiga rivaler.' },
  i7: { en: 'But four mighty bosses guard the grid…', sv: 'Men fyra mäktiga bossar vaktar rutnätet…' },
  tagline: { en: 'Three in a row is just the beginning.', sv: 'Tre i rad är bara början.' },
  level: { en: 'Level', sv: 'Nivå' },
  boss: { en: 'Boss', sv: 'Boss' },
  megaboss: { en: 'Megaboss', sv: 'Megaboss' },
  defeated: { en: 'Boss defeated!', sv: 'Bossen besegrad!' },
  beaten: { en: '{name} is beaten!', sv: '{name} är slagen!' },
  v1: { en: 'The road goes on — new rivals await.', sv: 'Vägen fortsätter – nya rivaler väntar.' },
  e1: { en: 'XOXO is defeated. The cosmos grows calm again…', sv: 'XOXO är besegrad. Kosmos blir lugnt igen…' },
  e2: { en: 'Friends and rivals gather at the club to celebrate!', sv: 'Vänner och rivaler samlas på klubben för att fira!' },
  grand: { en: 'Grand Master!', sv: 'Stormästare!' },
  grandSub: { en: 'All 40 levels conquered', sv: 'Alla 40 nivåer avklarade' },
  e3: { en: 'You are the Grand Master of TikTakTok.', sv: 'Du är TikTakToks stormästare.' },
  cTag: { en: 'A tale of X and O', sv: 'En saga om X och O' },
  starring: { en: 'Starring', sv: 'Medverkande' },
  bosses: { en: 'And the bosses', sv: 'Samt bossarna' },
  made: { en: 'Made with Go, Canvas and Three.js', sv: 'Gjord med Go, Canvas och Three.js' },
  music: { en: 'Music and sound: procedural Web Audio', sv: 'Musik och ljud: procedurellt Web Audio' },
  art: { en: 'Every character and scene drawn in code', sv: 'Varje figur och miljö ritad i kod' },
  thanks: { en: 'Thanks for playing!', sv: 'Tack för att du spelade!' },
  end: { en: 'The End', sv: 'Slut' },
};

const BOSS_CFG = {
  golem: {
    scene: 'woods', mood: 'night', level: 10, fx: 'quake', after: 'day', friends: ['vinnie', 'rosa', 'pierre'],
    line: { en: 'I have guarded these woods for a thousand years. Your grid is crooked.', sv: 'Jag har vaktat den här skogen i tusen år. Ditt rutnät är snett.' },
  },
  noughtilus: {
    scene: 'beach', mood: 'storm', level: 20, fx: 'waves', after: 'day', friends: ['pixel', 'purrkins', 'sunny'],
    line: { en: 'Eight arms, nine squares… and zero chances for you!', sv: 'Åtta armar, nio rutor… och noll chanser för dig!' },
  },
  baron: {
    scene: 'station', mood: 'night', level: 30, fx: 'smoke', after: 'day', friends: ['fenn', 'macaw', 'lux'],
    line: { en: 'Last call, traveller! Your winning streak terminates here.', sv: 'Sista utrop, resenär! Din segersvit har sin slutstation här.' },
  },
  xoxo: {
    scene: 'lounge', mood: 'cosmic', level: 40, fx: 'cosmic', after: 'night', friends: ['vinnie', 'lux', 'conductor'],
    line: { en: 'Hugs and kisses? No! Crosses and noughts… FOREVER!', sv: 'Kramar och pussar? Nej! Kryss och ringar… FÖR EVIGT!' },
  },
};
const BOSS_BY_LEVEL = { 10: 'golem', 20: 'noughtilus', 30: 'baron', 40: 'xoxo' };

// ------------------------------------------------------------------ director (renderer)

class Director {
  constructor(host) {
    this.host = host;
    this.stages = new Map();
    this.q = 2;
    this.ema = 8;
    this.err = 0;
    this.silC = null;
  }
  get lang() { try { return this.host.lang && this.host.lang() === 'sv' ? 'sv' : 'en'; } catch { return 'en'; } }
  L(o, params) {
    let s = o == null ? '' : typeof o === 'string' ? o : (o[this.lang] ?? o.en ?? '');
    if (Array.isArray(s)) s = s[0] || '';
    if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] ?? m));
    return s;
  }
  art(id) { return CHARACTERS[id]; }
  name(id) { const a = CHARACTERS[id]; return a ? this.L(a.name) : id; }

  stage(id, mood) {
    const key = id + '|' + mood;
    let st = this.stages.get(key);
    if (st) this.stages.delete(key);
    else { st = new Stage(); st.set(id, mood, 7); st.prev = null; }
    this.stages.set(key, st);
    while (this.stages.size > 4) this.stages.delete(this.stages.keys().next().value);
    return st;
  }
  prewarm(id, mood) {
    const st = this.stage(id, mood), F = this.F;
    try { if (st._ensure) st._ensure(F.w, F.h, F.dpr); } catch { /* ignore */ }
  }

  begin(T) {
    const sz = this.host.size();
    const w = Math.max(1, sz.w), h = Math.max(1, sz.h), dpr = sz.dpr || 1;
    const U = Math.min(w, h);
    this.F = {
      w, h, dpr, U, T, narrow: w / h < 0.9, S: Math.min(w / 2, h * 0.62), FY: h * 0.88,
      CH: Math.min(h * 0.5, w * 0.7), bar: FX.barSize(w, h), reduced: !!this.host.reducedMotion,
    };
    return this.F;
  }

  // ----- camera
  /** Resolve a camera { x, y, z, shake } into a transform (clamped so the scene always covers the screen). */
  cam(cam) {
    const { w, h, U, reduced, T } = this.F;
    let z = cam.z ?? 1;
    if (reduced) z = 1 + (z - 1) * 0.7;
    const sh = reduced ? 0 : (cam.shake || 0);
    z = Math.max(1, z) + (sh > 0 ? 0.04 : 0);
    const fx = clamp(cam.x ?? w / 2, w / (2 * z), w - w / (2 * z));
    const fy = clamp(cam.y ?? h / 2, h / (2 * z), h - h / (2 * z));
    const sx = sh * U * 0.02 * FX.noise1(T * 23, 1), sy = sh * U * 0.02 * FX.noise1(T * 25, 2);
    return { z, fx, fy, sx, sy };
  }
  applyCam(cam) {
    const c = this.cam(cam), { w, h } = this.F;
    this.ctx.translate(w / 2 + c.sx, h / 2 + c.sy);
    this.ctx.scale(c.z, c.z);
    this.ctx.translate(-c.fx, -c.fy);
  }
  toScreen(cam, x, y) {
    const c = this.cam(cam), { w, h } = this.F;
    return [(x - c.fx) * c.z + w / 2 + c.sx, (y - c.fy) * c.z + h / 2 + c.sy, c.z];
  }
  world(cam, fn) { this.ctx.save(); this.applyCam(cam); fn(); this.ctx.restore(); }
  bg(id, mood, cam, alpha = 1) {
    const F = this.F, ctx = this.ctx, st = this.stage(id, mood);
    ctx.save();
    this.applyCam(cam);
    if (alpha < 1) ctx.globalAlpha = alpha;
    st.drawBack(ctx, F.w, F.h, F.T, F.dpr, 0);
    ctx.restore();
  }
  front(id, mood, alpha = 1) {
    const F = this.F, st = this.stage(id, mood);
    this.ctx.save();
    if (alpha < 1) this.ctx.globalAlpha = alpha;
    st.drawFront(this.ctx, F.w, F.h, F.T);
    this.ctx.restore();
  }

  // ----- actors
  actorState(a, lt) {
    const F = this.F;
    const seed = a.seed ?? hash(a.id.charCodeAt(0) * 7 + a.id.length);
    const T = F.T + seed * 10;
    const m = a.mood ? step(a.mood, lt) : { v: 'idle', at: -10, prev: 'idle' };
    const moodT = a.mood && m.at === a.mood[0][0] ? lt + 5 : lt - m.at;
    let action = null, actionT = 0;
    if (a.act) {
      for (const [t0, name] of a.act) {
        if (lt < t0) continue;
        const p = (lt - t0) / (ACTION_LEN[name] || 1);
        if (p <= 1) { action = name; actionT = p; } else if (name === 'defeat') { action = 'defeat'; actionT = 1; } else { action = null; actionT = 0; }
      }
    }
    const bp = (T * 0.93 + seed * 3) % 3.9;
    const blink = a.blink != null ? track(a.blink, lt) : (bp < 0.16 ? 1 - Math.abs(bp / 0.08 - 1) : 0);
    let talk = 0;
    if (a.say) for (const [t0, d] of a.say) if (lt >= t0 && lt < t0 + d) talk = Math.abs(Math.sin(T * 13)) * (0.6 + 0.4 * Math.sin(T * 3.1));
    const lx = clamp(track(a.lx ?? 0, lt) + FX.noise1(T * 0.5, seed * 9) * 0.12, -1, 1);
    const ly = clamp(track(a.ly ?? 0, lt) + FX.noise1(T * 0.43, seed * 5) * 0.08, -1, 1);
    return {
      t: T, mood: m.v, moodT, prevMood: m.prev, blink, look: { x: lx, y: ly }, talk,
      breath: Math.sin(T * (m.v === 'angry' ? 3.2 : 1.7)), action, actionT, hp: track(a.hp ?? 1, lt), quality: a.q ?? this.q,
    };
  }
  geo(a, lt) {
    const F = this.F, art = CHARACTERS[a.id];
    const x = a.px != null ? track(a.px, lt) : F.w / 2 + track(a.x ?? 0, lt) * F.S;
    let y = (a.py != null ? track(a.py, lt) : F.FY) + track(a.y ?? 0, lt) * F.CH;
    const H = a.H != null ? track(a.H, lt) : F.CH * track(a.h ?? 1, lt) * art.height / 400;
    if (a.hop) {
      const [h0, h1, n, amp = 0.08] = a.hop;
      if (lt > h0 && lt < h1) y -= Math.abs(Math.sin(((lt - h0) / (h1 - h0)) * n * Math.PI)) * amp * H;
    }
    const sc = H / art.height, flip = !!a.flip;
    return { x, y, H, sc, flip, art, head: { x: x + art.head.x * sc * (flip ? -1 : 1), y: y + art.head.y * sc, r: art.head.r * sc } };
  }
  actor(a, lt) {
    const art = CHARACTERS[a.id];
    if (!art) return null;
    const g = this.geo(a, lt);
    const alpha = track(a.alpha ?? 1, lt);
    if (alpha <= 0.01) return g;
    const ctx = this.ctx;
    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;
    ctx.translate(g.x, g.y);
    const sq = a.scaleK ? track(a.scaleK, lt) : 1;
    ctx.scale((g.flip ? -g.sc : g.sc) * sq, g.sc * sq);
    try { art.draw(ctx, this.actorState(a, lt)); } catch (e) { this.report(a.id, e); }
    ctx.restore();
    return g;
  }
  /** Character as a dark silhouette with a coloured rim glow; lit 0..1 reveals the art. */
  silhouette(a, lt, color, lit = 0) {
    const g = this.geo(a, lt), art = g.art, F = this.F, ctx = this.ctx;
    const bw = art.width * g.sc * 1.5, bh = art.height * g.sc * 1.15;
    const W = Math.ceil(bw * F.dpr), H = Math.ceil(bh * F.dpr);
    const c = this.silC || (this.silC = document.createElement('canvas'));
    if (c.width < W || c.height < H) { c.width = Math.max(c.width, W); c.height = Math.max(c.height, H); }
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, W + 2, H + 2);
    x.setTransform(F.dpr, 0, 0, F.dpr, 0, 0);
    x.translate(bw / 2, bh * 0.96);
    x.scale(g.flip ? -g.sc : g.sc, g.sc);
    try { art.draw(x, this.actorState(a, lt)); } catch (e) { this.report(a.id, e); }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.globalAlpha = 1 - lit * 0.8;
    x.fillStyle = '#0a0612';
    x.fillRect(0, 0, W, H);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.shadowColor = color; ctx.shadowBlur = F.U * 0.035 * F.dpr;
    ctx.drawImage(c, 0, 0, W, H, g.x - bw / 2, g.y - bh * 0.96, bw, bh);
    ctx.restore();
    return g;
  }
  /** Draw a character portrait in a circle (for name cards and credits). */
  portrait(id, mood = 'happy', lt = 0) {
    return (ctx, cx, cy, r) => {
      const art = CHARACTERS[id];
      if (!art) return;
      const hd = art.head, sc = r / (hd.r * 2.1);
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
      const g = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
      g.addColorStop(0, FX.shade(art.color, 0.35)); g.addColorStop(1, FX.shade(art.color, -0.45));
      ctx.fillStyle = g; ctx.fill();
      ctx.clip();
      ctx.translate(cx, cy + r * 0.15);
      ctx.scale(sc, sc);
      ctx.translate(-hd.x, -hd.y);
      try { art.draw(ctx, this.actorState({ id, mood: [[0, mood]], q: 1 }, lt)); } catch (e) { this.report(id, e); }
      ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
      ctx.lineWidth = Math.max(2, r * 0.08); ctx.strokeStyle = art.color; ctx.stroke();
      ctx.restore();
    };
  }
  /** Fit a row of characters into a width: returns actor specs with px/H set. */
  lineup(ids, o) {
    const F = this.F;
    const overlap = o.overlap ?? 0.8;
    const sumW = ids.reduce((s, id) => s + (CHARACTERS[id] ? CHARACTERS[id].width / 400 : 0.75) * overlap, 0);
    const Hreg = Math.min(o.maxH, (o.width ?? F.w * 0.94) / sumW);
    let x = (o.cx ?? F.w / 2) - (sumW * Hreg) / 2;
    return ids.map((id, i) => {
      const art = CHARACTERS[id];
      const cw = (art ? art.width / 400 : 0.75) * overlap * Hreg;
      const spec = { id, px: x + cw / 2, py: o.y, H: Hreg * (art ? art.height / 400 : 1), ...(o.each ? o.each(id, i) : {}) };
      x += cw;
      return spec;
    });
  }
  /** Draw chalk strokes into an offscreen layer, punch grain into it and composite (fn gets the layer ctx). */
  chalk(fn) {
    const F = this.F, main = this.ctx;
    const W = Math.round(F.w * F.dpr), H = Math.round(F.h * F.dpr);
    const c = this.chalkC || (this.chalkC = document.createElement('canvas'));
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.clearRect(0, 0, W, H);
    x.setTransform(main.getTransform());
    this.ctx = x;
    try { fn(x); } catch (e) { this.report('chalk', e); } finally { this.ctx = main; }
    FX.grainOut(x, W, H, 0.55);
    main.save();
    main.setTransform(1, 0, 0, 1, 0, 0);
    main.drawImage(c, 0, 0);
    main.restore();
  }
  report(id, e) { if (this.err++ < 3) console.error('cinema:', id, e); }

  // ----- frame
  render(film, T) {
    const F = this.begin(T);
    const ctx = this.ctx = this.host.ctx;
    const t0 = performance.now();
    ctx.save();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, F.w, F.h);
    const shots = film.shots;
    let i = shots.length - 1;
    while (i > 0 && T < shots[i].t0) i--;
    const sh = shots[i], lt = T - sh.t0, tr = sh.trans;
    if (tr && i > 0 && lt < tr.d) this.transition(shots[i - 1], sh, T, lt / tr.d, tr.type);
    else this.drawShot(sh, lt);
    const nx = shots[i + 1];
    if (nx && nx.scenes && nx.t0 - T < 0.9 && !nx._warm) { nx._warm = true; for (const [id, m] of nx.scenes) this.prewarm(id, m); }
    // film-wide overlays
    FX.letterbox(ctx, F.w, F.h, film.letterbox ? track(film.letterbox, T) : 1);
    if (film.subs) {
      for (const [a, b, txt] of film.subs) {
        if (T < a || T > b) continue;
        FX.subtitle(ctx, F.w, F.h, this.L(txt), win(T, a, a + 0.35) * (1 - win(T, b - 0.35, b)));
      }
    }
    if (!this.host.noSkipHint) FX.skipHint(ctx, F.w, F.h, this.L(TXT.skip), win(T, 0.4, 1.2) * (1 - win(T, film.dur - 1.2, film.dur - 0.6)));
    const fade = Math.max(1 - win(T, 0, 0.6), win(T, film.dur - 0.7, film.dur));
    if (fade > 0) { ctx.globalAlpha = fade; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, F.w, F.h); ctx.globalAlpha = 1; }
    ctx.restore();
    // adaptive detail: drop actor quality if frames get slow
    this.ema = this.ema * 0.9 + (performance.now() - t0) * 0.1;
    if (this.ema > 22 && this.q === 2 && T > 1) this.q = 1;
  }
  drawShot(sh, lt) {
    const ctx = this.ctx;
    ctx.save();
    try { sh.draw(this, lt, clamp(lt / sh.dur)); } catch (e) { this.report('shot', e); }
    ctx.restore();
  }
  transition(prev, next, T, p, type) {
    const { w, h, U, reduced } = this.F, ctx = this.ctx;
    if (reduced && type !== 'fade') type = 'fade';
    if (type === 'fade' || type === 'flash') {
      if (p < 0.5) this.drawShot(prev, T - prev.t0); else this.drawShot(next, T - next.t0);
      ctx.save();
      ctx.globalAlpha = 1 - Math.abs(p * 2 - 1);
      ctx.fillStyle = type === 'flash' ? '#fffdf4' : '#000';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      return;
    }
    this.drawShot(prev, T - prev.t0);
    const e = easeInOut(p);
    ctx.save();
    ctx.beginPath();
    let edge = 0;
    if (type === 'iris') {
      ctx.arc(w / 2, h * 0.5, Math.hypot(w, h) * 0.55 * e, 0, TAU);
    } else { // chalk wipe: slanted edge moving left -> right
      const k = h * 0.25;
      edge = lerp(-k * 1.2, w + k * 1.2, e);
      ctx.moveTo(-10, -10); ctx.lineTo(edge + k, -10); ctx.lineTo(edge - k, h + 10); ctx.lineTo(-10, h + 10); ctx.closePath();
    }
    ctx.clip();
    this.drawShot(next, T - next.t0);
    ctx.restore();
    ctx.save();
    if (type === 'iris') {
      ctx.lineWidth = Math.max(3, U * 0.012); ctx.strokeStyle = 'rgba(255,214,120,0.85)';
      ctx.beginPath(); ctx.arc(w / 2, h * 0.5, Math.hypot(w, h) * 0.55 * e, 0, TAU); ctx.stroke();
    } else {
      const k = h * 0.25;
      ctx.translate(edge, h / 2);
      ctx.rotate(Math.atan2(2 * k, h));
      const g = ctx.createLinearGradient(-U * 0.08, 0, U * 0.03, 0);
      g.addColorStop(0, 'rgba(240,240,230,0)'); g.addColorStop(0.7, 'rgba(240,240,230,0.55)'); g.addColorStop(1, 'rgba(240,240,230,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-U * 0.08, -h, U * 0.11, h * 2);
    }
    ctx.restore();
  }
}

// ------------------------------------------------------------------ film helpers

/** Assign start times to a list of shots. */
function seq(shots) {
  let t = 0;
  for (const s of shots) { s.t0 = t; t += s.dur; }
  return { shots, dur: t };
}
function cue(audio, kind, name, arg) {
  if (!audio) return;
  try {
    if (kind === 'track' && audio.playTrack) audio.playTrack(name);
    else if (kind === 'sfx' && audio.sfx) audio.sfx(name);
    else if (kind === 'stop' && audio.stopMusic) audio.stopMusic(arg ?? 0.8);
  } catch { /* audio is optional */ }
}

// --- blackboard grid geometry
function gridGeo(F) {
  const G = Math.min(F.U * (F.narrow ? 0.78 : 0.56), F.h * 0.6);
  return { G, cx: F.w / 2, cy: F.h * (F.narrow ? 0.43 : 0.45) };
}
function gridLines(g) {
  const { G, cx, cy } = g, a = G / 6, r = G / 2;
  return [
    [[cx - a - G * 0.012, cy - r], [cx - a + G * 0.01, cy], [cx - a - G * 0.004, cy + r]],
    [[cx + a + G * 0.008, cy - r - G * 0.02], [cx + a - G * 0.01, cy + G * 0.02], [cx + a + G * 0.012, cy + r]],
    [[cx - r - G * 0.02, cy - a], [cx, cy - a - G * 0.012], [cx + r, cy - a + G * 0.008]],
    [[cx - r, cy + a + G * 0.01], [cx + G * 0.01, cy + a - G * 0.01], [cx + r + G * 0.02, cy + a]],
  ];
}
const cellC = (g, col, row) => [g.cx + (col - 1) * g.G / 3, g.cy + (row - 1) * g.G / 3];

/** Chalk stick path through a list of strokes [{a, d, at(p) -> [x,y]}]. */
function stickPos(strokes, lt, off) {
  const first = strokes[0], last = strokes[strokes.length - 1];
  if (lt < first.a) return { p: lerpPt(off, first.at(0), easeInOut(win(lt, first.a - 0.7, first.a))), lift: 1 };
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    if (lt <= s.a + s.d) {
      if (lt >= s.a) return { p: s.at(win(lt, s.a, s.a + s.d)), lift: 0 };
      const pr = strokes[i - 1];
      return { p: lerpPt(pr.at(1), s.at(0), easeInOut(win(lt, pr.a + pr.d, s.a))), lift: 1 };
    }
  }
  return { p: lerpPt(last.at(1), off, easeInOut(win(lt, last.a + last.d + 0.1, last.a + last.d + 0.9))), lift: 1 };
}
const lerpPt = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
function drawStick(D, pos) {
  const F = D.F;
  const s = F.U * 0.022;
  FX.chalkStick(D.ctx, pos.p[0] + pos.lift * s * 0.6, pos.p[1] - pos.lift * s * 0.9, s, -0.8);
}

/** Two-tone chalk logo "TikTakTok"; returns the writing tip. */
function logo(D, cx, cy, px, prog) {
  const ctx = D.ctx, F = D.F;
  const parts = [['Tik', WHITE], ['Tak', '#ffb4a8'], ['Tok', '#a9e2ff']];
  ctx.save();
  ctx.font = `700 ${Math.round(px)}px ${FX.CHALK_FONT}`;
  const ws = parts.map(([t]) => ctx.measureText(t).width);
  ctx.restore();
  const total = ws.reduce((a, b) => a + b, 0);
  let x = cx - total / 2, tip = null;
  parts.forEach(([t, col], i) => {
    const p = clamp(prog * 3 - i);
    const r = FX.chalkText(ctx, t, x + ws[i] / 2, cy, px, { color: col, prog: p, dpr: F.dpr, glowColor: FX.rgba(col, 0.35) });
    if (p > 0 && p < 1) tip = r.tip;
    x += ws[i];
  });
  return { tip, w: total };
}

// ------------------------------------------------------------------ intro

function filmIntro() {
  const shots = [];
  // 1. the blackboard: a chalk line draws the grid, then an X and an O
  shots.push({
    dur: 7,
    draw(D, lt) {
      const F = D.F, ctx = D.ctx;
      const g = gridGeo(F);
      D.world({ x: F.w / 2, y: g.cy, z: 1 + 0.07 * easeInOut(lt / 7) }, () => {
        FX.blackboard(ctx, F.w, F.h, F.dpr);
        const L = gridLines(g), lw = Math.max(3, F.U * 0.011);
        const times = [[0.7, 0.5], [1.4, 0.5], [2.1, 0.55], [2.85, 0.55]];
        const s = (g.G / 3) * 0.6;
        const [xx, xy] = cellC(g, 1, 1), [ox, oy] = cellC(g, 2, 0);
        const px = win(lt, 3.7, 4.5), po = win(lt, 4.9, 5.7);
        D.chalk((c) => {
          L.forEach((pts, i) => FX.chalkLine(c, pts, easeInOut(win(lt, times[i][0], times[i][0] + times[i][1])), lw, WHITE, 11 + i));
          FX.chalkie(c, 'x', xx, xy, s, F.T, { reveal: px });
          FX.chalkie(c, 'o', ox, oy, s, F.T, { reveal: po });
        });
        L.forEach((pts, i) => FX.chalkDust(ctx, pts, lt, times[i][0], times[i][1], lw, 3 + i));
        // a first twitch of life
        if (lt > 6.1) FX.sparkle(ctx, xx + s * 0.4, xy - s * 0.5, s * 0.25 * Math.sin(win(lt, 6.1, 6.7) * Math.PI), 1);
        if (lt > 6.4) FX.sparkle(ctx, ox - s * 0.45, oy - s * 0.45, s * 0.22 * Math.sin(win(lt, 6.4, 7) * Math.PI), 1);
        const X0 = [xx - s / 2, xy - s / 2], X1 = [xx + s / 2, xy + s / 2], X2 = [xx + s / 2, xy - s / 2], X3 = [xx - s / 2, xy + s / 2];
        const R = s * 0.48;
        const strokes = [
          ...L.map((pts, i) => ({ a: times[i][0], d: times[i][1], at: (p) => { const q = FX.partial(pts, easeInOut(p)); return q[q.length - 1]; } })),
          { a: 3.7, d: 0.4, at: (p) => lerpPt(X0, X1, p) },
          { a: 4.1, d: 0.4, at: (p) => lerpPt(X2, X3, p) },
          { a: 4.9, d: 0.8, at: (p) => { const a = -Math.PI * 0.6 - TAU * 1.05 * p; return [ox + Math.cos(a) * R, oy + Math.sin(a) * R * 1.02]; } },
        ];
        drawStick(D, stickPos(strokes, lt, [F.w * 1.05, F.h * 0.95]));
      });
    },
  });
  // 2. X and O come alive, hop out of the grid and high-five
  shots.push({
    dur: 4.6,
    draw(D, lt) {
      const F = D.F, ctx = D.ctx;
      const g = gridGeo(F), s = (g.G / 3) * 0.6;
      const ground = g.cy + g.G / 2 + s * 0.15;
      const meet = [g.cx, ground - s * 1.05];
      const z = lt < 3.6 ? lerp(1.07, 1.16, easeInOut(lt / 3.6)) : lerp(1.16, 3.4, easeIn(win(lt, 3.6, 4.6)));
      D.world({ x: lerp(F.w / 2, meet[0], win(lt, 3.4, 4.6)), y: lerp(g.cy, meet[1], win(lt, 2.8, 4.6)), z }, () => {
        FX.blackboard(ctx, F.w, F.h, F.dpr);
        // X
        const [xx, xy] = cellC(g, 1, 1), [ox, oy] = cellC(g, 2, 0);
        const xa = win(lt, 0.15, 0.55), oa = win(lt, 0.35, 0.75);
        const xt = [g.cx - s * 0.72, ground - s * 0.66];
        const hx = win(lt, 0.85, 1.6);
        let X = lerpPt([xx, xy - s * 0.12 * xa], xt, easeInOut(hx));
        X[1] -= Math.sin(hx * Math.PI) * s * 1.1;
        const xsq = bumpIn(lt, 1.6, 1.85) - bumpIn(lt, 0.7, 0.85) * 0.6;
        // O: two hops (over the lines)
        const ot = [g.cx + s * 0.72, ground - s * 0.86];
        const mid = [g.cx + g.G * 0.42, g.cy + g.G * 0.08];
        const h1 = win(lt, 0.9, 1.45), h2 = win(lt, 1.55, 2.15);
        let O = lt < 1.5 ? lerpPt([ox, oy], mid, easeInOut(h1)) : lerpPt(mid, ot, easeInOut(h2));
        O[1] -= (lt < 1.5 ? Math.sin(h1 * Math.PI) : Math.sin(h2 * Math.PI)) * s * 0.9;
        const osq = bumpIn(lt, 1.45, 1.6) + bumpIn(lt, 2.15, 2.35) - bumpIn(lt, 0.8, 0.9) * 0.6;
        const look = lt < 2.2 ? 0 : lt < 3.0 ? 1 : 0;
        const arms = easeOutBack(win(lt, 2.4, 2.75)) * (1 - win(lt, 3.1, 3.4));
        const wave = win(lt, 3.3, 3.5);
        const smile = lt > 2.8 ? 1.5 : 1;
        // hop towards each other for the high five
        const hf = bumpIn(lt, 2.55, 3.05);
        D.chalk((c) => {
          gridLines(g).forEach((pts, i) => FX.chalkLine(c, pts, 1, Math.max(3, F.U * 0.011), WHITE, 11 + i));
          FX.chalkie(c, 'x', X[0] + hf * s * 0.18, X[1] - hf * s * 0.2, s, F.T, { reveal: 1, alive: xa, look, arms, wave, squash: xsq, smile, blink: blinkAt(lt, 1.9) });
          FX.chalkie(c, 'o', O[0] - hf * s * 0.18, O[1] - hf * s * 0.2, s, F.T + 0.3, { reveal: 1, alive: oa, look: -look, arms, wave: wave * 0.8, squash: osq, smile, blink: blinkAt(lt, 2.05) });
        });
        // high five sparkles
        const hfP = win(lt, 2.8, 3.6);
        if (hfP > 0 && hfP < 1) {
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU, d = s * (0.3 + hfP * 0.9);
            FX.sparkle(ctx, meet[0] + Math.cos(a) * d, meet[1] - s * 0.55 + Math.sin(a) * d, s * 0.14 * (1 - hfP), 1 - hfP, i % 2 ? '#ffe2a0' : '#bfefff');
          }
          FX.glow(ctx, meet[0], meet[1] - s * 0.55, s * (0.4 + hfP), '#fff2c0', 0.6 * (1 - hfP));
        }
        // chalk dust when they land
        FX.dustPuff(ctx, xt[0], ground, lt, 1.6, F.U * 0.22, '#e8efe8', 10, 3);
        FX.dustPuff(ctx, ot[0], ground, lt, 2.15, F.U * 0.22, '#e8efe8', 10, 5);
      });
      if (lt > 4.1) { ctx.fillStyle = `rgba(255,253,240,${win(lt, 4.1, 4.6) * 0.9})`; ctx.fillRect(0, 0, F.w, F.h); }
    },
  });
  // 3-5. opponents in their scenes
  const sceneShot = (sceneId, mood, actor, camKeys, extra, trans) => ({
    dur: 4, scenes: [[sceneId, mood]], trans,
    draw(D, lt) {
      const F = D.F, ctx = D.ctx;
      const cam = { x: F.w * track(camKeys.x, lt), y: F.h * (camKeys.y ?? 0.55), z: track(camKeys.z, lt) };
      D.bg(sceneId, mood, cam);
      if (extra && extra.back) extra.back(D, lt, cam);
      let g;
      D.world(cam, () => { g = D.actor(actor, lt); });
      if (extra && extra.mid) extra.mid(D, lt, cam);
      D.front(sceneId, mood);
      const art = CHARACTERS[actor.id];
      if (extra && extra.say && g) {
        const [hx, hy, z] = D.toScreen(cam, g.head.x + g.head.r * 0.9, g.head.y - g.head.r * 0.4);
        FX.bubble(ctx, F.w, F.h, D.L(extra.say.text), hx, hy, { color: art.color, elapsed: lt - extra.say.t, out: win(lt, extra.say.t + extra.say.d, extra.say.t + extra.say.d + 0.25), side: 1 });
      }
      FX.nameCard(ctx, F.w, F.h, {
        name: D.L(art.name), title: D.L(art.title), color: art.color,
        p: win(lt, 1.0, 1.7), out: win(lt, 3.45, 3.9), portrait: D.portrait(actor.id, 'happy', lt),
      });
    },
  });
  shots.push(sceneShot('club', 'night', {
    id: 'vinnie', x: [[0, -1.45], [1.1, -0.12, 'o']], hop: [0, 1.15, 3, 0.06], mood: [[0, 'happy'], [2.3, 'win']],
    act: [[1.05, 'enter'], [2.4, 'cheer']], lx: [[0, 0.9], [1.3, 0.1]],
  }, { x: [[0, 0.4], [4, 0.5]], z: [[0, 1.28], [4, 1.12]], y: 0.56 }, null, { type: 'flash', d: 0.5 }));
  shots.push(sceneShot('garden', 'day', {
    id: 'rosa', x: 0.18, mood: [[0, 'idle'], [0.6, 'happy']], act: [[1.3, 'place']], say: [[1.8, 1.8]], lx: [[0, -0.6], [0.8, 0.2]],
  }, { x: [[0, 0.62], [4, 0.5]], z: [[0, 1.22], [4, 1.12]], y: 0.55 }, { say: { t: 1.7, d: 2.0, text: lineOf('rosa', 'greet') } }, { type: 'iris', d: 0.7 }));
  shots.push(sceneShot('station', 'day', {
    id: 'conductor', x: -0.12, mood: [[0, 'taunt'], [2.2, 'happy']], act: [[0.4, 'place'], [2.3, 'cheer']], lx: [[0, 0.5], [1.5, 0]],
  }, { x: [[0, 0.46], [4, 0.5]], z: [[0, 1.4], [4, 1.06]], y: 0.5 }, {
    mid(D, lt) { const F = D.F; FX.fog(D.ctx, F.w, F.h, F.T, { y: F.FY - F.CH * 0.3, color: '#ffffff', alpha: 0.35, n: 10, seed: 4, size: 0.45, speed: 0.02, rise: 0.05 }); },
  }, { type: 'chalk', d: 0.65 }));
  // 6. montage: the jungle and a gallery of rivals
  shots.push({
    dur: 4.6, scenes: [['jungle', 'day']], trans: { type: 'iris', d: 0.7 },
    draw(D, lt) {
      const F = D.F, ctx = D.ctx;
      const cam = { x: F.w * 0.5, y: F.h * 0.55, z: lerp(1.12, 1.04, easeInOut(lt / 4.6)) };
      D.bg('jungle', 'day', cam);
      D.world(cam, () => D.actor({ id: 'macaw', x: 0, h: F.narrow ? 0.8 : 0.82, mood: [[0, 'happy'], [2, 'win']], act: [[0.3, 'cheer'], [2.4, 'cheer']], ly: -0.4 }, lt));
      D.front('jungle', 'day');
      // gallery
      const ids = ['pierre', 'pixel', 'purrkins', 'sunny', 'fenn', 'lux'];
      const cols = F.narrow ? 3 : 6;
      const r = F.narrow ? F.w * 0.11 : Math.min(F.U * 0.075, F.w * 0.055);
      const gap = F.narrow ? F.w / 3 : Math.min(F.w * 0.14, r * 3.1);
      ids.forEach((id, i) => {
        const row = Math.floor(i / cols), col = i % cols;
        const cx = F.w / 2 + (col - (cols - 1) / 2) * gap;
        const cy = F.bar + r * 1.3 + row * r * 2.75 + (F.narrow ? 0 : Math.abs(col - 2.5) * r * 0.22);
        const p = win(lt, 0.3 + i * 0.22, 0.75 + i * 0.22);
        if (p <= 0) return;
        const sc = easeOutBack(p) * (1 - easeIn(win(lt, 4.1, 4.5)));
        if (sc <= 0.01) return;
        ctx.save();
        ctx.translate(cx, cy + Math.sin(F.T * 2 + i) * r * 0.04);
        ctx.scale(sc, sc);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.arc(r * 0.06, r * 0.1, r * 1.08, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 0, r * 1.08, 0, TAU); ctx.fillStyle = '#fff7e6'; ctx.fill();
        D.portrait(id, 'happy', lt + i)(ctx, 0, 0, r);
        const art = CHARACTERS[id];
        const fpx = Math.max(12, r * 0.3);
        ctx.font = FX.font(fpx, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const nm = D.L(art.name);
        const tw = ctx.measureText(nm).width + fpx;
        ctx.fillStyle = FX.rgba(FX.shade(art.color, -0.5), 0.9);
        FX.roundRect(ctx, -tw / 2, r * 1.12, tw, fpx * 1.45, fpx * 0.5); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(nm, 0, r * 1.12 + fpx * 0.22);
        ctx.restore();
      });
    },
  });
  // 7. the bosses, glimpsed in the lightning
  shots.push({
    dur: 5.2, scenes: [['lounge', 'boss']], trans: { type: 'fade', d: 0.7 },
    draw(D, lt) {
      const F = D.F, ctx = D.ctx;
      const strikes = [{ t: 0.8, x: F.w * 0.25, seed: 3 }, { t: 2.1, x: F.w * 0.7, seed: 8 }, { t: 3.4, x: F.w * 0.45, seed: 13 }];
      let flash = 0;
      for (const s of strikes) { const d = lt - s.t; if (d >= 0 && d < 0.6) flash = Math.max(flash, d < 0.06 ? 1 : d < 0.12 ? 0.3 : d < 0.2 ? 0.8 : 0.55 * (1 - (d - 0.2) / 0.4)); }
      const cam = { x: F.w / 2, y: F.h * 0.55, z: lerp(1.0, 1.08, lt / 5.2), shake: flash * 0.5 };
      D.bg('lounge', 'boss', cam);
      ctx.fillStyle = `rgba(8,2,18,${0.62 - flash * 0.25})`; ctx.fillRect(0, 0, F.w, F.h);
      FX.fog(ctx, F.w, F.h, F.T, { y: F.FY - F.U * 0.02, color: '#7a3c9a', alpha: 0.5, n: 12, seed: 2, size: 0.55 });
      const each = (id, i) => ({ mood: [[0, 'idle'], [1.2 + i * 0.5, 'angry'], [3.6, 'taunt']], act: [[2.2 + i * 0.3, 'attack']], lx: 0, ly: 0.2 });
      const specs = F.narrow
        ? [...D.lineup(BOSSES.slice(0, 2), { y: F.FY - F.CH * 1.05, maxH: F.CH * 0.62, width: F.w * 0.95, overlap: 0.9, each }),
          ...D.lineup(BOSSES.slice(2), { y: F.FY, maxH: F.CH * 0.75, width: F.w * 1.0, overlap: 0.85, each: (id, i) => each(id, i + 2) })]
        : D.lineup(BOSSES, { y: F.FY, maxH: F.CH * 0.98, width: F.w * 0.9, overlap: 0.8, each });
      D.world(cam, () => {
        specs.forEach((s, i) => D.silhouette(s, lt, CHARACTERS[s.id].color, clamp(flash * 0.9 + win(lt, 4.4, 5.2) * 0.25)));
      });
      FX.fog(ctx, F.w, F.h, F.T + 3, { y: F.FY + F.U * 0.03, color: '#2a1036', alpha: 0.6, n: 10, seed: 9, size: 0.5 });
      FX.lightning(ctx, F.w, F.h, lt, strikes, { reduced: F.reduced, ground: F.FY - F.CH * 0.9 });
      // level numbers above each boss
      specs.forEach((s, i) => {
        const p = win(lt, 0.9 + i * 0.45, 1.5 + i * 0.45);
        if (p <= 0) return;
        const [sx, sy] = D.toScreen(cam, s.px, s.py - s.H * 1.02);
        const px = clamp(F.U * 0.06, 20, 120);
        FX.chalkText(ctx, String((i + 1) * 10), sx, Math.max(F.bar + px, sy), px, { color: i === 3 ? '#ff7ad9' : '#ffd36b', prog: p, dpr: F.dpr, glowColor: CHARACTERS[s.id].color });
      });
      const ys = F.bar + F.U * 0.06;
      const t1 = win(lt, 0.3, 1.0) * (1 - win(lt, 4.6, 5.1));
      if (t1 > 0) {
        ctx.save(); ctx.globalAlpha = t1; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = FX.font(clamp(F.U * 0.028, 13, 54), 800); ctx.fillStyle = '#ffccec';
        ctx.fillText(`${D.L(TXT.boss).toUpperCase()} · ${D.L(TXT.level).toUpperCase()} 10 · 20 · 30 · 40`, F.w / 2, ys);
        ctx.restore();
      }
    },
  });
  // 8. the logo in chalk
  shots.push({
    dur: 6.6, trans: { type: 'flash', d: 0.6 },
    draw(D, lt) {
      const F = D.F, ctx = D.ctx;
      D.world({ x: F.w / 2, y: F.h / 2, z: 1 + 0.04 * easeInOut(lt / 6.6) }, () => {
        FX.blackboard(ctx, F.w, F.h, F.dpr);
        const px = F.narrow ? F.w * 0.16 : Math.min(F.U * 0.17, F.w * 0.12);
        const cy = F.h * (F.narrow ? 0.36 : 0.4);
        const lg = logo(D, F.w / 2, cy, px, win(lt, 0.3, 2.3));
        // underline swoosh
        const ul = [[F.w / 2 - lg.w * 0.48, cy + px * 0.62], [F.w / 2, cy + px * 0.72], [F.w / 2 + lg.w * 0.5, cy + px * 0.55]];
        const up = easeInOut(win(lt, 2.4, 2.85));
        D.chalk((c) => FX.chalkLine(c, ul, up, Math.max(3, px * 0.06), '#ffe08a', 21));
        const tp = Math.max(15, px * 0.24);
        const tg = FX.chalkText(ctx, D.L(TXT.tagline), F.w / 2, cy + px * 1.15, tp, { color: WHITE, prog: win(lt, 3.0, 4.4), dpr: F.dpr, weight: 600 });
        // the stick writes the logo, the underline and the tagline
        let tip = lg.tip;
        if (!tip && up > 0 && up < 1) { const q = FX.partial(ul, up); tip = q[q.length - 1]; }
        if (!tip && lt > 3.0 && lt < 4.4) tip = tg.tip;
        if (tip) drawStick(D, { p: tip, lift: 0 });
        else if (lt < 0.3) drawStick(D, { p: lerpPt([F.w * 1.05, F.h], [F.w / 2 - lg.w / 2, cy], easeInOut(win(lt, -0.4, 0.3))), lift: 1 });
        else if (lt > 4.4) drawStick(D, { p: lerpPt([F.w / 2 + tg.w / 2, cy + px * 1.15], [F.w * 1.1, F.h * 1.05], easeInOut(win(lt, 4.45, 5.2))), lift: 1 });
        // X and O hop in and wave
        const s = F.narrow ? F.U * 0.16 : Math.min(px * 0.85, F.U * 0.17);
        const gy = F.narrow ? cy + px * 1.15 + tp + s * 1.4 : cy + s * 0.2;
        const xTarget = F.narrow ? F.w / 2 - s * 1.1 : F.w / 2 - lg.w / 2 - s * 1.05;
        const oTarget = F.narrow ? F.w / 2 + s * 1.1 : F.w / 2 + lg.w / 2 + s * 1.05;
        const hx = win(lt, 1.2, 2.4), ho = win(lt, 1.5, 2.7);
        const xX = lerp(-s * 2, xTarget, easeOut(hx)), oX = lerp(F.w + s * 2, oTarget, easeOut(ho));
        const hopX = Math.abs(Math.sin(hx * Math.PI * 3)) * s * 0.5 * (1 - hx), hopO = Math.abs(Math.sin(ho * Math.PI * 3)) * s * 0.5 * (1 - ho);
        const wv = win(lt, 3.0, 3.2), bob = Math.sin(F.T * 5) * s * 0.03;
        D.chalk((c) => {
          FX.chalkie(c, 'x', xX, gy - hopX + bob, s, F.T, { alive: 1, wave: wv, look: 0.4, smile: 1.5, blink: blinkAt(lt, 4.2), stride: hx * 3 });
          FX.chalkie(c, 'o', oX, gy - hopO - s * 0.15 - bob, s, F.T + 0.4, { alive: 1, wave: wv, look: -0.4, smile: 1.5, blink: blinkAt(lt, 4.9), stride: ho * 3 });
        });
        FX.sparkles(ctx, F.T, { x: F.w / 2 - lg.w * 0.6, y: cy - px * 0.9, w: lg.w * 1.2, h: px * 1.6, n: 14, seed: 3, size: F.U * 0.018, alpha: win(lt, 2.2, 2.8) });
      });
    },
  });
  const f = seq(shots);
  const T = (i) => shots[i].t0;
  f.subs = [
    [0.7, 6.8, TXT.i1], [T(1) + 0.2, T(1) + 4.3, TXT.i2], [T(2) + 0.2, T(2) + 3.9, TXT.i3], [T(3) + 0.3, T(3) + 3.9, TXT.i4],
    [T(4) + 0.3, T(4) + 3.9, TXT.i5], [T(5) + 0.3, T(5) + 4.4, TXT.i6], [T(6) + 0.4, T(6) + 5.0, TXT.i7],
  ];
  f.cues = [
    [0, 'track', 'film-intro'], [0.7, 'sfx', 'chalk'], [1.4, 'sfx', 'chalk'], [2.1, 'sfx', 'chalk'], [2.85, 'sfx', 'chalk'],
    [3.7, 'sfx', 'chalk'], [4.9, 'sfx', 'chalk'], [T(1) + 0.2, 'sfx', 'pop'], [T(1) + 2.8, 'sfx', 'sparkle'], [T(2), 'sfx', 'whoosh'],
    [T(3), 'sfx', 'whoosh'], [T(4), 'sfx', 'whoosh'], [T(5), 'sfx', 'whoosh'], [T(6) + 0.8, 'sfx', 'thunder'], [T(6) + 2.1, 'sfx', 'thunder'],
    [T(6) + 3.4, 'sfx', 'thunder'], [T(7) + 0.3, 'sfx', 'chalk'], [T(7) + 2.4, 'sfx', 'sparkle'],
  ];
  // the letterbox opens wide for the scene montage; adjust the keys to the shot times
  f.letterbox = [[0, 0.3], [T(2) - 0.4, 0.3], [T(2) + 0.3, 1], [T(7), 1], [T(7) + 0.6, 0.3]];
  return f;
}
const bumpIn = (t, a, b) => (t > a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI) : 0);
const blinkAt = (t, at) => bumpIn(t, at, at + 0.16);
function lineOf(id, kind, i = 0) {
  const a = CHARACTERS[id];
  const l = a && a.lines && a.lines[kind];
  if (!l) return '';
  return { en: (l.en || [])[i] || '', sv: (l.sv || l.en || [])[i] || '' };
}

// ------------------------------------------------------------------ boss entrances

function filmBoss(level) {
  const id = BOSS_BY_LEVEL[level], C = BOSS_CFG[id];
  const mega = level === 40;
  const dur = 13;
  const shot = {
    dur, scenes: [[C.scene, C.mood]],
    draw(D, lt) {
      const F = D.F, ctx = D.ctx, art = CHARACTERS[id];
      const H = Math.min(F.CH * art.height / 400 * (F.narrow ? 1.05 : 1), (F.FY - F.bar) * 0.9);
      // entrance
      const rise = easeOut(win(lt, 3.2, 4.7));
      const boss = {
        id, H, x: 0,
        y: C.fx === 'quake' ? (1 - rise) * 1.6 : C.fx === 'waves' ? (1 - rise) * 1.4 : 0,
        px: C.fx === 'smoke' ? F.w / 2 + (1 - rise) * F.w * 0.35 : undefined,
        alpha: C.fx === 'smoke' ? rise : C.fx === 'cosmic' ? clamp(rise * 1.6) : 1,
        scaleK: C.fx === 'cosmic' ? lerp(0.2, 1, easeOutBack(win(lt, 3.2, 4.4))) : undefined,
        mood: [[0, 'idle'], [3.3, 'surprised'], [4.3, 'angry'], [6.0, 'taunt'], [9.2, 'angry'], [11, 'taunt']],
        act: [[3.3, 'enter'], [4.7, 'attack'], [9.6, 'attack']],
        say: [[6.2, 2.6]], lx: [[0, 0], [5.8, 0], [6.0, 0.1]], ly: [[0, -0.2], [5.8, 0.1]],
      };
      if (boss.px === undefined) delete boss.px;
      if (boss.scaleK === undefined) delete boss.scaleK;
      const g0 = D.geo({ ...boss, y: 0, hop: null }, lt);
      // camera: wide -> push in -> CUT close-up on the face -> CUT medium with the title card
      let cam;
      const quake = (C.fx === 'quake' ? bumpIn(lt, 3.1, 4.9) * 0.9 : 0) + bumpIn(lt, 4.75, 5.4) * 0.8 + bumpIn(lt, 9.65, 10.2) * 0.7;
      if (lt < 5.8) cam = { x: F.w / 2, y: lerp(F.h * 0.5, F.h * 0.48, win(lt, 0, 5.8)), z: lerp(1.0, 1.12, easeInOut(win(lt, 0, 5.8))), shake: quake };
      else if (lt < 9.2) {
        const z0 = clamp((F.h * (F.narrow ? 0.12 : 0.17)) / g0.head.r, 1.25, 2.2);
        const zc = z0 * lerp(1, 1.1, win(lt, 5.8, 9.2));
        cam = { x: g0.head.x + (F.narrow ? 0 : F.w * 0.06 / zc), y: g0.head.y + g0.head.r * 0.15 - (F.narrow ? F.h * 0.17 / zc : 0), z: zc, shake: 0 };
      } else cam = { x: F.w / 2, y: lerp(F.h * 0.52, F.h * 0.5, win(lt, 9.2, 13)), z: lerp(1.18, 1.06, easeOut(win(lt, 9.2, 13))), shake: quake };
      D.bg(C.scene, C.mood, cam);
      // boss specific atmosphere behind the boss
      const strikes = C.fx === 'smoke' ? [] : C.fx === 'cosmic' ? [{ t: 4.75, x: F.w * 0.5, seed: 4 }] : [{ t: 0.9, x: F.w * 0.22, seed: 2 }, { t: 2.5, x: F.w * 0.78, seed: 7 }, { t: 4.75, x: F.w * 0.4, seed: 11 }, { t: 9.65, x: F.w * 0.66, seed: 5 }];
      let g;
      D.world(cam, () => {
        if (C.fx === 'cosmic') {
          FX.rings(ctx, F.w / 2, F.FY, F.T, '#ff4fd8', F.U, clamp(win(lt, 2.6, 3.4)));
          const n = 10;
          for (let i = 0; i < n; i++) {
            const a = F.T * 0.6 + (i / n) * TAU, rr = F.S * (0.75 + 0.1 * Math.sin(F.T + i));
            const gx = F.w / 2 + Math.cos(a) * rr, gy = F.FY - H * 0.55 + Math.sin(a) * rr * 0.3;
            FX.glyph(ctx, i % 2 ? 'o' : 'x', gx, gy, F.U * 0.045, i % 2 ? '#56c8ff' : '#ff5ad1', clamp(win(lt, 1 + i * 0.12, 2 + i * 0.12)) * (0.5 + 0.5 * Math.sin(a)), a);
          }
        }
        if (C.fx === 'smoke') FX.fog(ctx, F.w, F.h, F.T, { y: F.FY - F.CH * 0.35, color: '#c9c3d6', alpha: 0.4, n: 12, seed: 5, size: 0.7, speed: 0.025, rise: 0.04 });
        g = D.actor(boss, lt);
        if (C.fx === 'quake') {
          FX.dustPuff(ctx, F.w / 2, F.FY, lt, 3.3, F.U, '#8d8a7a', 18, 4);
          FX.dustPuff(ctx, F.w / 2, F.FY, lt, 4.6, F.U, '#8d8a7a', 18, 9);
          // falling pebbles while the golem rises
          for (let i = 0; i < 16; i++) {
            const t0 = 3.2 + hash(i, 4) * 1.2, d = lt - t0;
            if (d < 0 || d > 1) continue;
            ctx.fillStyle = '#6e6656';
            ctx.beginPath(); ctx.arc(F.w / 2 + (hash(i, 5) - 0.5) * H * 0.7, F.FY - H * (0.3 + hash(i, 6) * 0.6) + d * d * F.U * 0.6, F.U * 0.006 * (1 + hash(i, 7)), 0, TAU); ctx.fill();
          }
          FX.sparkles(ctx, F.T, { x: 0, y: F.FY - F.CH * 0.6, w: F.w, h: F.CH * 0.5, n: 14, seed: 6, size: F.U * 0.008, color: '#b6ff9a', alpha: 0.8 });
        }
        if (C.fx === 'smoke') {
          FX.fog(ctx, F.w, F.h, F.T + 7, { y: F.FY, color: '#e9e4f2', alpha: lerp(0.75, 0.35, win(lt, 3, 6)), n: 12, seed: 8, size: 0.65, speed: 0.04 });
          // sparks from the rails
          for (let i = 0; i < 20; i++) {
            const ph = (F.T * 1.3 + hash(i, 2)) % 1, x0 = F.w * (0.1 + hash(i, 3) * 0.8);
            ctx.globalAlpha = (1 - ph) * win(lt, 3, 4);
            ctx.fillStyle = i % 2 ? '#ffcf5a' : '#ff8a3a';
            ctx.fillRect(x0 + ph * F.U * 0.08 * (hash(i, 4) - 0.5), F.FY - Math.sin(ph * Math.PI) * F.U * 0.05, 2.5, 2.5);
          }
          ctx.globalAlpha = 1;
        }
        if (C.fx === 'cosmic') FX.sparkles(ctx, F.T, { x: F.w / 2 - H * 0.6, y: F.FY - H * 1.1, w: H * 1.2, h: H * 1.1, n: 16, seed: 9, size: F.U * 0.014, color: '#ffc6f5', alpha: win(lt, 3.0, 3.6) });
      });
      if (C.fx === 'waves') FX.waves(ctx, F.w, F.h, F.T, lt < 5.8 ? win(lt, 2.6, 3.8) * (1 - 0.5 * win(lt, 4.6, 5.8)) : lt < 9.2 ? -2 : 0.4, F.U);
      D.front(C.scene, C.mood);
      // red pulse during attacks
      const pulse = bumpIn(lt, 4.7, 5.6) + bumpIn(lt, 9.6, 10.5);
      if (pulse > 0) { ctx.fillStyle = FX.rgba(mega ? '#ff2bd6' : '#ff2030', (F.reduced ? 0.08 : 0.2) * pulse); ctx.fillRect(0, 0, F.w, F.h); }
      FX.lightning(ctx, F.w, F.h, lt, strikes, { reduced: F.reduced, ground: F.FY - F.CH * 0.2 });
      // level caption
      const capA = win(lt, 0.6, 1.3) * (1 - win(lt, 2.8, 3.3));
      if (capA > 0) {
        const px = clamp(F.U * 0.075, 26, 160);
        FX.chalkText(ctx, `${D.L(TXT.level)} ${level}`, F.w / 2, F.h * 0.32, px, { color: '#ffe7a8', prog: win(lt, 0.6, 1.4), dpr: F.dpr, alpha: capA, glowColor: 'rgba(255,200,80,0.5)' });
        ctx.save(); ctx.globalAlpha = capA * win(lt, 1.2, 1.6); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = FX.font(px * 0.42, 900);
        ctx.fillStyle = mega ? '#ff6ae0' : '#ff4a4a';
        ctx.fillText((mega ? D.L(TXT.megaboss) : D.L(TXT.boss)).toUpperCase().split('').join(' '), F.w / 2, F.h * 0.32 + px * 0.85);
        ctx.restore();
      }
      // speech bubble in the close-up
      if (g && lt > 5.8 && lt < 9.3) {
        const [hx, hy] = D.toScreen(cam, g.head.x + g.head.r * 0.85, g.head.y - g.head.r * 0.3);
        FX.bubble(ctx, F.w, F.h, D.L(C.line), clamp(hx, 0, F.w * 0.92), clamp(hy, F.bar + F.U * 0.2, F.h), { color: art.color, elapsed: lt - 6.1, out: win(lt, 8.9, 9.15), side: F.narrow ? -1 : 1 });
      }
      FX.bossCard(ctx, F.w, F.h, { name: D.L(art.name), title: D.L(art.title), tag: `${D.L(TXT.level)} ${level} · ${mega ? D.L(TXT.megaboss) : D.L(TXT.boss)}`, color: art.color, p: lt - 9.4, out: win(lt, 12.3, 12.9), reduced: F.reduced });
    },
  };
  const f = seq([shot]);
  f.letterbox = [[0, 0], [1.2, 1]];
  f.cues = [[0, 'track', 'film-boss'], [3.2, 'sfx', 'rumble'], [4.75, 'sfx', 'boom'], [6.1, 'sfx', 'pop'], [9.4, 'sfx', 'stamp'], [9.65, 'sfx', 'boom']];
  if (C.fx !== 'smoke') f.cues.push([0.9, 'sfx', 'thunder'], [2.5, 'sfx', 'thunder']);
  else f.cues.push([0.5, 'sfx', 'whistle']);
  f.cues.sort((a, b) => a[0] - b[0]);
  return f;
}

// ------------------------------------------------------------------ boss defeats

function filmVictory(level) {
  const id = BOSS_BY_LEVEL[level], C = BOSS_CFG[id];
  const shots = [];
  shots.push({
    dur: 3.6, scenes: [[C.scene, C.mood]],
    draw(D, lt) {
      const F = D.F, ctx = D.ctx, art = CHARACTERS[id];
      const H = Math.min(F.CH * art.height / 400, (F.FY - F.bar) * 0.9);
      const shake = bumpIn(lt, 0.1, 0.5) * 0.6 + bumpIn(lt, 1.9, 2.5) * 0.9;
      const g0 = D.geo({ id, H, x: 0 }, lt);
      const cam = { x: F.w / 2, y: lerp(g0.head.y + H * 0.2, F.h * 0.52, easeInOut(win(lt, 0.2, 3.4))), z: lerp(1.6, 1.08, easeInOut(win(lt, 0.2, 3.4))), shake };
      D.bg(C.scene, C.mood, cam);
      let g;
      D.world(cam, () => {
        g = D.actor({ id, H, x: 0, mood: [[0, 'sad'], [0.9, 'lose']], act: [[0.1, 'hit'], [0.9, 'defeat']], hp: [[0, 0.15], [0.6, 0]], lx: 0, ly: 0.3 }, lt);
        FX.dustPuff(ctx, F.w / 2, F.FY, lt, 1.9, F.U, '#bdb3a0', 20, 6);
      });
      D.front(C.scene, C.mood);
      // dizzy stars circling the head
      if (g && lt > 1.4) {
        const k = easeInOut(win(lt, 0.9, 2.1));
        const [hx, hy, z] = D.toScreen(cam, lerp(g.head.x, g.x, k), lerp(g.head.y - g.head.r * 0.6, F.FY - g.H * 0.42, k));
        for (let i = 0; i < 5; i++) {
          const a = F.T * 3 + (i / 5) * TAU;
          FX.sparkle(ctx, hx + Math.cos(a) * g.head.r * 1.3 * z, hy + Math.sin(a) * g.head.r * 0.35 * z, F.U * 0.018, win(lt, 1.4, 1.8), '#ffe680');
        }
      }
      if (lt < 0.25 && !F.reduced) { ctx.fillStyle = `rgba(255,255,255,${0.6 * (1 - lt / 0.25)})`; ctx.fillRect(0, 0, F.w, F.h); }
    },
  });
  shots.push({
    dur: 5, scenes: [[C.scene, C.after]], trans: { type: 'iris', d: 0.6 },
    draw(D, lt) {
      const F = D.F, ctx = D.ctx, art = CHARACTERS[id];
      const cam = { x: F.w / 2, y: F.h * 0.52, z: lerp(1.12, 1.04, easeOut(lt / 5)) };
      D.bg(C.scene, C.after, cam);
      const k = F.narrow ? 0.62 : 1;
      const xs = F.narrow ? [-0.62, 0, 0.62] : [-0.82, -0.36, 0.1];
      D.world(cam, () => {
        D.actor({ id, H: Math.min(F.CH * art.height / 400 * 0.75 * k, (F.FY - F.bar) * 0.6), x: F.narrow ? 0.05 : 0.7, y: F.narrow ? -0.32 : 0, flip: true, mood: [[0, 'lose']], act: [[-5, 'defeat']], hp: 0 }, lt);
        C.friends.forEach((fid, i) => {
          const at = 0.15 + i * 0.18;
          D.actor({
            id: fid, h: k, x: [[0, xs[i] - 1.6], [at + 0.9, xs[i], 'o']], hop: [0, at + 0.9, 3, 0.07],
            mood: [[0, 'happy'], [1.5 + i * 0.3, 'win']], act: [[at + 0.95, 'cheer'], [2.6 + i * 0.4, 'cheer']], lx: [[0, 0.7], [1.2, 0]], ly: -0.2,
          }, lt);
        });
      });
      D.front(C.scene, C.after);
      FX.confetti(ctx, F.w, F.h, lt, { t0: 0.6, mode: 'cannons', n: 110, seed: 3 });
      FX.confetti(ctx, F.w, F.h, lt, { t0: 1.0, mode: 'rain', n: 90, seed: 8, spread: 2.5 });
      FX.stampCard(ctx, F.w, F.h, { text: D.L(TXT.defeated), sub: D.L(TXT.beaten, { name: D.L(art.name) }), p: lt - 0.7, out: win(lt, 4.5, 4.95), reduced: F.reduced, y: F.h * (F.narrow ? 0.24 : 0.28) });
    },
  });
  const f = seq(shots);
  f.letterbox = 1;
  f.subs = [[shots[1].t0 + 1.4, f.dur - 0.4, TXT.v1]];
  f.cues = [[0, 'track', 'victory'], [0.1, 'sfx', 'hit'], [1.9, 'sfx', 'boom'], [3.6, 'sfx', 'whoosh'], [4.2, 'sfx', 'cheer'], [4.3, 'sfx', 'stamp']];
  return f;
}

// ------------------------------------------------------------------ ending

function filmEnding() {
  const shots = [];
  // 1. the cosmos calms down
  shots.push({
    dur: 5.5, scenes: [['lounge', 'cosmic'], ['lounge', 'night']],
    draw(D, lt) {
      const F = D.F, ctx = D.ctx;
      const cam = { x: F.w / 2, y: F.h * 0.55, z: lerp(1.35, 1.05, easeInOut(lt / 5.5)) };
      const calm = smooth(win(lt, 0.8, 4.6));
      D.bg('lounge', 'night', cam);
      if (calm < 1) D.bg('lounge', 'cosmic', cam, 1 - calm);
      D.world(cam, () => {
        D.actor({ id: 'xoxo', x: 0, H: Math.min(F.CH * CHARACTERS.xoxo.height / 400, (F.FY - F.bar) * 0.88), mood: [[0, 'sad'], [0.8, 'lose']], act: [[0.2, 'hit'], [1.0, 'defeat']], hp: 0, ly: 0.4 }, lt);
        // the last glyphs drift up and fade like fireflies
        for (let i = 0; i < 14; i++) {
          const ph = win(lt, hash(i, 2) * 2, 3 + hash(i, 3) * 2.5);
          if (ph <= 0 || ph >= 1) continue;
          const x = F.w * (0.1 + hash(i, 4) * 0.8), y = F.FY - F.CH * 0.3 - ph * F.h * 0.6;
          FX.glyph(ctx, i % 2 ? 'o' : 'x', x + Math.sin(ph * 6 + i) * F.U * 0.03, y, F.U * 0.03, i % 2 ? '#7fd8ff' : '#ff8ae0', Math.sin(ph * Math.PI) * 0.8, ph * 3);
        }
      });
      D.front('lounge', calm < 0.5 ? 'cosmic' : 'night');
      FX.sparkles(ctx, F.T, { x: 0, y: F.bar, w: F.w, h: F.h * 0.6, n: 18, seed: 12, size: F.U * 0.012, rise: 0.4, alpha: 0.7 });
    },
  });
  // 2. everybody at the club
  shots.push({
    dur: 8.5, scenes: [['club', 'night']], trans: { type: 'iris', d: 0.8 },
    draw(D, lt) {
      const F = D.F, ctx = D.ctx;
      const cam = { x: F.w / 2, y: F.h * 0.55, z: lerp(1.14, 1.02, easeInOut(lt / 8.5)) };
      D.bg('club', 'night', cam);
      const cheer = (id, i) => ({
        mood: [[0, 'happy'], [1 + (i % 4) * 0.4, 'win'], [4 + (i % 3) * 0.5, 'happy']],
        act: [[0.3 + i * 0.37, 'cheer'], [3.9 + i * 0.29, 'cheer'], [6.6 + (i % 5) * 0.2, 'cheer']], lx: (i % 2 ? 0.25 : -0.25), ly: -0.1, q: 1,
      });
      const rows = [];
      const bossEach = (id, i) => ({ mood: [[0, 'happy']], act: [[1.5 + i * 0.6, 'cheer'], [5.2 + i * 0.4, 'cheer']], q: 1 });
      if (F.narrow) {
        rows.push(D.lineup(BOSSES, { y: F.FY - F.CH * 0.42, maxH: F.CH * 0.55, width: F.w * 0.98, overlap: 0.75, each: bossEach }));
        rows.push(D.lineup(REGULAR.slice(5), { y: F.FY - F.CH * 0.2, maxH: F.CH * 0.62, width: F.w * 1.02, overlap: 0.72, each: (id, i) => cheer(id, i + 5) }));
        rows.push(D.lineup(REGULAR.slice(0, 5), { y: F.FY, maxH: F.CH * 0.7, width: F.w * 1.02, overlap: 0.72, each: cheer }));
      } else {
        rows.push(D.lineup(BOSSES, { y: F.FY - F.CH * 0.12, maxH: F.CH * 0.62, width: F.w * 0.76, overlap: 0.9, each: bossEach }));
        rows.push(D.lineup(REGULAR, { y: F.FY, maxH: F.CH * 0.8, width: F.w * 0.86, overlap: 0.72, each: cheer }));
      }
      D.world(cam, () => { for (const row of rows) for (const s of row) D.actor(s, lt); });
      D.front('club', 'night');
      FX.confetti(ctx, F.w, F.h, lt, { t0: 0.8, mode: 'rain', n: 140, seed: 21, spread: 5 });
      FX.confetti(ctx, F.w, F.h, lt, { t0: 3.8, mode: 'cannons', n: 90, seed: 5 });
    },
  });
  // 3. fireworks over the beach
  shots.push({
    dur: 5.5, scenes: [['beach', 'night']], trans: { type: 'fade', d: 0.7 },
    draw(D, lt) {
      const F = D.F, ctx = D.ctx;
      const cam = { x: F.w / 2, y: F.h * 0.5, z: lerp(1.1, 1.0, easeOut(lt / 5.5)) };
      D.bg('beach', 'night', cam);
      const cols = [['#ff5a7a', '#ffd0a0'], ['#5ad1ff', '#ffffff'], ['#ffd23f', '#ff8a3c'], ['#9dff7a', '#e0ffd0'], ['#c27bff', '#ffb0f0']];
      const bursts = [];
      for (let i = 0; i < 12; i++) {
        const c = cols[i % cols.length];
        bursts.push({ t: 0.4 + i * 0.42 + hash(i, 3) * 0.2, x: F.w * (0.12 + hash(i, 4) * 0.76), y: F.bar + F.h * (0.1 + hash(i, 5) * 0.22), r: F.U * (0.17 + hash(i, 6) * 0.12), color: c[0], color2: c[1], n: 64, seed: i + 1 });
      }
      FX.fireworks(ctx, F.w, F.h, lt, bursts);
      const k = F.narrow ? 0.62 : 0.78;
      D.world(cam, () => {
        [['sunny', -0.62], ['rosa', 0], ['vinnie', 0.62]].forEach(([id, x], i) => D.actor({ id, x: F.narrow ? x * 1.05 : x, h: k, mood: [[0, 'happy'], [1.5 + i * 0.3, 'surprised'], [2.4 + i * 0.3, 'win']], act: [[3 + i * 0.3, 'cheer']], lx: (1 - i) * 0.3, ly: -0.9 }, lt));
      });
      D.front('beach', 'night');
      FX.stampCard(ctx, F.w, F.h, { text: D.L(TXT.grand), sub: D.L(TXT.grandSub), p: lt - 1.4, out: win(lt, 5, 5.5), reduced: F.reduced, y: F.h * (F.narrow ? 0.3 : 0.34), rays: false });
    },
  });
  // 4. credits roll
  shots.push({
    dur: 11, trans: { type: 'fade', d: 0.8 },
    draw(D, lt) {
      const F = D.F, ctx = D.ctx;
      FX.starSky(ctx, F.w, F.h, F.T, 5);
      const bursts = [];
      for (let i = 0; i < 9; i++) bursts.push({ t: 0.5 + i * 1.2, x: F.w * (i % 2 ? 0.86 : 0.14) + (hash(i, 1) - 0.5) * F.w * 0.1, y: F.h * (0.2 + hash(i, 2) * 0.3), r: F.U * 0.1, color: ['#ff5a7a', '#5ad1ff', '#ffd23f'][i % 3], color2: '#ffffff', n: 40, seed: i + 7 });
      FX.fireworks(ctx, F.w, F.h, lt, bursts);
      // layout of the roll
      const U = F.U, items = [];
      const add = (h, draw) => items.push({ h, draw });
      const cpx = clamp(U * 0.034, 15, 64);
      const center = (txt, px, col, weight = 700) => add(px * 1.6, (y) => { ctx.font = FX.font(px, weight); ctx.fillStyle = col; ctx.fillText(txt, F.w / 2, y + px * 0.8); });
      add(U * 0.22, (y) => logo(D, F.w / 2, y + U * 0.1, Math.min(U * 0.16, F.w * 0.15), 1));
      center(D.L(TXT.cTag), cpx, '#ffe9b8', 600);
      add(U * 0.08, () => {});
      const cast = (title, ids) => {
        center(title.toUpperCase(), cpx * 0.85, '#ff9ad5', 800);
        const colsN = F.narrow ? 1 : 2;
        const cellH = Math.max(U * 0.1, cpx * 2.6), r = cellH * 0.36, colW = Math.min(F.w * 0.46, U * 0.62);
        for (let i = 0; i < ids.length; i += colsN) {
          const rowIds = ids.slice(i, i + colsN);
          add(cellH, (y) => rowIds.forEach((id, j) => {
            const art = CHARACTERS[id];
            if (!art) return;
            const cx = F.w / 2 + (colsN === 1 ? -colW * 0.5 : (j === 0 ? -colW * 0.98 : 0.06 * colW)) + r * 1.1;
            D.portrait(id, 'happy', lt + i + j)(ctx, cx, y + cellH / 2, r);
            ctx.textAlign = 'left';
            const maxW = colW - r * 2.6;
            fitText(ctx, D.L(art.name), cx + r * 1.4, y + cellH * 0.45, cpx, 800, '#ffffff', maxW);
            fitText(ctx, D.L(art.title), cx + r * 1.4, y + cellH * 0.45 + cpx * 1.05, cpx * 0.72, 600, '#cfc3ff', maxW);
            ctx.textAlign = 'center';
          }));
        }
        add(U * 0.06, () => {});
      };
      cast(D.L(TXT.starring), REGULAR);
      cast(D.L(TXT.bosses), BOSSES);
      center(D.L(TXT.made), cpx, '#ffffff');
      center(D.L(TXT.music), cpx * 0.85, '#d9e6ff', 600);
      center(D.L(TXT.art), cpx * 0.85, '#d9e6ff', 600);
      add(U * 0.1, () => {});
      const thanksPx = clamp(U * 0.07, 24, 140);
      center(D.L(TXT.thanks), thanksPx, '#ffd34d', 900);
      const total = items.reduce((s, it) => s + it.h, 0);
      const last = items[items.length - 1].h;
      const y0 = lerp(F.h, F.h / 2 - total + last / 2, clamp(lt / 9.6));
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = cpx * 0.3;
      let y = y0;
      for (const it of items) {
        if (y + it.h > -U * 0.2 && y < F.h + U * 0.2) { ctx.save(); it.draw(y); ctx.restore(); }
        y += it.h;
      }
      ctx.restore();
      // soft fade at the top and bottom of the roll
      const fh = F.bar + U * 0.08;
      let gr = ctx.createLinearGradient(0, 0, 0, fh);
      gr.addColorStop(0, 'rgba(7,8,24,1)'); gr.addColorStop(1, 'rgba(7,8,24,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, F.w, fh);
      gr = ctx.createLinearGradient(0, F.h - fh, 0, F.h);
      gr.addColorStop(0, 'rgba(42,23,64,0)'); gr.addColorStop(1, 'rgba(42,23,64,1)');
      ctx.fillStyle = gr; ctx.fillRect(0, F.h - fh, F.w, fh);
    },
  });
  // 5. a final chalk "X O"
  shots.push({
    dur: 5, trans: { type: 'chalk', d: 0.8 },
    draw(D, lt) {
      const F = D.F, ctx = D.ctx;
      FX.blackboard(ctx, F.w, F.h, F.dpr);
      const s = Math.min(F.U * 0.3, F.w * 0.3), cy = F.h * 0.44;
      const xx = F.w / 2 - s * 0.85, ox = F.w / 2 + s * 0.85;
      const alive = win(lt, 2.2, 2.6);
      const hop = bumpIn(lt, 2.3, 2.75) * s * 0.25;
      D.chalk((c) => {
        FX.chalkie(c, 'x', xx, cy - hop - alive * s * 0.12, s, F.T, { reveal: win(lt, 0.3, 1.1), alive, wave: win(lt, 2.8, 3.0), smile: 1.5, look: 0.5, blink: blinkAt(lt, 3.8) });
        FX.chalkie(c, 'o', ox, cy - hop - alive * s * 0.2, s, F.T + 0.5, { reveal: win(lt, 1.2, 2.0), alive, wave: win(lt, 2.9, 3.1), smile: 1.5, look: -0.5, blink: blinkAt(lt, 4.1) });
      });
      // a heart between them
      const hp = win(lt, 3.0, 3.6);
      if (hp > 0) {
        const hs = s * 0.18 * easeOutBack(hp) * (1 + Math.sin(F.T * 6) * 0.05), hx = F.w / 2, hy = cy - s * 0.1;
        const pts = [];
        for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; pts.push([hx + hs * 16 * Math.sin(a) ** 3 / 16, hy - hs * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]); }
        D.chalk((c) => FX.chalkLine(c, pts, 1, Math.max(3, s * 0.05), '#ff8fa8', 31));
      }
      const px = clamp(F.U * 0.06, 20, 110);
      FX.chalkText(ctx, D.L(TXT.end), F.w / 2, cy + s * 1.05, px, { color: WHITE, prog: win(lt, 2.4, 3.3), dpr: F.dpr });
      const R = s * 0.48;
      const strokes = [
        { a: 0.3, d: 0.4, at: (p) => lerpPt([xx - s / 2, cy - s / 2], [xx + s / 2, cy + s / 2], p) },
        { a: 0.7, d: 0.4, at: (p) => lerpPt([xx + s / 2, cy - s / 2], [xx - s / 2, cy + s / 2], p) },
        { a: 1.2, d: 0.8, at: (p) => { const a = -Math.PI * 0.6 - TAU * 1.05 * p; return [ox + Math.cos(a) * R, cy + Math.sin(a) * R * 1.02]; } },
      ];
      drawStick(D, stickPos(strokes, lt, [F.w * 1.05, F.h * 0.95]));
    },
  });
  const f = seq(shots);
  const T = (i) => shots[i].t0;
  f.letterbox = [[0, 1], [T(3), 1], [T(3) + 0.8, 0.5], [T(4), 0.5], [T(4) + 0.6, 0.3]];
  f.subs = [[0.6, 5.2, TXT.e1], [T(1) + 0.6, T(1) + 8.2, TXT.e2], [T(2) + 0.6, T(2) + 5.3, TXT.e3]];
  f.cues = [[0, 'track', 'ending'], [T(1), 'sfx', 'whoosh'], [T(1) + 0.4, 'sfx', 'cheer'], [T(2) + 1.4, 'sfx', 'stamp']];
  for (let i = 0; i < 12; i += 2) f.cues.push([T(2) + 0.4 + i * 0.42, 'sfx', 'firework']);
  f.cues.push([T(4) + 0.3, 'sfx', 'chalk'], [T(4) + 1.2, 'sfx', 'chalk'], [T(4) + 2.3, 'sfx', 'pop']);
  f.cues.sort((a, b) => a[0] - b[0]);
  return f;
}
function fitText(ctx, txt, x, y, px, weight, color, maxW) {
  ctx.font = FX.font(px, weight);
  const tw = ctx.measureText(txt).width;
  if (tw > maxW) ctx.font = FX.font(px * maxW / tw, weight);
  ctx.fillStyle = color;
  ctx.fillText(txt, x, y);
}

// ------------------------------------------------------------------ public API

function build(id) {
  if (id === 'intro') return filmIntro();
  if (id === 'ending') return filmEnding();
  const m = /^(boss|victory)-(\d+)$/.exec(id || '');
  if (m && BOSS_BY_LEVEL[+m[2]]) {
    if (m[1] === 'boss') return filmBoss(+m[2]);
    if (+m[2] !== 40) return filmVictory(+m[2]);
  }
  return null;
}

/** Duration of a film in seconds (0 if unknown). */
export function filmDuration(id) { const f = build(id); return f ? f.dur : 0; }

/**
 * Play a film on host.ctx. Resolves when the film ends or host.signal aborts.
 * host: { canvas, ctx, size: () => ({w, h, dpr}), audio, lang: () => 'en'|'sv', signal, reducedMotion }
 * opts (developer preview): { start: seconds to seek to, freeze: true to hold that frame until aborted,
 *   onFrame(t) callback after each rendered frame, music: false to skip audio }
 */
export async function playFilm(id, host, opts = {}) {
  const film = build(id);
  if (!film || !host || !host.ctx) return;
  const D = new Director(host);
  const audio = opts.music === false ? null : host.audio;
  const signal = host.signal;
  let T = clamp(opts.start || 0, 0, film.dur);
  let nextCue = 0;
  // cues before the seek point are skipped, except the music track
  while (nextCue < film.cues.length && film.cues[nextCue][0] < T) {
    const c = film.cues[nextCue++];
    if (c[1] === 'track' && !opts.freeze) cue(audio, c[1], c[2]);
  }
  return new Promise((resolve) => {
    let raf = 0, done = false, last = 0;
    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      if (signal) signal.removeEventListener('abort', finish);
      cue(audio, 'stop', null, 0.6);
      resolve();
    };
    if (signal) {
      if (signal.aborted) { finish(); return; }
      signal.addEventListener('abort', finish, { once: true });
    }
    const frame = (now) => {
      if (done) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (!opts.freeze) T += dt;
      while (!opts.freeze && nextCue < film.cues.length && film.cues[nextCue][0] <= T) {
        const c = film.cues[nextCue++];
        cue(audio, c[1], c[2], c[3]);
      }
      D.render(film, Math.min(T, film.dur));
      if (opts.onFrame) { try { opts.onFrame(T); } catch { /* ignore */ } }
      if (!opts.freeze && T >= film.dur) { finish(); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  });
}
