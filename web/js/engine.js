// TikTakTok rules engine: every variant, move generation, win detection.
// Pure module (no DOM) used by the UI, the AI worker and the tests.
//
// Marks: 1 = X, 2 = O. Players: 1 moves first and plays X, 2 plays O
// (in "wild" each player chooses the mark for every move).
// A move is an integer: the cell index, plus 4096 when a wild move places O.

export const X = 1, O = 2, DRAW = 3;
export const WILD_O = 4096;

export const VARIANTS = {
  classic:  { id: 'classic',  w: 3,  h: 3,  layers: 1, k: 3 },
  misere:   { id: 'misere',   w: 3,  h: 3,  layers: 1, k: 3, misere: true },
  fading:   { id: 'fading',   w: 3,  h: 3,  layers: 1, k: 3, fade: 3, maxMoves: 80 },
  wild:     { id: 'wild',     w: 3,  h: 3,  layers: 1, k: 3, wild: true },
  big4:     { id: 'big4',     w: 4,  h: 4,  layers: 1, k: 4 },
  connect4: { id: 'connect4', w: 7,  h: 6,  layers: 1, k: 4, gravity: true },
  gomoku:   { id: 'gomoku',   w: 15, h: 15, layers: 1, k: 5 },
  qubic:    { id: 'qubic',    w: 4,  h: 4,  layers: 4, k: 4 },
  ultimate: { id: 'ultimate', w: 9,  h: 9,  layers: 1, k: 3, ultimate: true },
};
export const VARIANT_IDS = Object.keys(VARIANTS);

// ------------------------------------------------------------ geometry

const geoCache = new Map();

/** Precomputed geometry for a variant: directions, line windows, neighbours. */
export function geometry(v) {
  if (geoCache.has(v.id)) return geoCache.get(v.id);
  const { w, h, layers: d, k } = v;
  const n = w * h * d;
  const dirs = [];
  for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy && !dz) continue;
    if (d === 1 && dz) continue;
    // keep one of each opposite pair
    const key = dz * 9 + dy * 3 + dx;
    if (key > 0) dirs.push([dx, dy, dz]);
  }
  const idx = (x, y, z) => z * w * h + y * w + x;
  const windows = [];
  if (v.ultimate) {
    // 3-in-a-row windows inside each of the nine 3x3 boards
    for (let b = 0; b < 9; b++) {
      const br = Math.floor(b / 3) * 3, bc = (b % 3) * 3;
      for (const l of LINES3) windows.push(l.map((p) => (br + Math.floor(p / 3)) * 9 + bc + (p % 3)));
    }
  } else {
    for (let z = 0; z < d; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      for (const [dx, dy, dz] of dirs) {
        const ex = x + dx * (k - 1), ey = y + dy * (k - 1), ez = z + dz * (k - 1);
        if (ex < 0 || ex >= w || ey < 0 || ey >= h || ez < 0 || ez >= d) continue;
        const cells = [];
        for (let i = 0; i < k; i++) cells.push(idx(x + dx * i, y + dy * i, z + dz * i));
        windows.push(cells);
      }
    }
  }
  const cellWindows = Array.from({ length: n }, () => []);
  windows.forEach((win, wi) => win.forEach((c) => cellWindows[c].push(wi)));
  // neighbours within distance 2 (for gomoku-style candidate generation)
  const near = [];
  if (n > 64 && !v.ultimate) {
    for (let c = 0; c < n; c++) {
      const x = c % w, y = Math.floor(c / w) % h, list = [];
      for (let yy = Math.max(0, y - 2); yy <= Math.min(h - 1, y + 2); yy++)
        for (let xx = Math.max(0, x - 2); xx <= Math.min(w - 1, x + 2); xx++)
          if (xx !== x || yy !== y) list.push(yy * w + xx);
      near.push(list);
    }
  }
  const g = { n, dirs, windows, cellWindows, near, idx, coords: (c) => [c % w, Math.floor(c / w) % h, Math.floor(c / (w * h))] };
  geoCache.set(v.id, g);
  return g;
}

export const LINES3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

/** Sub-board (0..8) and local position (0..8) of an ultimate cell. */
export const ultBoard = (c) => Math.floor(Math.floor(c / 9) / 3) * 3 + Math.floor((c % 9) / 3);
export const ultLocal = (c) => (Math.floor(c / 9) % 3) * 3 + ((c % 9) % 3);
export const ultCell = (b, p) => (Math.floor(b / 3) * 3 + Math.floor(p / 3)) * 9 + (b % 3) * 3 + (p % 3);

// ------------------------------------------------------------ zobrist

let zSeed = 0x9e3779b9;
const zrand = () => { zSeed ^= zSeed << 13; zSeed ^= zSeed >>> 17; zSeed ^= zSeed << 5; return zSeed >>> 0; };
const ZOB = Array.from({ length: 256 * 3 }, () => [zrand(), zrand()]);
const ZTURN = [zrand(), zrand()];

// ------------------------------------------------------------ game

export class Game {
  constructor(variantId = 'classic') {
    const v = VARIANTS[variantId];
    if (!v) throw new Error('unknown variant ' + variantId);
    this.v = v;
    this.geo = geometry(v);
    this.cells = new Int8Array(this.geo.n);
    this.turn = 1;              // player to move (1 or 2)
    this.moves = [];            // history: {move, cell, mark, player, removed}
    this.winner = 0;            // 0 running, 1/2 player, 3 draw
    this.winCells = [];
    this.count = 0;             // marks on the board
    this.hash = [0, 0];
    this.queues = [[], [], []]; // fading: cells of each player's marks, oldest first
    this.boardWin = v.ultimate ? new Int8Array(9) : null; // ultimate sub-board results
    this.nextBoard = -1;        // ultimate: forced sub-board or -1 (free)
  }

  clone() {
    const g = Object.create(Game.prototype);
    g.v = this.v; g.geo = this.geo;
    g.cells = this.cells.slice(); g.turn = this.turn;
    g.moves = this.moves.slice(); g.winner = this.winner; g.winCells = this.winCells.slice();
    g.count = this.count; g.hash = this.hash.slice();
    g.queues = this.queues.map((q) => q.slice());
    g.boardWin = this.boardWin ? this.boardWin.slice() : null;
    g.nextBoard = this.nextBoard;
    return g;
  }

  /** Mark the current player places with a plain (non-wild) move. */
  markOf(player) { return player === 1 ? X : O; }

  /** Is cell c playable now (ignoring the wild mark choice)? */
  canPlay(c) {
    if (this.winner || c < 0 || c >= this.geo.n || this.cells[c]) return false;
    const v = this.v;
    if (v.gravity) { const below = c + v.w; return below >= this.geo.n || this.cells[below] !== 0; }
    if (v.ultimate) {
      const b = ultBoard(c);
      if (this.boardWin[b]) return false;
      return this.nextBoard < 0 || this.nextBoard === b;
    }
    return true;
  }

  /** For gravity variants: the landing cell for a click anywhere in a column, else c. */
  landing(c) {
    if (!this.v.gravity) return c;
    const w = this.v.w, col = c % w;
    for (let r = this.v.h - 1; r >= 0; r--) if (!this.cells[r * w + col]) return r * w + col;
    return -1;
  }

  /** Legal moves (integers). Wild variants list both marks per cell. */
  legalMoves() {
    const out = [];
    if (this.winner) return out;
    const v = this.v, n = this.geo.n;
    if (v.gravity) {
      for (let col = 0; col < v.w; col++) { const c = this.landing(col); if (c >= 0) out.push(c); }
      return out;
    }
    for (let c = 0; c < n; c++) if (this.canPlay(c)) { out.push(c); if (v.wild) out.push(c + WILD_O); }
    return out;
  }

  /** Legal cell mask for the UI. */
  legalMask() {
    const m = new Uint8Array(this.geo.n);
    if (this.winner) return m;
    if (this.v.gravity) { for (let col = 0; col < this.v.w; col++) { const c = this.landing(col); if (c >= 0) m[c] = 1; } return m; }
    for (let c = 0; c < this.geo.n; c++) if (this.canPlay(c)) m[c] = 1;
    return m;
  }

  _set(c, mark) {
    const old = this.cells[c];
    if (old) { this.hash[0] ^= ZOB[c * 3 + old][0]; this.hash[1] ^= ZOB[c * 3 + old][1]; }
    this.cells[c] = mark;
    if (mark) { this.hash[0] ^= ZOB[c * 3 + mark][0]; this.hash[1] ^= ZOB[c * 3 + mark][1]; }
  }

  /** Play a move. Returns the history record or null when illegal. */
  play(move) {
    const v = this.v;
    let c = move & 4095;
    const mark = v.wild ? (move & WILD_O ? O : X) : this.markOf(this.turn);
    if (v.gravity) c = this.landing(c);
    if (!this.canPlay(c)) return null;
    const player = this.turn;
    const rec = { move: v.wild ? c + (mark === O ? WILD_O : 0) : c, cell: c, mark, player, removed: -1, prevNext: this.nextBoard, boardResult: 0 };
    if (v.fade) {
      const q = this.queues[player];
      if (q.length >= v.fade) { rec.removed = q.shift(); this._set(rec.removed, 0); this.count--; }
      q.push(c);
    }
    this._set(c, mark);
    this.count++;
    this.moves.push(rec);
    this._evaluate(rec);
    this.turn = 3 - player;
    this.hash[0] ^= ZTURN[0]; this.hash[1] ^= ZTURN[1];
    return rec;
  }

  /** Undo the last move. */
  undo() {
    const rec = this.moves.pop();
    if (!rec) return null;
    const v = this.v;
    this.turn = rec.player;
    this.hash[0] ^= ZTURN[0]; this.hash[1] ^= ZTURN[1];
    this._set(rec.cell, 0);
    this.count--;
    if (v.fade) {
      const q = this.queues[rec.player];
      q.pop();
      if (rec.removed >= 0) { q.unshift(rec.removed); this._set(rec.removed, rec.mark); this.count++; }
    }
    if (v.ultimate) {
      const b = ultBoard(rec.cell);
      if (rec.boardResult) this.boardWin[b] = 0;
      this.nextBoard = rec.prevNext;
    }
    this.winner = 0;
    this.winCells = [];
    return rec;
  }

  /** Line through cell c of the given mark, length >= k (non-ultimate). */
  lineAt(c, mark) {
    const { w, h, layers: d, k } = this.v;
    const [x, y, z] = this.geo.coords(c);
    for (const [dx, dy, dz] of this.geo.dirs) {
      const line = [c];
      for (const s of [1, -1]) {
        let xx = x + dx * s, yy = y + dy * s, zz = z + dz * s;
        while (xx >= 0 && xx < w && yy >= 0 && yy < h && zz >= 0 && zz < d && this.cells[zz * w * h + yy * w + xx] === mark) {
          if (s > 0) line.push(zz * w * h + yy * w + xx); else line.unshift(zz * w * h + yy * w + xx);
          xx += dx * s; yy += dy * s; zz += dz * s;
        }
      }
      if (line.length >= k) return line;
    }
    return null;
  }

  _evaluate(rec) {
    const v = this.v, c = rec.cell, mark = rec.mark, player = rec.player;
    if (v.ultimate) {
      const b = ultBoard(c);
      // sub-board result
      for (const l of LINES3) {
        const cs = l.map((p) => ultCell(b, p));
        if (cs.every((q) => this.cells[q] === mark)) { this.boardWin[b] = player; rec.boardResult = player; rec.subLine = cs; break; }
      }
      if (!this.boardWin[b]) {
        let full = true;
        for (let p = 0; p < 9; p++) if (!this.cells[ultCell(b, p)]) { full = false; break; }
        if (full) { this.boardWin[b] = DRAW; rec.boardResult = DRAW; }
      }
      // meta result
      if (rec.boardResult === player) {
        for (const l of LINES3) if (l.every((q) => this.boardWin[q] === player)) {
          this.winner = player;
          this.winCells = [];
          for (const q of l) for (let p = 0; p < 9; p++) this.winCells.push(ultCell(q, p));
          this.winLine = l;
          return;
        }
      }
      let open = false;
      for (let q = 0; q < 9; q++) if (!this.boardWin[q]) { open = true; break; }
      if (!open) { this.winner = DRAW; return; }
      const nb = ultLocal(c);
      this.nextBoard = this.boardWin[nb] ? -1 : nb;
      return;
    }
    const line = this.lineAt(c, mark);
    if (line) {
      // misère: completing a line loses; otherwise (and in wild) the mover wins
      this.winner = v.misere ? 3 - player : player;
      this.winCells = line;
      return;
    }
    if (v.fade) {
      if (this.moves.length >= v.maxMoves) this.winner = DRAW;
      return;
    }
    if (this.count >= this.geo.n) this.winner = DRAW;
  }

  /** Marks that will vanish on the next move of the player to move (fading). */
  fadingNext() {
    if (!this.v.fade || this.winner) return [];
    const out = [];
    for (const p of [1, 2]) { const q = this.queues[p]; if (q.length >= this.v.fade) out.push(q[0]); }
    return out;
  }

  /** Snapshot for board views (see docs/CONTRACTS.md). */
  viewState() {
    const last = this.moves[this.moves.length - 1];
    return {
      cells: this.cells, lastMove: last ? last.cell : -1, winCells: this.winCells,
      fadingNext: this.fadingNext(), legal: this.legalMask(), turn: this.turn,
      activeBoards: this.v.ultimate ? [...Array(9).keys()].filter((b) => !this.boardWin[b] && (this.nextBoard < 0 || this.nextBoard === b)) : null,
      boardWinners: this.boardWin, winner: this.winner,
      fadeQueues: this.v.fade ? this.queues : null,
      owners: this.v.wild ? this.owners() : null,
    };
  }

  /** Player (1|2) who placed the mark on each cell, 0 for empty cells. */
  owners() {
    const o = new Int8Array(this.geo.n);
    for (const m of this.moves) { o[m.cell] = m.player; if (m.removed >= 0) o[m.removed] = 0; }
    return o;
  }

  /** Compact move list for saving / workers. */
  serialize() { return { variant: this.v.id, moves: this.moves.map((m) => m.move) }; }
  static from(data) {
    const g = new Game(data.variant);
    for (const m of data.moves) if (!g.play(m)) throw new Error('illegal move in history: ' + m);
    return g;
  }
}

/** Human readable coordinate of a cell ("B2", "C3 layer 2"). */
export function cellName(v, c) {
  const col = c % v.w, row = Math.floor(c / v.w) % v.h, z = Math.floor(c / (v.w * v.h));
  const letters = 'ABCDEFGHJKLMNOPQRST';
  let s = letters[col] + (v.h - row);
  if (v.layers > 1) s += '·' + (z + 1);
  return s;
}
