// 2D board view: a hand-drawn board on chalkboard, paper, glass, whiteboard,
// wood or candy. Grid lines and marks are drawn stroke by stroke, like a
// real game of tic-tac-toe. See docs/CONTRACTS.md for the interface.
import { rng, clamp, easeOut, easeOutBack, rgba, shade, mix, roundRect, TAU } from './art/kit.js';
import { ultBoard, ultCell, X, O, DRAW } from './engine.js';

const DPR_CAP = 2;

export class Board2D {
  constructor() {
    this.v = null;
    this.theme = null;
    this.rect = { x: 0, y: 0, w: 100, h: 100 };
    this.state = null;
    this.marks = new Map();     // cell -> {mark, t (0..1 draw progress), born, erase}
    this.erasing = [];          // {cell, mark, t}
    this.win = null;            // {cells, mark, t}
    this.cursor = -1; this.hover = -1; this.ghost = X;
    this.gridT = 1;             // grid reveal progress
    this.time = 0;
    this.cache = null; this.dirty = true;
    this.surface = null;
    this.reduced = false;
    this.dpr = 1;
    this.drops = new Map();     // gravity: cell -> drop progress
    this.boardMarks = new Map(); // ultimate: sub-board -> {mark, t}
    this.shake = 0;
  }

  setReducedMotion(v) { this.reduced = v; }
  setVariant(v) {
    this.v = v; this.marks.clear(); this.erasing = []; this.win = null; this.boardMarks.clear(); this.drops.clear();
    this.gridT = this.reduced ? 1 : 0; this.dirty = true; this.surface = null; this._geometry();
  }
  setTheme(t) { this.theme = t; this.surface = null; this.dirty = true; }
  setGhost(mark) { this.ghost = mark; }
  /** Colours of player 1 and 2; in wild every mark gets a tag in its owner's colour. */
  setOwnerColors(colors) { this.ownerColors = colors; }
  layout(r) {
    const same = this.rect && r.x === this.rect.x && r.y === this.rect.y && r.w === this.rect.w && r.h === this.rect.h;
    this.rect = { ...r };
    this.dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
    if (!same) { this.surface = null; this.dirty = true; this._geometry(); }
  }

  // ---------------------------------------------------------- geometry

  /** Preferred aspect (w/h) of the board panel for the current variant. */
  aspect(wide = true) {
    const v = this.v;
    if (!v) return 1;
    if (v.layers > 1) return wide ? 3.9 : 1.0;
    return v.w / v.h;
  }

  _geometry() {
    const v = this.v;
    if (!v) return;
    const r = this.rect;
    const pad = Math.min(r.w, r.h) * 0.06;
    this.pad = pad;
    this.panels = [];
    if (v.layers > 1) {
      // four layer boards: in a row when wide, 2x2 otherwise
      const wide = r.w / r.h > 2.2;
      const cols = wide ? 4 : 2, rows = wide ? 1 : 2;
      const gap = pad * 0.9;
      const cs = Math.min((r.w - pad * 2 - gap * (cols - 1)) / (cols * v.w), (r.h - pad * 2 - gap * (rows - 1) - pad * 0.6 * rows) / (rows * v.h));
      const tw = cols * v.w * cs + gap * (cols - 1), th = rows * (v.h * cs + pad * 0.6) + gap * (rows - 1);
      for (let z = 0; z < v.layers; z++) {
        const c = z % cols, rr = Math.floor(z / cols);
        this.panels.push({ z, x: r.x + (r.w - tw) / 2 + c * (v.w * cs + gap), y: r.y + (r.h - th) / 2 + rr * (v.h * cs + pad * 0.6 + gap) + pad * 0.6, cs, cols: v.w, rows: v.h });
      }
    } else if (v.ultimate) {
      const gapK = 0.35; // gap between sub-boards in cells
      const cs = Math.min((r.w - pad * 2) / (9 + gapK * 2), (r.h - pad * 2) / (9 + gapK * 2));
      const tw = cs * (9 + gapK * 2);
      this.panels.push({ z: 0, x: r.x + (r.w - tw) / 2, y: r.y + (r.h - tw) / 2, cs, cols: 9, rows: 9, gap: cs * gapK });
    } else {
      const top = v.gravity ? 0.6 : 0; // room for the drop arrow
      const cs = Math.min((r.w - pad * 2) / v.w, (r.h - pad * 2) / (v.h + top));
      const tw = cs * v.w, th = cs * (v.h + top);
      this.panels.push({ z: 0, x: r.x + (r.w - tw) / 2, y: r.y + (r.h - th) / 2 + top * cs, cs, cols: v.w, rows: v.h });
    }
    this.cs = this.panels[0].cs;
  }

  /** Centre and size of a cell. */
  cellRect(c) {
    const v = this.v;
    const plane = v.w * v.h, z = Math.floor(c / plane), p = this.panels[z] || this.panels[0];
    const x = c % v.w, y = Math.floor(c / v.w) % v.h;
    let px = p.x + x * p.cs, py = p.y + y * p.cs;
    if (p.gap) { px += Math.floor(x / 3) * p.gap; py += Math.floor(y / 3) * p.gap; }
    return { x: px, y: py, s: p.cs, cx: px + p.cs / 2, cy: py + p.cs / 2 };
  }

  pick(px, py) {
    const v = this.v;
    if (!v) return -1;
    const n = v.w * v.h * v.layers;
    for (let c = 0; c < n; c++) {
      const r = this.cellRect(c);
      if (px >= r.x && px < r.x + r.s && py >= r.y && py < r.y + r.s) return c;
    }
    if (v.gravity) { // above the board: the column
      const p = this.panels[0];
      if (py < p.y && py > p.y - p.cs * 1.2 && px >= p.x && px < p.x + p.cs * v.w) return Math.floor((px - p.x) / p.cs);
    }
    return -1;
  }

  // ---------------------------------------------------------- state

  sync(state) {
    const prev = this.state;
    this.state = state;
    const cells = state.cells;
    // marks that disappeared (fading, undo) erase themselves
    for (const [c, m] of [...this.marks]) {
      if (cells[c] !== m.mark) {
        this.marks.delete(c);
        if (!this.reduced) this.erasing.push({ cell: c, mark: m.mark, t: 0, seed: m.seed });
      }
    }
    for (let c = 0; c < cells.length; c++) {
      if (cells[c] && !this.marks.has(c)) this.marks.set(c, { mark: cells[c], t: 1, seed: c * 7919 + cells[c] });
    }
    if (this.v && this.v.ultimate && state.boardWinners) {
      for (let b = 0; b < 9; b++) {
        const w = state.boardWinners[b];
        if (w && !this.boardMarks.has(b)) this.boardMarks.set(b, { mark: w, t: prev ? 0 : 1 });
        if (!w) this.boardMarks.delete(b);
      }
    }
    if (!state.winCells || !state.winCells.length) this.win = null;
    this.dirty = true;
  }

  place(c, mark) {
    const m = { mark, t: this.reduced ? 1 : 0, seed: c * 7919 + mark };
    this.marks.set(c, m);
    if (this.v.gravity && !this.reduced) this.drops.set(c, 0);
    this.dirty = true;
  }

  showWin(cells, mark) {
    if (!cells || !cells.length) return;
    let pts;
    if (this.v.ultimate) {
      // cells = all cells of the 3 won boards: draw through the board centres
      const boards = [...new Set(cells.map(ultBoard))];
      pts = boards.map((b) => this.cellRect(ultCell(b, 4)));
    } else pts = cells.map((c) => this.cellRect(c));
    this.win = { cells, mark, t: this.reduced ? 1 : 0, pts };
    this.shake = this.reduced ? 0 : 1;
  }

  setCursor(c) { this.cursor = c; }
  setHover(c) { this.hover = c; }

  update(dt) {
    this.time += dt;
    const sp = this.reduced ? 100 : 1;
    if (this.gridT < 1) { this.gridT = Math.min(1, this.gridT + dt * 1.6 * sp); this.dirty = true; }
    for (const m of this.marks.values()) if (m.t < 1) { m.t = Math.min(1, m.t + dt * 2.6 * sp); if (m.t >= 1) this.dirty = true; }
    for (const [c, d] of this.drops) { const nd = d + dt * 3.2 * sp; if (nd >= 1) { this.drops.delete(c); this.dirty = true; } else this.drops.set(c, nd); }
    for (const b of this.boardMarks.values()) if (b.t < 1) { b.t = Math.min(1, b.t + dt * 1.8 * sp); if (b.t >= 1) this.dirty = true; }
    this.erasing = this.erasing.filter((e) => (e.t += dt * 2.2 * sp) < 1);
    if (this.win && this.win.t < 1) this.win.t = Math.min(1, this.win.t + dt * 1.5 * sp);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.5);
  }

  dispose() { this.cache = null; this.surface = null; }

  // ---------------------------------------------------------- drawing

  draw(ctx) {
    if (!this.v || !this.theme) return;
    const r = this.rect;
    const animating = this.gridT < 1 || [...this.marks.values()].some((m) => m.t < 1) || this.drops.size || [...this.boardMarks.values()].some((b) => b.t < 1);
    ctx.save();
    if (this.shake > 0) {
      const a = this.shake * this.cs * 0.04;
      ctx.translate(Math.sin(this.time * 61) * a, Math.cos(this.time * 47) * a);
    }
    if (!this.surface) this._buildSurface();
    // static cache: surface + grid + finished marks
    if (this.dirty && !animating) this._buildCache();
    if (this.cache && !animating) {
      ctx.drawImage(this.cache, r.x - this.margin, r.y - this.margin, r.w + this.margin * 2, r.h + this.margin * 2);
    } else {
      ctx.drawImage(this.surface, r.x - this.margin, r.y - this.margin, r.w + this.margin * 2, r.h + this.margin * 2);
      this._drawGrid(ctx, this.gridT);
      this._drawMarks(ctx, false);
    }
    this._drawOverlay(ctx);
    ctx.restore();
  }

  _canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * this.dpr)); c.height = Math.max(1, Math.round(h * this.dpr));
    return c;
  }

  _buildCache() {
    const r = this.rect, m = this.margin;
    const c = this.cache && this.cache.width === this.surface.width ? this.cache : this._canvas(r.w + m * 2, r.h + m * 2);
    const x = c.getContext('2d');
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    x.clearRect(0, 0, r.w + m * 2, r.h + m * 2);
    x.drawImage(this.surface, 0, 0, r.w + m * 2, r.h + m * 2);
    x.translate(m - r.x, m - r.y);
    this._drawGrid(x, 1);
    this._drawMarks(x, true);
    this.cache = c;
    this.dirty = false;
  }

  /** Board surface: frame, material, texture. Cached per layout/theme. */
  _buildSurface() {
    const r = this.rect, t = this.theme;
    const m = this.margin = Math.min(r.w, r.h) * 0.05;
    const W = r.w + m * 2, H = r.h + m * 2;
    const c = this._canvas(W, H), x = c.getContext('2d');
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const R = rng(97);
    const rad = Math.min(r.w, r.h) * 0.045;
    // drop shadow
    x.save();
    x.shadowColor = 'rgba(0,0,0,0.45)'; x.shadowBlur = m * 0.9; x.shadowOffsetY = m * 0.35;
    roundRect(x, m * 0.6, m * 0.6, W - m * 1.2, H - m * 1.2, rad * 1.4);
    x.fillStyle = t.frame; x.fill();
    x.restore();
    // frame with bevel
    const fg = x.createLinearGradient(0, 0, 0, H);
    fg.addColorStop(0, shade(t.frame, 0.25)); fg.addColorStop(0.5, t.frame); fg.addColorStop(1, t.frame2);
    roundRect(x, m * 0.6, m * 0.6, W - m * 1.2, H - m * 1.2, rad * 1.4);
    x.fillStyle = fg; x.fill();
    if (t.surface === 'wood' || t.surface === 'slate') { // wood grain on the frame
      x.save(); x.clip();
      for (let i = 0; i < 60; i++) {
        x.strokeStyle = rgba(t.frame2, 0.18 + R() * 0.2); x.lineWidth = 0.6 + R() * 1.4;
        const yy = R() * H; x.beginPath(); x.moveTo(0, yy);
        x.bezierCurveTo(W * 0.3, yy + (R() - 0.5) * 12, W * 0.7, yy + (R() - 0.5) * 12, W, yy + (R() - 0.5) * 8); x.stroke();
      }
      x.restore();
    }
    x.strokeStyle = rgba('#ffffff', 0.25); x.lineWidth = 1.5;
    roundRect(x, m * 0.6 + 1, m * 0.6 + 1, W - m * 1.2 - 2, H - m * 1.2 - 2, rad * 1.4); x.stroke();
    // inner surface
    const ix = m * 1.25, iy = m * 1.25, iw = W - m * 2.5, ih = H - m * 2.5;
    x.save();
    roundRect(x, ix, iy, iw, ih, rad); x.clip();
    const sg = x.createRadialGradient(W * 0.42, H * 0.35, 0, W / 2, H / 2, Math.max(W, H) * 0.75);
    sg.addColorStop(0, shade(t.bg, t.ui === 'light' ? 0.05 : 0.08)); sg.addColorStop(1, t.bg2);
    x.fillStyle = sg; x.fillRect(ix, iy, iw, ih);
    switch (t.surface) {
      case 'slate': // chalk dust smudges and old erased marks
        for (let i = 0; i < 26; i++) {
          const cx = ix + R() * iw, cy = iy + R() * ih, rr = (0.05 + R() * 0.18) * Math.min(iw, ih);
          const g = x.createRadialGradient(cx, cy, 0, cx, cy, rr);
          g.addColorStop(0, `rgba(255,255,255,${0.025 + R() * 0.035})`); g.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = g; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
        }
        x.strokeStyle = 'rgba(255,255,255,0.05)';
        for (let i = 0; i < 40; i++) { x.lineWidth = 2 + R() * 10; x.beginPath(); const a = ix + R() * iw, b = iy + R() * ih; x.moveTo(a, b); x.lineTo(a + (R() - 0.5) * iw * 0.3, b + (R() - 0.5) * 20); x.stroke(); }
        break;
      case 'paper': { // ruled notebook paper with a margin line and holes
        const step = Math.max(10, Math.min(iw, ih) / 22);
        x.strokeStyle = 'rgba(70,130,200,0.28)'; x.lineWidth = 1;
        for (let yy = iy + step * 1.5; yy < iy + ih; yy += step) { x.beginPath(); x.moveTo(ix, yy); x.lineTo(ix + iw, yy); x.stroke(); }
        x.strokeStyle = 'rgba(220,60,70,0.4)'; x.lineWidth = 1.5;
        x.beginPath(); x.moveTo(ix + iw * 0.08, iy); x.lineTo(ix + iw * 0.08, iy + ih); x.stroke();
        for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(120,100,60,${R() * 0.05})`; x.fillRect(ix + R() * iw, iy + R() * ih, 1.5, 1.5); }
        break;
      }
      case 'glass': { // neon grid floor glow
        const step = Math.min(iw, ih) / 16;
        x.strokeStyle = rgba(t.grid, 0.07); x.lineWidth = 1;
        for (let xx = ix; xx < ix + iw; xx += step) { x.beginPath(); x.moveTo(xx, iy); x.lineTo(xx, iy + ih); x.stroke(); }
        for (let yy = iy; yy < iy + ih; yy += step) { x.beginPath(); x.moveTo(ix, yy); x.lineTo(ix + iw, yy); x.stroke(); }
        const g = x.createLinearGradient(ix, iy, ix + iw, iy + ih);
        g.addColorStop(0, rgba(t.xColor, 0.08)); g.addColorStop(1, rgba(t.oColor, 0.08));
        x.fillStyle = g; x.fillRect(ix, iy, iw, ih);
        x.fillStyle = 'rgba(255,255,255,0.05)';
        x.beginPath(); x.moveTo(ix, iy); x.lineTo(ix + iw * 0.55, iy); x.lineTo(ix + iw * 0.25, iy + ih); x.lineTo(ix, iy + ih); x.fill();
        break;
      }
      case 'whiteboard': // ghosting of old marker and a glossy reflection
        for (let i = 0; i < 14; i++) {
          x.strokeStyle = `rgba(${R() < 0.5 ? '200,60,60' : '60,100,200'},0.045)`; x.lineWidth = 4 + R() * 6; x.lineCap = 'round';
          x.beginPath(); const a = ix + R() * iw, b = iy + R() * ih; x.moveTo(a, b);
          x.quadraticCurveTo(a + (R() - 0.5) * 140, b + (R() - 0.5) * 140, a + (R() - 0.5) * 200, b + (R() - 0.5) * 100); x.stroke();
        }
        { const g = x.createLinearGradient(ix, iy, ix + iw, iy + ih); g.addColorStop(0, 'rgba(255,255,255,0.7)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(0.6, 'rgba(255,255,255,0)'); g.addColorStop(0.62, 'rgba(255,255,255,0.35)'); g.addColorStop(0.7, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(ix, iy, iw, ih); }
        break;
      case 'wood': // planks and grain
        for (let i = 0; i < 140; i++) {
          x.strokeStyle = rgba(t.bg2, 0.12 + R() * 0.25); x.lineWidth = 0.5 + R() * 2;
          const yy = iy + R() * ih; x.beginPath(); x.moveTo(ix, yy);
          x.bezierCurveTo(ix + iw * 0.3, yy + (R() - 0.5) * 18, ix + iw * 0.7, yy + (R() - 0.5) * 18, ix + iw, yy + (R() - 0.5) * 10); x.stroke();
        }
        for (let i = 0; i < 5; i++) { // knots
          const kx = ix + R() * iw, ky = iy + R() * ih;
          for (let k = 1; k < 6; k++) { x.strokeStyle = rgba(t.bg2, 0.25); x.lineWidth = 1; x.beginPath(); x.ellipse(kx, ky, k * 5, k * 2.2, 0, 0, TAU); x.stroke(); }
        }
        break;
      case 'candy': // sprinkles and stripes
        for (let i = 0; i < 30; i++) {
          x.fillStyle = rgba(['#ff9ecb', '#a0e7e5', '#ffd6a5', '#cdb4ff'][i % 4], 0.35);
          x.save(); x.translate(ix + R() * iw, iy + R() * ih); x.rotate(R() * TAU); roundRect(x, -6, -1.6, 12, 3.2, 1.6); x.fill(); x.restore();
        }
        break;
    }
    // inner shadow
    const ish = x.createLinearGradient(0, iy, 0, iy + ih);
    ish.addColorStop(0, 'rgba(0,0,0,0.22)'); ish.addColorStop(0.06, 'rgba(0,0,0,0)'); ish.addColorStop(0.94, 'rgba(0,0,0,0)'); ish.addColorStop(1, 'rgba(0,0,0,0.12)');
    x.fillStyle = ish; x.fillRect(ix, iy, iw, ih);
    x.restore();
    if (t.surface === 'slate') { // chalk tray
      const ty = H - m * 1.05;
      x.fillStyle = shade(t.frame, -0.2); roundRect(x, W * 0.2, ty, W * 0.6, m * 0.45, m * 0.2); x.fill();
      x.fillStyle = '#f5f2e8'; roundRect(x, W * 0.3, ty - m * 0.12, m * 1.3, m * 0.28, m * 0.12); x.fill();
      x.fillStyle = '#ffd166'; roundRect(x, W * 0.62, ty - m * 0.1, m * 0.9, m * 0.26, m * 0.12); x.fill();
    }
    this.surface = c;
  }

  // ---- strokes

  /** Hand-drawn stroke along points, revealed up to progress p (0..1). */
  _stroke(ctx, pts, p, color, width, seed, opts = {}) {
    if (p <= 0) return;
    const t = this.theme, R = rng(seed);
    // cumulative length
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = L[L.length - 1] * clamp(p);
    const path = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      if (L[i] <= total) path.push(pts[i]);
      else { const f = (total - L[i - 1]) / (L[i] - L[i - 1] || 1); path.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]); break; }
    }
    const line = (w, col, dx = 0, dy = 0) => {
      ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(path[0][0] + dx, path[0][1] + dy);
      for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0] + dx, path[i][1] + dy);
      ctx.stroke();
    };
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    switch (opts.style || t.stroke) {
      case 'chalk': {
        line(width * 1.25, rgba(color, 0.18), width * 0.1, width * 0.08);
        ctx.setLineDash([width * (1.6 + R() * 2), width * (0.25 + R() * 0.3)]);
        line(width, rgba(color, 0.85));
        ctx.setLineDash([width * 0.7, width * 0.9]); ctx.lineDashOffset = R() * 10;
        line(width * 0.55, rgba('#ffffff', 0.35), -width * 0.12, -width * 0.1);
        ctx.setLineDash([]);
        break;
      }
      case 'ink': {
        // pressure: thicker in the middle of the stroke
        const n = path.length;
        for (let i = 1; i < n; i++) {
          const f = i / Math.max(1, pts.length - 1);
          ctx.lineWidth = width * (0.55 + 0.6 * Math.sin(Math.PI * clamp(f)));
          ctx.strokeStyle = rgba(color, 0.92);
          ctx.beginPath(); ctx.moveTo(path[i - 1][0], path[i - 1][1]); ctx.lineTo(path[i][0], path[i][1]); ctx.stroke();
        }
        if (p >= 1) { // ink blot at the start
          ctx.fillStyle = rgba(color, 0.85); ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], width * 0.45, 0, TAU); ctx.fill();
        }
        break;
      }
      case 'neon':
        line(width * 3.2, rgba(color, 0.12));
        line(width * 1.9, rgba(color, 0.3));
        line(width, color);
        line(width * 0.35, rgba('#ffffff', 0.9));
        break;
      case 'marker':
        line(width * 1.15, rgba(shade(color, -0.25), 0.55));
        line(width * 0.95, rgba(color, 0.92));
        line(width * 0.3, rgba('#ffffff', 0.18), -width * 0.2, -width * 0.2);
        break;
      case 'carve':
        line(width * 1.1, rgba('#ffffff', 0.25), width * 0.12, width * 0.14);
        line(width, rgba(shade(color, -0.35), 0.95));
        line(width * 0.7, color, -width * 0.05, -width * 0.05);
        line(width * 0.18, rgba('#000000', 0.35), -width * 0.2, -width * 0.2);
        break;
      case 'candy': {
        line(width * 1.25, rgba(shade(color, -0.3), 0.6), 0, width * 0.12);
        line(width, color);
        line(width * 0.35, rgba('#ffffff', 0.65), -width * 0.15, -width * 0.18);
        break;
      }
      default:
        line(width, color);
    }
    ctx.restore();
  }

  /** Points of a slightly wobbly hand-drawn line. */
  _wobble(x0, y0, x1, y1, seed, amp) {
    const R = rng(seed), n = 14, pts = [];
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const ph = R() * TAU, bend = (R() - 0.5) * amp * 1.5;
    for (let i = 0; i <= n; i++) {
      const f = i / n, w = Math.sin(f * Math.PI) * bend + Math.sin(f * 9 + ph) * amp * 0.25;
      pts.push([x0 + dx * f + nx * w, y0 + dy * f + ny * w]);
    }
    return pts;
  }

  _drawGrid(ctx, p) {
    const v = this.v, t = this.theme;
    for (const pan of this.panels) {
      const { x, y, cs, cols, rows } = pan;
      const gap = pan.gap || 0;
      const W = cols * cs + gap * 2, H = rows * cs + gap * 2;
      const big = cols * rows > 60;
      const lw = Math.max(1.2, cs * (big ? 0.05 : 0.065));
      let seed = 1000 + pan.z * 100;
      const lines = [];
      if (v.ultimate) {
        // thin lines inside each sub-board, thick separators
        for (let b = 0; b < 9; b++) {
          const bx = x + (b % 3) * (3 * cs + gap), by = y + Math.floor(b / 3) * (3 * cs + gap);
          for (let i = 1; i < 3; i++) {
            lines.push([bx + i * cs, by + cs * 0.12, bx + i * cs, by + 3 * cs - cs * 0.12, lw * 0.7]);
            lines.push([bx + cs * 0.12, by + i * cs, bx + 3 * cs - cs * 0.12, by + i * cs, lw * 0.7]);
          }
        }
        for (let i = 1; i < 3; i++) {
          const o = i * 3 * cs + (i - 0.5) * gap;
          lines.push([x + o, y - cs * 0.1, x + o, y + H + cs * 0.1, lw * 1.9]);
          lines.push([x - cs * 0.1, y + o, x + W + cs * 0.1, y + o, lw * 1.9]);
        }
      } else if (v.gravity) {
        // a rack: outer frame + column dividers + row dots
        lines.push([x, y, x, y + H, lw * 1.4], [x + W, y, x + W, y + H, lw * 1.4], [x - cs * 0.1, y + H, x + W + cs * 0.1, y + H, lw * 1.6]);
        for (let i = 1; i < cols; i++) lines.push([x + i * cs, y + cs * 0.05, x + i * cs, y + H, lw * 0.6]);
      } else if (big) {
        // gomoku: a full grid
        for (let i = 0; i <= cols; i++) lines.push([x + i * cs, y, x + i * cs, y + H, i === 0 || i === cols ? lw * 1.3 : lw * 0.55]);
        for (let i = 0; i <= rows; i++) lines.push([x, y + i * cs, x + W, y + i * cs, i === 0 || i === rows ? lw * 1.3 : lw * 0.55]);
      } else {
        // classic: inner lines only, extending past the edges a little
        const ext = cs * 0.08;
        for (let i = 1; i < cols; i++) lines.push([x + i * cs, y + ext, x + i * cs, y + H - ext, lw]);
        for (let i = 1; i < rows; i++) lines.push([x + ext, y + i * cs, x + W - ext, y + i * cs, lw]);
        if (v.layers > 1) lines.push([x, y + H + cs * 0.12, x + W, y + H + cs * 0.12, lw * 0.5]);
      }
      const n = lines.length;
      lines.forEach((l, i) => {
        const lp = clamp(p * n - i * (big ? 0.15 : 0.6) * (n > 20 ? 0.05 : 1) * (big ? 0 : 1), 0, 1);
        const lpp = big ? p : lp;
        const pts = this._wobble(l[0], l[1], l[2], l[3], seed++, big ? cs * 0.03 : cs * 0.05);
        this._stroke(ctx, pts, lpp, t.grid, l[4], seed * 13);
      });
      if (v.layers > 1) { // layer number in small dots below each layer board
        ctx.fillStyle = rgba(t.grid, 0.65);
        for (let i = 0; i <= pan.z; i++) { ctx.beginPath(); ctx.arc(x + W / 2 + (i - pan.z / 2) * cs * 0.28, y - cs * 0.32, cs * 0.07, 0, TAU); ctx.fill(); }
      }
    }
  }

  _markColor(mark) { return mark === X ? this.theme.xColor : this.theme.oColor; }

  /** Draw an X or O in cell rect r with progress p. */
  _mark(ctx, r, mark, p, seed, alpha = 1, scale = 1) {
    if (p <= 0) return;
    const R = rng(seed), col = this._markColor(mark);
    const s = r.s * 0.3 * scale, cx = r.cx + (R() - 0.5) * r.s * 0.04, cy = r.cy + (R() - 0.5) * r.s * 0.04;
    const w = Math.max(1.5, r.s * (this.v.w * this.v.h > 60 ? 0.11 : 0.085)) * scale;
    ctx.save();
    ctx.globalAlpha *= alpha;
    if (mark === X) {
      const j = () => (R() - 0.5) * s * 0.12;
      const a = this._wobble(cx - s + j(), cy - s + j(), cx + s + j(), cy + s + j(), seed + 1, s * 0.06);
      const b = this._wobble(cx + s + j(), cy - s + j(), cx - s + j(), cy + s + j(), seed + 2, s * 0.06);
      this._stroke(ctx, a, p * 2, col, w, seed + 3);
      if (p > 0.5) this._stroke(ctx, b, (p - 0.5) * 2, col, w, seed + 4);
    } else {
      const pts = [], start = -Math.PI / 2 + (R() - 0.5) * 0.8, n = 40, rx = s * (0.95 + R() * 0.1), ry = s * (0.95 + R() * 0.1);
      for (let i = 0; i <= n; i++) {
        const a = start - (i / n) * TAU * 1.06, wob = 1 + Math.sin(a * 3 + seed) * 0.03;
        pts.push([cx + Math.cos(a) * rx * wob, cy + Math.sin(a) * ry * wob]);
      }
      this._stroke(ctx, pts, p, col, w, seed + 5);
    }
    ctx.restore();
  }

  _drawMarks(ctx, finishedOnly) {
    const fading = new Set(this.state ? this.state.fadingNext || [] : []);
    for (const [c, m] of this.marks) {
      if (finishedOnly && m.t < 1) continue;
      if (fading.has(c)) continue; // drawn in the overlay (pulsing)
      let r = this.cellRect(c);
      const d = this.drops.get(c);
      if (d !== undefined) { // falling from above the board
        const p0 = this.panels[0], top = p0.y - r.s;
        const e = easeOutBounce(d);
        r = { ...r, cy: top + (r.cy - top) * e, cx: r.cx };
      }
      this._mark(ctx, r, m.mark, d !== undefined ? 1 : m.t, m.seed);
    }
    if (this.v.ultimate) for (const [b, bm] of this.boardMarks) {
      const a = this.cellRect(ultCell(b, 0)), z = this.cellRect(ultCell(b, 8));
      const br = { x: a.x, y: a.y, s: z.x + z.s - a.x, cx: (a.x + z.x + z.s) / 2, cy: (a.y + z.y + z.s) / 2 };
      if (finishedOnly && bm.t < 1) continue;
      ctx.save();
      ctx.fillStyle = rgba(this.theme.bg, 0.55);
      roundRect(ctx, br.x, br.y, br.s, br.s, br.s * 0.06); ctx.fill();
      ctx.restore();
      if (bm.mark === DRAW) continue;
      this._mark(ctx, br, bm.mark, bm.t, b * 31 + 7, 0.95, 1.05);
    }
  }

  _drawOverlay(ctx) {
    const v = this.v, t = this.theme, st = this.state;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
    // fading marks pulse and look translucent
    if (st && st.fadingNext) for (const c of st.fadingNext) {
      const m = this.marks.get(c);
      if (m) this._mark(ctx, this.cellRect(c), m.mark, 1, m.seed, 0.35 + 0.3 * pulse);
    }
    // erasing marks smear away
    for (const e of this.erasing) {
      const r = this.cellRect(e.cell);
      this._mark(ctx, { ...r, cy: r.cy + e.t * r.s * 0.1 }, e.mark, 1, e.seed, 1 - e.t, 1 + e.t * 0.25);
    }
    // ultimate: highlight active boards
    if (v.ultimate && st && st.activeBoards && !st.winner) {
      ctx.save();
      for (const b of st.activeBoards) {
        const a = this.cellRect(ultCell(b, 0)), z = this.cellRect(ultCell(b, 8));
        ctx.strokeStyle = rgba(t.accent, 0.35 + 0.35 * pulse); ctx.lineWidth = Math.max(2, this.cs * 0.08);
        roundRect(ctx, a.x - 3, a.y - 3, z.x + z.s - a.x + 6, z.y + z.s - a.y + 6, this.cs * 0.25); ctx.stroke();
        ctx.fillStyle = rgba(t.accent, 0.06); ctx.fill();
      }
      ctx.restore();
    }
    // wild: who placed which mark (a tag in the owner's colour under each mark)
    if (st && st.owners && this.ownerColors) {
      ctx.save();
      for (const [c, m] of this.marks) {
        const who = st.owners[c];
        const col = who && this.ownerColors[who];
        if (!col || this.drops.has(c)) continue;
        const r = this.cellRect(c), w = r.s * 0.44, hh = Math.max(3, r.s * 0.075);
        ctx.globalAlpha = clamp(m.t * 1.5);
        roundRect(ctx, r.cx - w / 2, r.y + r.s * 0.93 - hh, w, hh, hh / 2);
        ctx.fillStyle = col; ctx.fill();
        ctx.lineWidth = Math.max(1, hh * 0.22); ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.stroke();
      }
      ctx.restore();
    }
    // last move dot
    if (st && st.lastMove >= 0 && !st.winner && this.marks.has(st.lastMove)) {
      const r = this.cellRect(st.lastMove);
      ctx.fillStyle = rgba(t.accent, 0.8);
      ctx.beginPath(); ctx.arc(r.x + r.s * 0.86, r.y + r.s * 0.86, Math.max(2, r.s * 0.05), 0, TAU); ctx.fill();
    }
    // hover ghost + keyboard cursor
    const legal = st && st.legal;
    const ghostAt = (c, a) => {
      if (c < 0 || !legal) return;
      let cell = c;
      if (v.gravity) { cell = landingIn(st.cells, v, c); if (cell < 0) return; }
      if (!legal[cell]) return;
      const r = this.cellRect(cell);
      this._mark(ctx, r, this.ghost, 1, 4242 + cell, a);
      if (v.gravity) { // drop arrow above the column
        const p0 = this.panels[0], col = cell % v.w, ax = p0.x + (col + 0.5) * p0.cs, ay = p0.y - p0.cs * 0.35 + Math.sin(this.time * 6) * p0.cs * 0.05;
        ctx.fillStyle = rgba(this._markColor(this.ghost), 0.8);
        ctx.beginPath(); ctx.moveTo(ax - p0.cs * 0.18, ay - p0.cs * 0.12); ctx.lineTo(ax + p0.cs * 0.18, ay - p0.cs * 0.12); ctx.lineTo(ax, ay + p0.cs * 0.12); ctx.closePath(); ctx.fill();
      }
    };
    if (!st || !st.winner) {
      ghostAt(this.hover, 0.28);
      if (this.cursor >= 0) {
        const r = this.cellRect(v.gravity ? Math.max(0, landingIn(st ? st.cells : [], v, this.cursor)) : this.cursor);
        ctx.save();
        ctx.strokeStyle = rgba(t.accent, 0.55 + 0.45 * pulse); ctx.lineWidth = Math.max(2, r.s * 0.06);
        ctx.setLineDash([r.s * 0.14, r.s * 0.08]); ctx.lineDashOffset = -this.time * r.s * 0.4;
        roundRect(ctx, r.x + r.s * 0.06, r.y + r.s * 0.06, r.s * 0.88, r.s * 0.88, r.s * 0.14); ctx.stroke();
        ctx.restore();
        if (this.cursor !== this.hover) ghostAt(this.cursor, 0.22);
      }
    }
    // winning line
    if (this.win) {
      const w = this.win, col = this._markColor(w.mark);
      for (const c of w.cells) {
        const r = this.cellRect(c);
        ctx.fillStyle = rgba(col, 0.12 * (0.6 + 0.4 * pulse));
        roundRect(ctx, r.x + 2, r.y + 2, r.s - 4, r.s - 4, r.s * 0.12); ctx.fill();
      }
      const pts = w.pts;
      if (pts.length >= 2) {
        const a = pts[0], b = pts[pts.length - 1];
        const dx = b.cx - a.cx, dy = b.cy - a.cy, len = Math.hypot(dx, dy) || 1;
        const ext = (this.v.ultimate ? a.s * 0.15 : a.s * 0.42) / len;
        const line = this._wobble(a.cx - dx * ext, a.cy - dy * ext, b.cx + dx * ext, b.cy + dy * ext, 777, a.s * 0.05);
        const lw = Math.max(3, (this.v.ultimate ? this.cs * 0.35 : a.s * 0.13));
        ctx.save();
        if (t.glow) { ctx.shadowColor = col; ctx.shadowBlur = lw * 2; }
        this._stroke(ctx, line, easeOut(w.t), mix(col, '#ffffff', 0.15), lw, 99);
        ctx.restore();
        if (w.t > 0.98 && !this.reduced) { // sparkles along the line
          for (let i = 0; i < 6; i++) {
            const f = (this.time * 0.35 + i / 6) % 1, px = line[0][0] + (line[line.length - 1][0] - line[0][0]) * f, py = line[0][1] + (line[line.length - 1][1] - line[0][1]) * f;
            const sz = lw * (0.35 + 0.35 * Math.sin(this.time * 9 + i));
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            ctx.beginPath(); ctx.moveTo(px, py - sz); ctx.lineTo(px + sz * 0.25, py); ctx.lineTo(px, py + sz); ctx.lineTo(px - sz * 0.25, py); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(px - sz, py); ctx.lineTo(px, py + sz * 0.25); ctx.lineTo(px + sz, py); ctx.lineTo(px, py - sz * 0.25); ctx.closePath(); ctx.fill();
          }
        }
      }
    }
  }
}

function easeOutBounce(x) {
  const n1 = 7.5625, d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
  if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
  return n1 * (x -= 2.625 / d1) * x + 0.984375;
}

function landingIn(cells, v, c) {
  const col = c % v.w;
  for (let r = v.h - 1; r >= 0; r--) if (!cells[r * v.w + col]) return r * v.w + col;
  return -1;
}

export { easeOutBack };
