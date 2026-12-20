// TikTakTok – audio engine: procedural music + sound effects (Web Audio API).
//
//   import { audio } from './audio.js';
//   audio.unlock();                 // from the first user gesture
//   audio.playLevel(12, 'jazz', false);
//   audio.sfx('place-x', { pan: -0.3 });
//
// Graph:  song players -> musicIn -> intensity low-pass -> musicVol --\
//         shared reverb (convolver) -> musicIn                         >-> master -> compressor -> limiter -> out
//         sfx -> sfxVol (+ small reverb) ------------------------------/
//
// All music is composed on the fly by audio-theory.js (seeded, deterministic)
// and scheduled with a ~120 ms look-ahead. The same Engine class renders into
// an OfflineAudioContext for automated tests (see renderOffline()).

import { compose, levelSong, trackSpec, swingTime, STYLES, STYLE_IDS, TRACK_IDS, hash } from './audio-theory.js';
import { playTone, playDrum, playAccent, Tracker, INSTR } from './audio-synth.js';
import { playSfx, SFX_NAMES } from './audio-sfx.js';

/** Names used by films and UI that map onto existing effects: [effect, pitch, volume]. */
const SFX_ALIAS = {
  chalk: ['page', 1.4, 0.8], pop: ['click', 0.8, 1], sparkle: ['unlock', 1.3, 0.7], rumble: ['thunder', 0.6, 0.8],
  boom: ['boss-attack', 0.8, 1], stamp: ['hit', 0.7, 1], cheer: ['win', 1, 0.9], firework: ['confetti', 0.9, 1],
  whistle: ['train-whistle', 1, 0.8],
};

export { STYLE_IDS, TRACK_IDS, SFX_NAMES };

const LOOKAHEAD = 0.12;
const LOOKAHEAD_HIDDEN = 1.2;
const TICK_MS = 25;
const clamp01 = (x) => Math.max(0, Math.min(1, +x || 0));

function makeImpulse(ctx, seconds, decay) {
  const sr = ctx.sampleRate, len = Math.floor(sr * seconds);
  const b = ctx.createBuffer(2, len, sr);
  let s = 987654321;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const w = s / 2147483648 - 1;
      lp += (w - lp) * (0.35 + 0.5 * (1 - i / len)); // darker tail
      const env = Math.pow(1 - i / len, decay) * (i < sr * 0.012 ? i / (sr * 0.012) : 1);
      d[i] = lp * env * 0.6;
    }
  }
  return b;
}

/* ================================================================ player */

const PART_ORDER = ['lead', 'lead2', 'comp', 'pad', 'bass', 'drums', 'tension', 'accent', 'stabs', 'ost'];
const REVERB_SEND = { lead: 0.7, lead2: 0.7, comp: 0.6, pad: 0.8, bass: 0.1, drums: 0.35, tension: 0.3, accent: 0.9, stabs: 0.6, ost: 0.4 };

class SongPlayer {
  constructor(eng, song, startAt, fadeIn) {
    this.eng = eng; this.song = song; this.ctx = eng.ctx;
    const ctx = this.ctx;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(fadeIn > 0.02 ? 0.0001 : 1, startAt);
    if (fadeIn > 0.02) this.out.gain.exponentialRampToValueAtTime(1, startAt + fadeIn);
    this.out.connect(eng.musicIn);
    this.rev = ctx.createGain();
    this.rev.gain.setValueAtTime(fadeIn > 0.02 ? 0.0001 : song.reverb, startAt);
    if (fadeIn > 0.02) this.rev.gain.exponentialRampToValueAtTime(song.reverb, startAt + fadeIn);
    this.rev.connect(eng.reverbIn);
    if (song.delay) {
      this.delay = ctx.createDelay(2);
      this.delay.delayTime.value = Math.min(1.9, (60 / song.tempo) * 0.75);
      this.fb = ctx.createGain(); this.fb.gain.value = 0.32;
      const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2600;
      this.delay.connect(dl); dl.connect(this.fb); this.fb.connect(this.delay);
      this.delayOut = ctx.createGain(); this.delayOut.gain.value = song.delay;
      dl.connect(this.delayOut); this.delayOut.connect(this.out);
      this.dl = dl;
    }
    this.ch = {};
    this.sends = [];
    for (const p of PART_ORDER) {
      const g = ctx.createGain();
      g.gain.value = song.mix[p] != null ? song.mix[p] : 0.3;
      g.connect(this.out);
      if (REVERB_SEND[p] && song.reverb) { const sg = ctx.createGain(); sg.gain.value = REVERB_SEND[p]; g.connect(sg); sg.connect(this.rev); this.sends.push(sg); }
      if (this.delay && (p === 'lead' || p === 'lead2')) g.connect(this.delay);
      this.ch[p] = g;
    }
    this.ch.tension.gain.value = 0;
    this.applyIntensity(eng.intensity, true);
    this.spb = 60 / song.tempo;
    this.barLen = song.beats * this.spb;
    this.nextBar = startAt;
    this.barIdx = 0;
    this.queue = [];
    this.qi = 0;
    this.stopped = false;
  }

  applyIntensity(x, now) {
    const g = this.ch.tension.gain;
    const target = x < 0.03 ? 0 : (this.song.mix.tension || 0.4) * (0.35 + 0.65 * x);
    if (now) g.value = target; else g.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  loadBar() {
    const evs = this.song.bar(this.barIdx);
    const t0 = this.nextBar, spb = this.spb, sw = this.song.swing;
    for (const e of evs) e.time = t0 + swingTime(e.t, sw) * spb;
    evs.sort((a, b) => a.time - b.time);
    this.queue = evs; this.qi = 0;
    this.barIdx++;
    this.nextBar += this.barLen;
  }

  pump(until) {
    if (this.stopped) return;
    const now = this.ctx.currentTime;
    // resync if we fell far behind (tab suspended etc.)
    if (!this.eng.offline && this.nextBar < now - 1 && this.qi >= this.queue.length) {
      const skip = Math.ceil((now - this.nextBar) / this.barLen);
      this.nextBar += skip * this.barLen; this.barIdx += skip;
    }
    for (;;) {
      if (this.qi >= this.queue.length) {
        if (this.nextBar >= until) return;
        this.loadBar();
        continue;
      }
      const e = this.queue[this.qi];
      if (e.time >= until) return;
      this.qi++;
      if (!this.eng.offline && e.time < now - 0.03) continue; // stale
      this.play(e);
    }
  }

  play(e) {
    const ctx = this.ctx, tr = this.eng.track, s = this.song;
    const t = Math.max(e.time, ctx.currentTime);
    const dur = e.d * this.spb;
    const out = this.ch[e.p] || this.ch.comp;
    if (e.p === 'drums') { playDrum(ctx, out, t, e.x, e.v, tr, dur); return; }
    if (e.p === 'tension') { if (this.eng.intensity >= 0.03) playDrum(ctx, out, t, e.x, e.v, tr, dur); return; }
    if (e.p === 'accent') {
      if (e.x === 'whistle') playAccent(ctx, out, t, 'whistle', e.v, Math.min(2.2, dur), tr);
      else playAccent(ctx, out, t, e.x, e.v, dur, tr, e.seed);
      return;
    }
    const inst = INSTR[s.parts[e.p]] || INSTR[e.p === 'stabs' ? 'brass' : 'piano'];
    if (e.ns) {
      const k = 1 / Math.sqrt(e.ns.length);
      e.ns.forEach((n, i) => {
        const off = e.strum ? (e.strum > 0 ? i : e.ns.length - 1 - i) * 0.012 : 0;
        playTone(ctx, out, t + off, n, dur, e.v * k, inst, tr);
      });
    } else if (e.n != null) playTone(ctx, out, t, e.n, dur, e.v, inst, tr);
  }

  stop(fade) {
    if (this.stopped) return;
    this.stopped = true;
    const ctx = this.ctx, now = ctx.currentTime;
    for (const g of [this.out.gain, this.rev.gain]) {
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      if (fade > 0.02) g.exponentialRampToValueAtTime(0.0001, now + fade);
      else g.linearRampToValueAtTime(0, now + 0.02);
      g.setValueAtTime(0, now + Math.max(0.03, fade) + 0.01);
    }
    const kill = () => {
      try { this.out.disconnect(); this.rev.disconnect(); } catch (e) { /* ignore */ }
      for (const p in this.ch) { try { this.ch[p].disconnect(); } catch (e) { /* ignore */ } }
      for (const sg of this.sends) { try { sg.disconnect(); } catch (e) { /* ignore */ } }
      if (this.delay) { try { this.delay.disconnect(); this.fb.disconnect(); this.dl.disconnect(); this.delayOut.disconnect(); } catch (e) { /* ignore */ } }
    };
    if (!this.eng.offline) setTimeout(kill, (Math.max(0.05, fade) + 3) * 1000);
  }
}

/* ================================================================ engine */

export class Engine {
  constructor(ctx, { offline = false } = {}) {
    this.ctx = ctx; this.offline = offline;
    this.track = new Tracker();
    this.intensity = 0;
    this.player = null;
    this.vol = { master: 0.8, music: 0.6, sfx: 0.8 };
    this.muted = false;
    const c = ctx;
    this.limiter = c.createDynamicsCompressor();
    this.limiter.threshold.value = -3; this.limiter.knee.value = 0; this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.002; this.limiter.release.value = 0.12;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -16; this.comp.knee.value = 8; this.comp.ratio.value = 3;
    this.comp.attack.value = 0.01; this.comp.release.value = 0.25;
    this.trim = c.createGain(); this.trim.gain.value = 0.9;
    this.master = c.createGain();
    this.master.connect(this.comp); this.comp.connect(this.limiter); this.limiter.connect(this.trim); this.trim.connect(c.destination);
    this.musicVol = c.createGain(); this.musicVol.connect(this.master);
    this.musicFilter = c.createBiquadFilter(); this.musicFilter.type = 'lowpass'; this.musicFilter.Q.value = 0.5;
    this.musicFilter.connect(this.musicVol);
    this.musicIn = c.createGain(); this.musicIn.connect(this.musicFilter);
    this.reverbIn = c.createGain();
    this.reverb = c.createConvolver();
    this.reverb.buffer = makeImpulse(c, 2.4, 3.2);
    this.reverbIn.connect(this.reverb); this.reverb.connect(this.musicIn);
    this.sfxVol = c.createGain(); this.sfxVol.connect(this.master);
    this.sfxRev = c.createConvolver(); this.sfxRev.buffer = makeImpulse(c, 1.1, 4);
    this.sfxRevIn = c.createGain(); this.sfxRevIn.gain.value = 0.18;
    this.sfxRevIn.connect(this.sfxRev); this.sfxRev.connect(this.sfxVol);
    this.applyVolumes(true);
    this.setIntensity(0, true);
    this.lastSfx = {};
  }

  applyVolumes(now) {
    const m = this.muted ? 0 : this.vol.master;
    const set = (p, v) => { if (now) p.value = v; else p.setTargetAtTime(v, this.ctx.currentTime, 0.05); };
    set(this.master.gain, m);
    set(this.musicVol.gain, this.vol.music * 0.9);
    set(this.sfxVol.gain, this.vol.sfx);
  }

  setIntensity(x, now) {
    this.intensity = clamp01(x);
    const f = Math.min(this.ctx.sampleRate * 0.45, 6500 * Math.pow(20000 / 6500, this.intensity));
    if (now) this.musicFilter.frequency.value = f;
    else this.musicFilter.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.35);
    if (this.player) this.player.applyIntensity(this.intensity, now);
  }

  playSong(song, fade = 1.2) {
    const now = this.ctx.currentTime;
    if (this.player) this.player.stop(fade);
    this.player = new SongPlayer(this, song, now + 0.06, this.player ? fade : Math.min(fade, 0.4));
    this.pump();
    return this.player;
  }

  stopMusic(fade = 1) {
    if (this.player) { this.player.stop(fade); this.player = null; }
  }

  pump(hidden) {
    if (this.player) this.player.pump(this.ctx.currentTime + (hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD));
  }

  sfx(name, o = {}) {
    // film and UI aliases onto the synthesised set
    const alias = SFX_ALIAS[name];
    if (alias) { o = { ...o, pitch: (o.pitch || 1) * (alias[1] || 1), vol: (o.vol ?? 1) * (alias[2] ?? 1) }; name = alias[0]; }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const last = this.lastSfx[name] || -1;
    if (now - last < 0.03 && (name === 'hover' || name === 'thinking' || name === 'xp')) return false;
    this.lastSfx[name] = now;
    const g = ctx.createGain(); g.gain.value = o.vol != null ? Math.max(0, +o.vol) : 1;
    const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, +o.pan || 0));
    g.connect(p); p.connect(this.sfxVol); p.connect(this.sfxRevIn);
    const t = now + 0.005 + (o.delay || 0);
    const before = this.track.total;
    const ok = playSfx(ctx, g, t, name, o.pitch || 1, this.track);
    // disconnect the per-shot bus once the effect has certainly finished
    const life = name === 'thunder' ? 4 : name === 'boss-roar' || name === 'lose' || name === 'win' ? 3 : 2;
    if (!this.offline) setTimeout(() => { try { g.disconnect(); p.disconnect(); } catch (e) { /* ignore */ } }, (life + (o.delay || 0)) * 1000);
    return ok && this.track.total > before;
  }

  stats() {
    return { voices: this.track.active, totalVoices: this.track.total, intensity: this.intensity, playing: !!this.player, song: this.player ? describe(this.player.song) : null, time: this.ctx.currentTime };
  }
}

function describe(s) {
  return { label: s.label, style: s.style, key: s.key, mode: s.mode, tempo: s.tempo, boss: s.boss, mega: s.mega, parts: s.parts, progression: s.progression };
}

/* ================================================================ song builders */

export function songFor(req) {
  if (req.kind === 'level') return levelSong(req.level, req.style, req.boss);
  if (req.kind === 'style') {
    const st = STYLES[req.style] ? req.style : 'cozy';
    return compose(st, (req.seed | 0) || hash('quick', st), { label: 'style ' + st });
  }
  const sp = trackSpec(req.id) || trackSpec('menu');
  return compose(sp.style, sp.seed, sp.opts);
}
const reqKey = (r) => JSON.stringify(r);

/* ================================================================ singleton */

const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;

class AudioManager {
  constructor() {
    this.eng = null;
    this.ctx = null;
    this.vol = { master: 0.8, music: 0.6, sfx: 0.8 };
    this.muted = false;
    this.intensity = 0;
    this.want = null;     // last requested music (played as soon as unlocked)
    this.wantKey = null;
    this.timer = null;
    this.previewTimer = null;
    this.beforePreview = null;
    this.onVis = () => { if (this.eng) this.eng.pump(document.hidden); };
  }

  unlock() {
    try {
      if (!AC) return false;
      if (!this.ctx) {
        this.ctx = new AC({ latencyHint: 'playback' });
        this.eng = new Engine(this.ctx);
        this.eng.vol = { ...this.vol }; this.eng.muted = this.muted;
        this.eng.applyVolumes(true);
        this.eng.setIntensity(this.intensity, true);
        this.timer = setInterval(() => this.eng.pump(typeof document !== 'undefined' && document.hidden), TICK_MS);
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVis);
        this.ctx.addEventListener && this.ctx.addEventListener('statechange', () => { if (this.ready && this.want && !this.eng.player) this._start(this.want, 0.8); });
      }
      if (this.ctx.state !== 'running') {
        const p = this.ctx.resume();
        if (p && p.then) p.then(() => { if (this.want && !this.eng.player) this._start(this.want, 0.8); }).catch(() => {});
      } else if (this.want && !this.eng.player) this._start(this.want, 0.8);
      return true;
    } catch (e) {
      console.warn('audio: unlock failed', e);
      return false;
    }
  }

  get ready() { return !!(this.ctx && this.ctx.state === 'running'); }

  setVolumes(v = {}) {
    for (const k of ['master', 'music', 'sfx']) if (v[k] != null) this.vol[k] = clamp01(v[k]);
    if (this.eng) { this.eng.vol = { ...this.vol }; this.eng.applyVolumes(false); }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.eng) { this.eng.muted = this.muted; this.eng.applyVolumes(false); }
  }

  _request(req, fade = 1.5) {
    this._cancelPreview();
    const key = reqKey(req);
    if (key === this.wantKey && this.eng && this.eng.player) return;
    this.want = req; this.wantKey = key;
    if (this.ready) this._start(req, fade);
  }

  _start(req, fade) {
    try {
      this.eng.playSong(songFor(req), fade);
    } catch (e) { console.warn('audio: cannot start music', e); }
  }

  playTrack(id) { this._request({ kind: 'track', id: TRACK_IDS.includes(id) ? id : 'menu' }, id === 'victory' || id === 'defeat' ? 0.5 : 1.5); }
  playLevel(level, style, boss) { this._request({ kind: 'level', level: Math.max(1, Math.min(40, level | 0)), style: style || null, boss: !!boss }); }
  playStyle(style, seed = 0) { this._request({ kind: 'style', style, seed: seed | 0 }); }

  stopMusic(fade = 1) {
    this._cancelPreview();
    this.want = null; this.wantKey = null;
    if (this.eng) this.eng.stopMusic(fade);
  }

  /** Preview a scene style for ~9 s (settings screen), then return to what was playing. */
  preview(style) {
    const prev = this.previewTimer ? this.beforePreview : this.want;
    this._cancelPreview();
    this.beforePreview = prev;
    const req = { kind: 'style', style, seed: 99 };
    this.want = req; this.wantKey = reqKey(req);
    if (this.ready) this._start(req, 0.6);
    this.previewTimer = setTimeout(() => {
      this.previewTimer = null;
      const back = this.beforePreview; this.beforePreview = null;
      if (back) { this.want = back; this.wantKey = reqKey(back); if (this.ready) this._start(back, 1.5); }
      else this.stopMusic(1.5);
    }, 9000);
  }

  _cancelPreview() {
    if (this.previewTimer) { clearTimeout(this.previewTimer); this.previewTimer = null; this.beforePreview = null; }
  }

  setIntensity(x) {
    this.intensity = clamp01(x);
    if (this.eng) this.eng.setIntensity(this.intensity);
  }

  sfx(name, opts = {}) {
    if (!this.ready || this.muted) return false;
    try { return this.eng.sfx(name, opts); } catch (e) { console.warn('audio: sfx failed', name, e); return false; }
  }

  /** Debug / test information. */
  stats() { return this.eng ? this.eng.stats() : { voices: 0, totalVoices: 0, playing: false }; }
}

export const audio = new AudioManager();
export default audio;

/* ================================================================ offline render (tests) */

/**
 * Render music or an effect into an OfflineAudioContext and measure it.
 * spec: { kind: 'level'|'style'|'track'|'sfx', level, style, boss, id, name, seed,
 *         seconds = 12, sampleRate = 22050, intensity = 0 }
 * Resolves { peak, rms, minWindowRms, silentWindows, clipped, voicesTotal, voicesActive, song, seconds }.
 */
export async function renderOffline(spec) {
  const OAC = typeof OfflineAudioContext !== 'undefined' ? OfflineAudioContext : window.webkitOfflineAudioContext;
  const seconds = spec.seconds || 12, sr = spec.sampleRate || 22050;
  const ctx = new OAC(2, Math.ceil(seconds * sr), sr);
  const eng = new Engine(ctx, { offline: true });
  eng.vol = { master: 0.8, music: 0.6, sfx: 0.8, ...(spec.volumes || {}) };
  eng.applyVolumes(true);
  eng.setIntensity(spec.intensity || 0, true);
  let song = null;
  if (spec.kind === 'sfx') {
    eng.sfx(spec.name, { pan: spec.pan || 0, pitch: spec.pitch || 1, delay: spec.delay != null ? spec.delay : 0.3 });
  } else {
    song = songFor(spec);
    const pl = eng.playSong(song, 0);
    pl.pump(seconds);
  }
  const buf = await ctx.startRendering();
  let peak = 0, sum = 0, n = 0;
  const win = Math.floor(sr * 0.5);
  let minWin = Infinity, silent = 0;
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  for (let w = 0; w + win <= L.length; w += win) {
    let ws = 0;
    for (let i = w; i < w + win; i++) {
      const a = L[i], b = R[i];
      const m = Math.max(Math.abs(a), Math.abs(b));
      if (m > peak) peak = m;
      ws += a * a + b * b;
    }
    sum += ws; n += win * 2;
    const r = Math.sqrt(ws / (win * 2));
    if (w > sr * 0.5) { if (r < minWin) minWin = r; if (r < 0.002) silent++; }
  }
  // let pending onended callbacks run
  await new Promise((r) => setTimeout(r, 50));
  return {
    peak, rms: Math.sqrt(sum / Math.max(1, n)), minWindowRms: minWin === Infinity ? 0 : minWin, silentWindows: silent,
    clipped: peak >= 1, voicesTotal: eng.track.total, voicesActive: eng.track.active,
    song: song ? describe(song) : null, seconds,
  };
}
