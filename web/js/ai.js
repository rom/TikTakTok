// Computer players for every variant: iterative-deepening negamax with
// alpha-beta pruning, a transposition table, incremental line-window
// evaluation and skill-dependent mistakes. Pure module (runs in a worker).
import { Game, VARIANTS, LINES3, ultBoard, ultCell, X, O, DRAW, WILD_O } from './engine.js';

const WIN = 1_000_000;
const WEIGHTS = {
  3: [0, 1, 12, WIN],
  4: [0, 1, 9, 70, WIN],
  5: [0, 1, 8, 60, 700, WIN],
};

/** Per-variant search limits: [depth at skill 0, depth at skill 1], candidates for big boards. */
const LIMITS = {
  classic: { d: [1, 9] }, misere: { d: [1, 9] }, wild: { d: [1, 9] },
  fading: { d: [1, 9] }, big4: { d: [1, 8] }, connect4: { d: [1, 12] },
  gomoku: { d: [1, 4], cand: [6, 14] }, qubic: { d: [1, 5] }, ultimate: { d: [1, 8] },
};

/** Skill (0..1) for a named difficulty. */
export const DIFFICULTY_SKILL = { 'super-easy': 0, easy: 0.22, normal: 0.45, hard: 0.65, 'super-hard': 0.82, insane: 1 };

class Timeout extends Error {}

export class Searcher {
  constructor(game, opts = {}) {
    this.g = game;
    this.v = game.v;
    this.geo = game.geo;
    this.k = this.v.k;
    this.W = WEIGHTS[this.k] || WEIGHTS[3];
    this.windowEval = !this.v.ultimate && !this.v.wild && !this.v.misere;
    this.tt = new Map();
    this.nodes = 0;
    this.deadline = Infinity;
    this.rand = opts.rand || Math.random;
    const nw = this.geo.windows.length;
    this.cx = new Int8Array(nw); this.co = new Int8Array(nw);
    this.score = 0; // X perspective
    if (this.windowEval) {
      for (let c = 0; c < this.geo.n; c++) if (game.cells[c]) this._add(c, game.cells[c], 1);
    }
  }

  _contrib(wi) {
    const a = this.cx[wi], b = this.co[wi];
    if (a && b) return 0;
    return a ? this.W[Math.min(a, this.k)] : b ? -this.W[Math.min(b, this.k)] : 0;
  }
  _add(c, mark, sign) {
    for (const wi of this.geo.cellWindows[c]) {
      this.score -= this._contrib(wi);
      if (mark === X) this.cx[wi] += sign; else this.co[wi] += sign;
      this.score += this._contrib(wi);
    }
  }
  make(m) {
    const rec = this.g.play(m);
    if (rec && this.windowEval) {
      if (rec.removed >= 0) this._add(rec.removed, rec.mark, -1);
      this._add(rec.cell, rec.mark, 1);
    }
    return rec;
  }
  unmake() {
    const rec = this.g.undo();
    if (rec && this.windowEval) {
      this._add(rec.cell, rec.mark, -1);
      if (rec.removed >= 0) this._add(rec.removed, rec.mark, 1);
    }
    return rec;
  }

  /** Static evaluation from the side to move. */
  evaluate() {
    const g = this.g;
    let s;
    if (this.v.ultimate) s = this._ultimateEval();
    else if (this.windowEval) s = this.score;
    else s = 0;
    // X perspective -> side to move (player 1 plays X)
    s = g.turn === 1 ? s : -s;
    return s + (this.windowEval ? 3 : 0);
  }

  _ultimateEval() {
    const g = this.g, bw = g.boardWin;
    let s = 0;
    const meta = [0, 0, 0];
    const BW = [1.4, 1, 1.4, 1, 1.8, 1, 1.4, 1, 1.4];
    for (let b = 0; b < 9; b++) {
      if (bw[b] === 1) { s += 120 * BW[b]; continue; }
      if (bw[b] === 2) { s -= 120 * BW[b]; continue; }
      if (bw[b] === DRAW) continue;
      let local = 0;
      for (const l of LINES3) {
        let a = 0, o = 0;
        for (const p of l) { const v = g.cells[ultCell(b, p)]; if (v === X) a++; else if (v === O) o++; }
        if (a && !o) local += a === 2 ? 9 : 1;
        else if (o && !a) local -= o === 2 ? 9 : 1;
      }
      s += local * BW[b];
    }
    for (const l of LINES3) {
      let a = 0, o = 0, d = 0;
      for (const q of l) { if (bw[q] === 1) a++; else if (bw[q] === 2) o++; else if (bw[q] === DRAW) d++; }
      if (d) continue;
      if (a && !o) s += a === 2 ? 260 : 40;
      else if (o && !a) s -= o === 2 ? 260 : 40;
    }
    meta[0] = 0;
    // a free choice for the side to move is an advantage for them
    if (g.nextBoard < 0) s += g.turn === 1 ? 35 : -35;
    return s;
  }

  /** Quick per-move ordering value (higher = try first). */
  moveValue(m) {
    const g = this.g, c = m & 4095;
    if (this.v.gravity || this.windowEval) {
      const mine = g.markOf(g.turn), theirs = 3 - mine;
      let v = 0;
      for (const wi of this.geo.cellWindows[this.v.gravity ? g.landing(c) : c]) {
        const a = mine === X ? this.cx[wi] : this.co[wi];
        const b = mine === X ? this.co[wi] : this.cx[wi];
        if (!b) v += this.W[Math.min(a + 1, this.k)] * 1.1;
        if (!a) v += this.W[Math.min(b + 1, this.k)];
      }
      void theirs;
      return v;
    }
    if (this.v.ultimate) {
      const b = ultBoard(c), local = (Math.floor(c / 9) % 3) * 3 + ((c % 9) % 3);
      let v = local === 4 ? 3 : local % 2 === 0 ? 2 : 1;
      if (g.boardWin[local]) v -= 6; // sends the opponent anywhere
      void b;
      return v;
    }
    const local = c % 9;
    return local === 4 ? 3 : local % 2 === 0 ? 2 : 1;
  }

  /** Candidate moves, ordered; big boards keep the best `cand`. */
  candidates(cand = 0) {
    const g = this.g;
    let moves;
    if (this.geo.near.length && g.count > 0) {
      const seen = new Uint8Array(this.geo.n);
      moves = [];
      for (let c = 0; c < this.geo.n; c++) {
        if (!g.cells[c]) continue;
        for (const q of this.geo.near[c]) if (!seen[q] && !g.cells[q]) { seen[q] = 1; moves.push(q); }
      }
    } else if (this.geo.near.length) {
      const mid = Math.floor(this.v.h / 2) * this.v.w + Math.floor(this.v.w / 2);
      return [mid];
    } else moves = g.legalMoves();
    const scored = moves.map((m) => [m, this.moveValue(m)]);
    scored.sort((a, b) => b[1] - a[1]);
    if (cand && scored.length > cand) scored.length = cand;
    return scored.map((x) => x[0]);
  }

  ttKey() { const h = this.g.hash; return h[0] * 2097152 + (h[1] & 0x1fffff) + 1; }

  negamax(depth, alpha, beta, ply, cand) {
    const g = this.g;
    if ((++this.nodes & 1023) === 0 && Date.now() > this.deadline) throw new Timeout();
    if (g.winner) {
      if (g.winner === DRAW) return 0;
      return g.winner === g.turn ? WIN - ply : -(WIN - ply);
    }
    if (depth <= 0) return this.evaluate();
    const a0 = alpha;
    const key = this.v.fade ? 0 : this.ttKey();
    let best = null;
    if (key) {
      const e = this.tt.get(key);
      if (e) {
        if (e.d >= depth) {
          if (e.f === 0) return e.v;
          if (e.f < 0 && e.v <= alpha) return e.v;
          if (e.f > 0 && e.v >= beta) return e.v;
        }
        best = e.m;
      }
    }
    const moves = this.candidates(cand);
    if (best != null) { const i = moves.indexOf(best); if (i > 0) { moves.splice(i, 1); moves.unshift(best); } }
    let bestV = -Infinity, bestM = moves[0];
    for (const m of moves) {
      if (!this.make(m)) continue;
      const v = -this.negamax(depth - 1, -beta, -alpha, ply + 1, cand);
      this.unmake();
      if (v > bestV) { bestV = v; bestM = m; }
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    if (bestV === -Infinity) return 0;
    if (key) {
      if (this.tt.size > 400000) this.tt.clear();
      this.tt.set(key, { d: depth, v: bestV, f: bestV <= a0 ? -1 : bestV >= beta ? 1 : 0, m: bestM });
    }
    return bestV;
  }

  /** Score every root move at increasing depth until the time runs out. */
  searchRoot(maxDepth, timeMs, cand) {
    this.deadline = Date.now() + timeMs;
    let moves = this.candidates(cand);
    let result = moves.map((m) => ({ m, v: 0 }));
    let reached = 0;
    for (let d = 1; d <= maxDepth; d++) {
      const cur = [];
      try {
        for (const { m } of result) {
          if (!this.make(m)) continue;
          // full window for every root move so that all scores are exact enough to rank
          const v = -this.negamax(d - 1, -Infinity, Infinity, 1, cand);
          this.unmake();
          cur.push({ m, v });
        }
      } catch (e) {
        if (!(e instanceof Timeout)) throw e;
        // unwind any moves left on the board by the aborted search
        while (this.g.moves.length > this.rootLen) this.unmake();
        break;
      }
      cur.sort((a, b) => b.v - a.v);
      result = cur;
      reached = d;
      if (Math.abs(cur[0].v) > WIN / 2) break; // forced result found
    }
    return { scored: result, depth: reached };
  }
}

/**
 * Choose a move.
 * opts: { skill 0..1, timeMs, seed, maxDepth? }
 * Returns { move, depth, nodes, scored }.
 */
export function chooseMove(gameOrData, opts = {}) {
  const game = gameOrData instanceof Game ? gameOrData.clone() : Game.from(gameOrData);
  const skill = Math.max(0, Math.min(1, opts.skill ?? 0.5));
  const rand = opts.rand || mulberry(opts.seed ?? (Date.now() & 0xffff));
  const legal = game.legalMoves();
  if (!legal.length) return { move: -1 };
  if (legal.length === 1) return { move: legal[0], depth: 0, nodes: 0 };
  const lim = LIMITS[game.v.id] || { d: [1, 6] };
  const maxDepth = opts.maxDepth ?? Math.max(1, Math.round(lim.d[0] + (lim.d[1] - lim.d[0]) * Math.pow(skill, 1.3)));
  const cand = lim.cand ? Math.round(lim.cand[0] + (lim.cand[1] - lim.cand[0]) * skill) : 0;
  const timeMs = opts.timeMs ?? 120 + 1880 * skill;
  const blunder = 0.7 * Math.pow(1 - skill, 2);

  // pure chance: a random (but nearby, on big boards) move
  if (rand() < blunder * 0.6) {
    const pool = game.geo.near.length ? new Searcher(game, { rand }).candidates(24) : legal;
    return { move: pool[Math.floor(rand() * pool.length)], depth: 0, nodes: 0, random: true };
  }
  const s = new Searcher(game, { rand });
  s.rootLen = game.moves.length;
  const { scored, depth } = s.searchRoot(maxDepth, timeMs, cand);
  let pick = scored[0];
  // mistakes: occasionally take a weaker (but not suicidal) move
  if (scored.length > 1 && rand() < blunder) {
    const ok = scored.filter((x) => x.v > -WIN / 2);
    const pool = ok.length > 1 ? ok.slice(1, Math.min(ok.length, 4)) : scored.slice(1, 3);
    if (pool.length) pick = pool[Math.floor(rand() * pool.length)];
  } else {
    // equally good moves: pick at random for variety
    const top = scored.filter((x) => x.v >= scored[0].v - (skill > 0.95 ? 0 : 2));
    pick = top[Math.floor(rand() * top.length)];
  }
  return { move: pick.m, depth, nodes: s.nodes, scored: scored.slice(0, 8) };
}

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export { VARIANTS, WILD_O };
