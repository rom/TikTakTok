// The 40-level campaign: opponents, scenes, variants, bosses, the player's
// stats (XP, stamina, strength) and scoring. Pure module (no DOM).
import { DIFFICULTY_SKILL } from './ai.js';

export const DIFFICULTIES = ['super-easy', 'easy', 'normal', 'hard', 'super-hard', 'insane'];
export const MULT = { 'super-easy': 0.5, easy: 0.75, normal: 1, hard: 1.5, 'super-hard': 2, insane: 3 };

/** Scene of each regular character. */
export const HOME = {
  vinnie: 'club', rosa: 'garden', pierre: 'cafe', pixel: 'gameroom', purrkins: 'livingroom',
  sunny: 'beach', fenn: 'woods', macaw: 'jungle', lux: 'lounge', conductor: 'station',
};

// [opponent, variant(s), mood?]
const TABLE = [
  ['vinnie', 'classic'], ['vinnie', 'classic'], ['vinnie', 'wild'],
  ['rosa', 'misere'], ['rosa', 'fading'], ['rosa', 'big4'],
  ['pierre', 'classic'], ['pierre', 'connect4'], ['pierre', 'fading'],
  ['golem', ['classic', 'big4', 'connect4', 'fading']],
  ['pixel', 'connect4'], ['pixel', 'ultimate'], ['pixel', 'qubic'],
  ['purrkins', 'wild'], ['purrkins', 'misere'], ['purrkins', 'gomoku'],
  ['sunny', 'connect4'], ['sunny', 'fading'], ['sunny', 'ultimate'],
  ['noughtilus', ['connect4', 'ultimate', 'gomoku', 'wild']],
  ['fenn', 'gomoku'], ['fenn', 'qubic'], ['fenn', 'big4'],
  ['macaw', 'ultimate'], ['macaw', 'wild'], ['macaw', 'connect4'],
  ['lux', 'gomoku'], ['lux', 'fading'], ['lux', 'qubic'],
  ['baron', ['ultimate', 'qubic', 'gomoku', 'fading', 'connect4']],
  ['conductor', 'connect4'], ['conductor', 'ultimate'], ['conductor', 'gomoku'],
  ['sunny', 'qubic', 'night'], ['macaw', 'ultimate', 'storm'], ['pixel', 'connect4', 'night'],
  ['fenn', 'gomoku', 'night'], ['lux', 'qubic', 'night'], ['vinnie', 'ultimate', 'night'],
  ['xoxo', ['gomoku', 'qubic', 'ultimate', 'connect4', 'fading', 'wild']],
];

const BOSS_STAGE = {
  golem: ['woods', 'night'], noughtilus: ['beach', 'storm'], baron: ['station', 'night'], xoxo: ['lounge', 'cosmic'],
};

export const LEVELS = TABLE.map(([opp, variants, mood], i) => {
  const level = i + 1;
  const boss = level % 10 === 0;
  const [scene, bossMood] = boss ? BOSS_STAGE[opp] : [HOME[opp], null];
  return {
    level, boss, mega: level === 40, opponent: opp,
    variants: Array.isArray(variants) ? variants : [variants],
    scene, mood: bossMood || mood || 'day',
    chapter: Math.floor(i / 10) + 1,
    hp: boss ? [4, 6, 9, 14][level / 10 - 1] : 1 + Math.floor(level / 5),
  };
});
export const LEVEL_COUNT = LEVELS.length;

/** AI skill for a level at a chosen difficulty. */
export function levelSkill(level, difficulty) {
  const base = DIFFICULTY_SKILL[difficulty] ?? 0.45;
  const L = LEVELS[level - 1];
  const s = base + (1 - base) * 0.35 * ((level - 1) / 39) + (L && L.boss ? 0.08 : 0);
  return Math.min(1, s);
}

// ------------------------------------------------------------ stats

export const START_STATS = { xp: 0, stamina: 10, strength: 10 };

export const hearts = (st) => Math.min(6, 3 + Math.floor(Math.max(0, st.stamina - 10) / 20));
export const damage = (st) => 1 + Math.floor(Math.max(0, st.strength - 10) / 30);
export const hints = (st) => 1 + Math.floor(st.strength / 40);
export const undos = (st) => 1 + Math.floor(st.stamina / 40);

/** Stat gains for winning a level. */
export function gains(level) {
  const boss = level % 10 === 0;
  return {
    xp: (50 + 10 * level) * (boss ? 2 : 1),
    stamina: boss ? 5 : 2,
    strength: boss ? 5 : 2,
  };
}

const RANKS = [
  [0, 'novice'], [300, 'doodler'], [1000, 'scribbler'], [2500, 'tactician'],
  [5000, 'strategist'], [9000, 'master'], [14000, 'grandmaster'], [20000, 'legend'],
];
/** Rank key (i18n "rank.<key>") and progress to the next rank. */
export function rank(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++;
  const next = RANKS[i + 1];
  return { key: RANKS[i][1], index: i, next: next ? next[0] : null, progress: next ? (xp - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1 };
}

/** Points for a won level (must match the server's MaxScore bound). */
export function levelScore(level, difficulty, heartsLeft, flawless) {
  const boss = level % 10 === 0;
  return Math.round((MULT[difficulty] ?? 1) * ((100 + 20 * level) * (boss ? 2 : 1) + 25 * Math.min(6, heartsLeft) + (flawless ? 100 : 0)));
}

/** Stars (1-3) for a won level. */
export function stars(heartsLeft, maxHearts, flawless) {
  if (flawless) return 3;
  return heartsLeft >= Math.ceil(maxHearts / 2) ? 2 : 1;
}

/** A fresh run (score chase) at a difficulty, starting at `level`. */
export function newRun(difficulty, level = 1) {
  return { difficulty, level, score: 0, lives: 3, wins: 0, losses: 0, best: level - 1, seconds: 0, started: Date.now() };
}
