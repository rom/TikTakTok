// TikTakTok – procedural sound effects. Each effect is a function
// (k, t) where k is a small kit bound to the context, output, pitch and track.

import { playTone, playDrum, playAccent, Voice, INSTR } from './audio-synth.js';
import { makeRng } from './audio-theory.js';

const CHIME = { osc: [['sine', 1, 0, 1], ['sine', 2.01, 0, 0.3], ['sine', 4.2, 0, 0.08]], amp: { a: 0.002, d: 0.9, s: 0, r: 0.3 }, ring: true, gain: 0.3 };
const BLIP = { osc: [['triangle', 1, 0, 1], ['sine', 2, 0, 0.25]], amp: { a: 0.002, d: 0.12, s: 0, r: 0.04 }, gain: 0.35 };
const COIN = { osc: [['square', 1, 0, 1]], filter: { f: 6000, q: 0.5 }, amp: { a: 0.001, d: 0.25, s: 0.3, r: 0.06 }, gain: 0.09 };
const FANFARE = { osc: [['sawtooth', 1, -6, 1], ['sawtooth', 1, 6, 1], ['square', 0.5, 0, 0.2]], filter: { kf: 3.5, q: 1.1, env: 2, ed: 0.15 }, amp: { a: 0.02, d: 0.25, s: 0.75, r: 0.15 }, vib: { rate: 5.5, depth: 10, delay: 0.25 }, gain: 0.13 };
const TROMBONE = { osc: [['sawtooth', 1, 0, 1], ['sawtooth', 1, 7, 0.6]], filter: { kf: 2, q: 3, env: 1.2, ed: 0.25 }, amp: { a: 0.06, d: 0.2, s: 0.85, r: 0.18 }, vib: { rate: 5, depth: 25, delay: 0.3 }, gain: 0.2 };

function kit(ctx, out, track, pitch) {
  const ps = 12 * Math.log2(pitch || 1);
  const k = {
    ctx, out, track,
    note(m, t, d, v, spec, opts) { playTone(ctx, out, t, m + ps, d, v, spec, track, opts); },
    drum(name, t, v, d) { playDrum(ctx, out, t, name, v, track, d); },
    voice() { return new Voice(ctx, track); },
    // noise stroke through a moving band-pass (chalk, swishes, sweeps)
    sweep(t, { f0, f1, f2, dur, peak, q = 1.5, a = 0.01, type = 'bandpass', rate = 1 }) {
      const v = new Voice(ctx, track);
      const n = v.noise(t, rate * (pitch || 1));
      const fl = v.filt(type, f0 * (pitch || 1), q);
      if (f2) { fl.frequency.exponentialRampToValueAtTime(f1 * (pitch || 1), t + dur * 0.5); fl.frequency.exponentialRampToValueAtTime(f2 * (pitch || 1), t + dur); }
      else fl.frequency.exponentialRampToValueAtTime(f1 * (pitch || 1), t + dur);
      const g = v.gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
      g.gain.setValueAtTime(peak, t + Math.max(a, dur * 0.6)); g.gain.linearRampToValueAtTime(0, t + dur);
      n.connect(fl); fl.connect(g); g.connect(out);
      v.end(t + dur + 0.02);
    },
    // pitched blip with glide (pops, beeps, bubbles)
    blip(t, { f0, f1, dur, peak, type = 'sine', a = 0.002 }) {
      const v = new Voice(ctx, track);
      const o = v.osc(type, f0 * (pitch || 1), t);
      if (f1) o.frequency.exponentialRampToValueAtTime(f1 * (pitch || 1), t + dur);
      const g = v.gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, dur / 4);
      o.connect(g); g.connect(out);
      v.end(t + a + dur * 1.3);
    },
  };
  return k;
}

// chalk/marker scratch: a grainy band-limited noise stroke with a little stutter
function stroke(k, t, dur, f0, f1, peak) {
  k.sweep(t, { f0, f1, dur, peak, q: 2.2, a: 0.008, rate: 0.7 });
  k.sweep(t, { f0: 6000, f1: 4000, dur: dur * 0.8, peak: peak * 0.35, type: 'highpass', q: 0.7 });
}

export const SFX = {
  'place-x'(k, t) {
    stroke(k, t, 0.085, 2400, 3600, 0.38);
    stroke(k, t + 0.11, 0.085, 2600, 3900, 0.38);
    k.blip(t + 0.2, { f0: 520, f1: 980, dur: 0.07, peak: 0.35 });
    k.blip(t + 0.2, { f0: 1600, f1: 2400, dur: 0.03, peak: 0.08, type: 'triangle' });
  },
  'place-o'(k, t) {
    k.sweep(t, { f0: 1500, f1: 3400, f2: 1900, dur: 0.2, peak: 0.36, q: 2.4, a: 0.02, rate: 0.7 });
    k.sweep(t, { f0: 6500, f1: 4500, dur: 0.18, peak: 0.1, type: 'highpass', q: 0.7 });
    k.blip(t + 0.2, { f0: 420, f1: 760, dur: 0.09, peak: 0.36 });
  },
  hover(k, t) { k.blip(t, { f0: 2200, f1: 2000, dur: 0.035, peak: 0.16 }); k.blip(t, { f0: 4400, dur: 0.015, peak: 0.04, type: 'triangle' }); },
  click(k, t) {
    k.blip(t, { f0: 1300, f1: 700, dur: 0.05, peak: 0.45, type: 'triangle' });
    k.sweep(t, { f0: 5000, f1: 4000, dur: 0.02, peak: 0.12, type: 'highpass' });
  },
  select(k, t) { k.note(79, t, 0.08, 0.8, BLIP); k.note(86, t + 0.06, 0.12, 0.9, BLIP); },
  back(k, t) { k.note(81, t, 0.08, 0.8, BLIP); k.note(74, t + 0.06, 0.12, 0.8, BLIP); },
  error(k, t) {
    const spec = { osc: [['square', 1, 0, 1], ['square', 1, 35, 1]], filter: { f: 900, q: 1 }, amp: { a: 0.005, d: 0.1, s: 0.8, r: 0.04 }, gain: 0.12 };
    k.note(46, t, 0.11, 1, spec); k.note(45, t + 0.15, 0.18, 1, spec);
  },
  win(k, t) {
    const seq = [[60, 0], [64, 0.1], [67, 0.2], [72, 0.3]];
    for (const [m, dt] of seq) k.note(m + 12, t + dt, 0.12, 0.9, FANFARE);
    for (const m of [72, 76, 79, 84]) k.note(m, t + 0.45, 0.9, 0.75, FANFARE);
    k.drum('crash', t + 0.45, 0.8); k.drum('timpani', t + 0.45, 0.9); k.drum('snare', t + 0.38, 0.5);
    for (let i = 0; i < 6; i++) k.note(96 + [0, 4, 7, 12, 7, 16][i], t + 0.5 + i * 0.07, 0.3, 0.5, CHIME);
  },
  lose(k, t) { // sad trombone: wah wah wah waaaah
    const seq = [[55, 0, 0.32], [54, 0.36, 0.32], [53, 0.72, 0.32], [52, 1.08, 1.1]];
    for (const [m, dt, d] of seq) k.note(m, t + dt, d, 0.95, TROMBONE, dt > 1 ? { bend: -0.6 } : null);
  },
  draw(k, t) {
    k.note(69, t, 0.5, 0.7, INSTR.vibes); k.note(74, t, 0.5, 0.5, INSTR.vibes);
    k.note(67, t + 0.28, 0.7, 0.7, INSTR.vibes); k.note(72, t + 0.28, 0.7, 0.5, INSTR.vibes);
  },
  line(k, t) {
    k.sweep(t, { f0: 600, f1: 9000, dur: 0.6, peak: 0.16, q: 3, a: 0.05 });
    const run = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
    run.forEach((m, i) => k.note(m, t + i * 0.035, 0.25, 0.35 + i * 0.03, CHIME));
  },
  levelup(k, t) {
    const arp = [60, 64, 67, 72, 76, 79, 84, 88];
    arp.forEach((m, i) => k.note(m, t + i * 0.065, 0.12, 0.7, INSTR.pulse));
    for (const m of [84, 88, 91, 96]) k.note(m, t + 0.55, 1.2, 0.6, CHIME);
    k.sweep(t + 0.5, { f0: 3000, f1: 9000, dur: 0.5, peak: 0.08, q: 2 });
  },
  xp(k, t) { k.note(83, t, 0.06, 1, COIN); k.note(88, t + 0.06, 0.28, 1, COIN); },
  stamina(k, t) {
    k.blip(t, { f0: 280, f1: 840, dur: 0.35, peak: 0.25, type: 'triangle', a: 0.02 });
    k.note(79, t + 0.2, 0.5, 0.6, CHIME); k.note(86, t + 0.3, 0.6, 0.5, CHIME);
  },
  strength(k, t) {
    k.drum('kick', t, 1); k.drum('taiko', t, 0.6);
    for (const m of [43, 50, 55]) k.note(m, t + 0.01, 0.35, 1, INSTR.brass);
    k.blip(t + 0.05, { f0: 160, f1: 420, dur: 0.3, peak: 0.2, type: 'sawtooth' });
  },
  'heart-lost'(k, t) {
    k.blip(t, { f0: 880, f1: 330, dur: 0.45, peak: 0.25, type: 'triangle', a: 0.01 });
    k.drum('tomlo', t + 0.02, 0.7);
    k.note(64, t + 0.25, 0.4, 0.4, INSTR.vibes);
  },
  hit(k, t) {
    k.drum('kick', t, 1.1); k.drum('snare', t, 0.9);
    k.blip(t, { f0: 180, f1: 60, dur: 0.18, peak: 0.3, type: 'square' });
    k.sweep(t, { f0: 3000, f1: 800, dur: 0.15, peak: 0.25, type: 'bandpass', q: 0.8, a: 0.002 });
  },
  'boss-roar'(k, t) {
    const v = k.voice(); const ctx = k.ctx;
    const dur = 1.6;
    const lp = v.filt('lowpass', 200, 4);
    lp.frequency.setValueAtTime(200, t); lp.frequency.exponentialRampToValueAtTime(1100, t + 0.45); lp.frequency.exponentialRampToValueAtTime(260, t + dur);
    const g = v.gain(0); lp.connect(g); g.connect(k.out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.42, t + 0.15); g.gain.setValueAtTime(0.42, t + dur * 0.55); g.gain.linearRampToValueAtTime(0, t + dur);
    const growl = v.gain(0.5); growl.connect(lp);
    const am = v.osc('sine', 28, t); const amg = v.gain(0.5); am.connect(amg); amg.connect(growl.gain);
    for (const [f, d] of [[55, 0], [56.5, 12], [82, -8]]) {
      const o = v.osc('sawtooth', f, t); o.detune.value = d;
      o.frequency.setValueAtTime(f * 0.8, t); o.frequency.exponentialRampToValueAtTime(f * 1.15, t + 0.5); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + dur);
      o.connect(growl);
    }
    const n = v.noise(t, 0.5); const nl = v.filt('lowpass', 500, 1); const ng = v.gain(0.4); n.connect(nl); nl.connect(ng); ng.connect(growl);
    v.end(t + dur + 0.05);
    void ctx;
  },
  'boss-attack'(k, t) {
    k.sweep(t, { f0: 300, f1: 4000, dur: 0.3, peak: 0.3, q: 1, a: 0.2 });
    k.drum('taiko', t + 0.3, 1); k.drum('crash', t + 0.3, 0.6);
    k.blip(t + 0.3, { f0: 120, f1: 40, dur: 0.6, peak: 0.4, type: 'sawtooth' });
    k.note(84, t + 0.3, 0.6, 0.4, INSTR.bell);
  },
  whoosh(k, t) { k.sweep(t, { f0: 350, f1: 2800, f2: 500, dur: 0.38, peak: 0.32, q: 1.2, a: 0.12 }); },
  countdown(k, t) { k.note(81, t, 0.12, 0.9, { osc: [['sine', 1, 0, 1], ['square', 1, 0, 0.08]], amp: { a: 0.003, d: 0.1, s: 0.8, r: 0.05 }, gain: 0.3 }); },
  go(k, t) {
    const s = { osc: [['sine', 1, 0, 1], ['square', 1, 0, 0.1]], amp: { a: 0.003, d: 0.2, s: 0.7, r: 0.2 }, gain: 0.25 };
    k.note(88, t, 0.35, 1, s); k.note(81, t, 0.35, 0.8, s); k.note(76, t, 0.35, 0.7, s);
    k.sweep(t, { f0: 2000, f1: 8000, dur: 0.4, peak: 0.08, q: 2 });
  },
  unlock(k, t) {
    [72, 76, 79, 83, 86, 91].forEach((m, i) => k.note(m, t + i * 0.06, 0.6, 0.6, CHIME));
    k.sweep(t + 0.1, { f0: 4000, f1: 10000, dur: 0.6, peak: 0.07, q: 3 });
    k.drum('triangle', t + 0.36, 0.6);
  },
  toggle(k, t) { k.blip(t, { f0: 1000, dur: 0.03, peak: 0.35, type: 'triangle' }); k.blip(t + 0.035, { f0: 1500, dur: 0.035, peak: 0.35, type: 'triangle' }); },
  thinking(k, t) {
    k.blip(t, { f0: 1250, f1: 1150, dur: 0.03, peak: 0.16, type: 'sine' });
    k.sweep(t, { f0: 2200, f1: 2000, dur: 0.025, peak: 0.1, q: 4 });
  },
  confetti(k, t) {
    const r = makeRng(Math.floor(t * 1000) + 7);
    for (let i = 0; i < 14; i++) {
      const dt = r.range(0, 0.7);
      k.blip(t + dt, { f0: r.range(1500, 4200), f1: r.range(2500, 6000), dur: r.range(0.02, 0.06), peak: r.range(0.04, 0.1) });
    }
    k.sweep(t, { f0: 4000, f1: 7000, dur: 0.8, peak: 0.05, type: 'highpass', a: 0.05 });
    k.drum('tamb', t, 0.6);
  },
  thunder(k, t) {
    k.sweep(t, { f0: 3000, f1: 800, dur: 0.25, peak: 0.45, type: 'lowpass', q: 0.8, a: 0.003 });
    const v = k.voice();
    const n = v.noise(t + 0.05, 0.35); const lp = v.filt('lowpass', 260, 0.9);
    lp.frequency.setValueAtTime(400, t + 0.05); lp.frequency.exponentialRampToValueAtTime(90, t + 3);
    const g = v.gain(0); g.gain.setValueAtTime(0, t + 0.05); g.gain.linearRampToValueAtTime(0.9, t + 0.25); g.gain.setTargetAtTime(0, t + 0.6, 0.6);
    const rum = v.osc('sine', 3.3, t); const rg = v.gain(0.35); rum.connect(rg);
    const mg = v.gain(0.65); rg.connect(mg.gain);
    n.connect(lp); lp.connect(mg); mg.connect(g); g.connect(k.out);
    v.end(t + 3.4);
  },
  bell(k, t) { k.note(76, t, 1, 0.9, INSTR.bell); k.note(88, t, 1, 0.25, INSTR.bell); },
  'train-whistle'(k, t) { playAccent(k.ctx, k.out, t, 'whistle', 1.2, 1.4, k.track); },
  page(k, t) {
    k.sweep(t, { f0: 1800, f1: 5200, dur: 0.18, peak: 0.22, q: 0.8, a: 0.03 });
    k.sweep(t + 0.12, { f0: 4500, f1: 2500, dur: 0.12, peak: 0.12, q: 0.8 });
  },
};
export const SFX_NAMES = Object.keys(SFX);

export function playSfx(ctx, out, t, name, pitch, track) {
  const fn = SFX[name];
  if (!fn) return false;
  fn(kit(ctx, out, track, pitch), t);
  return true;
}
