// Three.js r188 (WebGL2, ES modules) - shared modelling helpers for the 3D stage.
import * as THREE from '/vendor/three-0.188.0.min.js';

export { THREE };

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const rand = (a, b) => a + Math.random() * (b - a);
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeBack = (t) => {
  const x = clamp(t, 0, 1) - 1;
  return 1 + 2.70158 * x * x * x + 1.70158 * x * x;
};

/** Small deterministic generator so the decor is identical on every load. */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _c2 = new THREE.Color();

export function trs(pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, out = new THREE.Matrix4()) {
  _e.set(rot[0], rot[1], rot[2]);
  _q.setFromEuler(_e);
  _p.set(pos[0], pos[1], pos[2]);
  if (Array.isArray(scale)) _s.set(scale[0], scale[1], scale[2]);
  else _s.setScalar(scale);
  return out.compose(_p, _q, _s);
}

/**
 * Merge primitive parts into one vertex-coloured geometry (one draw call).
 * part: { g, c, c2?, p?, r?, s?, flat? } - c2 blends towards the bottom of the part, a cheap baked shade.
 */
export function merge(parts) {
  const chunks = [];
  let total = 0;
  for (const part of parts) {
    let g = part.g.index ? part.g.toNonIndexed() : part.g.clone();
    if (part.flat) g.computeVertexNormals();
    g.computeBoundingBox();
    const minY = g.boundingBox.min.y;
    const spanY = Math.max(1e-5, g.boundingBox.max.y - minY);
    const count = g.attributes.position.count;
    const col = new Float32Array(count * 3);
    _c.set(part.c ?? 0xffffff);
    if (part.c2 !== undefined) _c2.set(part.c2);
    for (let i = 0; i < count; i++) {
      const t = part.c2 !== undefined ? (g.attributes.position.getY(i) - minY) / spanY : 1;
      col[i * 3] = part.c2 !== undefined ? lerp(_c2.r, _c.r, t) : _c.r;
      col[i * 3 + 1] = part.c2 !== undefined ? lerp(_c2.g, _c.g, t) : _c.g;
      col[i * 3 + 2] = part.c2 !== undefined ? lerp(_c2.b, _c.b, t) : _c.b;
    }
    g.applyMatrix4(part.m || trs(part.p, part.r, part.s ?? 1, _m));
    chunks.push({ pos: g.attributes.position.array, nor: g.attributes.normal.array, col });
    total += count;
  }
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  let o = 0;
  for (const ch of chunks) {
    pos.set(ch.pos, o);
    nor.set(ch.nor, o);
    col.set(ch.col, o);
    o += ch.pos.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt, rb, h, seg = 12, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const ball = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
export const cone = (r, h, seg = 12) => new THREE.ConeGeometry(r, h, seg);
export const torus = (r, t, a = 8, b = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);
export const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/** Box with soft, smooth-shaded edges. */
export function softBox(w, h, d, r = 0.08) {
  const g = new THREE.BoxGeometry(w, h, d, 4, 4, 4);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const half = [w / 2, h / 2, d / 2];
  const v = [0, 0, 0];
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v[0] = pos.getX(i);
    v[1] = pos.getY(i);
    v[2] = pos.getZ(i);
    const inner = v.map((x, k) => clamp(x, -(half[k] - r), half[k] - r));
    n.set(v[0] - inner[0], v[1] - inner[1], v[2] - inner[2]).normalize();
    pos.setXYZ(i, inner[0] + n.x * r, inner[1] + n.y * r, inner[2] + n.z * r);
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}

/** Additive blending that never touches canvas alpha, so glows stay clean over a webcam in AR mode. */
export function additive(params = {}) {
  return {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    ...params
  };
}

// Shared surfaces. Colour comes from vertices, so whole models collapse into a few draw calls.
export const MAT = {
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }),
  lacquer: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.05 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.88 }),
  double: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide }),
  flash: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.7, 2.2) })
};

export function glowMat(hex, power = 2) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(power) });
}

export function mesh(geo, mat, pos, rot, scale) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (scale !== undefined) {
    if (Array.isArray(scale)) m.scale.set(...scale);
    else m.scale.setScalar(scale);
  }
  return m;
}
