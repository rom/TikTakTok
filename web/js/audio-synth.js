// TikTakTok – procedural instruments, drums and scene accents (Web Audio).
// Every voice is a short-lived node graph that disconnects itself when its
// sources end, so the node count never grows over time. `track` counts voices.

import { midiToFreq, makeRng } from './audio-theory.js';

/* ----------------------------------------------------------- caches */

const noiseCache = new WeakMap();
export function noiseBuffer(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) {
    const len = Math.floor(ctx.sampleRate * 2);
    b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < len; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; }
    noiseCache.set(ctx, b);
  }
  return b;
}

const waveCache = new WeakMap();
function periodic(ctx, kind) {
  let m = waveCache.get(ctx);
  if (!m) { m = {}; waveCache.set(ctx, m); }
  if (m[kind]) return m[kind];
  const N = 40;
  const re = new Float32Array(N), im = new Float32Array(N);
  if (kind.startsWith('pulse')) {
    const duty = kind === 'pulse12' ? 0.125 : 0.25;
    for (let n = 1; n < N; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
  } else if (kind === 'organ') {
    im[1] = 1; im[2] = 0.5; im[3] = 0.35; im[4] = 0.12; im[6] = 0.08; im[8] = 0.05;
  }
  m[kind] = ctx.createPeriodicWave(re, im);
  return m[kind];
}

/* ----------------------------------------------------------- voice */

export class Tracker {
  constructor() { this.active = 0; this.total = 0; }
}

export class Voice {
  constructor(ctx, track) {
    this.ctx = ctx; this.track = track; this.nodes = []; this.srcs = [];
  }
  osc(type, f, t) {
    const o = this.ctx.createOscillator();
    if (type.startsWith('pulse') || type === 'organ') o.setPeriodicWave(periodic(this.ctx, type));
    else o.type = type;
    o.frequency.setValueAtTime(Math.max(1, Math.min(f, 20000)), t);
    o.start(t);
    this.nodes.push(o); this.srcs.push(o);
    return o;
  }
  noise(t, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = noiseBuffer(this.ctx);
    s.loop = true;
    s.playbackRate.value = rate;
    s.start(t, Math.random() * 1.5);
    this.nodes.push(s); this.srcs.push(s);
    return s;
  }
  gain(v = 1) { const g = this.ctx.createGain(); g.gain.value = v; this.nodes.push(g); return g; }
  filt(type, f, q = 0.7) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = Math.max(20, Math.min(f, this.ctx.sampleRate * 0.45));
    b.Q.value = q;
    this.nodes.push(b);
    return b;
  }
  pan(p) { const n = this.ctx.createStereoPanner(); n.pan.value = p; this.nodes.push(n); return n; }
  end(stopAt) {
    if (!this.srcs.length) return;
    const tr = this.track;
    if (tr) { tr.active++; tr.total++; }
    for (const s of this.srcs) { try { s.stop(stopAt); } catch (e) { /* ignore */ } }
    const nodes = this.nodes;
    this.srcs[0].onended = () => {
      for (const n of nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } }
      if (tr) tr.active--;
    };
  }
}

/** Attack / decay-to-sustain / release on an AudioParam. Returns the time the voice may stop. */
export function adsr(p, t, a, peak, d, s, tEnd, r) {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  if (d > 0) p.setTargetAtTime(peak * s, t + a, d / 5);
  const rel = Math.max(tEnd, t + a + 0.005);
  p.setTargetAtTime(0, rel, Math.max(0.005, r / 5));
  return rel + r * 1.2 + 0.02;
}

/* ----------------------------------------------------------- instruments */

export const INSTR = {
  piano: { osc: [['triangle', 1, 0, 1], ['sine', 2, 0, 0.35], ['sine', 3, 3, 0.1]], filter: { kf: 6, q: 0.5, env: 2, ed: 0.5 }, amp: { a: 0.004, d: 1.8, s: 0, r: 0.25 }, gain: 0.5 },
  rhodes: { osc: [['sine', 1, 0, 1], ['sine', 1, 4, 0.5]], fm: { ratio: 1, index: 1.2, decay: 0.6, sus: 0.1 }, filter: { f: 3200, q: 0.4 }, amp: { a: 0.006, d: 2.4, s: 0, r: 0.3 }, gain: 0.36, trem: 4.5 },
  rhodeslead: { osc: [['sine', 1, 0, 1], ['sine', 4.0, 0, 0.06]], fm: { ratio: 1, index: 2, decay: 0.35, sus: 0.25 }, filter: { f: 4200, q: 0.4 }, amp: { a: 0.005, d: 1.8, s: 0.15, r: 0.25 }, gain: 0.36 },
  vibes: { osc: [['sine', 1, 0, 1], ['sine', 4, 0, 0.22], ['sine', 10, 0, 0.03]], amp: { a: 0.002, d: 2.6, s: 0, r: 0.5 }, gain: 0.42, trem: 5.2 },
  musicbox: { osc: [['sine', 1, 0, 1], ['sine', 3, 0, 0.18], ['sine', 5.4, 0, 0.06]], amp: { a: 0.001, d: 1.6, s: 0, r: 1 }, ring: true, gain: 0.3 },
  sax: { osc: [['sawtooth', 1, 0, 1], ['square', 1, 5, 0.25]], filter: { kf: 3, q: 2, env: 1.4, ed: 0.18 }, amp: { a: 0.035, d: 0.3, s: 0.75, r: 0.12 }, vib: { rate: 5, depth: 14, delay: 0.25 }, noise: { gain: 0.1, kf: 2.2, q: 1.2, d: 0.1, sus: 0.03 }, gain: 0.2 },
  mutedtrumpet: { osc: [['sawtooth', 1, 0, 1]], filter: { type: 'bandpass', kf: 2.4, q: 2.4, env: 0.6, ed: 0.1 }, amp: { a: 0.03, d: 0.25, s: 0.7, r: 0.1 }, vib: { rate: 5.5, depth: 10, delay: 0.2 }, gain: 0.5 },
  flute: { osc: [['sine', 1, 0, 1], ['triangle', 2, 0, 0.08]], amp: { a: 0.06, d: 0.2, s: 0.85, r: 0.15 }, vib: { rate: 5, depth: 12, delay: 0.2 }, noise: { gain: 0.14, kf: 2, q: 2, d: 0.12, sus: 0.05 }, gain: 0.42 },
  whistleflute: { osc: [['sine', 1, 0, 1], ['triangle', 2, 0, 0.05]], amp: { a: 0.025, d: 0.15, s: 0.85, r: 0.08 }, vib: { rate: 6, depth: 10, delay: 0.15 }, noise: { gain: 0.1, kf: 2, q: 2, d: 0.05, sus: 0.03 }, gain: 0.3 },
  panflute: { osc: [['sine', 1, 0, 1], ['sine', 2, 0, 0.12]], amp: { a: 0.05, d: 0.3, s: 0.7, r: 0.2 }, vib: { rate: 4.5, depth: 6, delay: 0.25 }, noise: { gain: 0.3, kf: 1.5, q: 3, d: 0.08, sus: 0.12 }, gain: 0.4 },
  reed: { osc: [['square', 1, 0, 1]], filter: { kf: 2.6, q: 0.8 }, amp: { a: 0.04, d: 0.3, s: 0.8, r: 0.12 }, vib: { rate: 4.5, depth: 6, delay: 0.3 }, gain: 0.2 },
  harp: { osc: [['triangle', 1, 0, 1], ['sine', 2, 0, 0.3]], filter: { kf: 5, q: 0.6, env: 2, ed: 0.3 }, amp: { a: 0.002, d: 2.2, s: 0, r: 0.6 }, ring: true, gain: 0.32 },
  strings: { osc: [['sawtooth', 1, -8, 1], ['sawtooth', 1, 8, 1]], filter: { f: 1900, q: 0.6 }, amp: { a: 0.35, d: 0.5, s: 0.9, r: 0.6 }, vib: { rate: 5, depth: 6, delay: 0.4 }, gain: 0.11 },
  warmpad: { osc: [['triangle', 1, -7, 1], ['sawtooth', 1, 7, 0.3]], filter: { f: 1100, q: 0.4 }, amp: { a: 0.6, d: 0.6, s: 0.9, r: 1.0 }, gain: 0.18 },
  darkpad: { osc: [['sawtooth', 1, -9, 1], ['sawtooth', 0.5, 9, 0.6]], filter: { f: 700, q: 1.2 }, amp: { a: 0.5, d: 0.6, s: 0.9, r: 0.8 }, gain: 0.12 },
  choir: { osc: [['sawtooth', 1, -11, 1], ['sawtooth', 1, 11, 1], ['sawtooth', 2, 0, 0.3]], formants: [[730, 6, 1], [1090, 7, 0.55], [2440, 8, 0.25]], amp: { a: 0.6, d: 0.5, s: 0.9, r: 0.9 }, vib: { rate: 4.8, depth: 8, delay: 0.3 }, gain: 0.55 },
  choirlead: { osc: [['sawtooth', 1, -9, 1], ['sawtooth', 1, 9, 1]], formants: [[570, 6, 1], [840, 7, 0.6], [2410, 8, 0.25]], amp: { a: 0.12, d: 0.4, s: 0.9, r: 0.4 }, vib: { rate: 5, depth: 14, delay: 0.25 }, gain: 0.7 },
  accordion: { osc: [['sawtooth', 1, -7, 1], ['sawtooth', 1, 7, 1], ['square', 2, 0, 0.2]], filter: { f: 3000, q: 1.3 }, amp: { a: 0.03, d: 0.15, s: 0.9, r: 0.08 }, vib: { rate: 5.5, depth: 3, delay: 0.05 }, gain: 0.12 },
  accordionsoft: { osc: [['sawtooth', 1, -6, 1], ['sawtooth', 1, 6, 1]], filter: { f: 1800, q: 0.8 }, amp: { a: 0.02, d: 0.15, s: 0.8, r: 0.06 }, gain: 0.09 },
  fiddle: { osc: [['sawtooth', 1, 0, 1]], filter: { kf: 5, q: 0.7 }, formants: [[700, 2, 1], [2600, 3, 0.7], [1400, 2, 0.4]], amp: { a: 0.07, d: 0.2, s: 0.85, r: 0.12 }, vib: { rate: 6, depth: 18, delay: 0.18 }, gain: 0.55 },
  guitar: { osc: [['sawtooth', 1, 0, 1], ['triangle', 1, 4, 0.6]], filter: { kf: 4, q: 1, env: 3, ed: 0.15 }, amp: { a: 0.002, d: 1.3, s: 0, r: 0.15 }, gain: 0.17 },
  uke: { osc: [['triangle', 1, 0, 1], ['sawtooth', 1, 0, 0.4]], filter: { kf: 5, q: 1, env: 2, ed: 0.08 }, amp: { a: 0.002, d: 0.45, s: 0, r: 0.08 }, gain: 0.3 },
  banjo: { osc: [['sawtooth', 1, 0, 1], ['square', 2, 0, 0.3]], filter: { type: 'bandpass', kf: 3, q: 1.2, env: 2, ed: 0.06 }, amp: { a: 0.001, d: 0.35, s: 0, r: 0.06 }, gain: 0.34 },
  pizz: { osc: [['triangle', 1, 0, 1], ['sawtooth', 1, 0, 0.3]], filter: { kf: 3, q: 0.7, env: 2, ed: 0.1 }, amp: { a: 0.003, d: 0.5, s: 0, r: 0.1 }, gain: 0.5 },
  square: { osc: [['square', 1, 0, 1]], amp: { a: 0.004, d: 0.15, s: 0.7, r: 0.05 }, vib: { rate: 6, depth: 22, delay: 0.25 }, gain: 0.13 },
  pulse: { osc: [['pulse25', 1, 0, 1]], amp: { a: 0.004, d: 0.15, s: 0.7, r: 0.05 }, vib: { rate: 6, depth: 18, delay: 0.25 }, gain: 0.16 },
  pulse12: { osc: [['pulse12', 1, 0, 1]], amp: { a: 0.002, d: 0.12, s: 0.4, r: 0.03 }, gain: 0.18 },
  chipbass: { osc: [['triangle', 1, 0, 1]], amp: { a: 0.003, d: 0.1, s: 0.9, r: 0.03 }, gain: 0.6 },
  steeldrum: { osc: [['sine', 1, 0, 1], ['sine', 2, 3, 0.55], ['sine', 3.01, 0, 0.2], ['sine', 4.2, 0, 0.06]], fm: { ratio: 2, index: 0.5, decay: 0.08, sus: 0 }, amp: { a: 0.003, d: 1.1, s: 0, r: 0.2 }, gain: 0.3 },
  marimba: { osc: [['sine', 1, 0, 1], ['sine', 4, 0, 0.12]], amp: { a: 0.002, d: 0.6, s: 0, r: 0.1 }, ring: true, noise: { gain: 0.12, kf: 4, q: 2, d: 0.015 }, gain: 0.5 },
  balafon: { osc: [['sine', 1, 0, 1], ['sine', 2.98, 0, 0.12], ['sine', 4, 0, 0.08]], amp: { a: 0.002, d: 0.45, s: 0, r: 0.1 }, ring: true, noise: { gain: 0.25, kf: 3, q: 4, d: 0.05 }, gain: 0.45 },
  synthbass: { osc: [['sawtooth', 1, 0, 1], ['sine', 1, 0, 0.8]], filter: { kf: 2.5, q: 4, env: 3, ed: 0.12 }, amp: { a: 0.005, d: 0.3, s: 0.6, r: 0.08 }, gain: 0.32 },
  upright: { osc: [['sine', 1, 0, 1], ['triangle', 1, 0, 0.6], ['sine', 2, 0, 0.2]], filter: { kf: 4, q: 0.5, env: 1.5, ed: 0.08 }, amp: { a: 0.008, d: 0.9, s: 0.25, r: 0.1 }, noise: { gain: 0.06, kf: 3, q: 1, d: 0.02 }, gain: 0.6 },
  subbass: { osc: [['sine', 1, 0, 1], ['triangle', 1, 0, 0.3]], amp: { a: 0.01, d: 0.5, s: 0.7, r: 0.15 }, gain: 0.6 },
  tuba: { osc: [['sawtooth', 1, 0, 1], ['sine', 1, 0, 0.8]], filter: { kf: 2.2, q: 0.9, env: 1, ed: 0.08 }, amp: { a: 0.03, d: 0.25, s: 0.7, r: 0.1 }, gain: 0.36 },
  harmonica: { osc: [['square', 1, 0, 1], ['sawtooth', 1, 6, 0.5]], filter: { type: 'bandpass', kf: 2, q: 1.4 }, amp: { a: 0.04, d: 0.2, s: 0.85, r: 0.1 }, vib: { rate: 6.5, depth: 22, delay: 0.15 }, noise: { gain: 0.05, kf: 3, q: 1, d: 0.05, sus: 0.02 }, gain: 0.34 },
  horn: { osc: [['sawtooth', 1, -4, 1], ['sawtooth', 1, 4, 1]], filter: { kf: 2.2, q: 0.8, env: 1.5, ed: 0.2 }, amp: { a: 0.07, d: 0.3, s: 0.85, r: 0.25 }, vib: { rate: 5, depth: 8, delay: 0.4 }, gain: 0.16 },
  brass: { osc: [['sawtooth', 1, -6, 1], ['sawtooth', 1, 6, 1]], filter: { kf: 3, q: 1.2, env: 2.5, ed: 0.12 }, amp: { a: 0.015, d: 0.2, s: 0.6, r: 0.12 }, gain: 0.13 },
  ostinato: { osc: [['sawtooth', 1, 0, 1]], filter: { kf: 3, q: 1, env: 1.5, ed: 0.06 }, amp: { a: 0.005, d: 0.15, s: 0.3, r: 0.05 }, gain: 0.2 },
  organ: { osc: [['organ', 1, 0, 1]], amp: { a: 0.01, d: 0.1, s: 0.9, r: 0.08 }, gain: 0.2 },
  bell: { osc: [['sine', 1, 0, 1], ['sine', 2.0, 0, 0.5], ['sine', 2.76, 0, 0.35], ['sine', 5.4, 0, 0.15], ['sine', 8.9, 0, 0.06]], amp: { a: 0.002, d: 2.5, s: 0, r: 1 }, ring: true, gain: 0.25 },
};

/**
 * Play one note. `spec` is an INSTR entry (or name). Returns nothing; the voice cleans itself up.
 * opts: { glide: ratio, glideTime, bend: semitones over note }
 */
export function playTone(ctx, out, t, midi, dur, vel, spec, track, opts) {
  if (typeof spec === 'string') spec = INSTR[spec] || INSTR.piano;
  const f = midiToFreq(midi + (spec.oct || 0));
  const nyq = ctx.sampleRate * 0.45;
  const v = new Voice(ctx, track);
  const amp = v.gain(0);
  amp.connect(out);
  let head = amp;
  if (spec.trem) { // gentle amplitude tremolo (rhodes / vibes)
    const tg = v.gain(1); tg.connect(amp); head = tg;
    const lfo = v.osc('sine', spec.trem, t); const lg = v.gain(0.18); lfo.connect(lg); lg.connect(tg.gain);
  }
  if (spec.formants) {
    const sum = v.gain(1); sum.connect(head);
    const fin = v.gain(1);
    for (const [ff, q, g] of spec.formants) { const b = v.filt('bandpass', ff, q); const bg = v.gain(g); fin.connect(b); b.connect(bg); bg.connect(sum); }
    head = fin;
  }
  if (spec.filter) {
    const F = spec.filter;
    const base = Math.min(nyq, F.f || f * F.kf);
    const fl = v.filt(F.type || 'lowpass', base, F.q || 0.7);
    if (F.env) {
      fl.frequency.setValueAtTime(Math.min(nyq, base * (1 + F.env)), t);
      fl.frequency.setTargetAtTime(base, t, (F.ed || 0.1) / 3);
    }
    fl.connect(head); head = fl;
  }
  const A = spec.amp;
  const peak = vel * (spec.gain || 0.4);
  const tEnd = spec.ring ? t + A.a + A.d : t + dur;
  const stop = adsr(amp.gain, t, A.a, peak, A.d, A.s, tEnd, A.r);
  let vg = null;
  if (spec.vib && dur > spec.vib.delay) {
    const lfo = v.osc('sine', spec.vib.rate, t);
    vg = v.gain(0);
    lfo.connect(vg);
    vg.gain.setValueAtTime(0, t + spec.vib.delay * 0.5);
    vg.gain.linearRampToValueAtTime(spec.vib.depth, t + spec.vib.delay + 0.15);
  }
  let fmg = null;
  if (spec.fm) {
    const m = v.osc('sine', f * spec.fm.ratio, t);
    fmg = v.gain(0); m.connect(fmg);
    fmg.gain.setValueAtTime(f * spec.fm.index * Math.min(1.2, 0.5 + vel), t);
    fmg.gain.setTargetAtTime(f * (spec.fm.sus || 0), t, spec.fm.decay / 3);
  }
  for (const [type, ratio = 1, det = 0, g = 1] of spec.osc) {
    const fr = f * ratio;
    if (fr > nyq) continue;
    const o = v.osc(type, fr, t);
    if (det) o.detune.value = det;
    if (opts && opts.glide) { o.frequency.setValueAtTime(fr * opts.glide, t); o.frequency.exponentialRampToValueAtTime(fr, t + (opts.glideTime || 0.06)); }
    if (opts && opts.bend) { o.detune.setValueAtTime(det, t + dur * 0.3); o.detune.linearRampToValueAtTime(det + opts.bend * 100, t + dur); }
    if (vg) vg.connect(o.detune);
    if (fmg) fmg.connect(o.frequency);
    if (g !== 1) { const og = v.gain(g); o.connect(og); og.connect(head); } else o.connect(head);
  }
  if (spec.noise) {
    const N = spec.noise;
    const n = v.noise(t);
    const bp = v.filt('bandpass', Math.min(nyq, N.f || f * N.kf), N.q || 1);
    const ng = v.gain(0);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(N.gain * 2, t + 0.008);
    ng.gain.setTargetAtTime(N.gain * 2 * (N.sus || 0), t + 0.008, N.d / 3);
    n.connect(bp); bp.connect(ng); ng.connect(head);
  }
  v.end(stop);
}

/* ----------------------------------------------------------- drums */

function noiseHit(v, out, t, { type = 'highpass', f = 5000, q = 0.7, peak = 0.5, a = 0.001, d = 0.1, f2, sweep, rate = 1 }) {
  const n = v.noise(t, rate);
  const fl = v.filt(type, f, q);
  if (sweep) fl.frequency.exponentialRampToValueAtTime(Math.max(30, sweep), t + a + d);
  const g = v.gain(0);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(0, t + a, d / 4);
  n.connect(fl);
  if (f2) { const f2n = v.filt(f2.type, f2.f, f2.q || 0.7); fl.connect(f2n); f2n.connect(g); } else fl.connect(g);
  g.connect(out);
  return t + a + d * 1.3;
}

function toneHit(v, out, t, { type = 'sine', f0, f1, pt = 0.1, peak = 0.8, a = 0.001, d = 0.3 }) {
  const o = v.osc(type, f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + pt);
  const g = v.gain(0);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(0, t + a, d / 4);
  o.connect(g); g.connect(out);
  return t + a + d * 1.3;
}

const D = {
  kick: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 150, f1: 45, pt: 0.12, peak: x, d: 0.4 }), noiseHit(v, o, t, { f: 2500, peak: x * 0.12, d: 0.015 })),
  chipkick: (v, o, t, x) => toneHit(v, o, t, { type: 'square', f0: 220, f1: 45, pt: 0.07, peak: x * 0.35, d: 0.14 }),
  snare: (v, o, t, x) => Math.max(noiseHit(v, o, t, { type: 'highpass', f: 1300, peak: x * 0.55, d: 0.18, f2: { type: 'peaking', f: 3500, q: 1 } }),
    toneHit(v, o, t, { type: 'triangle', f0: 200, f1: 160, pt: 0.05, peak: x * 0.5, d: 0.1 })),
  chipsnare: (v, o, t, x) => Math.max(noiseHit(v, o, t, { type: 'bandpass', f: 3000, q: 0.6, peak: x * 0.5, d: 0.12 }),
    toneHit(v, o, t, { type: 'square', f0: 240, f1: 120, pt: 0.04, peak: x * 0.15, d: 0.05 })),
  hat: (v, o, t, x) => noiseHit(v, o, t, { f: 7500, peak: x * 0.3, d: 0.045 }),
  chiphat: (v, o, t, x) => noiseHit(v, o, t, { f: 9000, peak: x * 0.25, d: 0.03, rate: 0.5 }),
  hatfoot: (v, o, t, x) => noiseHit(v, o, t, { type: 'bandpass', f: 3000, q: 1.2, peak: x * 0.25, d: 0.05 }),
  ride: (v, o, t, x) => Math.max(noiseHit(v, o, t, { type: 'bandpass', f: 6500, q: 2.5, peak: x * 0.22, d: 0.7 }),
    toneHit(v, o, t, { f0: 3900, peak: x * 0.04, d: 0.9 })),
  crash: (v, o, t, x) => noiseHit(v, o, t, { f: 3500, peak: x * 0.35, a: 0.003, d: 1.6, sweep: 6000 }),
  chipcrash: (v, o, t, x) => noiseHit(v, o, t, { f: 3000, peak: x * 0.25, d: 0.6, rate: 0.5 }),
  brush: (v, o, t, x) => noiseHit(v, o, t, { type: 'bandpass', f: 3800, q: 0.6, peak: x * 0.22, a: 0.025, d: 0.12 }),
  rim: (v, o, t, x) => Math.max(toneHit(v, o, t, { type: 'triangle', f0: 1750, peak: x * 0.3, d: 0.03 }), noiseHit(v, o, t, { type: 'bandpass', f: 2600, q: 3, peak: x * 0.25, d: 0.025 })),
  shaker: (v, o, t, x) => noiseHit(v, o, t, { f: 5500, peak: x * 0.18, a: 0.012, d: 0.05 }),
  tamb: (v, o, t, x) => Math.max(noiseHit(v, o, t, { f: 7000, peak: x * 0.18, a: 0.002, d: 0.14 }), noiseHit(v, o, t, { type: 'bandpass', f: 9500, q: 4, peak: x * 0.2, d: 0.18 })),
  triangle: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 2800, peak: x * 0.06, d: 1.4 }), toneHit(v, o, t, { f0: 4150, peak: x * 0.03, d: 1.0 })),
  bell: (v, o, t, x) => { playTone(v.ctx, o, t, 81, 1, x * 0.6, INSTR.bell, null); return t + 0.01; },
  tomhi: (v, o, t, x) => toneHit(v, o, t, { f0: 240, f1: 170, pt: 0.15, peak: x * 0.6, d: 0.25 }),
  tommid: (v, o, t, x) => toneHit(v, o, t, { f0: 170, f1: 120, pt: 0.15, peak: x * 0.6, d: 0.3 }),
  tomlo: (v, o, t, x) => toneHit(v, o, t, { f0: 120, f1: 80, pt: 0.18, peak: x * 0.65, d: 0.35 }),
  bongohi: (v, o, t, x) => toneHit(v, o, t, { f0: 460, f1: 400, pt: 0.03, peak: x * 0.45, d: 0.12 }),
  bongolo: (v, o, t, x) => toneHit(v, o, t, { f0: 320, f1: 280, pt: 0.04, peak: x * 0.45, d: 0.16 }),
  loghi: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 660, f1: 600, pt: 0.03, peak: x * 0.38, d: 0.22 }), toneHit(v, o, t, { f0: 1530, peak: x * 0.08, d: 0.06 })),
  logmid: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 440, f1: 400, pt: 0.03, peak: x * 0.42, d: 0.26 }), toneHit(v, o, t, { f0: 1010, peak: x * 0.08, d: 0.06 })),
  loglo: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 230, f1: 190, pt: 0.05, peak: x * 0.6, d: 0.35 }), noiseHit(v, o, t, { type: 'bandpass', f: 1200, q: 2, peak: x * 0.15, d: 0.02 })),
  djembe: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 200, f1: 130, pt: 0.06, peak: x * 0.45, d: 0.2 }), noiseHit(v, o, t, { type: 'bandpass', f: 1500, q: 1.5, peak: x * 0.35, d: 0.05 })),
  bodhran: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 120, f1: 75, pt: 0.08, peak: x * 0.6, d: 0.22 }), noiseHit(v, o, t, { type: 'lowpass', f: 700, peak: x * 0.2, d: 0.05 })),
  bodhranlo: (v, o, t, x) => toneHit(v, o, t, { f0: 85, f1: 55, pt: 0.1, peak: x * 0.75, d: 0.35 }),
  taiko: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 95, f1: 52, pt: 0.12, peak: x * 0.8, d: 0.7 }), noiseHit(v, o, t, { type: 'lowpass', f: 500, peak: x * 0.35, d: 0.15 })),
  taikolo: (v, o, t, x) => toneHit(v, o, t, { f0: 62, f1: 38, pt: 0.18, peak: x * 0.8, d: 1.0 }),
  timpani: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 100, f1: 96, pt: 0.3, peak: x * 0.6, d: 1.3 }), toneHit(v, o, t, { f0: 151, peak: x * 0.2, d: 0.8 }), noiseHit(v, o, t, { type: 'lowpass', f: 400, peak: x * 0.2, d: 0.08 })),
  chug: (v, o, t, x) => Math.max(noiseHit(v, o, t, { type: 'bandpass', f: 1400, q: 0.9, peak: x * 0.32, a: 0.008, d: 0.08 }), noiseHit(v, o, t, { f: 4500, peak: x * 0.1, d: 0.04 })),
  swell: (v, o, t, x, dur = 2) => {
    const n = v.noise(t); const fl = v.filt('highpass', 2500, 0.7); const g = v.gain(0);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(x * 0.3, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.03);
    n.connect(fl); fl.connect(g); g.connect(o); return t + dur + 0.05;
  },
};
export const DRUMS = D;

export function playDrum(ctx, out, t, name, vel, track, dur) {
  const fn = D[name];
  if (!fn) return;
  const v = new Voice(ctx, track);
  const stop = fn(v, out, t, Math.min(1.2, vel), dur);
  v.end(stop);
}

/* ----------------------------------------------------------- accents */

export function playAccent(ctx, out, t, name, vel, dur, track, seed = 1) {
  const v = new Voice(ctx, track);
  let stop = t + 0.1;
  if (name === 'whistle') {
    // steam train whistle: three-pipe chord, glide up, breathy, vibrato
    const base = 620, ratios = [1, 1.26, 1.5];
    const g = v.gain(0), bp = v.filt('bandpass', 1400, 0.6);
    bp.connect(g); g.connect(out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.16, t + 0.1);
    g.gain.setValueAtTime(vel * 0.16, t + dur * 0.75); g.gain.linearRampToValueAtTime(0, t + dur);
    const lfo = v.osc('sine', 6, t); const lg = v.gain(12); lfo.connect(lg);
    for (const r of ratios) {
      const o = v.osc('triangle', base * r * 0.9, t);
      o.frequency.exponentialRampToValueAtTime(base * r, t + 0.12);
      o.frequency.setValueAtTime(base * r, t + dur * 0.8); o.frequency.exponentialRampToValueAtTime(base * r * 0.94, t + dur);
      lg.connect(o.detune); o.connect(bp);
    }
    const n = v.noise(t); const nb = v.filt('bandpass', 2400, 2); const ng = v.gain(0.35); n.connect(nb); nb.connect(ng); ng.connect(bp);
    stop = t + dur + 0.05;
  } else if (name === 'bird' || name === 'jbird') {
    const r = makeRng(seed);
    const g = v.gain(vel * (name === 'bird' ? 0.08 : 0.1)); g.connect(out);
    const o = v.osc('sine', 3000, t);
    const env = v.gain(0); o.connect(env); env.connect(g);
    const chirps = r.int(2, 5);
    let tt = t;
    const lo = name === 'bird' ? 2600 : 900, hi = name === 'bird' ? 5200 : 2000;
    for (let i = 0; i < chirps; i++) {
      const len = name === 'bird' ? r.range(0.04, 0.09) : r.range(0.1, 0.2);
      const f0 = r.range(lo, hi), f1 = r.range(lo, hi);
      o.frequency.setValueAtTime(f0, tt); o.frequency.exponentialRampToValueAtTime(f1, tt + len);
      env.gain.setValueAtTime(0, tt); env.gain.linearRampToValueAtTime(1, tt + 0.01); env.gain.linearRampToValueAtTime(0, tt + len);
      tt += len + r.range(0.02, 0.08);
    }
    stop = tt + 0.05;
  }
  v.end(stop);
}
