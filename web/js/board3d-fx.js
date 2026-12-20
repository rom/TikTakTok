// TikTakTok 3D board: particle effects (sparks, confetti, dust rings) and the
// glowing win beam. Used by board3d.js.
import * as THREE from '../vendor/three/three.module.min.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const UP = new THREE.Vector3(0, 1, 0);

// Soft fresnel glow for the beam: bright in the core, fading at the silhouette.
const beamVert = /* glsl */`
varying vec3 vN; varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const beamFrag = /* glsl */`
uniform vec3 color; uniform float opacity; uniform float power;
varying vec3 vN; varying vec3 vV;
void main() {
  float f = pow(abs(dot(normalize(vN), normalize(vV))), power);
  gl_FragColor = vec4(color * f * opacity, f * opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function beamMaterial(color, opacity, power, additive) {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, opacity: { value: opacity }, power: { value: power } },
    vertexShader: beamVert, fragmentShader: beamFrag, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // premultiplied output
    toneMapped: false,
  });
}

export class Fx {
  constructor(scene, glowTex, ringTex) {
    this.group = new THREE.Group();
    this.group.name = 'fx';
    scene.add(this.group);
    this.light = false;
    this.scale = 1;

    // ---- sparks (points)
    const N = this.N = 1200;
    this.sp = { pos: new Float32Array(N * 3), col: new Float32Array(N * 4), vel: new Float32Array(N * 3), base: new Float32Array(N * 3), life: new Float32Array(N), max: new Float32Array(N), grav: new Float32Array(N), n: 0 };
    const g = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.sp.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(this.sp.col, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.posAttr);
    g.setAttribute('color', this.colAttr);
    g.setDrawRange(0, 0);
    this.pointsMat = new THREE.PointsMaterial({ size: 0.2, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false });
    this.points = new THREE.Points(g, this.pointsMat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    this.group.add(this.points);

    // ---- confetti
    const CN = this.CN = 320;
    this.cf = [];
    const cg = new THREE.PlaneGeometry(0.16, 0.09);
    this.confMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.45, metalness: 0.35 });
    this.conf = new THREE.InstancedMesh(cg, this.confMat, CN);
    this.conf.frustumCulled = false;
    this.conf.count = 0;
    for (let i = 0; i < CN; i++) this.conf.setColorAt(i, new THREE.Color(1, 1, 1));
    this.group.add(this.conf);

    // ---- dust rings
    this.rings = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      m.visible = false; m.renderOrder = 9;
      this.group.add(m);
      this.rings.push({ m, t: 0, dur: 0.5, size: 1, alpha: 1 });
    }

    // ---- win beam
    this.beam = null;
    this.glowTex = glowTex;
    this.floorAt = null; // (x, z) -> y where confetti comes to rest
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3(); this._e = new THREE.Euler();
  }

  /** Light themes (paper, whiteboard, candy) need normal blending to stay visible. */
  setLight(light) {
    this.light = light;
    this.pointsMat.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    this.pointsMat.needsUpdate = true;
    for (const r of this.rings) { r.m.material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending; r.m.material.needsUpdate = true; }
  }

  setScale(s) { this.scale = s; }

  spark(x, y, z, vx, vy, vz, color, life = 0.8, grav = 2.5) {
    const s = this.sp;
    if (s.n >= this.N) return;
    const i = s.n++;
    s.pos[i * 3] = x; s.pos[i * 3 + 1] = y; s.pos[i * 3 + 2] = z;
    s.vel[i * 3] = vx; s.vel[i * 3 + 1] = vy; s.vel[i * 3 + 2] = vz;
    s.base[i * 3] = color.r; s.base[i * 3 + 1] = color.g; s.base[i * 3 + 2] = color.b;
    s.life[i] = life; s.max[i] = life; s.grav[i] = grav;
  }

  /** Radial burst of sparks. */
  burst(p, color, count = 14, speed = 1.6, up = 1.2, life = 0.7, vertical = false) {
    const sc = this.scale;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8) * sc;
      const c = color.clone().lerp(new THREE.Color(1, 1, 1), Math.random() * 0.5);
      if (vertical) this.spark(p.x, p.y, p.z + 0.25, Math.cos(a) * v, Math.sin(a) * v, Math.random() * up * sc, c, life * (0.6 + Math.random() * 0.6), 1.5 * sc);
      else this.spark(p.x, p.y, p.z, Math.cos(a) * v, (0.3 + Math.random()) * up * sc, Math.sin(a) * v, c, life * (0.6 + Math.random() * 0.6), 2.5 * sc);
    }
  }

  /** Expanding glow ring (landing dust). */
  ring(p, color, size = 1, vertical = false, dur = 0.55) {
    const r = this.rings.find((q) => !q.m.visible) || this.rings[0];
    r.m.visible = true; r.t = 0; r.dur = dur; r.size = size;
    r.m.position.copy(p);
    r.m.rotation.set(vertical ? 0 : -Math.PI / 2, 0, 0);
    r.m.material.color.copy(color);
  }

  confetti(p, colors, count = 160, spread = 1, up = 5) {
    const sc = this.scale;
    for (let i = 0; i < count; i++) {
      if (this.cf.length >= this.CN) break;
      const a = Math.random() * Math.PI * 2, v = (0.5 + Math.random() * 1.6) * spread * sc;
      this.cf.push({
        p: new THREE.Vector3(p.x + (Math.random() - 0.5) * 0.4 * sc, p.y, p.z + (Math.random() - 0.5) * 0.4 * sc),
        v: new THREE.Vector3(Math.cos(a) * v, (up * 0.6 + Math.random() * up * 0.6) * sc, Math.sin(a) * v),
        r: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        w: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14),
        c: colors[i % colors.length].clone().offsetHSL((Math.random() - 0.5) * 0.04, 0, (Math.random() - 0.5) * 0.15),
        life: 2.4 + Math.random() * 1.4, t: 0, ph: Math.random() * 6,
      });
    }
  }

  /** Glowing beam from a to b. */
  showBeam(a, b, color, radius = 0.09) {
    this.clearBeam();
    const g = new THREE.Group();
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true);
    const white = new THREE.Color(1, 1, 1);
    const core = new THREE.Mesh(cyl, beamMaterial(this.light ? color.clone().multiplyScalar(0.9) : color.clone().lerp(white, 0.65), this.light ? 0.95 : 1.4, 1.2, !this.light));
    const halo = new THREE.Mesh(cyl, beamMaterial(color, this.light ? 0.35 : 0.8, 2.6, !this.light));
    core.renderOrder = 11; halo.renderOrder = 12;
    g.add(core, halo);
    const spriteMat = new THREE.SpriteMaterial({ map: this.glowTex, color: color.clone().lerp(white, 0.3), transparent: true, depthWrite: false, blending: this.light ? THREE.NormalBlending : THREE.AdditiveBlending, toneMapped: false });
    const s1 = new THREE.Sprite(spriteMat), s2 = new THREE.Sprite(spriteMat), runner = new THREE.Sprite(spriteMat);
    for (const s of [s1, s2, runner]) { s.renderOrder = 13; this.group.add(s); }
    this.group.add(g);
    const dir = b.clone().sub(a), len = dir.length();
    this.beam = { g, core, halo, s1, s2, runner, a: a.clone(), b: b.clone(), dir: dir.normalize(), len, t: 0, r: radius * this.scale, color, geo: cyl, spriteMat };
    g.quaternion.setFromUnitVectors(UP, this.beam.dir);
    this._updateBeam(0);
  }

  clearBeam() {
    const b = this.beam;
    if (!b) return;
    this.group.remove(b.g, b.s1, b.s2, b.runner);
    b.geo.dispose(); b.core.material.dispose(); b.halo.material.dispose(); b.spriteMat.dispose();
    this.beam = null;
  }

  clear() {
    this.clearBeam();
    this.cf.length = 0; this.conf.count = 0;
    this.sp.n = 0;
    for (const r of this.rings) r.m.visible = false;
  }

  _updateBeam(dt) {
    const b = this.beam;
    b.t += dt;
    const k = 1 - Math.pow(1 - clamp(b.t / 0.5), 3);
    const L = Math.max(0.001, b.len * k);
    const mid = this._v.copy(b.dir).multiplyScalar(L / 2).add(b.a);
    b.g.position.copy(mid);
    const pulse = 1 + 0.15 * Math.sin(b.t * 7);
    b.core.scale.set(b.r * 0.55 * pulse, L, b.r * 0.55 * pulse);
    b.halo.scale.set(b.r * 2.4 * pulse, L + b.r * 2, b.r * 2.4 * pulse);
    const ss = b.r * 9 * (0.9 + 0.2 * Math.sin(b.t * 5));
    b.s1.position.copy(b.a); b.s1.scale.setScalar(ss);
    b.s2.position.copy(b.dir).multiplyScalar(L).add(b.a); b.s2.scale.setScalar(ss * k);
    const rp = (b.t * 0.8) % 1;
    b.runner.position.copy(b.dir).multiplyScalar(b.len * rp).add(b.a);
    b.runner.scale.setScalar(k >= 1 ? b.r * 7 * Math.sin(rp * Math.PI) : 0.0001);
  }

  update(dt) {
    // sparks
    const s = this.sp;
    for (let i = 0; i < s.n; i++) {
      s.life[i] -= dt;
      if (s.life[i] <= 0) {
        // swap-remove
        const j = --s.n;
        if (i !== j) {
          for (let k = 0; k < 3; k++) { s.pos[i * 3 + k] = s.pos[j * 3 + k]; s.vel[i * 3 + k] = s.vel[j * 3 + k]; s.base[i * 3 + k] = s.base[j * 3 + k]; }
          s.life[i] = s.life[j]; s.max[i] = s.max[j]; s.grav[i] = s.grav[j];
        }
        i--; continue;
      }
      const drag = Math.exp(-1.8 * dt);
      s.vel[i * 3] *= drag; s.vel[i * 3 + 2] *= drag;
      s.vel[i * 3 + 1] = s.vel[i * 3 + 1] * drag - s.grav[i] * dt;
      s.pos[i * 3] += s.vel[i * 3] * dt; s.pos[i * 3 + 1] += s.vel[i * 3 + 1] * dt; s.pos[i * 3 + 2] += s.vel[i * 3 + 2] * dt;
      const f = s.life[i] / s.max[i], a = f * f * (3 - 2 * f), tw = 0.75 + 0.25 * Math.sin((s.life[i] + i) * 30);
      s.col[i * 4] = s.base[i * 3]; s.col[i * 4 + 1] = s.base[i * 3 + 1]; s.col[i * 4 + 2] = s.base[i * 3 + 2];
      s.col[i * 4 + 3] = a * tw;
    }
    this.points.geometry.setDrawRange(0, s.n);
    if (s.n) { this.posAttr.needsUpdate = true; this.colAttr.needsUpdate = true; }

    // confetti
    const cf = this.cf, m = this._m, q = this._q, sc = this._s;
    let n = 0;
    for (let i = 0; i < cf.length; i++) {
      const c = cf[i];
      c.t += dt;
      if (c.t >= c.life) { cf[i] = cf[cf.length - 1]; cf.pop(); i--; continue; }
      if (!c.landed) {
        const drag = Math.exp(-2.2 * dt);
        c.v.x *= drag; c.v.z *= drag;
        c.v.y = Math.max(c.v.y - 9 * this.scale * dt, -1.4 * this.scale);
        c.p.addScaledVector(c.v, dt);
        c.p.x += Math.sin(c.t * 5 + c.ph) * 0.4 * dt * this.scale;
        c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt;
        const fy = this.floorAt ? this.floorAt(c.p.x, c.p.z) : -1e9;
        if (c.v.y < 0 && c.p.y < fy + 0.012) { c.p.y = fy + 0.012 + Math.random() * 0.006; c.landed = true; c.r.set(-Math.PI / 2, 0, c.r.z); }
      }
      q.setFromEuler(c.r);
      const k = clamp((c.life - c.t) / 0.5) * this.scale;
      sc.set(k, k, k);
      m.compose(c.p, q, sc);
      this.conf.setMatrixAt(n, m);
      this.conf.setColorAt(n, c.c);
      n++;
    }
    this.conf.count = n;
    if (n) { this.conf.instanceMatrix.needsUpdate = true; this.conf.instanceColor.needsUpdate = true; }

    // rings
    for (const r of this.rings) {
      if (!r.m.visible) continue;
      r.t += dt;
      const k = r.t / r.dur;
      if (k >= 1) { r.m.visible = false; continue; }
      const e = 1 - Math.pow(1 - k, 3);
      r.m.scale.setScalar(r.size * (0.35 + 1.1 * e));
      r.m.material.opacity = (1 - k) * 0.9;
    }

    if (this.beam) this._updateBeam(dt);
  }

  dispose() {
    this.clear();
    this.points.geometry.dispose(); this.pointsMat.dispose();
    this.conf.geometry.dispose(); this.confMat.dispose(); this.conf.dispose();
    for (const r of this.rings) { r.m.geometry.dispose(); r.m.material.dispose(); }
    this.group.parent && this.group.parent.remove(this.group);
  }
}
