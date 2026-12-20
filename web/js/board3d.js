// TikTakTok 3D board view (Three.js). Implements the board view contract in
// docs/CONTRACTS.md ("Board views"). The WebGL canvas covers the whole window
// with a transparent background; the board is framed inside layout(rect) with
// an off-axis perspective projection so the 2D scene behind shows through.
//
// Representations:
//   flat   3x3, 4x4, 15x15 (gomoku) and 9x9 ultimate: tabletop board with a
//          bevelled frame, inlaid grid grooves and pillowed cell tiles
//   rack   connect4: upright twin-panel rack with holes, discs drop in
//   stack  qubic 4x4x4: four staggered glass plates on posts
import * as THREE from '../vendor/three/three.module.min.js';
import { THEMES } from './themes.js';
import { VARIANTS, ultBoard } from './engine.js';
import * as A from './board3d-assets.js';
import { Fx } from './board3d-fx.js';

const DEG = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; t = clamp(t); return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const MAX_PIXELS = 3840 * 2160; // device pixels budget (4K)

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3();
const _s = new THREE.Vector3(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Color();
const WHITE = new THREE.Color(1, 1, 1);

export class Board3D {
  /** @param {HTMLCanvasElement} canvas dedicated full-window canvas for WebGL */
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' });
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 500);
    this.raycaster = new THREE.Raycaster();

    this.time = 0;
    this.rm = false;          // reduced motion
    this.quality = 2;         // 0..2
    this.adaptive = true;
    this.interactive = false;
    this.W = 0; this.H = 0; this.pr = 0; this.prCap = 2; this._prBad = 99;
    this.rect = null;
    this.pieces = new Map();  // idx -> piece record
    this.state = null;
    this.fadeSet = new Set();
    this.winSet = new Map();  // idx -> order along the line
    this.winT = 0;
    this.hover = -1; this.cursor = -1;
    this.cam = { az: 0, el: 0, zoom: 1, azT: 0, elT: 0, zoomT: 1 };
    this.boardGroup = null;
    this.ultMarks = new Array(9).fill(null);
    this._perf = { acc: 0, n: 0, good: 0, last: 0 };

    this.glowTex = A.glowTexture();
    this.ringTex = A.ringTexture();
    this.blobTex = A.blobTexture();
    this._lights();
    this.fx = new Fx(this.scene, this.glowTex, this.ringTex);

    this.theme = THEMES.chalk;
    this.spec = VARIANTS.classic;
    this._applyTheme();
    this._build();

    this._onLost = (e) => e.preventDefault();
    this._onRestored = () => {
      // render targets lose their content with the context: regenerate the environment
      if (this.envRT) this.envRT.dispose();
      this.envRT = A.buildEnvironment(this.renderer, this.theme);
      this.scene.environment = this.envRT.texture;
    };
    canvas.addEventListener('webglcontextlost', this._onLost);
    canvas.addEventListener('webglcontextrestored', this._onRestored);
    this._bindInput();
    this.layout(null);
  }

  // ================================================================ public API

  setVariant(spec) {
    if (!spec) return;
    if (typeof spec === 'string') spec = VARIANTS[spec];
    this.spec = spec;
    this.pieces.clear();
    this.state = null;
    this.fadeSet.clear();
    this.clearWin();
    this.fx.clear();
    this.hover = this.cursor = -1;
    this.cam.azT = this.cam.elT = 0; this.cam.zoomT = 1;
    this.cam.az = this.cam.el = 0; this.cam.zoom = 1;
    this._build();
  }

  setTheme(theme) {
    if (!theme) return;
    if (typeof theme === 'string') theme = THEMES[theme] || THEMES.chalk;
    const key = JSON.stringify(theme);
    if (key === this._themeKey) return;
    this.theme = theme;
    this._applyTheme();
    this._build();
    if (this.winSet.size) this.showWin([...this.winSet.keys()], this.winMark, true);
  }

  /** rect: {x, y, w, h} CSS px inside the canvas (null = whole canvas). */
  layout(rect) {
    this.rect = rect ? { x: rect.x, y: rect.y, w: Math.max(1, rect.w), h: Math.max(1, rect.h) } : null;
    this._resize();
    this._updateCamera(0);
  }

  sync(state) {
    if (!state || !this.L) return;
    this.state = state;
    const cells = state.cells, n = Math.min(this.L.n, cells.length);
    for (let i = 0; i < n; i++) {
      const m = cells[i], p = this.pieces.get(i);
      if (m && !p) this._addPiece(i, m, false);
      else if (m && p && (p.mark !== m || p.removing)) { p.mark = m; p.removing = false; p.age = 99; p.landed = true; p.done = true; }
      else if (!m && p && !p.removing) this._removePiece(p);
    }
    this.fadeSet = new Set(state.fadingNext || []);
    if ((!state.winCells || !state.winCells.length) && this.winSet.size) this.clearWin();
    if (this.L.ult) this._refreshUltimate();
  }

  place(idx, mark) {
    if (!this.L || idx < 0 || idx >= this.L.n) return;
    const p = this.pieces.get(idx);
    if (p) { p.mark = mark; p.removing = false; this._startDrop(p); }
    else this._addPiece(idx, mark, true);
  }

  showWin(cells, mark, quiet = false) {
    if (!cells || !cells.length || !this.L) return;
    const L = this.L;
    this.winSet = new Map(cells.map((c, i) => [c, i]));
    if (!mark) { const p = this.pieces.get(cells[0]); mark = p ? p.mark : 1; }
    this.winMark = mark;
    this.winT = 0;
    const col = this._markColor(mark);
    // beam end points
    let a, b;
    const lift = L.type === 'rack' ? new THREE.Vector3(0, 0, L.frontZ + 0.08) : new THREE.Vector3(0, L.ult ? 0.55 : 0.12 * L.pieceScale + 0.02, 0);
    if (L.ult && cells.length >= 27) {
      a = this._centroid(cells.slice(0, 9)); b = this._centroid(cells.slice(cells.length - 9));
    } else {
      let best = -1, ia = cells[0], ib = cells[cells.length - 1];
      for (const c1 of cells) for (const c2 of cells) {
        const d = L.pos(c1, _v).distanceToSquared(L.pos(c2, _v2));
        if (d > best) { best = d; ia = c1; ib = c2; }
      }
      a = L.pos(ia, new THREE.Vector3()); b = L.pos(ib, new THREE.Vector3());
    }
    if (L.type === 'rack') { a.z = 0; b.z = 0; }
    a.add(lift); b.add(lift);
    const dir = b.clone().sub(a).normalize(), ext = L.ult ? 1.2 : 0.38;
    if (dir.lengthSq() > 0) { a.addScaledVector(dir, -ext); b.addScaledVector(dir, ext); }
    this.fx.showBeam(a, b, col, L.ult ? 0.14 : L.w >= 15 ? 0.11 : 0.085);
    if (!quiet) {
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const cols = [col, this._markColor(3 - mark), new THREE.Color(this.theme.accent), new THREE.Color('#ffffff'), new THREE.Color('#ffd54f')];
      if (!this.rm) this.fx.confetti(mid, cols, this.quality ? 200 : 90, L.type === 'rack' ? 0.9 : 1.2, L.type === 'rack' ? 4.5 : 5.5);
      for (const c of cells.slice(0, 30)) this.fx.burst(L.pos(c, _v).add(lift), col, this.rm ? 4 : 12, 1.4, 1.5, 0.9, L.type === 'rack');
    }
  }

  clearWin() {
    this.winSet = new Map();
    this.fx.clearBeam();
  }

  setCursor(idx) { this.cursor = idx == null ? -1 : idx; }
  setHover(idx) { this.hover = idx == null ? -1 : idx; }
  /** Colours of player 1 and 2; in wild each piece gets a tag in its owner's colour. */
  setOwnerColors(colors) { this.ownerColors = colors; for (const m of this.ownerMeshes || []) m.userData.who = 0; }
  setReducedMotion(on) { this.rm = !!on; }
  setQuality(q) { this.quality = clamp(q | 0, 0, 2); this._applyShadowQuality(); }
  setAdaptive(on) { this.adaptive = !!on; }

  /** CSS px relative to the canvas -> cell index or -1. */
  pick(px, py) {
    if (!this.L || !this.W) return -1;
    this._updateCamera(0);
    const ndc = new THREE.Vector2((px / this.W) * 2 - 1, -((py / this.H) * 2 - 1));
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.L.pick(this.raycaster.ray);
  }

  /** Screen position (CSS px) of a cell's centre; handy for speech bubbles / effects. */
  cellToScreen(idx) {
    if (!this.L || idx < 0 || idx >= this.L.n) return null;
    this._updateCamera(0);
    const p = this.L.pos(idx, new THREE.Vector3());
    if (this.L.type !== 'rack') p.y += 0.05;
    p.project(this.camera);
    return { x: (p.x + 1) / 2 * this.W, y: (1 - p.y) / 2 * this.H };
  }

  setInteractive(on) {
    this.interactive = !!on;
    this.canvas.style.touchAction = on ? 'none' : '';
  }

  /** Rotate the camera by a pointer delta in CSS px. */
  orbit(dx, dy) {
    const V = this.L ? this.L.view : null;
    if (!V) return;
    this.cam.azT = clamp(this.cam.azT - dx * 0.0065, -V.azMax * DEG, V.azMax * DEG);
    this.cam.elT = clamp(this.cam.elT + dy * 0.005, (V.elMin - V.el) * DEG, (V.elMax - V.el) * DEG);
  }

  /** Multiply the zoom (>1 closer), clamped. */
  zoom(f) { this.cam.zoomT = clamp(this.cam.zoomT * f, 0.7, 2.2); }

  resetCamera() { this.cam.azT = 0; this.cam.elT = 0; this.cam.zoomT = 1; }

  update(dt) {
    dt = Math.min(Math.max(+dt || 0, 0), 0.1);
    this.time += dt;
    this._resize();
    this._updateCamera(dt);
    this._updateLights();
    this._updatePieces(dt);
    this._updateOverlays(dt);
    if (this.L && this.L.ult) this._updateUltimate(dt);
    this._updateWin(dt);
    this.fx.update(dt);
  }

  render() {
    const now = performance.now(), pf = this._perf;
    if (pf.last && this.adaptive) {
      const ft = now - pf.last;
      if (ft < 120) { pf.acc += ft; pf.n++; }
      if (pf.n >= 90) this._adapt();
    }
    pf.last = now;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this._unbindInput();
    this.canvas.removeEventListener('webglcontextlost', this._onLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onRestored);
    if (this.boardGroup) { this.scene.remove(this.boardGroup); this._disposeTree(this.boardGroup); }
    this.fx.dispose();
    this.assets && this.assets.dispose();
    this.envRT && this.envRT.dispose();
    for (const t of [this.glowTex, this.ringTex, this.blobTex]) t.dispose();
    this.renderer.dispose();
    this.L = null;
  }

  // ================================================================ theme / build

  _lights() {
    this.hemi = new THREE.HemisphereLight(0xfff2e0, 0x2b2118, 0.35);
    this.key = new THREE.DirectionalLight(0xffe0b8, 2.6);
    this.key.castShadow = true;
    const sh = this.key.shadow;
    sh.mapSize.set(2048, 2048); sh.bias = -0.0004; sh.normalBias = 0.025;
    this.fill = new THREE.DirectionalLight(0xb8cfff, 0.55);
    this.rim = new THREE.DirectionalLight(0xffffff, 1.3);
    this.scene.add(this.hemi, this.key, this.key.target, this.fill, this.fill.target, this.rim, this.rim.target);
  }

  _applyShadowQuality() {
    const size = this.quality >= 2 ? 2048 : this.quality === 1 ? 1024 : 512;
    const sh = this.key.shadow;
    if (sh.mapSize.x !== size) {
      sh.mapSize.set(size, size);
      if (sh.map) { sh.map.dispose(); sh.map = null; }
    }
    this.renderer.shadowMap.type = this.quality ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  }

  _applyTheme() {
    const th = this.theme;
    this._themeKey = JSON.stringify(th);
    const old = this.assets;
    this.assets = A.themeAssets(th);
    if (old) this._oldAssets = old; // disposed after the board is rebuilt
    if (this.envRT) this.envRT.dispose();
    this.envRT = A.buildEnvironment(this.renderer, th);
    this.scene.environment = this.envRT.texture;
    const neon = th.stroke === 'neon', light = th.ui === 'light';
    this.scene.environmentIntensity = neon ? 0.5 : light ? 0.75 : 0.55;
    this.key.color.set(neon ? '#e0d8ff' : '#ffe2c0');
    this.keyBase = neon ? 1.2 : light ? 1.7 : 1.6;
    this.fill.color.set(neon ? th.oColor : '#bfd3ff');
    this.fill.intensity = neon ? 0.6 : 0.35;
    this.rim.color.set(neon ? th.xColor : '#fff3e2');
    this.rim.intensity = neon ? 1.4 : 1.2;
    this.hemi.intensity = neon ? 0.12 : light ? 0.25 : 0.2;
    this.renderer.toneMappingExposure = light ? 1.0 : neon ? 1.15 : 1.0;
    this.accent = new THREE.Color(th.accent);
    this.fx.setLight(light);
  }

  _markColor(mark) { return new THREE.Color(mark === 2 ? this.theme.oColor : this.theme.xColor); }

  _disposeTree(root) {
    const keep = new Set(this.assets ? Object.values(this.assets.M) : []);
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) if (!keep.has(m)) m.dispose();
    });
  }

  _build() {
    if (this.boardGroup) { this.scene.remove(this.boardGroup); this._disposeTree(this.boardGroup); }
    if (this._oldAssets) { this._oldAssets.dispose(); this._oldAssets = null; }
    this.ultMarks = new Array(9).fill(null);
    const g = this.boardGroup = new THREE.Group();
    g.name = 'board';
    this.scene.add(g);
    const s = this.spec;
    this.L = s.gravity ? this._layoutRack(s) : s.layers > 1 ? this._layoutStack(s) : this._layoutFlat(s);
    this._buildGround();
    this._buildPieces();
    this._buildOverlays();
    this._placeLights();
    this._applyShadowQuality();
    const span = this.L.bounds.getSize(_v);
    const L = this.L, fb = L.bounds;
    this.fx.floorAt = (x, z) => (x > fb.min.x && x < fb.max.x && z > fb.min.z && z < fb.max.z ? L.restY : L.floorY);
    this.fx.setScale(clamp(Math.max(span.x, span.z, span.y) / 5.5, 0.8, 2.6));
    for (const p of this.pieces.values()) if (p.idx >= this.L.n) this.pieces.delete(p.idx);
    if (this.L.ult) this._refreshUltimate(true);
  }

  _mesh(geo, mat, { cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast; m.receiveShadow = receive;
    this.boardGroup.add(m);
    return m;
  }

  _buildGround() {
    const L = this.L, b = L.bounds, size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x000000, map: this.blobTex, transparent: true, opacity: this.theme.ui === 'light' ? 0.32 : 0.5, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(c.x, L.floorY - 0.004, L.shadowSize ? L.shadowZ : c.z);
    if (L.shadowSize) blob.scale.set(L.shadowSize.x * 1.1, L.shadowSize.y * 1.1, 1);
    else blob.scale.set(size.x * 1.3, (L.type === 'rack' ? 2.8 : size.z * 1.35), 1);
    blob.renderOrder = -1;
    this.boardGroup.add(blob);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: this.theme.ui === 'light' ? 0.18 : 0.3, depthWrite: false }));
    sp.rotation.x = -Math.PI / 2;
    sp.position.set(c.x, L.floorY - 0.002, L.shadowSize ? L.shadowZ : c.z);
    if (L.shadowSize) sp.scale.set(L.shadowSize.x, L.shadowSize.y, 1);
    else sp.scale.set(size.x * 1.8, Math.max(size.z, 3) * 1.8, 1);
    sp.receiveShadow = true;
    this.boardGroup.add(sp);
  }

  // ---------------------------------------------------------------- flat boards

  _layoutFlat(spec) {
    const M = this.assets.M, { w, h } = spec, ult = !!spec.ultimate;
    const big = Math.max(w, h);
    const gap = big >= 15 ? 0.07 : big >= 9 ? 0.07 : 0.085;
    const subGap = ult ? 0.36 : 0;
    const xs = [], zs = [];
    for (let c = 0; c < w; c++) xs.push(c + (ult ? Math.floor(c / 3) * subGap : 0));
    for (let r = 0; r < h; r++) zs.push(r + (ult ? Math.floor(r / 3) * subGap : 0));
    const ox = (xs[0] + xs[w - 1]) / 2, oz = (zs[0] + zs[h - 1]) / 2;
    for (let c = 0; c < w; c++) xs[c] -= ox;
    for (let r = 0; r < h; r++) zs[r] -= oz;
    const spanX = xs[w - 1] - xs[0] + 1, spanZ = zs[h - 1] - zs[0] + 1;
    const ts = 1 - gap, tileH = 0.09;

    // cell tiles: one merged mesh, continuous texture, per-tile vertex colours
    const proto = A.roundedBox(ts, ts, tileH, ts * 0.09, Math.min(0.03, ts * 0.05), big >= 9 ? 2 : 3);
    proto.translate(0, -tileH, 0);
    this.tileV = proto.index ? proto.index.count : proto.attributes.position.count;
    const parts = [];
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) parts.push(proto.clone().translate(xs[c], 0, zs[r]));
    proto.dispose();
    const tiles = A.mergeGeometries(parts);
    if (!tiles.attributes.color) tiles.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tiles.attributes.position.count * 3).fill(1), 3));
    const S = Math.max(spanX, spanZ, 5) * 1.05, pos = tiles.attributes.position, uv = tiles.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / S + 0.5, pos.getZ(i) / S + 0.5);
    this.tileMesh = this._mesh(tiles, M.tile, { cast: false });

    // inlaid grid: the floor between the tiles
    const inlay = A.roundedBox(spanX + 0.1, spanZ + 0.1, 0.27, 0.1, 0.01);
    inlay.translate(0, -0.3, 0);
    this._mesh(inlay, M.inlay, { cast: false });

    // bevelled frame
    const fw = big >= 15 ? 0.75 : big >= 9 ? 0.65 : 0.5, fb = 0.05;
    const ow = spanX + 2 * fw, od = spanZ + 2 * fw, hw = spanX - gap * 0.4, hd = spanZ - gap * 0.4;
    const shape = A.roundedRect(ow - 2 * fb, od - 2 * fb, 0.32);
    shape.holes.push(A.roundedRectHole(hw + 2 * fb, hd + 2 * fb, 0.06 + fb));
    const frame = A.flatExtrude(shape, 0.36, fb, 4, 10);
    frame.translate(0, -0.36, 0); // top at +0.1
    const fuv = frame.attributes.uv;
    for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * 0.22, fuv.getY(i) * 0.22);
    this._mesh(frame, M.frame);

    // ultimate: raised dividers between the nine sub-boards
    if (ult) {
      const bw = subGap + gap + 0.02;
      for (const k of [2, 5]) {
        const x = (xs[k] + xs[k + 1]) / 2, z = (zs[k] + zs[k + 1]) / 2;
        const v = A.roundedBox(bw, spanZ + 0.05, 0.16, 0.06, 0.03); v.translate(x, -0.09, 0);
        this._mesh(v, M.frame);
        const hb = A.roundedBox(spanX + 0.05, bw, 0.155, 0.06, 0.03); hb.translate(0, -0.09, z);
        this._mesh(hb, M.frame);
      }
    }

    const top = 0.1;
    const bounds = new THREE.Box3(new THREE.Vector3(-ow / 2, -0.36, -od / 2), new THREE.Vector3(ow / 2, top + 0.15, od / 2));
    const view = big >= 15 ? { el: 64, az: 0, fov: 24 } : ult ? { el: 60, az: 0, fov: 26 } : { el: 54, az: 0, fov: 30 };
    Object.assign(view, { sway: 1.4, orbit: 0, elMin: 22, elMax: 88, azMax: 85 });
    const sink = this.theme.stroke === 'carve' ? -0.018 : 0;
    const pick = (ray) => {
      if (Math.abs(ray.direction.y) < 1e-6) return -1;
      const t = -ray.origin.y / ray.direction.y;
      if (t < 0) return -1;
      ray.at(t, _p);
      const c = nearest(xs, _p.x, 0.5 + subGap / 2), r = nearest(zs, _p.z, 0.5 + subGap / 2);
      return c < 0 || r < 0 ? -1 : r * w + c;
    };
    return {
      type: 'flat', w, h, d: 1, n: w * h, xs, zs, ult, gap, subGap, cellSize: ts, bounds, view,
      floorY: -0.36, restY: 0.02, pieceScale: big >= 15 ? 0.98 : ult ? 0.95 : 1.0, dropH: big >= 9 ? 1.3 : 2.0,
      pos: (i, out) => out.set(xs[i % w], sink, zs[Math.floor(i / w) % h]), pick,
    };
  }

  // ---------------------------------------------------------------- qubic stack

  _layoutStack(spec) {
    const M = this.assets.M, { w, h, layers: d } = spec;
    const P = Math.max(w, h) + 0.55, dh = 1.45, stag = 2.4, plateH = 0.07, base = 0.75;
    const xs = [], zs = [], ys = [], zo = [];
    for (let c = 0; c < w; c++) xs.push(c - (w - 1) / 2);
    for (let r = 0; r < h; r++) zs.push(r - (h - 1) / 2);
    for (let z = 0; z < d; z++) { ys.push(base + z * dh); zo.push(((d - 1) / 2 - z) * stag); }
    const plateTop = plateH + 0.03;

    // pedestal
    const ped = A.roundedBox(P + 0.6, P + 0.6, 0.3, 0.4, 0.06);
    ped.translate(0, 0, zo[0]);
    this._mesh(ped, M.frame);
    const plateGeo = A.roundedBox(P, P, plateH + 0.03, 0.28, 0.015);
    const lines = [];
    for (let z = 0; z < d; z++) {
      const plate = new THREE.Mesh(plateGeo.clone().translate(0, ys[z], zo[z]), M.plate);
      plate.renderOrder = 2 + z;
      this.boardGroup.add(plate);
      // rim around the glass
      const rs = A.roundedRect(P + 0.08, P + 0.08, 0.32);
      rs.holes.push(A.roundedRectHole(P - 0.16, P - 0.16, 0.2));
      const rim = A.flatExtrude(rs, 0.05, 0.02, 2, 8);
      rim.translate(0, ys[z] - 0.005, zo[z]);
      this._mesh(rim, M.frame);
      // engraved grid lines on the plate
      for (let k = 1; k < w; k++) lines.push(new THREE.BoxGeometry(0.035, 0.012, h - 0.08).translate(k - w / 2, ys[z] + plateTop + 0.004, zo[z]));
      for (let k = 1; k < h; k++) lines.push(new THREE.BoxGeometry(w - 0.08, 0.012, 0.035).translate(0, ys[z] + plateTop + 0.004, zo[z] + k - h / 2));
    }
    plateGeo.dispose();
    const grid = new THREE.Mesh(A.mergeGeometries(lines), M.plateGrid);
    grid.renderOrder = 8;
    this.boardGroup.add(grid);
    // slanted posts through the plate corners
    const c = P / 2 - 0.12;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const a = new THREE.Vector3(sx * c, 0.2, sz * c + zo[0] - (zo[1] - zo[0]) * (ys[0] - 0.2) / dh);
      const b = new THREE.Vector3(sx * c, ys[d - 1] + 0.45, sz * c + zo[d - 1] + (zo[d - 1] - zo[d - 2]) * 0.45 / dh);
      const len = a.distanceTo(b);
      const post = new THREE.CylinderGeometry(0.055, 0.055, len, 16);
      const m = this._mesh(post, M.metal);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      const cap = this._mesh(new THREE.SphereGeometry(0.09, 16, 12), M.metal);
      cap.position.copy(b);
    }
    const half = P / 2 + 0.3, fit = [];
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      fit.push(new THREE.Vector3(x * (P / 2 + 0.3), 0, z * (P / 2 + 0.3) + zo[0]));
      for (let k = 0; k < d; k++) fit.push(new THREE.Vector3(x * P / 2, ys[k] + plateTop + 0.15, z * P / 2 + zo[k]));
      fit.push(new THREE.Vector3(x * (P / 2 - 0.12), ys[d - 1] + 0.5, z * (P / 2 - 0.12) + zo[d - 1]));
    }
    const bounds = new THREE.Box3(
      new THREE.Vector3(-half, 0, zo[d - 1] - half),
      new THREE.Vector3(half, ys[d - 1] + 0.5, zo[0] + half));
    const view = { el: 36, az: 18, fov: 28, sway: 0.8, orbit: 6, elMin: 8, elMax: 80, azMax: 120 };
    const pick = (ray) => {
      let best = -1, bestT = Infinity;
      for (let z = 0; z < d; z++) {
        const y = ys[z] + plateTop;
        if (Math.abs(ray.direction.y) < 1e-6) continue;
        const t = (y - ray.origin.y) / ray.direction.y;
        if (t < 0 || t >= bestT) continue;
        ray.at(t, _p);
        const cx = nearest(xs, _p.x, 0.5), cz = nearest(zs, _p.z - zo[z], 0.5);
        if (cx < 0 || cz < 0) continue;
        bestT = t; best = z * w * h + cz * w + cx;
      }
      return best;
    };
    return {
      type: 'stack', w, h, d, n: w * h * d, xs, zs, ys, zo, plateTop, cellSize: 0.9, bounds, view, fit,
      shadowSize: new THREE.Vector2(P + 1.6, P + 1.6), shadowZ: zo[0],
      floorY: 0, restY: 0.3, pieceScale: 0.9, dropH: 0.8,
      pos: (i, out) => { const z = Math.floor(i / (w * h)); return out.set(xs[i % w], ys[z] + plateTop, zs[Math.floor(i / w) % h] + zo[z]); },
      pick,
    };
  }

  // ---------------------------------------------------------------- connect-4 rack

  _layoutRack(spec) {
    const M = this.assets.M, { w, h } = spec;
    const holeR = 0.425, b = 0.035, pd = 0.08, gapZ = 0.105;
    const xs = [], ys = [];
    const bottomY = 0.75;
    for (let c = 0; c < w; c++) xs.push(c - (w - 1) / 2);
    for (let r = 0; r < h; r++) ys.push(bottomY + (h - 1 - r));
    const pw = w + 0.6, ph = h + 0.45, yc = bottomY + (h - 1) / 2;
    const topY = yc + ph / 2;
    const shape = A.roundedRect(pw - 2 * b, ph - 2 * b, 0.28);
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
      const p = new THREE.Path();
      p.absarc(xs[c], ys[r] - yc, holeR + b, 0, Math.PI * 2, true);
      shape.holes.push(p);
    }
    const panel = new THREE.ExtrudeGeometry(shape, { depth: pd, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 22 });
    const puv = panel.attributes.uv;
    for (let i = 0; i < puv.count; i++) puv.setXY(i, puv.getX(i) * 0.2, puv.getY(i) * 0.2);
    const front = panel.clone().translate(0, yc, gapZ + b);
    const back = panel.clone().translate(0, yc, -(gapZ + b + pd));
    panel.dispose();
    this._mesh(front, M.rack);
    this._mesh(back, M.rack);
    const depth = 2 * (gapZ + 2 * b + pd);
    // side posts, bottom tray, feet
    for (const sx of [-1, 1]) {
      const post = A.roundedBox(0.3, depth + 0.06, ph + 0.35, 0.1, 0.04);
      post.translate(sx * (pw / 2 + 0.12), yc - ph / 2 - 0.2, 0);
      this._mesh(post, M.frame);
      const foot = A.roundedPoly([[-1.05, 0], [1.05, 0], [0.42, 1.0], [-0.42, 1.0]], 0.14);
      const fg = new THREE.ExtrudeGeometry(foot, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 6 });
      fg.rotateY(Math.PI / 2);
      fg.translate(sx * (pw / 2 + 0.12) - 0.11, -0.5, 0);
      this._mesh(fg, M.frame);
    }
    const tray = A.roundedBox(pw, depth - 0.02, 0.14, 0.05, 0.03);
    tray.translate(0, bottomY - 0.5 - 0.16, 0);
    this._mesh(tray, M.frame);
    const half = pw / 2 + 0.3;
    const bounds = new THREE.Box3(new THREE.Vector3(-half, -0.5, -1.1), new THREE.Vector3(half, topY + 0.35, 1.1));
    const view = { el: 11, az: 17, fov: 30, sway: 1.2, orbit: 0, elMin: -4, elMax: 55, azMax: 65 };
    const frontZ = gapZ + 2 * b + pd;
    const pick = (ray) => {
      if (Math.abs(ray.direction.z) < 1e-6) return -1;
      const t = (frontZ - ray.origin.z) / ray.direction.z;
      if (t < 0) return -1;
      ray.at(t, _p);
      const c = nearest(xs, _p.x, 0.5);
      if (c < 0 || _p.y < ys[h - 1] - 0.7 || _p.y > topY + 2.5) return -1;
      const r = clamp(Math.round(h - 1 - (_p.y - bottomY)), 0, h - 1);
      return r * w + c;
    };
    return {
      type: 'rack', w, h, d: 1, n: w * h, xs, ys, cellSize: 0.92, bounds, view, frontZ, topY, yc, ph,
      floorY: -0.5, restY: -0.5, pieceScale: 1, dropH: 0,
      pos: (i, out) => out.set(xs[i % w], ys[Math.floor(i / w)], 0), pick,
    };
  }

  _placeLights() {
    const b = this.L.bounds, c = b.getCenter(new THREE.Vector3()), R = b.getSize(new THREE.Vector3()).length() / 2;
    const rack = this.L.type === 'rack';
    const k = (x, y, z) => new THREE.Vector3(x, y, z).normalize().multiplyScalar(R * 3).add(c);
    const stack = this.L.type === 'stack';
    this.key.position.copy(rack ? k(-0.55, 0.85, 1.0) : stack ? k(-0.3, 1.0, 0.3) : k(-0.55, 1.0, 0.55));
    this.key.target.position.copy(c);
    const sc = this.key.shadow.camera;
    sc.left = sc.bottom = -R * 1.05; sc.right = sc.top = R * 1.05;
    sc.near = R * 0.5; sc.far = R * 6;
    sc.updateProjectionMatrix();
    this.fill.position.copy(k(0.9, 0.45, 0.75)); this.fill.target.position.copy(c);
    this.rim.position.copy(rack ? k(0.3, 0.7, -1) : k(0.25, 0.55, -1)); this.rim.target.position.copy(c);
  }

  // ---------------------------------------------------------------- pieces

  _buildPieces() {
    const L = this.L, th = this.theme, n = L.n;
    const kind = L.type === 'rack' ? 'disc' : L.type === 'stack' ? 'stack' : 'flat';
    const geo = {
      1: kind === 'disc' ? A.discGeometry(1) : A.xGeometry(0.8, 0.21, 0.16, n > 100 ? 0 : 1),
      2: kind === 'disc' ? A.discGeometry(2) : A.oGeometry(0.27, 0.085, 0.92, n > 100 ? 0 : 1),
    };
    this.pieceGeo = geo;
    this.inst = {}; this.halo = {}; this.preview = {}; this.markMats = {};
    for (const mk of [1, 2]) {
      const base = A.markMaterial(th, mk, kind, this.assets.T);
      const mats = { normal: base, ghost: A.ghostOf(base), glow: A.glowOf(base) };
      this.markMats[mk] = mats;
      this.inst[mk] = {};
      for (const k of ['normal', 'ghost', 'glow']) {
        const im = new THREE.InstancedMesh(geo[mk], mats[k], n);
        im.count = 0; im.frustumCulled = false;
        im.castShadow = k !== 'ghost'; im.receiveShadow = true;
        for (let i = 0; i < n; i++) im.setColorAt(i, WHITE);
        if (k === 'ghost') im.renderOrder = 5;
        this.boardGroup.add(im);
        this.inst[mk][k] = im;
      }
      if (th.glow) {
        const hm = new THREE.MeshBasicMaterial({ map: this.glowTex, color: this._markColor(mk), transparent: true, depthWrite: false, opacity: (th.stroke === 'neon' ? 0.75 : 0.35) * (kind === 'disc' ? 0.5 : 1), blending: th.ui === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending, toneMapped: false });
        const pg = new THREE.PlaneGeometry(1, 1);
        if (kind !== 'disc') pg.rotateX(-Math.PI / 2);
        const im = new THREE.InstancedMesh(pg, hm, n);
        im.count = 0; im.frustumCulled = false; im.renderOrder = 6;
        this.boardGroup.add(im);
        this.halo[mk] = im;
      }
      const pv = A.ghostOf(base);
      pv.opacity = 0.35;
      const pm = new THREE.Mesh(geo[mk], pv);
      pm.visible = false; pm.renderOrder = 16;
      this.boardGroup.add(pm);
      this.preview[mk] = pm;
    }
  }

  _addPiece(idx, mark, animate) {
    const p = { idx, mark, age: 0, landed: false, done: false, removing: false, rt: 0, rot: (Math.random() - 0.5) * 0.2, y: 0, vy: 0, sqA: 0, sqT: 9, bounces: 0 };
    if (this.L.type === 'rack') p.rot = 0;
    this.pieces.set(idx, p);
    if (animate) this._startDrop(p); else { p.age = 99; p.landed = true; p.done = true; }
    return p;
  }

  _startDrop(p) {
    p.age = 0; p.landed = false; p.done = false; p.sqT = 9; p.bounces = 0;
    if (this.L.type === 'rack') {
      const L = this.L, slotY = L.pos(p.idx, _v).y;
      p.y = this.rm ? 0 : (L.topY + 0.9) - slotY;
      p.vy = 0;
    }
  }

  _removePiece(p) {
    p.removing = true; p.rt = 0;
    if (!this.rm && this.L.type !== 'rack') {
      const pos = this.L.pos(p.idx, new THREE.Vector3());
      pos.y += 0.1;
      this.fx.burst(pos, this._markColor(p.mark).lerp(WHITE, 0.4), 8, 0.9, 0.8, 0.5);
    }
  }

  _land(p, strength = 1) {
    if (this.rm) return;
    const L = this.L, pos = L.pos(p.idx, new THREE.Vector3()), col = this._markColor(p.mark);
    if (L.type === 'rack') {
      pos.z = L.frontZ + 0.02;
      if (strength > 0.4) this.fx.burst(pos, col, 6, 0.8, 0.4, 0.4, true);
      return;
    }
    pos.y += 0.01;
    this.fx.ring(pos, col.clone().lerp(WHITE, 0.3), L.cellSize * 1.35 * L.pieceScale, false, 0.55);
    pos.y += 0.05;
    this.fx.burst(pos, col, this.quality ? 12 : 6, 1.5, 0.9, 0.6);
  }

  _updatePieces(dt) {
    const L = this.L;
    if (!L) return;
    const t = this.time, rack = L.type === 'rack', ps = L.pieceScale;
    const cnt = { 1: { normal: 0, ghost: 0, glow: 0 }, 2: { normal: 0, ghost: 0, glow: 0 } };
    const hcnt = { 1: 0, 2: 0 };
    const bw = L.ult && this.state ? this.state.boardWinners : null;
    const flatHalo = !rack;
    for (const p of this.pieces.values()) {
      p.age += dt;
      L.pos(p.idx, _p);
      let sx = 1, sy = 1, sz = 1, yOff = 0, rx = 0, ry = p.rot, rz = 0;
      if (p.removing) {
        p.rt += dt;
        const dur = rack ? 0.9 : 0.4, k = p.rt / dur;
        if (k >= 1) { this.pieces.delete(p.idx); continue; }
        if (rack) { yOff = -k * k * 7; const f = clamp((1 - k) / 0.3); sx = sy = sz = f; }
        else { const f = 1 - k * k; sx = sy = sz = f; yOff = k * 0.35; ry += k * 4; }
      } else if (rack) {
        if (!p.done) {
          p.vy -= 36 * dt; p.y += p.vy * dt;
          if (p.y <= 0) {
            p.y = 0;
            const v = -p.vy;
            if (v > 1.5 && p.bounces < 3) { p.vy = v * 0.28; p.bounces++; p.sqA = Math.min(0.14, v * 0.012); p.sqT = 0; this._land(p, p.bounces === 1 ? 1 : 0); }
            else { p.vy = 0; p.done = true; p.sqT = p.sqT > 1 ? 0 : p.sqT; if (!p.sqA) p.sqA = 0.04; }
          }
        }
        p.sqT += dt;
        yOff = p.y;
        const sq = p.sqA * Math.exp(-10 * p.sqT) * Math.cos(26 * p.sqT);
        sy = 1 - sq; sx = 1 + sq * 0.6;
        yOff -= sq * 0.41;
      } else if (!p.done) {
        const T1 = this.rm ? 0 : 0.26, a = p.age;
        if (this.rm) {
          const k = clamp(a / 0.18); sx = sy = sz = 0.6 + 0.4 * k;
          if (k >= 1) p.done = true;
        } else if (a < T1) {
          const k = a / T1, s = 0.5 + 0.5 * k;
          yOff = L.dropH * (1 - k * k);
          sy = s * 1.2; sx = sz = s * 0.88;
          ry += (1 - k) * 1.8;
        } else {
          if (!p.landed) { p.landed = true; this._land(p); }
          const u = a - T1, sq = 0.42 * Math.exp(-7 * u) * Math.cos(17 * u);
          sy = 1 - sq; sx = sz = 1 + sq * 0.55;
          if (u > 1.2) p.done = true;
        }
      }
      // group & effects
      let group = 'normal';
      const wo = this.winSet.get(p.idx);
      if (wo !== undefined && !p.removing) {
        group = 'glow';
        if (!this.rm) {
          const wave = Math.max(0, Math.sin(this.winT * 5 - wo * 0.7));
          const k = 1 + 0.12 * wave * wave;
          sx *= k; sy *= k; sz *= k;
          if (!rack) yOff += 0.06 * wave;
        }
      } else if (this.fadeSet.has(p.idx) && !p.removing) {
        group = 'ghost';
        if (!this.rm) { rz += 0.12 * Math.sin(t * 7 + p.idx); rx += 0.1 * Math.cos(t * 6 + p.idx * 2); yOff += 0.03 * (1 + Math.sin(t * 4 + p.idx)); }
      }
      const im = this.inst[p.mark] && this.inst[p.mark][group];
      if (!im) continue;
      _p.y += yOff;
      _e.set(rx, ry, rz);
      _q.setFromEuler(_e);
      _s.set(sx * ps, sy * ps, (rack ? 1 : sz) * ps);
      _m.compose(_p, _q, _s);
      const i = cnt[p.mark][group]++;
      im.setMatrixAt(i, _m);
      let shade = 1;
      if (bw) { const r = bw[ultBoard(p.idx)]; if (r === 3) shade = 0.4; else if (r && group === 'normal') shade = 0.55; }
      _c.setRGB(shade, shade, shade);
      im.setColorAt(i, _c);
      const hm = this.halo[p.mark];
      if (hm) {
        const hs = (rack ? 1.3 : 1.45) * ps * Math.max(sx, 0.01) * (group === 'glow' ? 1.25 : 1) * (group === 'ghost' ? 0.6 : 1) * shade;
        if (rack) _p.z = L.frontZ + 0.03;
        else _p.y = _p.y - yOff * 0.7 + 0.012;
        _q.identity();
        _s.set(hs, flatHalo ? 1 : hs, flatHalo ? hs : 1);
        _m.compose(_p, _q, _s);
        hm.setMatrixAt(hcnt[p.mark]++, _m);
      }
    }
    for (const mk of [1, 2]) {
      for (const k of ['normal', 'ghost', 'glow']) {
        const im = this.inst[mk][k];
        im.count = cnt[mk][k];
        if (im.count) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
      }
      if (this.halo[mk]) { this.halo[mk].count = hcnt[mk]; if (hcnt[mk]) this.halo[mk].instanceMatrix.needsUpdate = true; }
      const mats = this.markMats[mk];
      mats.ghost.opacity = this.rm ? 0.4 : 0.32 + 0.1 * Math.sin(t * 4);
      const be = mats.normal.userData.baseEmissive;
      const neon = this.theme.stroke === 'neon';
      mats.glow.emissiveIntensity = neon ? (this.rm ? 1.8 : 1.6 + 0.5 * Math.sin(this.winT * 5)) : Math.max(be, 0.3) * (this.rm ? 1.6 : 1.3 + 0.7 * Math.sin(this.winT * 5));
    }
  }

  // ---------------------------------------------------------------- overlays

  _buildOverlays() {
    this.ownerMeshes = []; // owner tags (wild), created on demand in _updateOwners

    const L = this.L, light = this.theme.ui === 'light';
    const blend = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    const mk = (geo, opacity, order = 15) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: this.accent, transparent: true, opacity, depthWrite: false, blending: blend, toneMapped: false, side: THREE.DoubleSide }));
      m.visible = false; m.renderOrder = order;
      if (L.type !== 'rack') m.rotation.x = -Math.PI / 2;
      this.boardGroup.add(m);
      return m;
    };
    const cs = L.cellSize;
    this.hoverMeshes = [];
    const hq = () => new THREE.ShapeGeometry(A.roundedRect(cs * 0.96, cs * 0.96, cs * 0.16), 6);
    const ringShape = (o, i) => { const s = A.roundedRect(o, o, o * 0.2); s.holes.push(A.roundedRectHole(i, i, i * 0.17)); return new THREE.ShapeGeometry(s, 6); };
    if (L.type === 'rack') {
      this.hoverMeshes.push(mk(new THREE.ShapeGeometry(A.roundedRect(0.96, L.ph - 0.1, 0.4), 6), 0.13));
      this.cursorMesh = mk(new THREE.RingGeometry(0.47, 0.55, 48), 0.95, 17);
      this.lastMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.ringTex, color: this.accent, transparent: true, depthWrite: false, blending: blend, toneMapped: false }));
    } else {
      const k = L.type === 'stack' ? L.d : 1;
      for (let i = 0; i < k; i++) this.hoverMeshes.push(mk(hq(), 0.3));
      this.cursorMesh = mk(ringShape(cs * 1.04, cs * 0.88), 0.95, 17);
      this.lastMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.ringTex, color: this.accent, transparent: true, depthWrite: false, blending: blend, toneMapped: false }));
      this.lastMesh.rotation.x = -Math.PI / 2;
    }
    this.lastMesh.visible = false; this.lastMesh.renderOrder = 14;
    this.boardGroup.add(this.lastMesh);
    // ultimate: glowing outlines of the playable sub-boards
    this.ultOutlines = [];
    if (L.ult) {
      for (let b = 0; b < 9; b++) {
        const c0 = (b % 3) * 3, r0 = Math.floor(b / 3) * 3;
        const cx = (L.xs[c0] + L.xs[c0 + 2]) / 2, cz = (L.zs[r0] + L.zs[r0 + 2]) / 2;
        const s = A.roundedRect(3.3, 3.3, 0.34);
        s.holes.push(A.roundedRectHole(3.02, 3.02, 0.22));
        const m = mk(new THREE.ShapeGeometry(s, 8), 0.9, 8);
        m.position.set(cx, 0.08, cz);
        this.ultOutlines.push(m);
      }
    }
  }

  _landing(idx) {
    const L = this.L, cells = this.state ? this.state.cells : null, col = idx % L.w;
    if (!cells) return (L.h - 1) * L.w + col;
    for (let r = L.h - 1; r >= 0; r--) if (!cells[r * L.w + col]) return r * L.w + col;
    return -1;
  }

  _turnMark() {
    const s = this.state;
    if (!s) return 1;
    return s.turn === 2 ? 2 : 1;
  }

  _updateOverlays() {
    const L = this.L, t = this.time, st = this.state, rack = L.type === 'rack';
    const over = st && st.winner;
    for (const m of this.hoverMeshes) m.visible = false;
    for (const mk of [1, 2]) this.preview[mk].visible = false;
    const hv = this.hover;
    if (hv >= 0 && hv < L.n && !over) {
      const pm = this.preview[this._turnMark()];
      if (rack) {
        const col = hv % L.w, land = this._landing(hv);
        const hm = this.hoverMeshes[0];
        hm.visible = true;
        hm.position.set(L.xs[col], L.yc, L.frontZ + 0.012);
        hm.material.opacity = 0.1 + 0.04 * Math.sin(t * 4);
        if (land >= 0 && (!st || !st.legal || st.legal[land])) {
          L.pos(land, pm.position);
          pm.scale.setScalar(1);
          pm.visible = true;
        }
      } else {
        const z = L.type === 'stack' ? Math.floor(hv / (L.w * L.h)) : 0, base = hv % (L.w * L.h);
        for (let k = 0; k < this.hoverMeshes.length; k++) {
          const hm = this.hoverMeshes[k], idx = k * L.w * L.h + base;
          L.pos(idx, hm.position); hm.position.y += 0.006 + (L.type === 'stack' ? 0.008 : 0);
          hm.material.opacity = k === z ? 0.3 + 0.08 * Math.sin(t * 5) : 0.1;
          hm.visible = true;
        }
        const occupied = st && st.cells[hv];
        if (!occupied && (!st || !st.legal || st.legal[hv])) {
          L.pos(hv, pm.position);
          pm.position.y += 0.04 + (this.rm ? 0 : 0.03 * Math.sin(t * 4));
          pm.rotation.set(0, 0, 0);
          pm.scale.setScalar(L.pieceScale);
          pm.visible = true;
        }
      }
    }
    // keyboard cursor
    const cm = this.cursorMesh, cu = this.cursor;
    cm.visible = cu >= 0 && cu < L.n;
    if (cm.visible) {
      const pulse = this.rm ? 1 : 1 + 0.04 * Math.sin(t * 6);
      if (rack) {
        const land = this._landing(cu);
        L.pos(land >= 0 ? land : cu % L.w, cm.position);
        cm.position.z = L.frontZ + 0.02;
      } else {
        L.pos(cu, cm.position);
        cm.position.y += 0.02 + (this.rm ? 0 : 0.015 * (1 + Math.sin(t * 4)));
      }
      cm.scale.setScalar(pulse);
      cm.material.opacity = 0.75 + 0.2 * Math.sin(t * 6);
    }
    // last move marker
    const lm = this.lastMesh, last = st ? st.lastMove : -1;
    const lp = last >= 0 ? this.pieces.get(last) : null;
    lm.visible = !!lp && last < L.n && (lp.landed || lp.done) && !lp.removing && !this.winSet.size;
    if (lm.visible) {
      L.pos(last, lm.position);
      if (rack) { lm.position.z = L.frontZ + 0.015; lm.scale.setScalar(1.22); }
      else { lm.position.y += 0.006; lm.scale.setScalar(L.cellSize * 1.02); }
      lm.material.opacity = 0.35 + (this.rm ? 0 : 0.18 * Math.sin(t * 3));
    }
    this._updateOwners();
  }

  /** Wild: a small bar in the owner's colour in front of every landed piece (flat boards). */
  _updateOwners() {
    const L = this.L, st = this.state, owners = st && st.owners;
    const pool = this.ownerMeshes || (this.ownerMeshes = []);
    let used = 0;
    if (owners && this.ownerColors && L.type !== 'rack' && this.boardGroup) {
      const cs = L.cellSize;
      for (const [idx, p] of this.pieces) {
        const who = owners[idx], col = who && this.ownerColors[who];
        if (!col || p.removing || !(p.landed || p.done) || idx >= L.n) continue;
        let m = pool[used];
        if (!m) {
          m = new THREE.Mesh(new THREE.ShapeGeometry(A.roundedRect(cs * 0.46, cs * 0.085, cs * 0.042), 4),
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }));
          m.rotation.x = -Math.PI / 2; m.renderOrder = 15;
          this.boardGroup.add(m); pool.push(m);
        }
        if (m.userData.who !== who) { m.material.color.set(col); m.userData.who = who; }
        L.pos(idx, m.position);
        m.position.y += 0.008; m.position.z += cs * 0.4;
        m.visible = true;
        used++;
      }
    }
    for (let i = used; i < pool.length; i++) pool[i].visible = false;
  }

  // ---------------------------------------------------------------- ultimate

  _refreshUltimate(rebuild = false) {
    const L = this.L, st = this.state;
    const bw = st && st.boardWinners ? st.boardWinners : new Int8Array(9);
    const active = st && st.activeBoards ? new Set(st.activeBoards) : null;
    const running = !st || !st.winner;
    const shade = [];
    for (let b = 0; b < 9; b++) {
      let s = 1, gr = false;
      if (bw[b] === 3) { s = 0.32; gr = true; }
      else if (bw[b]) s = 0.42;
      else if (active && running && !active.has(b)) s = 0.45;
      shade.push([s, gr]);
    }
    const col = this.tileMesh.geometry.attributes.color, V = this.tileV;
    for (let i = 0; i < L.n; i++) {
      const [s, gr] = shade[ultBoard(i)];
      const r = gr ? s * 0.85 : s, g = gr ? s * 0.95 : s, bl = gr ? s * 1.25 : s;
      for (let v = i * V; v < (i + 1) * V; v++) col.setXYZ(v, r, g, bl);
    }
    col.needsUpdate = true;
    for (let b = 0; b < 9; b++) this.ultOutlines[b].visible = !!(active && running && active.has(b) && !bw[b]);
    // big won marks
    for (let b = 0; b < 9; b++) {
      const want = bw[b] === 1 || bw[b] === 2 ? bw[b] : 0;
      const cur = this.ultMarks[b];
      if (cur && (cur.mark !== want || rebuild)) { this.boardGroup.remove(cur.mesh); this.ultMarks[b] = null; }
      if (want && !this.ultMarks[b]) {
        // In wild-free ultimate the player number equals the mark.
        const mesh = new THREE.Mesh(this.pieceGeo[want], this.markMats[want].normal);
        mesh.castShadow = true;
        this.boardGroup.add(mesh);
        const c0 = (b % 3) * 3, r0 = Math.floor(b / 3) * 3;
        this.ultMarks[b] = { mesh, mark: want, t: rebuild ? 9 : 0, x: (L.xs[c0] + L.xs[c0 + 2]) / 2, z: (L.zs[r0] + L.zs[r0 + 2]) / 2 };
      }
    }
  }

  _updateUltimate(dt) {
    const t = this.time;
    for (let b = 0; b < 9; b++) {
      const u = this.ultMarks[b];
      if (!u) continue;
      u.t += dt;
      const k = this.rm ? 1 : easeOutBack(u.t / 0.6);
      const s = 3.0 * k;
      u.mesh.scale.set(s, s, s);
      const bob = this.rm ? 0 : 0.06 * Math.sin(t * 1.6 + b);
      u.mesh.position.set(u.x, 0.78 + bob + (1 - clamp(u.t / 0.4)) * 1.2, u.z + 0.25);
      u.mesh.rotation.set(0.55, this.rm ? 0 : 0.1 * Math.sin(t * 0.9 + b), 0);
    }
    for (const m of this.ultOutlines) if (m.visible) m.material.opacity = this.rm ? 0.8 : 0.6 + 0.35 * Math.sin(t * 3.2);
  }

  _centroid(cells) {
    const c = new THREE.Vector3();
    for (const i of cells) c.add(this.L.pos(i, _v));
    return c.multiplyScalar(1 / cells.length);
  }

  _updateWin(dt) {
    if (!this.winSet.size) return;
    this.winT += dt;
    if (!this.rm && this.quality && Math.floor(this.winT / 0.45) !== Math.floor((this.winT - dt) / 0.45)) {
      const cells = [...this.winSet.keys()], c = cells[Math.floor(Math.random() * cells.length)];
      const p = this.L.pos(c, new THREE.Vector3());
      if (this.L.type === 'rack') p.z = this.L.frontZ + 0.1; else p.y += this.L.ult ? 0.5 : 0.15;
      this.fx.burst(p, this._markColor(this.winMark).lerp(WHITE, 0.3), 5, 0.6, 1.2, 0.9, this.L.type === 'rack');
    }
  }

  // ---------------------------------------------------------------- camera / sizing

  _resize() {
    const c = this.canvas;
    const W = c.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 800);
    const H = c.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 600);
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const minPr = W * H > 3e6 ? 0.75 : 1;
    let pr = Math.min(dpr, this.prCap, Math.sqrt(MAX_PIXELS / Math.max(1, W * H)));
    pr = Math.max(Math.min(minPr, dpr), Math.round(pr * 4) / 4);
    if (W === this.W && H === this.H && pr === this.pr) return;
    this.W = W; this.H = H;
    if (pr !== this.pr) { this.pr = pr; this.renderer.setPixelRatio(pr); }
    this.renderer.setSize(W, H, false);
  }

  _adapt() {
    const pf = this._perf, avg = pf.acc / pf.n;
    pf.acc = 0; pf.n = 0;
    if (avg > 24) {
      pf.good = 0;
      if (this.pr > 1 || (this.pr > 0.75 && this.W * this.H > 3e6)) { this._prBad = this.pr; this.prCap = this.pr - 0.25; this._resize(); }
      else if (this.quality > 1) this.setQuality(1);
    } else if (avg < 17.6) {
      if (++pf.good >= 4 && this.prCap + 0.25 < this._prBad && this.prCap < 2) { this.prCap += 0.25; pf.good = 0; this._resize(); }
    }
  }

  _updateCamera(dt) {
    const L = this.L;
    if (!L || !this.W) return;
    const V = L.view, cam = this.cam, t = this.time;
    if (dt > 0) {
      cam.az = damp(cam.az, cam.azT, 7, dt);
      cam.el = damp(cam.el, cam.elT, 7, dt);
      cam.zoom = damp(cam.zoom, cam.zoomT, 7, dt);
    }
    let az = V.az * DEG + cam.az, el = V.el * DEG + cam.el;
    if (!this.rm) {
      az += (V.sway * Math.sin(t * 0.23) + V.orbit * Math.sin(t * 0.11)) * DEG;
      el += V.sway * 0.6 * Math.sin(t * 0.17 + 1) * DEG;
    }
    el = clamp(el, -10 * DEG, 88 * DEG);
    const dir = _v.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    const right = _v2.set(0, 1, 0).cross(dir).normalize();
    const up = new THREE.Vector3().crossVectors(dir, right);
    const rect = this.rect || { x: 0, y: 0, w: this.W, h: this.H };
    const tanH = Math.tan(V.fov * DEG / 2) * 0.95, tanW = tanH * rect.w / rect.h;
    const b = L.bounds, target = b.getCenter(this._target || (this._target = new THREE.Vector3()));
    const fit = L.fit, nf = fit ? fit.length : 8;
    let dist = 0, maxFwd = 0;
    for (let pass = 0; pass < 2; pass++) {
      dist = 0; maxFwd = 0;
      for (let i = 0; i < nf; i++) {
        if (fit) _p.copy(fit[i]).sub(target);
        else _p.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(target);
        const f = _p.dot(dir), x = Math.abs(_p.dot(right)), y = Math.abs(_p.dot(up));
        dist = Math.max(dist, f + x / tanW, f + y / tanH);
        maxFwd = Math.max(maxFwd, f);
      }
      if (pass) break;
      // re-centre the projected silhouette inside the rect
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (let i = 0; i < nf; i++) {
        if (fit) _p.copy(fit[i]).sub(target);
        else _p.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(target);
        const depth = Math.max(0.01, dist - _p.dot(dir)), u = _p.dot(right) / depth, v = _p.dot(up) / depth;
        u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
      }
      target.addScaledVector(right, (u0 + u1) / 2 * dist).addScaledVector(up, (v0 + v1) / 2 * dist);
    }
    dist /= cam.zoom;
    const c = this.camera;
    c.position.copy(target).addScaledVector(dir, dist);
    c.up.set(0, 1, 0);
    c.lookAt(target);
    c.updateMatrixWorld(true);
    const R = b.getSize(_p).length() / 2;
    const near = Math.max(0.05, (dist - maxFwd) * 0.4), far = dist + R * 4 + 10;
    // off-axis frustum: optical axis through the centre of rect
    const th = near * Math.tan(V.fov * DEG / 2), s = (2 * th) / rect.h;
    const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
    c.near = near; c.far = far;
    c.projectionMatrix.makePerspective(-cx * s, (this.W - cx) * s, cy * s, -(this.H - cy) * s, near, far);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this._pxPerUnit = rect.h / (2 * dist * Math.tan(V.fov * DEG / 2));
    // point sprites: world-ish size
    this.fx.pointsMat.size = 0.16 * this.fx.scale * rect.h / (this.H * Math.tan(V.fov * DEG / 2));
  }

  _updateLights() {
    const t = this.time;
    this.key.intensity = this.keyBase * (this.rm ? 1 : 1 + 0.045 * Math.sin(t * 0.8));
  }

  // ---------------------------------------------------------------- input

  _bindInput() {
    const c = this.canvas;
    this._touches = new Map();
    this._drag = null;
    this._h = {
      down: (e) => {
        if (!this.interactive) return;
        if (e.pointerType === 'touch') {
          this._touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (this._touches.size === 2) this._pinch = this._pinchInfo();
          return;
        }
        if (e.button === 2) { this._drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; try { c.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ } e.preventDefault(); }
      },
      move: (e) => {
        if (!this.interactive) return;
        if (e.pointerType === 'touch' && this._touches.has(e.pointerId)) {
          this._touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (this._touches.size === 2 && this._pinch) {
            const p = this._pinchInfo();
            this.orbit(p.x - this._pinch.x, p.y - this._pinch.y);
            if (this._pinch.d > 0) this.zoom(p.d / this._pinch.d);
            this._pinch = p;
          }
          return;
        }
        if (this._drag && e.pointerId === this._drag.id) {
          this.orbit(e.clientX - this._drag.x, e.clientY - this._drag.y);
          this._drag.x = e.clientX; this._drag.y = e.clientY;
        }
      },
      up: (e) => {
        this._touches.delete(e.pointerId);
        if (this._touches.size < 2) this._pinch = null;
        if (this._drag && e.pointerId === this._drag.id) this._drag = null;
      },
      wheel: (e) => {
        if (!this.interactive) return;
        e.preventDefault();
        this.zoom(Math.exp(-clamp(e.deltaY, -200, 200) * 0.0015));
      },
      menu: (e) => { if (this.interactive) e.preventDefault(); },
      dbl: (e) => { if (this.interactive && e.button === 1) this.resetCamera(); },
    };
    c.addEventListener('pointerdown', this._h.down);
    c.addEventListener('pointermove', this._h.move);
    c.addEventListener('pointerup', this._h.up);
    c.addEventListener('pointercancel', this._h.up);
    c.addEventListener('wheel', this._h.wheel, { passive: false });
    c.addEventListener('contextmenu', this._h.menu);
    c.addEventListener('auxclick', this._h.dbl);
  }

  _pinchInfo() {
    const [a, b] = [...this._touches.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  }

  _unbindInput() {
    const c = this.canvas, h = this._h;
    if (!h) return;
    c.removeEventListener('pointerdown', h.down);
    c.removeEventListener('pointermove', h.move);
    c.removeEventListener('pointerup', h.up);
    c.removeEventListener('pointercancel', h.up);
    c.removeEventListener('wheel', h.wheel);
    c.removeEventListener('contextmenu', h.menu);
    c.removeEventListener('auxclick', h.dbl);
  }
}

/** Index of the nearest value in a sorted array if within tol, else -1. */
function nearest(arr, v, tol) {
  let best = -1, bd = Infinity;
  for (let i = 0; i < arr.length; i++) { const d = Math.abs(arr[i] - v); if (d < bd) { bd = d; best = i; } }
  return bd <= tol ? best : -1;
}
