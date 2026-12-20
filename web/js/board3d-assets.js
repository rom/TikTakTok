// TikTakTok 3D board: procedural textures, geometry helpers, theme materials
// and the generated environment map. Used by board3d.js.
import * as THREE from '../vendor/three/three.module.min.js';

// ------------------------------------------------------------ small utils

export function rng(seed = 1) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(size, h = size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = h;
  return c;
}

function tex(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const css = (c, a = 1) => {
  const h = new THREE.Color(c).getHex(); // sRGB bytes
  return `rgba(${(h >> 16) & 255},${(h >> 8) & 255},${h & 255},${a})`;
};

/** Multi-octave value noise drawn into a canvas (grayscale). */
function noiseCanvas(size, seed, octaves = 5, base = 128, contrast = 1) {
  const c = canvas(size), x = c.getContext('2d');
  x.fillStyle = `rgb(${base},${base},${base})`;
  x.fillRect(0, 0, size, size);
  const r = rng(seed);
  x.imageSmoothingEnabled = true;
  for (let o = 0; o < octaves; o++) {
    const n = 4 << o, s = canvas(n), sx = s.getContext('2d');
    const img = sx.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const v = Math.floor(r() * 255);
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    sx.putImageData(img, 0, 0);
    x.globalAlpha = (0.5 / (o + 1)) * contrast;
    // draw 3x3 tiles so the upscaled noise wraps seamlessly
    for (let ty = -1; ty <= 1; ty++) for (let tx = -1; tx <= 1; tx++) x.drawImage(s, tx * size, ty * size, size, size);
  }
  x.globalAlpha = 1;
  return c;
}

// ------------------------------------------------------------ textures

export function woodTexture(c1, c2, seed = 7, size = 512, grey = false) {
  // Tileable procedural grain: warped growth rings (soft earlywood, darker
  // latewood edge) plus fine fibre streaks along the grain.
  const c = canvas(size), x = c.getContext('2d'), r = rng(seed);
  const A = new THREE.Color(grey ? '#e6e6e6' : c1).getHex(), B = new THREE.Color(grey ? '#5a5a5a' : c2).getHex();
  const ar = (A >> 16) & 255, ag = (A >> 8) & 255, ab = A & 255, br = (B >> 16) & 255, bg = (B >> 8) & 255, bb = B & 255;
  const img = x.createImageData(size, size), d = img.data, T = Math.PI * 2 / size;
  const ph = Array.from({ length: 6 }, () => r() * 6.283);
  const rings = 9 + Math.floor(r() * 5), K = 8, cols = size / K;
  const fib = new Float32Array(size * cols);
  for (let i = 0; i < fib.length; i++) fib[i] = r();
  for (let y = 0; y < size; y++) {
    const fy = y * cols;
    for (let xx = 0; xx < size; xx++) {
      const warp = Math.sin(xx * T + ph[0]) * 10 + Math.sin(xx * T * 3 + y * T + ph[1]) * 4 + Math.sin(xx * T * 2 + ph[2]) * 7;
      const yy = y + warp;
      const ring = yy * rings / size + Math.sin(yy * T * 2 + ph[3]) * 0.35 + Math.sin(xx * T + yy * T + ph[4]) * 0.15;
      const f = ring - Math.floor(ring);
      let v = 0.18 + 0.42 * f * f * f * f + (f > 0.93 ? (1 - (f - 0.93) / 0.07) * 0.25 : 0);
      const cx = xx / K, i0 = Math.floor(cx), t = cx - i0;
      const n = fib[fy + (i0 % cols)] * (1 - t) + fib[fy + ((i0 + 1) % cols)] * t;
      v += (n - 0.5) * 0.22;
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      const o = (y * size + xx) * 4;
      d[o] = ar + (br - ar) * v; d[o + 1] = ag + (bg - ag) * v; d[o + 2] = ab + (bb - ab) * v; d[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return tex(c);
}

export function slateTexture(bg, seed = 3, size = 512) {
  const c = canvas(size), x = c.getContext('2d'), r = rng(seed);
  x.fillStyle = css(bg); x.fillRect(0, 0, size, size);
  x.globalCompositeOperation = 'overlay';
  x.globalAlpha = 0.25;
  x.drawImage(noiseCanvas(size, seed + 1, 6), 0, 0);
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'source-over';
  // erased chalk smudges
  for (let i = 0; i < 14; i++) {
    x.strokeStyle = `rgba(235,240,235,${0.015 + r() * 0.03})`;
    x.lineWidth = 20 + r() * 50; x.lineCap = 'round';
    x.beginPath();
    const cx = r() * size, cy = r() * size, rad = 40 + r() * 160, a0 = r() * 6;
    x.arc(cx, cy, rad, a0, a0 + 0.6 + r() * 1.8);
    x.stroke();
  }
  for (let i = 0; i < 5000; i++) {
    x.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.06})` : `rgba(0,0,0,${r() * 0.08})`;
    x.fillRect(r() * size, r() * size, 1 + r(), 1 + r());
  }
  return tex(c);
}

export function paperTexture(bg, seed = 5, size = 512) {
  const c = canvas(size), x = c.getContext('2d'), r = rng(seed);
  x.fillStyle = css(bg); x.fillRect(0, 0, size, size);
  x.globalCompositeOperation = 'multiply';
  x.globalAlpha = 0.08;
  x.drawImage(noiseCanvas(size, seed, 6, 200), 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 1600; i++) {
    x.strokeStyle = `rgba(120,100,70,${0.03 + r() * 0.05})`; x.lineWidth = 0.5;
    const px = r() * size, py = r() * size, a = r() * 6, l = 2 + r() * 7;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  return tex(c);
}

export function boardTexture(bg, seed = 9, size = 512, smudge = 0.03) {
  const c = canvas(size), x = c.getContext('2d'), r = rng(seed);
  x.fillStyle = css(bg); x.fillRect(0, 0, size, size);
  for (let i = 0; i < 18; i++) {
    x.strokeStyle = `rgba(120,130,140,${r() * smudge})`;
    x.lineWidth = 10 + r() * 40; x.lineCap = 'round';
    x.beginPath(); const px = r() * size, py = r() * size;
    x.moveTo(px, py); x.bezierCurveTo(px + r() * 200 - 100, py + r() * 200 - 100, px + r() * 200 - 100, py + r() * 200 - 100, px + r() * 300 - 150, py + r() * 300 - 150);
    x.stroke();
  }
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.12;
  x.drawImage(noiseCanvas(size, seed, 5), 0, 0);
  return tex(c);
}

export function neonTexture(bg, line, seed = 11, size = 512) {
  const c = canvas(size), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, css(bg)); g.addColorStop(0.5, '#140d38'); g.addColorStop(1, css(bg));
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  // fine circuit-like dot grid
  x.fillStyle = css(line, 0.18);
  for (let yy = 8; yy < size; yy += 16) for (let xx = 8; xx < size; xx += 16) x.fillRect(xx, yy, 1.5, 1.5);
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.25;
  x.drawImage(noiseCanvas(size, seed, 5), 0, 0);
  return tex(c);
}

export function sugarTexture(bg, seed = 13, size = 512) {
  const c = canvas(size), x = c.getContext('2d'), r = rng(seed);
  x.fillStyle = css(bg); x.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = r() < 0.7 ? `rgba(255,255,255,${0.2 + r() * 0.5})` : `rgba(255,120,190,${0.1 + r() * 0.2})`;
    const s = 1 + r() * 2; x.fillRect(r() * size, r() * size, s, s);
  }
  return tex(c);
}

export function stripeTexture(c1, c2, size = 256) {
  const c = canvas(size), x = c.getContext('2d');
  x.fillStyle = css(c1); x.fillRect(0, 0, size, size);
  x.fillStyle = css(c2, 0.9);
  const w = size / 8;
  for (let i = -size; i < size * 2; i += w * 2) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i + w, 0); x.lineTo(i + w + size, size); x.lineTo(i + size, size); x.closePath(); x.fill();
  }
  const t = tex(c);
  t.repeat.set(1.5, 1.5);
  return t;
}

export function noiseTexture(seed = 21, size = 256) {
  return tex(noiseCanvas(size, seed, 6, 128, 1.6), false);
}

export function glowTexture(size = 128) {
  const c = canvas(size), x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return tex(c, true, false);
}

export function ringTexture(size = 128) {
  const c = canvas(size), x = c.getContext('2d'), m = size / 2;
  const g = x.createRadialGradient(m, m, 0, m, m, m);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.62, 'rgba(255,255,255,0)');
  g.addColorStop(0.8, 'rgba(255,255,255,1)'); g.addColorStop(0.9, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return tex(c, true, false);
}

export function blobTexture(size = 128) {
  const c = canvas(size), x = c.getContext('2d'), m = size / 2;
  const g = x.createRadialGradient(m, m, 0, m, m, m);
  g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(0.55, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return tex(c, false, false);
}

// ------------------------------------------------------------ geometry

export function roundedRectPath(path, w, h, r, cx = 0, cy = 0) {
  r = Math.min(r, w / 2, h / 2);
  const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0); path.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x1, y1 - r); path.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  path.lineTo(x0 + r, y1); path.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x0, y0 + r); path.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}
export const roundedRect = (w, h, r, cx = 0, cy = 0) => roundedRectPath(new THREE.Shape(), w, h, r, cx, cy);
export const roundedRectHole = (w, h, r, cx = 0, cy = 0) => {
  // holes must wind opposite to the outline
  const p = new THREE.Path(), pts = roundedRectPath(new THREE.Path(), w, h, r, cx, cy).getPoints(6).reverse();
  p.setFromPoints(pts);
  return p;
};

/** Closed polygon with rounded corners (quadratic corner curves). */
export function roundedPoly(pts, r) {
  const s = new THREE.Shape(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const d1x = p0[0] - p1[0], d1y = p0[1] - p1[1], l1 = Math.hypot(d1x, d1y);
    const d2x = p2[0] - p1[0], d2y = p2[1] - p1[1], l2 = Math.hypot(d2x, d2y);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const ax = p1[0] + (d1x / l1) * rr, ay = p1[1] + (d1y / l1) * rr;
    const bx = p1[0] + (d2x / l2) * rr, by = p1[1] + (d2y / l2) * rr;
    if (i === 0) s.moveTo(ax, ay); else s.lineTo(ax, ay);
    s.quadraticCurveTo(p1[0], p1[1], bx, by);
  }
  s.closePath();
  return s;
}

/** Extrude a 2D shape into a slab lying flat (thickness along +y, bottom at y = 0). */
export function flatExtrude(shape, depth, bevel, segs = 3, curveSegments = 8) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: 0,
    bevelSegments: segs, curveSegments,
  });
  g.rotateX(-Math.PI / 2);
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox.min.y, 0);
  g.computeBoundingBox();
  return g;
}

/** Rounded box: footprint w × d (x × z), height h, bottom at y = 0. */
export function roundedBox(w, d, h, r = 0.04, bevel = 0.02, segs = 3) {
  const b = Math.min(bevel, h / 2.5, w / 4, d / 4);
  return flatExtrude(roundedRect(w - 2 * b, d - 2 * b, Math.max(0.001, r - b)), Math.max(0.001, h - 2 * b), b, segs, segs);
}

/** X mark: two crossed bevelled bars as one solid. size = tip to tip. */
export function xGeometry(size = 0.8, width = 0.21, height = 0.16, detail = 1) {
  const bevel = Math.min(0.04, width * 0.22), hl = size / 2 - bevel, hw = width / 2 - bevel;
  const raw = [[hw, hl], [-hw, hl], [-hw, hw], [-hl, hw], [-hl, -hw], [-hw, -hw], [-hw, -hl], [hw, -hl], [hw, -hw], [hl, -hw], [hl, hw], [hw, hw]];
  const c = Math.SQRT1_2;
  const pts = raw.map(([x, y]) => [x * c - y * c, x * c + y * c]);
  const g = flatExtrude(roundedPoly(pts, hw * 0.9), Math.max(0.01, height - 2 * bevel), bevel, detail ? 4 : 2, detail ? 5 : 3);
  return g;
}

/** O mark: torus lying flat, bottom at y = 0. */
export function oGeometry(radius = 0.27, tube = 0.085, flat = 0.92, detail = 1) {
  const g = new THREE.TorusGeometry(radius, tube, detail ? 20 : 12, detail ? 56 : 32);
  g.rotateX(Math.PI / 2);
  g.scale(1, flat, 1);
  g.translate(0, tube * flat, 0);
  g.computeBoundingBox();
  return g;
}

function setColor(g, r, gg = r, b = r) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = gg; a[i * 3 + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** Merge geometries (non-indexed). Keeps position, normal, uv, color. */
export function mergeGeometries(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  for (const g of parts) total += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const [name, size, fill] of [['position', 3, 0], ['normal', 3, 0], ['uv', 2, 0], ['color', 3, 1]]) {
    if (!parts.some((g) => g.attributes[name])) continue;
    const arr = new Float32Array(total * size);
    let o = 0;
    for (const g of parts) {
      const cnt = g.attributes.position.count, a = g.attributes[name];
      if (a) {
        for (let i = 0; i < cnt; i++) for (let k = 0; k < size; k++) arr[o + i * size + k] = a.getComponent(i, k);
      } else arr.fill(fill, o, o + cnt * size);
      o += cnt * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  for (const g of parts) g.dispose();
  for (const g of list) g.dispose();
  out.computeBoundingBox(); out.computeBoundingSphere();
  return out;
}

/** Connect-four disc with an embossed X or O on both faces; axis along z. */
export function discGeometry(mark, R = 0.41, T = 0.17) {
  const e = 0.045, lip = 0.014, inner = R * 0.74;
  const pts = [];
  const push = (x, y) => pts.push(new THREE.Vector2(Math.max(0, x), y));
  push(0, -T / 2 + lip * 0.2);
  push(inner, -T / 2 + lip * 0.2);
  push(inner + 0.02, -T / 2 - lip * 0.4);
  push(R - e, -T / 2 - lip * 0.4);
  for (let i = 1; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2); push(R - e + Math.cos(a) * e, -T / 2 - lip * 0.4 + e + Math.sin(a) * e); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2); push(R - e + Math.cos(a) * e, T / 2 + lip * 0.4 - e + Math.sin(a) * e); }
  push(inner + 0.02, T / 2 + lip * 0.4);
  push(inner, T / 2 - lip * 0.2);
  push(0, T / 2 - lip * 0.2);
  const body = new THREE.LatheGeometry(pts, 48);
  body.rotateX(Math.PI / 2); // axis y -> z, +y face -> +z
  setColor(body, 0.8);
  const parts = [body];
  for (const side of [1, -1]) {
    let gl;
    if (mark === 1) {
      gl = xGeometry(inner * 1.25, 0.11, 0.05);
      gl.rotateX(Math.PI / 2); // thickness along +z
    } else {
      gl = new THREE.TorusGeometry(inner * 0.5, 0.042, 12, 40);
      gl.scale(1, 1, 0.55);
    }
    gl.computeBoundingBox();
    const bb = gl.boundingBox;
    gl.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -bb.min.z + T / 2 - lip * 0.2 - 0.012);
    if (side < 0) gl.rotateY(Math.PI);
    setColor(gl, 1.05);
    parts.push(gl);
  }
  return mergeGeometries(parts);
}

// ------------------------------------------------------------ materials

const C = (h) => new THREE.Color(h);
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

/** Mark material per stroke style. kind: 'flat' | 'stack' | 'disc'. */
export function markMaterial(theme, mark, kind, T) {
  const color = C(mark === 1 ? theme.xColor : theme.oColor);
  const vc = kind === 'disc';
  let m;
  switch (theme.stroke) {
    case 'chalk':
      m = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, bumpMap: T.noise, bumpScale: 1.6, roughnessMap: T.noise, emissive: color, emissiveIntensity: 0.1 });
      break;
    case 'ink':
      m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 1 });
      break;
    case 'neon':
      m = vc
        ? new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.1, clearcoat: 1 })
        : new THREE.MeshStandardMaterial({ color: color.clone().multiplyScalar(0.5), emissive: color, emissiveIntensity: 1.7, roughness: 0.3, metalness: 0.1 });
      break;
    case 'marker':
      m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.36, metalness: 0, clearcoat: 0.4, clearcoatRoughness: 0.25 });
      break;
    case 'carve':
      m = new THREE.MeshPhysicalMaterial({ color: color.clone().multiplyScalar(1.5), map: T.woodGrey, roughness: 0.45, clearcoat: 0.55, clearcoatRoughness: 0.2 });
      break;
    case 'candy':
    default:
      m = new THREE.MeshPhysicalMaterial({
        color, roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.45,
        transmission: kind === 'flat' ? 0.55 : 0, thickness: 0.5, attenuationColor: color, attenuationDistance: 0.45,
        emissive: color, emissiveIntensity: kind === 'flat' ? 0.08 : 0.18, sheen: 0.4, sheenColor: C('#ffffff'), sheenRoughness: 0.4,
      });
  }
  if (vc) m.vertexColors = true;
  m.userData.baseEmissive = m.emissiveIntensity || 0;
  m.userData.color = color;
  return m;
}

export function ghostOf(m) {
  const g = m.clone();
  g.transparent = true; g.opacity = 0.4; g.depthWrite = false;
  if (g.transmission) g.transmission = 0;
  g.userData = { ...m.userData };
  return g;
}

export function glowOf(m) {
  const g = m.clone();
  g.emissive = m.userData.color.clone();
  g.userData = { ...m.userData };
  return g;
}

/** All board materials for a theme. */
export function themeAssets(theme) {
  const T = { noise: noiseTexture(31) };
  T.woodGrey = woodTexture('#ffffff', '#000000', 77, 512, true);
  const M = {};
  const grid = C(theme.grid);
  switch (theme.surface) {
    case 'slate':
      T.tile = slateTexture(theme.bg, 3);
      T.frame = woodTexture(theme.frame, theme.frame2, 17);
      M.tile = new THREE.MeshStandardMaterial({ map: T.tile, roughness: 0.93, metalness: 0 });
      M.inlay = new THREE.MeshStandardMaterial({ color: grid, roughness: 1, emissive: grid, emissiveIntensity: 0.12, bumpMap: T.noise, bumpScale: 2 });
      M.frame = new THREE.MeshPhysicalMaterial({ map: T.frame, color: C('#d8c8b8'), roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3 });
      M.under = new THREE.MeshStandardMaterial({ color: C(theme.frame2), roughness: 0.8 });
      M.plateTint = '#a8c4b8';
      break;
    case 'paper':
      T.tile = paperTexture(theme.bg, 5);
      M.tile = new THREE.MeshStandardMaterial({ map: T.tile, roughness: 0.88, metalness: 0 });
      M.inlay = new THREE.MeshPhysicalMaterial({ color: grid, roughness: 0.25, clearcoat: 0.7 });
      M.frame = new THREE.MeshStandardMaterial({ color: C(theme.frame), roughness: 0.62, bumpMap: T.noise, bumpScale: 1.2 });
      M.under = new THREE.MeshStandardMaterial({ color: C(theme.frame2), roughness: 0.7 });
      M.rack = new THREE.MeshPhysicalMaterial({ color: C(theme.frame), roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.1 });
      M.plateTint = '#cfe0ff';
      break;
    case 'glass':
      T.tile = neonTexture(theme.bg, theme.grid, 11);
      M.tile = new THREE.MeshPhysicalMaterial({ map: T.tile, roughness: 0.22, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 });
      M.inlay = new THREE.MeshStandardMaterial({ color: grid.clone().multiplyScalar(0.6), emissive: grid, emissiveIntensity: 1.6, roughness: 0.4 });
      M.frame = new THREE.MeshPhysicalMaterial({ color: C(mix(theme.frame, '#000000', 0.45)), metalness: 0.75, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, emissive: C(theme.frame), emissiveIntensity: 0.06 });
      M.under = new THREE.MeshStandardMaterial({ color: C(theme.frame2), roughness: 0.5, metalness: 0.5 });
      M.plateTint = '#5a4fc0';
      break;
    case 'whiteboard':
      T.tile = boardTexture(theme.bg, 9);
      M.tile = new THREE.MeshPhysicalMaterial({ map: T.tile, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.12 });
      M.inlay = new THREE.MeshStandardMaterial({ color: grid, roughness: 0.55 });
      M.frame = new THREE.MeshStandardMaterial({ color: C('#c7ced6'), metalness: 1, roughness: 0.3 });
      M.under = new THREE.MeshStandardMaterial({ color: C(theme.frame2), roughness: 0.6, metalness: 0.4 });
      M.rack = new THREE.MeshPhysicalMaterial({ color: C('#f4f6f8'), roughness: 0.25, clearcoat: 0.7 });
      M.plateTint = '#e6f2ff';
      break;
    case 'wood':
      T.tile = woodTexture(theme.bg, theme.bg2, 23);
      T.frame = woodTexture(mix(theme.frame, '#8a5a32', 0.15), theme.frame2, 41);
      M.tile = new THREE.MeshPhysicalMaterial({ map: T.tile, color: C('#e0c9b0'), roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.3 });
      M.inlay = new THREE.MeshStandardMaterial({ color: grid, roughness: 0.85 });
      M.frame = new THREE.MeshPhysicalMaterial({ map: T.frame, color: C('#ffffff'), roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.2 });
      M.under = new THREE.MeshStandardMaterial({ color: C(theme.frame2), roughness: 0.8 });
      M.plateTint = '#f2c98e';
      break;
    case 'candy':
    default:
      T.tile = sugarTexture('#ffe4f1', 13);
      T.frame = stripeTexture(theme.frame, '#ffffff');
      M.tile = new THREE.MeshPhysicalMaterial({ map: T.tile, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.5, sheenColor: C('#ffffff') });
      M.inlay = new THREE.MeshPhysicalMaterial({ color: grid, roughness: 0.2, clearcoat: 1 });
      M.frame = new THREE.MeshPhysicalMaterial({ map: T.frame, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05 });
      M.under = new THREE.MeshStandardMaterial({ color: C(theme.frame2), roughness: 0.5 });
      M.rack = new THREE.MeshPhysicalMaterial({ color: C(mix(theme.frame, '#ffffff', 0.25)), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.4, sheenColor: C('#ffffff') });
      M.plateTint = '#ffb8dc';
  }
  M.tile.vertexColors = true;
  if (!M.rack) M.rack = M.frame;
  M.plate = new THREE.MeshPhysicalMaterial({
    color: C(M.plateTint), transparent: true, opacity: theme.ui === 'light' ? 0.34 : 0.26, roughness: 0.05, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false, side: THREE.DoubleSide,
  });
  M.plateGrid = new THREE.MeshStandardMaterial({
    color: grid, emissive: grid, emissiveIntensity: theme.stroke === 'neon' ? 1.6 : 0.35, roughness: 0.5, transparent: true, opacity: 0.9,
  });
  M.metal = new THREE.MeshStandardMaterial({ color: C(theme.stroke === 'carve' ? '#b8864b' : '#d4d9de'), metalness: 1, roughness: 0.25 });
  const all = () => [...Object.values(M).filter((m) => m && m.isMaterial), ...Object.values(T)];
  return { T, M, dispose() { for (const o of new Set(all())) o.dispose(); } };
}

// ------------------------------------------------------------ environment

/** Generated studio environment (PMREM) tinted for the theme. */
export function buildEnvironment(renderer, theme) {
  const s = new THREE.Scene();
  const neon = theme.stroke === 'neon';
  const sky = new THREE.SphereGeometry(40, 32, 16);
  const top = neon ? C('#2a1d66') : C('#fff3e0'), mid = neon ? C('#120c30') : C('#8a7c6c'), bot = neon ? C('#05030f') : C('#2a221c');
  const pos = sky.attributes.position, cols = new Float32Array(pos.count * 3), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 40;
    if (y > 0) tmp.copy(mid).lerp(top, Math.pow(y, 0.6)); else tmp.copy(mid).lerp(bot, Math.pow(-y, 0.5));
    tmp.multiplyScalar(neon ? 1 : 0.9);
    cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
  }
  sky.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  s.add(new THREE.Mesh(sky, skyMat));
  const panels = neon
    ? [[C(theme.xColor), 6, [-18, 14, 10], [14, 6]], [C(theme.oColor), 6, [18, 12, 6], [14, 6]], [C('#ffffff'), 3, [0, 30, 0], [16, 16]]]
    : [[C('#fff1dc'), 9, [-10, 26, 14], [18, 10]], [C('#dfe9ff'), 3.5, [22, 10, -8], [10, 14]], [C('#ffffff'), 5, [0, 30, -16], [24, 6]], [C('#ffd9a8'), 2.5, [-24, 6, -4], [8, 10]]];
  const geos = [sky], mats = [skyMat];
  for (const [c, k, p, [w, h]] of panels) {
    const g = new THREE.PlaneGeometry(w, h), m = new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(k), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m); mesh.position.set(...p); mesh.lookAt(0, 0, 0);
    s.add(mesh); geos.push(g); mats.push(m);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.035);
  pm.dispose();
  geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose());
  return rt;
}
