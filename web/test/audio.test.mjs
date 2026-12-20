// Pure-logic tests for the procedural composer.  Run: node --test web/test/audio.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODES, degToMidi, buildChord, chordQuality, voiceChord, compose, levelSong, trackSpec, makeRng, hash,
  STYLES, STYLE_IDS, TRACK_IDS, swingTime, mod7,
} from '../js/audio-theory.js';
import { INSTR, DRUMS } from '../js/audio-synth.js';
import { SFX_NAMES } from '../js/audio-sfx.js';

const REQUIRED_SFX = ['place-x', 'place-o', 'hover', 'click', 'select', 'back', 'error', 'win', 'lose', 'draw', 'line',
  'levelup', 'xp', 'stamina', 'strength', 'heart-lost', 'hit', 'boss-roar', 'boss-attack', 'whoosh', 'countdown', 'go',
  'unlock', 'toggle', 'thinking', 'confetti', 'thunder', 'bell', 'train-whistle', 'page'];

test('rng is deterministic', () => {
  const a = makeRng(42), b = makeRng(42);
  for (let i = 0; i < 100; i++) assert.equal(a(), b());
  assert.notEqual(hash('a', 1), hash('a', 2));
});

test('scales and diatonic chords', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((d) => degToMidi(60, 'ionian', d)), [60, 62, 64, 65, 67, 69, 71, 72]);
  assert.equal(degToMidi(60, 'ionian', -1), 59);
  const q = (deg, mode = 'ionian', size = 3, hv = false) => chordQuality(buildChord(60, mode, deg, size, hv));
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((d) => q(d)), ['maj', 'min', 'min', 'maj', 'maj', 'min', 'dim']);
  assert.equal(q(0, 'ionian', 4), 'majM7');     // major seventh
  assert.equal(q(4, 'ionian', 4), 'maj7');      // dominant seventh
  assert.equal(q(6, 'ionian', 4), 'dim7');      // half-diminished
  assert.equal(q(1, 'ionian', 4), 'min7');
  assert.equal(q(4, 'aeolian'), 'min');
  assert.equal(q(4, 'aeolian', 3, true), 'maj'); // harmonic-minor dominant
  for (const m in MODES) assert.equal(MODES[m].length, 7);
});

test('voice leading keeps chords in range and moves little', () => {
  let prev = null;
  const prog = [0, 5, 3, 4, 0];
  for (const d of prog) {
    const pcs = buildChord(60, 'ionian', d, 3).map((n) => n % 12);
    const v = voiceChord(pcs, prev, 53, 74);
    assert.ok(v[0] >= 53 && v[v.length - 1] <= 74, 'range ' + v);
    assert.deepEqual(v.map((n) => n % 12).sort(), pcs.slice().sort());
    if (prev) {
      const move = v.reduce((s, n, i) => s + Math.abs(n - prev[i]), 0);
      assert.ok(move <= 7, `voice movement ${move} too large ${prev} -> ${v}`);
    }
    prev = v;
  }
});

test('swing map keeps beats fixed and delays off-beats', () => {
  assert.equal(swingTime(1, 0.15), 1);
  assert.ok(Math.abs(swingTime(1.5, 0.15) - 1.65) < 1e-9);
  assert.equal(swingTime(2.5, 0), 2.5);
});

test('composition is deterministic', () => {
  for (const st of STYLE_IDS) {
    const a = compose(st, 123), b = compose(st, 123);
    assert.equal(a.signature, b.signature);
    for (const i of [0, 5, 17, 40, 77]) assert.deepEqual(a.bar(i), b.bar(i));
  }
});

test('every style composes valid events, instruments and drums exist', () => {
  for (const st of [...STYLE_IDS, 'mega']) {
    for (const boss of [false, true]) {
      const s = compose(st, 7, { boss });
      for (const p of Object.values(s.parts)) if (p) assert.ok(INSTR[p], `${st}: instrument ${p}`);
      for (let i = 0; i < 70; i++) {
        for (const e of s.bar(i)) {
          assert.ok(e.t >= 0 && e.t < s.beats + 1e-9, `${st} bar ${i} t=${e.t}`);
          assert.ok(e.d > 0, `${st} duration`);
          assert.ok(e.v > 0 && e.v <= 1.2, `${st} velocity ${e.v}`);
          if (e.x && e.p !== 'accent') assert.ok(DRUMS[e.x], `${st}: drum ${e.x}`);
          if (e.n != null) assert.ok(e.n >= 24 && e.n <= 100, `${st} ${e.p} note ${e.n}`);
          if (e.ns) for (const n of e.ns) assert.ok(n >= 24 && n <= 100, `${st} chord note ${n}`);
        }
      }
    }
  }
});

test('melody lands on chord tones at the start of each bar', () => {
  for (const st of STYLE_IDS) {
    const s = compose(st, 99);
    for (const name of ['A', 'B']) {
      const sec = s.sections[name];
      sec.melody.forEach((bar, b) => {
        const first = bar.find((e) => e.t === 0);
        if (!first) return;
        const k = mod7(first.deg - sec.bars[b][0].deg);
        assert.ok([0, 2, 4, 6].includes(k), `${st} ${name}${b}: degree ${first.deg} over chord ${sec.bars[b][0].deg}`);
      });
    }
  }
});

test('the 40 campaign levels all sound different', () => {
  const sigs = new Set();
  const map = (l) => ({ 10: 'folk', 20: 'tropical', 30: 'steam', 40: 'lounge' }[l] || STYLE_IDS[(l - 1) % 10]);
  for (let l = 1; l <= 40; l++) {
    const s = levelSong(l, map(l), l % 10 === 0);
    sigs.add(s.signature);
    if (l % 10 === 0 && l < 40) assert.ok(s.boss, 'boss level ' + l);
    if (l === 40) assert.ok(s.mega, 'megaboss');
  }
  assert.equal(sigs.size, 40);
  // same level is stable
  assert.equal(levelSong(7, 'folk').signature, levelSong(7, 'folk').signature);
});

test('styles differ in meter / tempo / timbre', () => {
  assert.equal(STYLES.chanson.beats, 3);   // musette waltz
  assert.equal(STYLES.folk.grid, 3);       // 6/8 jig
  assert.ok(STYLES.jazz.swing[0] > 0.1);   // swing
  assert.equal(compose('jazz', 1).bassPat, 'walking');
  assert.equal(compose('chiptune', 1).compPat, 'arp16');
});

test('fixed tracks exist', () => {
  for (const id of TRACK_IDS) {
    const sp = trackSpec(id);
    assert.ok(sp, id);
    const s = compose(sp.style, sp.seed, sp.opts);
    assert.ok(s.bar(0).length > 0, id);
  }
  const v = compose(trackSpec('victory').style, trackSpec('victory').seed, trackSpec('victory').opts);
  assert.equal(v.introBars, 2);
  assert.ok(v.bar(0).some((e) => e.p === 'stabs'), 'victory sting');
});

test('all required sound effects are defined', () => {
  for (const n of REQUIRED_SFX) assert.ok(SFX_NAMES.includes(n), n);
});
