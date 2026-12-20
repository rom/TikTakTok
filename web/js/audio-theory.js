// TikTakTok – pure music theory + seeded generative composer.
// No Web Audio and no DOM in this file, so it can be unit tested with `node --test`.
//
// compose(style, seed, opts) returns a "song": static facts (key, mode, tempo,
// instruments, mix) plus song.bar(i) which deterministically returns the
// note/drum events for bar i (infinite, with A/A/B/A form, variations on
// every repeat and drum fills every 8 bars).
//
// Event format (times and durations in beats, relative to the bar start):
//   { p: part, t, d, v, n?: midi, ns?: midi[], x?: drumName }
// Parts: lead lead2 comp pad bass drums tension accent stabs ost

/* ------------------------------------------------------------------ rng */

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(...parts) {
  let h = 2166136261 >>> 0;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}

export function makeRng(seed) {
  const f = mulberry32(seed >>> 0);
  const r = () => f();
  r.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  r.range = (a, b) => a + f() * (b - a);
  r.chance = (p) => f() < p;
  r.pick = (arr) => arr[Math.floor(f() * arr.length)];
  r.wpick = (pairs) => { // [[value, weight], ...]
    let tot = 0; for (const p of pairs) tot += p[1];
    let x = f() * tot;
    for (const p of pairs) { x -= p[1]; if (x <= 0) return p[0]; }
    return pairs[pairs.length - 1][0];
  };
  return r;
}

/* --------------------------------------------------------------- theory */

export const MODES = {
  ionian:     [0, 2, 4, 5, 7, 9, 11],
  dorian:     [0, 2, 3, 5, 7, 9, 10],
  phrygian:   [0, 1, 3, 5, 7, 8, 10],
  lydian:     [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  aeolian:    [0, 2, 3, 5, 7, 8, 10],
  harmonic:   [0, 2, 3, 5, 7, 8, 11],
};
const MINORISH = new Set(['aeolian', 'dorian', 'phrygian', 'harmonic']);
export const isMinor = (mode) => MINORISH.has(mode);
const mod = (a, n) => ((a % n) + n) % n;
export const mod7 = (d) => mod(d, 7);
export const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Scale degree (0 = tonic, may be negative or > 6) -> midi note. */
export function degToMidi(tonic, mode, deg) {
  const sc = MODES[mode];
  const o = Math.floor(deg / 7);
  return tonic + o * 12 + sc[deg - o * 7];
}

/** Diatonic chord on a degree, built by stacking thirds. size 3 = triad, 4 = seventh, 5 = ninth. */
export function buildChord(tonic, mode, deg, size = 3, harmonicV = false) {
  const m = harmonicV && mod7(deg) === 4 && MINORISH.has(mode) ? 'harmonic' : mode;
  const tones = [];
  for (let i = 0; i < size; i++) tones.push(degToMidi(tonic, m, deg + 2 * i));
  return tones;
}

/** 'maj' | 'min' | 'dim' | 'aug' (+ 'M7' | '7' | 'o7' if 4 notes) – used by tests and debug display. */
export function chordQuality(tones) {
  const a = tones[1] - tones[0], b = tones[2] - tones[0];
  let q = a === 4 && b === 7 ? 'maj' : a === 3 && b === 7 ? 'min' : a === 3 && b === 6 ? 'dim' : a === 4 && b === 8 ? 'aug' : '?';
  if (tones.length > 3) {
    const s = tones[3] - tones[0];
    q += s === 11 ? 'M7' : s === 10 ? '7' : s === 9 ? 'o7' : '';
  }
  return q;
}

/**
 * Choose an inversion/octave of the pitch classes inside [lo, hi] that moves
 * as little as possible from the previous voicing (smooth voice leading).
 */
export function voiceChord(pcs, prev, lo, hi) {
  const n = pcs.length;
  let best = null, bestCost = Infinity;
  for (let rot = 0; rot < n; rot++) {
    const order = pcs.slice(rot).concat(pcs.slice(0, rot));
    let start = lo + mod(order[0] - lo, 12);
    for (let oct = 0; oct < 2; oct++, start += 12) {
      const v = [start];
      for (let i = 1; i < n; i++) {
        let x = v[i - 1] + mod(order[i] - v[i - 1], 12);
        if (x === v[i - 1]) x += 12;
        v.push(x);
      }
      if (v[n - 1] > hi) continue;
      let cost;
      if (prev && prev.length === n) {
        cost = 0; for (let i = 0; i < n; i++) cost += Math.abs(v[i] - prev[i]);
      } else if (prev && prev.length) {
        const pm = prev.reduce((s, x) => s + x, 0) / prev.length;
        cost = Math.abs(v.reduce((s, x) => s + x, 0) / n - pm) * n;
      } else {
        cost = Math.abs(v.reduce((s, x) => s + x, 0) / n - (lo + hi) / 2);
      }
      cost += (v[n - 1] - v[0]) * 0.05; // prefer close voicings slightly
      if (cost < bestCost) { bestCost = cost; best = v; }
    }
  }
  if (!best) { // range too small: stack from lo
    best = [lo + mod(pcs[0] - lo, 12)];
    for (let i = 1; i < n; i++) best.push(best[i - 1] + mod(pcs[i] - best[i - 1], 12) || 12);
  }
  return best;
}

export function swingTime(t, swing) {
  if (!swing) return t;
  const b = Math.floor(t), f = t - b, s = 0.5 + swing;
  return b + (f < 0.5 ? (f * s) / 0.5 : s + ((f - 0.5) * (1 - s)) / 0.5);
}

/* --------------------------------------------------------------- styles */

// Drum strings: one char per step, step = beats / length. '.' rest, 1-9 velocity, x = 9, o = 5.
const GENERIC_TENSION = { shaker: '4343434343434343', tommid: '..........5..5.6', kick: '..........6.....' };
const STEP_CONTOUR = [[0, 1.2], [1, 3], [-1, 3], [2, 2], [-2, 2], [3, 0.8], [-3, 0.8], [4, 0.35], [-4, 0.3]];

export const STYLES = {
  jazz: {
    modes: [['ionian', 3], ['dorian', 2], ['mixolydian', 1]], tempo: [112, 150], beats: 4, grid: 2, swing: [0.13, 0.17],
    chord: 4, harmRate: 1, harmonicV: true,
    progA: [[1, 4, 0, 5], [0, 5, 1, 4], [2, 5, 1, 4], [0, 3, 1, 4], [1, 4, 0, 0]],
    progB: [[3, 3, 2, 5], [3, 6, 2, 5], [5, 1, 4, 0], [3, 4, 2, 5]],
    lead: ['sax', 'vibes', 'mutedtrumpet'], lead2: ['vibes', 'piano', 'sax'], comp: ['piano', 'rhodes'], pad: [null],
    compPat: ['charleston', 'jazzcomp'], bass: ['upright'], bassPat: 'walking', leadDeg: [2, 12], leadTop: 84,
    rhythm: [[1, 4], [2, 3], [3, 2], [4, 1.2], [6, 0.5]], rest: 0.14,
    drums: [
      { ride: '6.646.64', hatfoot: '..5...5.', kick: '3.......' },
      { brush: '4.344.34', hatfoot: '..5...5.', kick: '2...2...', rim: '.......3' },
    ],
    drumsB: { ride: '6.646.64', hatfoot: '..5...5.', kick: '3...3...', snare: '.....2.3' },
    fill: { snare: '....4.56', tommid: '......5.', tomlo: '.......6' }, crash: 'ride',
    tension: { ride: '3333333333333333', tomlo: '............5.6.', kick: '..5.......5.....' },
    mix: { lead: 0.42, lead2: 0.36, comp: 0.3, bass: 0.55, drums: 0.5 }, rev: 0.3,
  },
  pastoral: {
    modes: [['ionian', 4], ['lydian', 2], ['mixolydian', 1]], tempo: [84, 104], beats: 4, grid: 2, swing: [0, 0],
    chord: 3, harmRate: 2,
    progA: [[0, 3, 4, 0], [0, 5, 3, 4], [0, 4, 5, 3], [0, 2, 3, 4], [0, 3, 0, 4]],
    progB: [[3, 0, 3, 4], [5, 3, 0, 4], [3, 4, 2, 5], [1, 4, 3, 4]],
    lead: ['flute', 'reed'], lead2: ['reed', 'flute', 'harp'], comp: ['harp'], pad: ['strings', 'warmpad'],
    compPat: ['harp', 'brokenchord'], bass: ['pizz'], bassPat: 'rootfifth', leadDeg: [5, 15],
    rhythm: [[1, 3], [2, 4], [3, 1.5], [4, 2], [6, 0.8], [8, 0.4]], rest: 0.1,
    drums: [{ shaker: '3.2.3.2.3.2.3.2.', kick: '3.......3.......' }, { shaker: '..3...3...3...3.', kick: '3...............' }],
    fill: { shaker: '........3333444.', triangle: '...............5' }, crash: 'triangle', accent: 'bird',
    tension: { shaker: '4343434343434343', tomlo: '............4.5.', kick: '..........4.....' },
    mix: { lead: 0.42, lead2: 0.35, comp: 0.36, pad: 0.2, bass: 0.42, drums: 0.4 }, rev: 0.42,
  },
  chanson: {
    modes: [['aeolian', 2], ['harmonic', 2], ['ionian', 2], ['dorian', 1]], tempo: [132, 168], beats: 3, grid: 2, swing: [0.04, 0.08],
    chord: 3, harmRate: 1, harmonicV: true,
    progA: [[0, 3, 4, 0], [0, 0, 4, 4], [0, 5, 3, 4], [0, 3, 6, 2], [0, 4, 4, 0]],
    progB: [[3, 3, 0, 0], [5, 3, 4, 4], [2, 5, 1, 4], [3, 6, 2, 4]],
    lead: ['accordion'], lead2: ['fiddle', 'accordion', 'guitar'], comp: ['accordionsoft', 'guitar'], pad: [null],
    compPat: ['waltz'], bass: ['upright'], bassPat: 'oompah', leadDeg: [4, 14],
    rhythm: [[1, 4], [2, 3], [3, 1.5], [4, 0.6], [6, 0.6]], rest: 0.08,
    drums: [{ brush: '6...3...3...', kick: '4...........' }, { rim: '....3...3...', kick: '4...........', shaker: '..2...2...2.' }],
    fill: { brush: '......4.5.6.', tommid: '..........5.' }, crash: null,
    tension: { shaker: '434343434343', rim: '........5.5.', kick: '......5.....' },
    mix: { lead: 0.4, lead2: 0.32, comp: 0.3, bass: 0.5, drums: 0.38 }, rev: 0.28,
  },
  chiptune: {
    modes: [['ionian', 3], ['aeolian', 2], ['dorian', 1], ['mixolydian', 1]], tempo: [136, 168], beats: 4, grid: 2, swing: [0, 0],
    chord: 3, harmRate: 1, pent: true,
    progA: [[0, 4, 5, 3], [5, 3, 0, 4], [0, 5, 3, 4], [0, 3, 4, 4], [0, 0, 3, 4]],
    progB: [[3, 4, 2, 5], [5, 4, 3, 4], [3, 0, 3, 4], [1, 4, 0, 5]],
    lead: ['square', 'pulse'], lead2: ['pulse', 'square'], comp: ['pulse12'], pad: [null],
    compPat: ['arp16'], bass: ['chipbass'], bassPat: 'chip', leadDeg: [5, 16], leadTop: 93,
    rhythm: [[1, 4], [2, 3], [3, 1.5], [4, 1], [6, 0.4]], rest: 0.12,
    drums: [{ chipkick: 'x.....x...x.....', chipsnare: '....x.......x...', chiphat: '5.5.5.5.5.5.5.5.' },
            { chipkick: 'x...x...x...x...', chipsnare: '....x.......x..5', chiphat: '..5...5...5...5.' }],
    fill: { chipsnare: '........x.x.xxxx', chipkick: '........x.......' }, crash: 'chipcrash',
    tension: { chiphat: '4343434343434343', chipkick: '..........x.....', chipsnare: '...............5' },
    mix: { lead: 0.26, lead2: 0.22, comp: 0.16, bass: 0.42, drums: 0.42 }, rev: 0.14, delay: 0.22,
  },
  cozy: {
    modes: [['ionian', 4], ['mixolydian', 1], ['dorian', 1]], tempo: [72, 88], beats: 4, grid: 2, swing: [0.06, 0.1],
    chord: 4, harmRate: 1,
    progA: [[0, 2, 3, 4], [0, 5, 1, 4], [3, 2, 1, 0], [0, 3, 2, 5], [3, 4, 2, 5]],
    progB: [[3, 3, 2, 5], [1, 4, 0, 5], [5, 1, 3, 4], [3, 4, 0, 0]],
    lead: ['piano', 'musicbox'], lead2: ['vibes', 'flute', 'musicbox'], comp: ['rhodes', 'piano'], pad: ['warmpad'],
    compPat: ['brokenchord', 'lofi'], bass: ['subbass', 'upright'], bassPat: 'rootfifth', leadDeg: [4, 14],
    rhythm: [[1, 3], [2, 4], [3, 2], [4, 1.5], [6, 0.6]], rest: 0.18,
    drums: [{ kick: '7......5..5.....', rim: '....6.......6...', hat: '3.2.3.2.3.2.3.2.' },
            { kick: '7.....5...5.....', snare: '....4.......4...', hat: '2.3.2.3.2.3.2.3.' }],
    fill: { rim: '..........4.5.4.', kick: '........6.......' }, crash: null,
    tension: { hat: '3333333333333333', kick: '..........5.....', tomlo: '.............5.5' },
    mix: { lead: 0.42, lead2: 0.34, comp: 0.26, pad: 0.17, bass: 0.5, drums: 0.42 }, rev: 0.3,
  },
  tropical: {
    modes: [['ionian', 4], ['mixolydian', 2]], tempo: [100, 122], beats: 4, grid: 2, swing: [0, 0.04],
    chord: 3, harmRate: 1, pent: true,
    progA: [[0, 3, 4, 3], [0, 0, 4, 4], [0, 3, 0, 4], [0, 5, 3, 4], [3, 4, 0, 0]],
    progB: [[3, 3, 0, 0], [4, 3, 0, 5], [5, 3, 4, 4], [3, 4, 3, 4]],
    lead: ['steeldrum', 'marimba'], lead2: ['marimba', 'steeldrum', 'flute'], comp: ['uke', 'marimba'], pad: [null],
    compPat: ['skank'], bass: ['synthbass'], bassPat: 'calypso', leadDeg: [4, 14],
    rhythm: [[1, 4], [2, 3], [3, 2], [4, 0.8]], rest: 0.1,
    drums: [{ kick: '7.....6.6.......', rim: '...6..6....6.6..', shaker: '4242424242424242', bongohi: '..5...5...5.5...', bongolo: '......4.......4.' },
            { kick: '7.......7.......', rim: '7..7..7...7.7...', shaker: '3232323232323232', bongohi: '.5.5...5.5.5...5' }],
    fill: { bongohi: '........5.5.66..', bongolo: '............5.77' }, crash: null,
    tension: { shaker: '5353535353535353', bongolo: '..........5..5.5', kick: '..5.....' + '........' },
    mix: { lead: 0.36, lead2: 0.32, comp: 0.26, bass: 0.5, drums: 0.44 }, rev: 0.22,
  },
  folk: {
    modes: [['dorian', 2], ['ionian', 2], ['mixolydian', 2], ['aeolian', 1]], tempo: [92, 116], beats: 2, grid: 3, swing: [0, 0],
    chord: 3, harmRate: 1,
    progA: [[0, 6, 0, 4], [0, 3, 0, 4], [0, 6, 3, 0], [0, 0, 6, 6], [0, 3, 4, 0]],
    progB: [[3, 0, 3, 4], [6, 3, 0, 4], [3, 6, 0, 0], [5, 3, 6, 4]],
    lead: ['fiddle', 'whistleflute'], lead2: ['whistleflute', 'fiddle'], comp: ['guitar'], pad: [null],
    compPat: ['strum'], bass: ['upright'], bassPat: 'jig', leadDeg: [5, 15],
    rhythm: [[1, 5], [2, 2.5], [3, 1.2], [6, 0.3]], rest: 0.05,
    drums: [{ bodhran: '7.4.5.7.4.5.', bodhranlo: '7.....7.....' }, { bodhran: '7.3.3.6.3.4.', tamb: '......5.....' }],
    fill: { bodhran: '......556677', tamb: '...........6' }, crash: null,
    tension: { bodhran: '434434434434', tamb: '..5..5..5..5', bodhranlo: '......6.....' },
    mix: { lead: 0.36, lead2: 0.3, comp: 0.3, bass: 0.45, drums: 0.46 }, rev: 0.26,
  },
  tribal: {
    modes: [['aeolian', 2], ['dorian', 2], ['mixolydian', 1]], tempo: [100, 124], beats: 4, grid: 2, swing: [0, 0.03],
    chord: 3, harmRate: 2, pent: true,
    progA: [[0, 6, 0, 6], [0, 5, 6, 0], [0, 3, 0, 6], [0, 0, 6, 3]],
    progB: [[5, 6, 0, 0], [3, 6, 5, 6], [3, 3, 6, 6]],
    lead: ['panflute', 'balafon'], lead2: ['balafon', 'panflute'], comp: ['balafon'], pad: ['choir'],
    compPat: ['ostinato8'], bass: ['subbass'], bassPat: 'pulse', leadDeg: [3, 13],
    rhythm: [[1, 3], [2, 3], [3, 2], [4, 1.5], [6, 0.6]], rest: 0.12,
    drums: [{ loglo: 'x.....x...x.....', logmid: '...6.....6....6.', loghi: '..5..5....5..5.5', djembe: '....7.......7...', shaker: '3.2.3.2.3.2.3.2.' },
            { loglo: 'x..x....x..x....', loghi: '.5..5.5..5..5.5.', djembe: '....7..5....7...', shaker: '3232323232323232' }],
    fill: { logmid: '........5.5.6.6.', loghi: '.........5.5.6.7', djembe: '..............x.' }, crash: null, accent: 'jungle',
    tension: { shaker: '5454545454545454', djembe: '..5...5...5...55', loglo: '........x.x.....' },
    mix: { lead: 0.36, lead2: 0.3, comp: 0.2, pad: 0.15, bass: 0.48, drums: 0.5 }, rev: 0.34,
  },
  lounge: {
    modes: [['ionian', 2], ['dorian', 2], ['lydian', 1]], tempo: [84, 104], beats: 4, grid: 2, swing: [0, 0.03],
    chord: 4, harmRate: 1,
    progA: [[0, 1, 4, 0], [1, 4, 0, 5], [0, 3, 2, 5], [3, 2, 1, 4], [0, 0, 1, 4]],
    progB: [[3, 3, 2, 5], [1, 1, 0, 0], [3, 6, 2, 5], [5, 1, 4, 0]],
    lead: ['vibes', 'rhodeslead', 'flute'], lead2: ['flute', 'vibes', 'sax'], comp: ['rhodes'], pad: ['warmpad', null],
    compPat: ['bossa'], bass: ['upright'], bassPat: 'bossa', leadDeg: [4, 14],
    rhythm: [[1, 3], [2, 3], [3, 2], [4, 1.5], [6, 1], [8, 0.4]], rest: 0.16,
    drums: [{ kick: '6..46...6..46...', rim: 'x..x..x...x.x...', brush: '3333333333333333' },
            { kick: '6..4....6..4....', rim: '..x..x...x..x...', hat: '2.3.2.3.2.3.2.3.' }],
    fill: { rim: '........4.4.5.5.', tommid: '..............5.' }, crash: null,
    tension: { shaker: '4343434343434343', tomlo: '..........4..5..', kick: '..........5.....' },
    mix: { lead: 0.38, lead2: 0.32, comp: 0.3, pad: 0.15, bass: 0.52, drums: 0.36 }, rev: 0.34, delay: 0.18,
  },
  steam: {
    modes: [['mixolydian', 2], ['ionian', 2], ['dorian', 1]], tempo: [116, 138], beats: 4, grid: 2, swing: [0.05, 0.1],
    chord: 3, harmRate: 1, harmonicV: true,
    progA: [[0, 0, 3, 0], [0, 3, 0, 4], [0, 3, 4, 4], [0, 5, 3, 4], [0, 4, 3, 0]],
    progB: [[3, 3, 0, 0], [4, 3, 0, 4], [3, 4, 0, 5], [5, 3, 4, 4]],
    lead: ['harmonica'], lead2: ['fiddle', 'harmonica'], comp: ['banjo'], pad: [null],
    compPat: ['chug'], bass: ['tuba'], bassPat: 'boomchick', leadDeg: [3, 13],
    rhythm: [[1, 4], [2, 3], [3, 1.5], [4, 1], [6, 0.4]], rest: 0.1,
    drums: [{ chug: '7353735373537353', kick: 'x.......x.......', snare: '....6.......6...' },
            { chug: '6363636363636363', kick: 'x.....x.x.......', snare: '....6.......6..4' }],
    fill: { chug: '........67786789', snare: '............5.67' }, crash: 'bell', accent: 'whistle',
    tension: { chug: '5555555555555555', tomlo: '............5.6.', kick: '..........6.....' },
    mix: { lead: 0.36, lead2: 0.3, comp: 0.26, bass: 0.5, drums: 0.42 }, rev: 0.22,
  },
  // megaboss: epic orchestral-synth with choir
  mega: {
    modes: [['harmonic', 3], ['aeolian', 2]], tempo: [88, 100], beats: 4, grid: 2, swing: [0, 0],
    chord: 3, harmRate: 1, harmonicV: true,
    progA: [[0, 5, 2, 6], [0, 3, 5, 4], [0, 6, 5, 4], [0, 5, 3, 4]],
    progB: [[5, 6, 0, 0], [3, 4, 0, 5], [5, 3, 6, 4], [3, 5, 6, 4]],
    lead: ['horn'], lead2: ['strings', 'choirlead'], comp: ['choir'], pad: ['strings'],
    compPat: ['sustain'], bass: ['tuba'], bassPat: 'boss', leadDeg: [3, 13],
    rhythm: [[2, 3], [3, 2], [4, 3], [6, 1], [8, 1]], rest: 0.06,
    drums: [{ taiko: 'x.....x.x...x...', taikolo: 'x.......x.......', snare: '....5.......5...', timpani: '.............6.6' }],
    fill: { snare: '........45566778', taiko: '........x...x.x.' }, crash: 'crash',
    tension: { snare: '3333333333333333', taiko: '..x.......x.....', timpani: '............6666' },
    mix: { lead: 0.36, lead2: 0.3, comp: 0.2, pad: 0.2, bass: 0.42, drums: 0.55, stabs: 0.3, ost: 0.22 }, rev: 0.45, epic: true,
  },
};
export const STYLE_IDS = ['jazz', 'pastoral', 'chanson', 'chiptune', 'cozy', 'tropical', 'folk', 'tribal', 'lounge', 'steam'];

const BOSS = {
  modes: [['harmonic', 3], ['phrygian', 2], ['aeolian', 2]],
  progA: [[0, 5, 6, 4], [0, 0, 5, 4], [0, 1, 0, 4], [0, 3, 0, 4], [0, 6, 5, 4]],
  progB: [[5, 5, 6, 4], [3, 3, 4, 4], [1, 1, 0, 4], [5, 6, 0, 4]],
  drumsAdd: { taiko: 'x.....x.x...x...', taikolo: 'x.......x.......' },
};

const DEFAULT_MIX = { lead: 0.4, lead2: 0.32, comp: 0.28, pad: 0.18, bass: 0.48, drums: 0.45, tension: 0.42, accent: 0.3, stabs: 0.28, ost: 0.2 };

/* ----------------------------------------------------------- helpers */

function patternEvents(map, beats, part, velScale = 1, keep) {
  const out = [];
  if (!map) return out;
  for (const name in map) {
    if (keep && !keep(name)) continue;
    const str = map[name], L = str.length, step = beats / L;
    for (let i = 0; i < L; i++) {
      const c = str[i];
      if (c === '.' || c === ' ') continue;
      const v = c === 'x' ? 1 : c === 'o' ? 0.55 : (+c) / 9;
      out.push({ p: part, x: name, t: i * step, d: step, v: v * velScale });
    }
  }
  return out;
}

function nearestChordDeg(pos, cdeg, sev = false) {
  let best = pos, bd = 99;
  for (let d = pos - 4; d <= pos + 4; d++) {
    const k = mod7(d - cdeg);
    if (k === 0 || k === 2 || k === 4 || (sev && k === 6)) {
      const dist = Math.abs(d - pos) + (d < pos ? 0.01 : 0);
      if (dist < bd) { bd = dist; best = d; }
    }
  }
  return best;
}

function makeRhythm(r, units, palette, restP, grid) {
  const notes = [];
  let s = 0;
  while (s < units) {
    const rem = units - s;
    const opts = palette.filter((p) => p[0] <= rem);
    let d = opts.length ? r.wpick(opts) : rem;
    // keep notes from crossing beats awkwardly when long: snap long notes to the grid
    if (d >= grid && s % grid !== 0 && rem > grid) d = grid - (s % grid);
    notes.push({ s, d, rest: false });
    s += d;
  }
  if (notes.length > 1 && r.chance(0.3)) notes[0].rest = true; // pickup feel
  for (let i = 1; i < notes.length; i++) if (r.chance(restP)) notes[i].rest = true;
  if (notes.filter((n) => !n.rest).length < 2) for (const n of notes) n.rest = false;
  return notes;
}

function makeMotif(r, S, units) {
  const rhythm = makeRhythm(r, units, S.rhythm, S.rest, S.grid);
  const contour = rhythm.map(() => r.wpick(STEP_CONTOUR));
  // give the motif a clear direction most of the time
  if (r.chance(0.6)) { const dir = r.chance(0.5) ? 1 : -1; for (let i = 1; i < contour.length; i += 2) contour[i] = Math.abs(contour[i]) * dir || dir; }
  return { rhythm, contour };
}

function variantOf(r, m) {
  return { rhythm: m.rhythm, contour: m.contour.map((c, i) => (i > 0 && r.chance(0.3) ? c + (r.chance(0.5) ? 1 : -1) : c)) };
}

function cadenceRhythm(m, units, grid, beats) {
  const half = (beats % 2 === 0 ? beats / 2 : 1) * grid;
  const out = m.rhythm.filter((n) => n.s < half).map((n) => ({ ...n, d: Math.min(n.d, half - n.s) }));
  out.push({ s: half, d: units - half, rest: false, final: true });
  return out;
}

function chordAt(barChords, t) {
  let c = barChords[0];
  for (const ch of barChords) if (ch.start <= t + 1e-6) c = ch;
  return c;
}

/* ----------------------------------------------------------- composer */

function buildHarmony(prog, S, r) {
  const B = S.beats;
  const toBar = (e) => {
    const list = Array.isArray(e) ? e : [e];
    const len = B / list.length;
    return list.map((deg, i) => ({ deg, start: i * len, len }));
  };
  const bars = [];
  if (S.harmRate === 2) {
    for (let i = 0; i < 8; i++) bars.push(toBar(prog[i >> 1]));
  } else {
    for (let i = 0; i < 8; i++) bars.push(toBar(prog[i % 4]));
    const last = prog[3];
    if (!Array.isArray(last)) {
      const h = B % 2 === 0 ? B / 2 : 2;
      if (last === 4) bars[7] = [{ deg: 4, start: 0, len: h }, { deg: 0, start: h, len: B - h }];
      else if (last !== 0 && r.chance(0.7)) bars[7] = [{ deg: last, start: 0, len: h }, { deg: 4, start: h, len: B - h }];
    }
  }
  return bars;
}

function voiceSection(bars, song, S) {
  let prev = null;
  const { tonic, mode } = song;
  for (const bar of bars) {
    for (const ch of bar) {
      const tones = buildChord(tonic, mode, ch.deg, S.chord, S.harmonicV);
      ch.pcs = tones.map((n) => mod(n, 12));
      ch.voicing = voiceChord(ch.pcs, prev, 53, 74);
      prev = ch.voicing;
      ch.bass = 36 + mod(ch.pcs[0] - 36, 12); // E2..
      if (ch.bass > 45) ch.bass -= 12;
      ch.fifth = ch.bass + mod(ch.pcs[2] - ch.pcs[0], 12);
      ch.third = ch.bass + mod(ch.pcs[1] - ch.pcs[0], 12);
    }
  }
}

function genPhrase(r, S, song, bars, motifs, startPos, cadence, shift) {
  const { grid, beats } = S;
  const units = grid * beats;
  const [lo0, hi0] = S.leadDeg;
  const lo = lo0 + shift, hi = hi0 + shift;
  const avoid = S.pent ? (isMinor(song.mode) ? [1, 5] : [3, 6]) : null;
  const out = [];
  let pos = startPos;
  for (let k = 0; k < bars.length; k++) {
    const barChords = bars[k];
    let m = k === 2 ? motifs.b : k === 1 ? motifs.a2 : motifs.a;
    let rhythm = k === 3 ? cadenceRhythm(motifs.a, units, grid, beats) : m.rhythm;
    const contour = m.contour;
    const ev = [];
    pos = nearestChordDeg(pos, barChords[0].deg);
    for (let j = 0; j < rhythm.length; j++) {
      const nt = rhythm[j];
      if (j > 0) pos += contour[j % contour.length];
      const tb = nt.s / grid;
      const ch = chordAt(barChords, tb);
      const onBeat = nt.s % grid === 0;
      const strong = onBeat && (tb === 0 || (beats === 4 && tb === 2));
      if (pos > hi) pos = hi - (pos - hi) - 1;
      if (pos < lo) pos = lo + (lo - pos) + 1;
      if (nt.final) {
        const target = cadence === 'full' ? [0, 2] : [4, 1];
        let best = pos, bd = 99;
        for (let d = pos - 4; d <= pos + 4; d++) {
          const md = mod7(d);
          if (target.includes(md) && mod7(d - ch.deg) % 2 === 0) { const dist = Math.abs(d - pos); if (dist < bd) { bd = dist; best = d; } }
        }
        if (bd === 99) best = nearestChordDeg(pos, ch.deg);
        pos = best;
      } else if (strong || nt.d >= grid * 1.5) {
        pos = nearestChordDeg(pos, ch.deg, S.chord >= 4);
      } else if (avoid && avoid.includes(mod7(pos))) {
        pos += contour[j % contour.length] >= 0 ? 1 : -1;
      }
      if (pos > hi + 2) pos -= 7;
      if (pos < lo - 2) pos += 7;
      if (nt.rest) continue;
      const v = (tb === 0 ? 1 : onBeat ? 0.85 : 0.72) * (0.9 + r() * 0.1);
      ev.push({ t: tb, d: (nt.d / grid) * (nt.final ? 0.95 : 0.9), deg: pos, v });
    }
    out.push(ev);
  }
  return { bars: out, end: pos };
}

function genSection(r, S, song, prog, shift) {
  const bars = buildHarmony(prog, S, r);
  voiceSection(bars, song, S);
  const units = S.grid * S.beats;
  const a = makeMotif(r, S, units);
  const motifs = { a, a2: variantOf(r, a), b: makeMotif(r, S, units) };
  const start = S.leadDeg[0] + 4 + shift + r.int(0, 2);
  const p1 = genPhrase(r, S, song, bars.slice(0, 4), motifs, start, 'half', shift);
  // consequent phrase reuses the motif (antecedent/consequent), new third bar
  const motifs2 = { a, a2: r.chance(0.5) ? motifs.a2 : variantOf(r, a), b: r.chance(0.6) ? variantOf(r, motifs.b) : makeMotif(r, S, units) };
  const p2 = genPhrase(r, S, song, bars.slice(4, 8), motifs2, start, 'full', shift);
  return { bars, melody: p1.bars.concat(p2.bars) };
}

/* ---------------------------------------------- accompaniment generators */

const COMP = {
  charleston(c, ch, bar, r) {
    const ev = [{ t: 0, d: 0.7, ns: ch[0].voicing, v: 0.8 }];
    const last = chordAt(ch, 1.5);
    ev.push({ t: 1.5, d: 0.45, ns: last.voicing, v: 0.65 });
    if (ch.length > 1) ev.push({ t: ch[1].start, d: 0.8, ns: ch[1].voicing, v: 0.7 });
    else if (r.chance(0.4)) ev.push({ t: 3.5, d: 0.4, ns: ch[0].voicing, v: 0.55 });
    return ev;
  },
  jazzcomp(c, ch, bar, r) {
    const ev = [];
    const slots = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];
    for (const s of slots) if ((s === 0 && r.chance(0.6)) || r.chance(0.22)) { const k = chordAt(ch, s); ev.push({ t: s, d: 0.4, ns: k.voicing, v: s % 1 ? 0.7 : 0.6 }); }
    if (!ev.length) ev.push({ t: 1.5, d: 0.5, ns: ch[0].voicing, v: 0.7 });
    return ev;
  },
  waltz(c, ch) {
    const k = ch[ch.length - 1];
    return [{ t: 1, d: 0.6, ns: k.voicing, v: 0.62 }, { t: 2, d: 0.6, ns: k.voicing, v: 0.55 }];
  },
  arp16(c, ch, bar, r) {
    const ev = [];
    const steps = c.beats * 4;
    const up = bar % 2 === 0;
    for (let i = 0; i < steps; i++) {
      const t = i / 4, k = chordAt(ch, t);
      const tones = k.voicing.concat(k.voicing.map((n) => n + 12));
      const seq = up ? tones : tones.slice().reverse();
      ev.push({ t, d: 0.22, n: seq[i % seq.length] + 12, v: i % 4 === 0 ? 0.8 : 0.55 });
    }
    return ev;
  },
  brokenchord(c, ch, bar, r) {
    const ev = [];
    const order = [0, 2, 1, 2, 0, 2, 1, 2];
    for (let i = 0; i < c.beats * 2; i++) {
      const t = i / 2, k = chordAt(ch, t);
      const v = k.voicing;
      const n = i === 0 ? k.bass + 12 : v[order[i % 8] % v.length] + (i % 4 === 3 ? 12 : 0);
      ev.push({ t, d: 0.9, n, v: i % 2 ? 0.5 : 0.7 });
    }
    return ev;
  },
  harp(c, ch) {
    const ev = [];
    const n = c.beats * 2;
    for (let i = 0; i < n; i++) {
      const t = i / 2, k = chordAt(ch, t);
      const tones = k.voicing.concat(k.voicing.map((x) => x + 12));
      ev.push({ t, d: 1.5, n: tones[i % tones.length] + (i >= tones.length ? 12 : 0), v: 0.55 + (i === 0 ? 0.2 : 0) });
    }
    return ev;
  },
  lofi(c, ch, bar) { // syncopated lo-fi keys: hit, anticipation, push
    const pat = bar % 2 === 0 ? [[0, 1.4, 0.75], [1.75, 0.6, 0.55], [2.5, 1.4, 0.65]] : [[0, 1, 0.7], [1.5, 0.9, 0.55], [3, 0.9, 0.6]];
    return pat.filter(([t]) => t < c.beats).map(([t, d, v]) => ({ t, d, ns: chordAt(ch, t).voicing, v }));
  },
  sustain(c, ch) {
    return ch.map((k) => ({ t: k.start, d: k.len * 0.98, ns: k.voicing, v: 0.7 }));
  },
  skank(c, ch) {
    const ev = [];
    for (let b = 0; b < c.beats; b++) { const k = chordAt(ch, b + 0.5); ev.push({ t: b + 0.5, d: 0.25, ns: k.voicing.map((n) => n + 12), v: 0.6 }); }
    return ev;
  },
  strum(c, ch, bar, r) { // 6/8: DOWN d u DOWN d u
    const ev = [];
    const pat = [[0, 0.9], [1 / 3, 0.35], [2 / 3, 0.5], [1, 0.8], [4 / 3, 0.35], [5 / 3, 0.5]];
    for (const [t, v] of pat) { const k = chordAt(ch, t); ev.push({ t, d: 0.3, ns: [k.bass + 12].concat(k.voicing), v, strum: v > 0.6 ? 1 : -1 }); }
    return ev;
  },
  bossa(c, ch, bar) {
    const pat = bar % 2 === 0 ? [[0, 1.2], [1.5, 0.4], [3, 0.4]] : [[0.5, 0.4], [2, 1], [3.5, 0.4]];
    return pat.map(([t, d]) => ({ t, d, ns: chordAt(ch, t).voicing, v: 0.62 }));
  },
  chug(c, ch) {
    const ev = [];
    for (let i = 0; i < c.beats * 2; i++) { const t = i / 2, k = chordAt(ch, t); ev.push({ t, d: 0.2, ns: k.voicing.map((n) => n + 12), v: i % 2 ? 0.7 : 0.42 }); }
    return ev;
  },
  ostinato8(c, ch, bar) {
    const ev = [];
    const pat = [0, 2, 1, 2, 0, 2, 1, 2];
    for (let i = 0; i < c.beats * 2; i++) { const t = i / 2, k = chordAt(ch, t); ev.push({ t, d: 0.4, n: k.voicing[pat[(i + bar) % 8] % k.voicing.length] + 12, v: i % 4 === 0 ? 0.7 : 0.45 }); }
    return ev;
  },
};

const BASS = {
  walking(c, ch, bar, r, next) {
    const ev = [];
    let cur = ch[0].bass;
    for (let b = 0; b < c.beats; b++) {
      const k = chordAt(ch, b);
      let n;
      if (k.start === b) n = k.bass;
      else if (b === c.beats - 1) n = next + (r.chance(0.5) ? 1 : -1);
      else {
        const cands = [k.third, k.fifth, k.bass + 12, k.fifth - 12].filter((x) => x !== cur && x >= 33 && x <= 55);
        cands.sort((a, b2) => Math.abs(a - cur) - Math.abs(b2 - cur));
        n = cands[r.chance(0.7) ? 0 : Math.min(1, cands.length - 1)];
      }
      ev.push({ t: b, d: 0.92, n, v: b === 0 ? 0.95 : 0.8 });
      if (b === 2 && r.chance(0.15)) ev.push({ t: b + 0.5, d: 0.4, n: n + 2, v: 0.5 });
      cur = n;
    }
    return ev;
  },
  rootfifth(c, ch) {
    const ev = [];
    for (const k of ch) {
      ev.push({ t: k.start, d: Math.min(k.len, 2) * 0.9, n: k.bass, v: 0.9 });
      if (k.len >= 4) ev.push({ t: k.start + 2, d: 1.8, n: k.fifth, v: 0.75 });
    }
    return ev;
  },
  oompah(c, ch, bar) {
    const k = ch[0];
    return [{ t: 0, d: 0.9, n: bar % 2 ? k.fifth - (k.fifth > 45 ? 12 : 0) : k.bass, v: 0.95 }];
  },
  chip(c, ch) {
    const ev = [];
    for (let i = 0; i < c.beats * 2; i++) { const t = i / 2, k = chordAt(ch, t); ev.push({ t, d: 0.42, n: k.bass + (i % 2 ? 12 : 0), v: 0.8 }); }
    return ev;
  },
  calypso(c, ch) {
    const ev = [];
    for (let h = 0; h < c.beats; h += 2) {
      const k = chordAt(ch, h);
      ev.push({ t: h, d: 1.3, n: k.bass, v: 0.95 }, { t: h + 1.5, d: 0.4, n: k.fifth, v: 0.7 });
    }
    return ev;
  },
  jig(c, ch) {
    const ev = [];
    for (let b = 0; b < c.beats; b++) { const k = chordAt(ch, b); ev.push({ t: b, d: 0.6, n: b % 2 ? k.fifth : k.bass, v: 0.9 }); ev.push({ t: b + 2 / 3, d: 0.3, n: k.bass + 12, v: 0.45 }); }
    return ev;
  },
  pulse(c, ch) {
    const ev = [];
    for (const k of ch) { ev.push({ t: k.start, d: 1.4, n: k.bass, v: 0.95 }); ev.push({ t: k.start + 1.5, d: 0.4, n: k.bass, v: 0.6 }); if (k.len >= 4) ev.push({ t: k.start + 2.5, d: 1.2, n: k.bass, v: 0.8 }); }
    return ev;
  },
  bossa(c, ch, bar) {
    const ev = [];
    for (let h = 0; h < c.beats; h += 2) {
      const k = chordAt(ch, h);
      ev.push({ t: h, d: 1.4, n: k.bass, v: 0.9 }, { t: h + 1.5, d: 0.45, n: k.fifth > 47 ? k.fifth - 12 : k.fifth, v: 0.7 });
    }
    return ev;
  },
  boomchick(c, ch) {
    const ev = [];
    for (let b = 0; b < c.beats; b += 2) { const k = chordAt(ch, b); ev.push({ t: b, d: 0.8, n: k.bass, v: 0.95 }, { t: b + 1, d: 0.8, n: (b / 2) % 2 ? k.third : k.fifth - 12, v: 0.7 }); }
    return ev;
  },
  boss(c, ch) {
    const ev = [];
    for (let i = 0; i < c.beats * 2; i++) { const t = i / 2, k = chordAt(ch, t); ev.push({ t, d: 0.42, n: k.bass + (i % 4 === 3 ? 12 : 0), v: i % 2 ? 0.65 : 0.95 }); }
    return ev;
  },
};

/* ----------------------------------------------------------- compose */

/**
 * @param {string} style  one of STYLE_IDS or 'mega'
 * @param {number} seed
 * @param {object} opts   { boss, mega, mode, tempo, key, lead, lead2, comp, pad, intro: 'fanfare'|'sad'|'swell',
 *                          calm, noDrums, label }
 */
export function compose(style, seed, opts = {}) {
  const mega = !!opts.mega || style === 'mega';
  const baseStyle = STYLES[style] ? style : 'cozy';
  const base = STYLES[mega ? 'mega' : baseStyle];
  const S = { ...base };
  const boss = !!opts.boss && !mega;
  const r = makeRng(hash('song', style, seed, boss ? 'boss' : '', mega ? 'mega' : ''));
  if (boss) {
    S.modes = BOSS.modes;
    S.progA = BOSS.progA; S.progB = BOSS.progB;
    S.harmonicV = true; S.pent = false; S.harmRate = 1;
    if (S.beats === 4) S.drums = S.drums.map((d) => ({ ...d, ...BOSS.drumsAdd }));
    S.crash = S.crash || 'crash';
  }
  const mode = opts.mode || r.wpick(S.modes);
  const keyPc = opts.key != null ? opts.key : r.int(0, 11);
  let tonic = 60 + keyPc; if (tonic > 66) tonic -= 12;
  let tempo = opts.tempo || Math.round(r.range(S.tempo[0], S.tempo[1]));
  if (boss) tempo = Math.round(Math.min(S.tempo[1] * 1.12, tempo * 1.1));
  if (opts.calm) tempo = Math.round(tempo * 0.85);
  const swing = S.grid === 2 ? r.range(S.swing[0], S.swing[1]) : 0;
  const song = {
    style, seed, boss, mega, mode, tonic, keyPc, tempo, swing, beats: S.beats, grid: S.grid,
    key: NOTE_NAMES[keyPc] + (isMinor(mode) ? 'm' : ''), label: opts.label || style,
  };
  song.parts = {
    lead: opts.lead || r.pick(S.lead),
    lead2: opts.lead2 || r.pick(S.lead2),
    comp: opts.comp || r.pick(S.comp),
    pad: opts.pad !== undefined ? opts.pad : r.pick(S.pad || [null]),
    bass: opts.bass || r.pick(S.bass),
  };
  if (song.parts.lead2 === song.parts.lead) song.parts.lead2 = S.lead2.find((x) => x !== song.parts.lead) || song.parts.lead2;
  if (boss || mega) { song.parts.stabs = 'brass'; song.parts.ost = 'ostinato'; }
  if (boss && !song.parts.pad) song.parts.pad = 'darkpad';
  song.compPat = r.pick(S.compPat);
  song.bassPat = S.bassPat;
  song.drumSet = r.int(0, S.drums.length - 1);
  song.mix = { ...DEFAULT_MIX, ...(S.mix || {}) };
  if (opts.calm) { song.mix.drums *= 0.6; song.mix.lead *= 0.9; }
  if (opts.mixScale) for (const k in song.mix) song.mix[k] *= opts.mixScale;
  song.reverb = S.rev || 0.25;
  song.delay = S.delay || 0;
  song.accent = S.accent || null;
  song.noDrums = !!opts.noDrums;
  const progA = r.pick(S.progA);
  let progB = r.pick(S.progB);
  song.progression = { A: progA, B: progB };
  song.sections = {
    A: genSection(r, S, song, progA, 0),
    B: genSection(r, S, song, progB, 2),
  };
  song.intro = opts.intro || null;
  song.introBars = song.intro ? 2 : 0;
  song.form = ['A', 'A', 'B', 'A'];
  song.loopBars = 32;
  song.S = S;
  song.signature = [song.key, mode, tempo, progA.join(''), progB.join(''), song.parts.lead, song.parts.comp,
    song.sections.A.melody.map((b) => b.map((e) => e.deg).join('.')).join('/')].join(' ');
  song.bar = (i) => barEvents(song, i);
  song.barSeconds = (S.beats * 60) / tempo;
  return song;
}

function introEvents(song, i) {
  const { S, tonic, mode } = song;
  const ev = [];
  const B = S.beats;
  const I = buildChord(tonic, mode, 0, 3);
  if (song.intro === 'fanfare') {
    if (i === 0) {
      const arp = [I[0], I[1], I[2], I[0] + 12];
      arp.forEach((n, k) => ev.push({ p: 'stabs', t: k * (B / 8), d: B / 8, n: n + 12, v: 0.9 }));
      ev.push({ p: 'stabs', t: B / 2, d: B / 2, ns: I.map((n) => n + 12), v: 1 });
      ev.push({ p: 'drums', x: 'timpani', t: 0, d: 1, v: 0.8 }, { p: 'drums', x: 'crash', t: B / 2, d: 1, v: 0.7 });
    } else {
      const IV = buildChord(tonic, mode, 3, 3), V = buildChord(tonic, mode, 4, 3, true);
      ev.push({ p: 'stabs', t: 0, d: B / 4, ns: IV.map((n) => n + 12), v: 0.8 });
      ev.push({ p: 'stabs', t: B / 4, d: B / 4, ns: V.map((n) => n + 12), v: 0.85 });
      ev.push({ p: 'stabs', t: B / 2, d: B / 2 * 0.95, ns: [I[0] + 12, I[1] + 12, I[2] + 12, I[0] + 24], v: 1 });
      ev.push({ p: 'drums', x: 'crash', t: B / 2, d: 1, v: 0.8 }, { p: 'drums', x: 'timpani', t: B / 2, d: 1, v: 0.9 });
    }
  } else if (song.intro === 'sad') {
    const line = i === 0 ? [7, 6, 5] : [4, 3, 2, 0];
    const step = B / line.length;
    line.forEach((d, k) => ev.push({ p: 'lead', t: k * step, d: step * (k === line.length - 1 ? 1.9 : 0.95), n: degToMidi(tonic, mode, d) + 12, v: 0.8 }));
    ev.push({ p: 'pad', t: 0, d: B, ns: voiceChord(buildChord(tonic, mode, i === 0 ? 5 : 0, 3).map((n) => mod(n, 12)), null, 52, 70), v: 0.7 });
  } else { // swell
    const k = i === 0 ? 0 : 5;
    ev.push({ p: 'pad', t: 0, d: B, ns: voiceChord(buildChord(tonic, mode, k, 3).map((n) => mod(n, 12)), null, 52, 70), v: 0.7 });
    if (i === 1) ev.push({ p: 'drums', x: 'swell', t: 0, d: B, v: 0.6 });
  }
  return ev;
}

function ornament(r, mel, prob, S, song) {
  const out = [];
  for (let i = 0; i < mel.length; i++) {
    const e = mel[i];
    if (e.d >= 0.9 && r.chance(prob)) {
      const nxt = mel[i + 1];
      const dir = nxt ? Math.sign(nxt.deg - e.deg) || 1 : -1;
      const h = e.d / 2;
      out.push({ ...e, d: h * 0.9 }, { ...e, t: e.t + h, d: h * 0.9, deg: e.deg + dir, v: e.v * 0.8 });
    } else out.push(e);
  }
  return out;
}

function barEvents(song, i) {
  if (i < song.introBars) return introEvents(song, i);
  const { S, tonic, mode } = song;
  const j = i - song.introBars;
  const loop = Math.floor(j / song.loopBars);
  const within = j % song.loopBars;
  const secIdx = Math.floor(within / 8);
  const secName = song.form[secIdx];
  const b = within % 8;
  const sec = song.sections[secName];
  const ch = sec.bars[b];
  const r = makeRng(hash('bar', song.seed, song.style, i));
  const ctx = { beats: S.beats, grid: S.grid };
  const ev = [];
  const push = (p, list) => { for (const e of list) { e.p = p; ev.push(e); } };
  const nextBar = sec.bars[(b + 1) % 8] || song.sections[song.form[(secIdx + 1) % 4]].bars[0];
  const nextRoot = (b === 7 ? song.sections[song.form[(secIdx + 1) % 4]].bars[0] : nextBar)[0].bass;
  const intro = j < 2 && loop === 0;

  // comp
  const compPat = secName === 'B' && S.compPat.length > 1 && loop % 2 === 1 ? S.compPat.find((x) => x !== song.compPat) : song.compPat;
  push('comp', COMP[compPat](ctx, ch, b, r));
  // pad
  if (song.parts.pad && (!intro || S.harmRate === 2)) push('pad', ch.map((k) => ({ t: k.start, d: k.len * 0.99, ns: k.voicing, v: secName === 'B' ? 0.85 : 0.65 })));
  // bass
  if (!(intro && j === 0 && song.style !== 'mega')) push('bass', BASS[song.bassPat](ctx, ch, b, r, nextRoot));
  // drums
  if (!song.noDrums) {
    let map = secName === 'B' && S.drumsB ? S.drumsB : S.drums[(song.drumSet + (secName === 'B' ? 1 : 0)) % S.drums.length];
    const vel = intro ? 0.55 : 1;
    const keep = intro ? (n) => !/kick|snare|taiko|chug|loglo|bodhranlo/.test(n) || j === 1 : null;
    if (b === 7 && !intro) {
      const half = S.beats / 2;
      for (const e of patternEvents(map, S.beats, 'drums', vel)) if (e.t < half - 1e-6) ev.push(e);
      push('drums', patternEvents(S.fill, S.beats, 'drums'));
    } else push('drums', patternEvents(map, S.beats, 'drums', vel, keep));
    if (b === 0 && j > 0 && S.crash && (secIdx === 0 || secIdx === 2)) ev.push({ p: 'drums', x: S.crash, t: 0, d: 2, v: 0.7 });
    // tension layer (gated by the scheduler with the current intensity)
    push('tension', patternEvents(S.tension || GENERIC_TENSION, S.beats, 'tension'));
  }
  // melody
  let mel = sec.melody[b];
  const firstA = secIdx === 0;
  if (intro && song.style !== 'mega') mel = []; // let the groove breathe first
  if (loop > 0 || secIdx === 3) mel = ornament(r, mel, 0.18 + Math.min(loop, 3) * 0.08, S, song);
  let shiftOct = 0;
  if (secName === 'B' && loop % 2 === 1) {
    if (sec.maxDeg == null) { sec.maxDeg = Math.max(...sec.melody.flat().map((e) => e.deg)); sec.minDeg = Math.min(...sec.melody.flat().map((e) => e.deg)); }
    shiftOct = sec.maxDeg + 7 <= S.leadDeg[1] + 3 ? 7 : sec.minDeg - 7 >= S.leadDeg[0] - 6 ? -7 : 0;
  }
  const leadPart = secName === 'B' ? 'lead2' : 'lead';
  const top = S.leadTop || 88;
  const fold = (n) => { while (n > top) n -= 12; while (n < 50) n += 12; return n; };
  for (const e of mel) ev.push({ p: leadPart, t: e.t, d: e.d, v: e.v, n: fold(degToMidi(tonic, mode, e.deg + shiftOct)) });
  // harmony in thirds on the 2nd A and the last A (lead2 below the melody)
  if (!firstA && secName === 'A' && (secIdx === 3 || loop > 0)) {
    for (const e of mel) if (e.d >= 0.45) ev.push({ p: 'lead2', t: e.t, d: e.d, v: e.v * 0.55, n: fold(degToMidi(tonic, mode, e.deg - 2)) });
  }
  // boss layers
  if (song.boss || song.mega) {
    if (!intro) {
      const k = ch[0];
      const stabT = S.beats === 4 ? [0, 0.75, 1.5] : S.beats === 3 ? [0, 1.5] : [0, 1];
      if (b % 2 === 0) for (const t of stabT) ev.push({ p: 'stabs', t, d: 0.3, ns: k.voicing.map((n) => n - 12), v: t === 0 ? 1 : 0.75 });
      for (let s = 0; s < S.beats * 4; s++) { const t = s / 4; const kk = chordAt(ch, t); ev.push({ p: 'ost', t, d: 0.2, n: kk.bass + 24 + (s % 4 === 2 ? 7 : s % 8 === 7 ? 12 : 0), v: s % 4 === 0 ? 0.9 : 0.55 }); }
    }
  }
  // scene accents
  if (song.accent === 'whistle' && b === 0 && secIdx % 2 === 0 && !intro) ev.push({ p: 'accent', x: 'whistle', t: 0, d: S.beats * 0.6, v: 0.7 });
  if ((song.accent === 'bird' || song.accent === 'jungle') && r.chance(0.3)) ev.push({ p: 'accent', x: song.accent === 'bird' ? 'bird' : 'jbird', t: r.int(0, S.beats * 2 - 1) / 2, d: 0.6, v: 0.5 + r() * 0.3, seed: r.int(0, 1000) });
  return ev;
}

/* --------------------------------------------------- seeds and tracks */

/** Deterministic seed for a campaign level. */
export function levelSeed(level, style) { return hash('level', level, style) % 1000003 + level * 7919; }

/** Composition options for each fixed track id. */
export function trackSpec(id) {
  switch (id) {
    case 'title': return { style: 'lounge', seed: 4242, opts: { mode: 'ionian', key: 7, tempo: 100, lead: 'vibes', lead2: 'rhodeslead', label: 'title' } };
    case 'menu': return { style: 'cozy', seed: 1717, opts: { mode: 'ionian', key: 2, tempo: 80, lead: 'musicbox', calm: true, label: 'menu' } };
    case 'victory': return { style: 'pastoral', seed: 777, opts: { mode: 'ionian', key: 0, intro: 'fanfare', calm: true, mixScale: 2, label: 'victory' } };
    case 'defeat': return { style: 'cozy', seed: 666, opts: { mode: 'aeolian', key: 9, tempo: 70, intro: 'sad', calm: true, lead: 'piano', mixScale: 2, label: 'defeat' } };
    case 'ending': return { style: 'mega', seed: 4040, opts: { mega: true, mode: 'ionian', key: 2, tempo: 92, intro: 'swell', mixScale: 1.3, label: 'ending' } };
    case 'film-intro': return { style: 'mega', seed: 1001, opts: { mega: true, mode: 'dorian', key: 4, tempo: 84, intro: 'swell', mixScale: 1.3, label: 'film-intro' } };
    case 'film-boss': return { style: 'steam', seed: 1313, opts: { boss: true, mode: 'phrygian', key: 4, tempo: 128, label: 'film-boss' } };
    case 'demo': return { style: 'tropical', seed: 2024, opts: { mode: 'ionian', key: 5, tempo: 114, label: 'demo' } };
    default: return null;
  }
}
export const TRACK_IDS = ['title', 'menu', 'victory', 'defeat', 'ending', 'film-intro', 'film-boss', 'demo'];

export function levelSong(level, style, boss) {
  const lv = Math.max(1, Math.min(40, level | 0));
  const st = STYLES[style] ? style : STYLE_IDS[(lv - 1) % STYLE_IDS.length];
  if (boss && lv >= 40) return compose('mega', levelSeed(lv, 'mega'), { mega: true, label: 'level ' + lv });
  const S = STYLES[st];
  // tempo creeps up gently with the level; key walks the circle of fifths
  const t0 = S.tempo[0], t1 = S.tempo[1];
  const tempo = Math.round(t0 + ((t1 - t0) * ((lv * 7) % 10)) / 10 + lv * 0.15);
  return compose(st, levelSeed(lv, st), { boss: !!boss, key: (lv * 7 + 3) % 12, tempo, label: 'level ' + lv });
}
