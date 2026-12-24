// The courtyard on the last night of the year: sky, 2077 skyline, gate, stairs, trees, lanterns.
import {
  THREE, MAT, additive, ball, box, clamp, cone, cyl, damp, glowMat, lathe, merge, mesh, seeded, softBox, torus, trs
} from './kit.js?v=30';
import {
  bannerTexture, brickTextures, doorTexture, drumTexture, glowTexture, roofTexture, signTexture
} from './textures.js?v=30';

export const YARD = { stairFoot: -8.4, stairTop: -11.4, terrace: 1.75, gateZ: -15 };

export function groundHeight(z) {
  if (z >= YARD.stairFoot) return 0;
  if (z <= YARD.stairTop) return YARD.terrace;
  return YARD.terrace * ((YARD.stairFoot - z) / (YARD.stairFoot - YARD.stairTop));
}

// One light mood per act, then victory (5) and defeat (6).
const MOODS = [
  { top: 0x1c2358, mid: 0x7d3d78, low: 0xff9455, haze: 0xb4576a, hemi: 0x9a7fc0, ground: 0x6b3524, moon: 0xffb58a, moonI: 0.71, hemiI: 0.53, stars: 0.35, city: 0.75 },
  { top: 0x0a1036, mid: 0x2e2a72, low: 0xc6567e, haze: 0x54386e, hemi: 0x6d78c8, ground: 0x54281c, moon: 0x9db4ff, moonI: 0.59, hemiI: 0.46, stars: 0.9, city: 1.0 },
  { top: 0x040b26, mid: 0x0d3266, low: 0x23a0bd, haze: 0x1a4a6c, hemi: 0x5a93d6, ground: 0x34303c, moon: 0x7fd4ff, moonI: 0.65, hemiI: 0.47, stars: 0.8, city: 1.15 },
  { top: 0x150309, mid: 0x5a0d1d, low: 0xf0451f, haze: 0x6d1a20, hemi: 0xb0586a, ground: 0x5c1d16, moon: 0xff7a5c, moonI: 0.68, hemiI: 0.42, stars: 0.25, city: 0.8 },
  { top: 0x0c0930, mid: 0x47206f, low: 0xffa53f, haze: 0x7a3f68, hemi: 0x9a7fe0, ground: 0x6b3b22, moon: 0xffd9a0, moonI: 0.74, hemiI: 0.53, stars: 1.0, city: 1.25 },
  { top: 0x0e0d3c, mid: 0x5a2580, low: 0xffb84f, haze: 0x8a4a70, hemi: 0xb59cff, ground: 0x7a4a26, moon: 0xffe2b0, moonI: 0.84, hemiI: 0.62, stars: 1.0, city: 1.4 },
  { top: 0x05070f, mid: 0x141b2c, low: 0x38465f, haze: 0x232c40, hemi: 0x5a6a8c, ground: 0x22222c, moon: 0x8fa3c8, moonI: 0.43, hemiI: 0.35, stars: 0.4, city: 0.45 }
];

function curvedRoof(w, d, h, lift, tile = 1.6) {
  const U = 28;
  const V = 9;
  const pos = [];
  const uv = [];
  const idx = [];
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let j = 0; j <= V; j++) {
      const v = j / V;
      for (let i = 0; i <= U; i++) {
        const u = (i / U) * 2 - 1;
        const a = Math.abs(u);
        pos.push(u * (w / 2) * (0.84 + 0.16 * v), h * Math.pow(1 - v, 1.5) + lift * Math.pow(a, 5) * v, side * (d / 2) * v);
        uv.push((u * w) / 2 / tile, (1 - v) * (Math.hypot(d / 2, h) / tile));
      }
    }
    for (let j = 0; j < V; j++) {
      for (let i = 0; i < U; i++) {
        const a = base + j * (U + 1) + i;
        const b = a + 1;
        const c = a + U + 1;
        const e = c + 1;
        if (side > 0) idx.push(a, c, b, b, c, e);
        else idx.push(a, b, c, b, e, c);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function ridgeParts(w, h, lift, r = 0.13) {
  const pts = [];
  for (let i = 0; i <= 22; i++) {
    const u = (i / 22) * 2 - 1;
    pts.push(new THREE.Vector3(u * w * 0.42, h + 0.05 + lift * 0.8 * Math.pow(Math.abs(u), 4), 0));
  }
  const parts = [{ g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 34, r, 7), c: 0xd9a441, c2: 0x8a5413 }];
  for (const s of [-1, 1]) {
    const curl = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * w * 0.41, h + lift * 0.7, 0),
      new THREE.Vector3(s * w * 0.455, h + lift * 0.9 + 0.25, 0),
      new THREE.Vector3(s * w * 0.45, h + lift + 0.62, 0),
      new THREE.Vector3(s * w * 0.41, h + lift + 0.6, 0)
    ]);
    parts.push({ g: new THREE.TubeGeometry(curl, 12, r * 0.85, 6), c: 0xffd166 });
  }
  return parts;
}

function eaveCurve(w, d, lift) {
  const pts = [];
  for (let i = 0; i <= 30; i++) {
    const u = (i / 30) * 2 - 1;
    pts.push(new THREE.Vector3((u * w) / 2, lift * Math.pow(Math.abs(u), 5), d / 2));
  }
  return new THREE.CatmullRomCurve3(pts);
}

function buildTree(seed, height = 4.6) {
  const r = seeded(seed);
  const parts = [];
  const tips = [];
  const up = new THREE.Vector3(0, 1, 0);
  const grow = (from, dir, len, rad, depth) => {
    const to = from.clone().addScaledVector(dir, len);
    const m = new THREE.Matrix4().compose(
      from.clone().lerp(to, 0.5),
      new THREE.Quaternion().setFromUnitVectors(up, dir),
      new THREE.Vector3(1, 1, 1)
    );
    parts.push({ g: cyl(rad * 0.68, rad, len * 1.05, 6, true), c: 0x6d4330, c2: 0x3d231a, m });
    if (depth <= 2) {
      const n = depth === 0 ? 9 : 5;
      for (let i = 0; i < n; i++) {
        tips.push(from.clone().lerp(to, 0.15 + r() * 0.85).add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.34)));
      }
    }
    if (depth === 0) return;
    const kids = depth > 2 ? 3 : 2 + Math.floor(r() * 2);
    for (let i = 0; i < kids; i++) {
      const a = (i / kids) * Math.PI * 2 + r() * 1.6;
      const spread = 0.5 + r() * 0.45;
      const nd = dir.clone().multiplyScalar(0.85)
        .add(new THREE.Vector3(Math.cos(a) * spread, 0.18 + r() * 0.3, Math.sin(a) * spread * 0.75)).normalize();
      grow(to.clone(), nd, len * (0.66 + r() * 0.16), rad * 0.62, depth - 1);
    }
  };
  grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3((r() - 0.5) * 0.3, 1, 0).normalize(), height * 0.3, 0.2, 4);
  return { wood: merge(parts), tips };
}

function flowerGeometry() {
  const petal = new THREE.CircleGeometry(0.062, 6);
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push({ g: petal, c: 0xffffff, p: [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0.012], r: [0.35 * Math.sin(a), -0.35 * Math.cos(a), 0] });
  }
  parts.push({ g: new THREE.CircleGeometry(0.03, 6), c: 0xffe08a, p: [0, 0, 0.03] });
  return merge(parts);
}

function kumquatPot() {
  const r = seeded(12);
  const parts = [
    { g: lathe([[0.02, 0], [0.34, 0], [0.5, 0.3], [0.5, 0.55], [0.4, 0.72], [0.47, 0.8], [0.4, 0.8]], 18), c: 0xf3f6ff, c2: 0x9db7e8 },
    { g: torus(0.505, 0.03, 6, 22), c: 0x2f5fc4, p: [0, 0.42, 0], r: [Math.PI / 2, 0, 0] },
    { g: cyl(0.05, 0.08, 0.7, 6), c: 0x5b3a26, p: [0, 1.1, 0] }
  ];
  for (const [x, y, z, s] of [[0, 1.7, 0, 0.62], [0.24, 1.35, 0.12, 0.46], [-0.26, 1.38, 0.08, 0.46], [0, 2.18, 0, 0.4], [0.05, 1.5, 0.3, 0.42]]) {
    parts.push({ g: new THREE.IcosahedronGeometry(s, 1), c: 0x3f8f43, c2: 0x174a22, p: [x, y, z], flat: true });
  }
  for (let i = 0; i < 34; i++) {
    const a = r() * Math.PI * 2;
    const h = 1.1 + r() * 1.3;
    const rad = 0.62 * Math.sqrt(Math.max(0.1, 1 - Math.pow((h - 1.65) / 0.95, 2)));
    parts.push({ g: ball(0.075, 7, 5), c: r() > 0.3 ? 0xff9d1f : 0xffc23a, p: [Math.cos(a) * rad, h, Math.sin(a) * rad] });
  }
  return merge(parts);
}

function lanternGeometry() {
  return {
    shell: merge([{ g: ball(0.34, 14, 10), c: 0xffffff, s: [1, 0.86, 1] }]),
    trim: merge([
      { g: cyl(0.15, 0.18, 0.08, 10), c: 0xffcf5a, p: [0, 0.3, 0] },
      { g: cyl(0.18, 0.15, 0.08, 10), c: 0xffcf5a, p: [0, -0.3, 0] },
      { g: cyl(0.012, 0.012, 0.36, 4), c: 0xffcf5a, p: [0, -0.5, 0] },
      { g: cone(0.05, 0.24, 7), c: 0xe0282e, p: [0, -0.72, 0] }
    ])
  };
}

const CITY_VERT = /* glsl */ `
  attribute float aSeed;
  varying vec3 vLocal; varying vec3 vN; varying float vSeed; varying float vWorldY; varying float vDepth;
  void main() {
    vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    vLocal = position * sc; vN = normal; vSeed = aSeed;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldY = wp.y;
    vec4 mv = viewMatrix * wp; vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const CITY_FRAG = /* glsl */ `
  uniform float uTime, uCity, uPower; uniform vec3 uHaze;
  varying vec3 vLocal; varying vec3 vN; varying float vSeed; varying float vWorldY; varying float vDepth;
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  void main() {
    vec3 base = mix(vec3(0.012, 0.016, 0.045), vec3(0.03, 0.028, 0.075), fract(vSeed * 7.3));
    vec2 g = (abs(vN.x) > 0.5 ? vLocal.zy : vLocal.xy) * vec2(4.2, 3.0);
    vec2 id = floor(g); vec2 f = fract(g);
    float rnd = h21(id + vSeed * 91.0);
    float win = step(0.5, rnd) * step(0.16, f.x) * step(f.x, 0.84) * step(0.24, f.y) * step(f.y, 0.78);
    win *= 1.0 - step(0.965, rnd) * step(0.5, fract(uTime * 0.35 + rnd * 9.0));
    win *= 1.0 - step(0.5, abs(vN.y));
    vec3 warm = mix(vec3(1.0, 0.62, 0.26), vec3(0.32, 0.85, 1.0), step(0.6, fract(vSeed * 3.7 + rnd * 0.4)));
    vec3 col = base + warm * win * (0.16 + 0.62 * rnd * rnd) * uCity * uPower;
    float haze = clamp(1.0 - vWorldY / 11.0, 0.0, 1.0) * 0.6 + smoothstep(42.0, 95.0, vDepth) * 0.5;
    gl_FragColor = vec4(mix(col, uHaze, clamp(haze, 0.0, 0.93)), 1.0);
  }`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop, uMid, uLow; uniform float uTime, uStars, uFlash; uniform vec3 uFlashCol;
  varying vec3 vDir;
  float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
  void main() {
    vec3 d = normalize(vDir); float h = d.y;
    vec3 c = mix(uLow, uMid, smoothstep(-0.05, 0.085, h));
    c = mix(c, uTop, smoothstep(0.06, 0.4, h));
    float cl = n3(vec3(d.x * 6.0 + uTime * 0.012, h * 26.0, d.z * 5.0)) * 0.55 + n3(vec3(d.x * 15.0 - uTime * 0.02, h * 60.0, 2.0)) * 0.3 + n3(vec3(d.x * 34.0, h * 120.0, 5.0)) * 0.15;
    c += (uLow * 0.55 + uMid * 0.5) * smoothstep(0.5, 0.95, cl) * smoothstep(0.42, 0.04, h) * 0.4;
    vec3 sp = d * 150.0; vec3 id = floor(sp); float s = h31(id);
    float star = step(0.9965, s) * smoothstep(0.55, 0.0, length(fract(sp) - 0.5));
    c += vec3(1.0, 0.95, 0.85) * star * uStars * smoothstep(0.08, 0.35, h) * (0.65 + 0.6 * sin(uTime * 2.4 + s * 900.0)) * 1.8;
    c += uFlashCol * uFlash * smoothstep(-0.15, 0.55, h);
    gl_FragColor = vec4(c, 1.0);
  }`;

export class Environment {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.glowTex = glowTexture();
    this.mood = structuredClone(MOODS[0]);
    this.cur = {};
    for (const k of ['top', 'mid', 'low', 'haze', 'hemi', 'ground', 'moon']) this.cur[k] = new THREE.Color(MOODS[0][k]);
    this.cur.nums = { moonI: MOODS[0].moonI, hemiI: MOODS[0].hemiI, stars: MOODS[0].stars, city: MOODS[0].city };
    this.target = MOODS[0];
    this.power = 1;
    this.powerTarget = 1;
    this.doorTarget = 0;
    this.door = 0;
    this.flash = 0;
    this.yardLevel = 0;

    this.hemi = new THREE.HemisphereLight(0x8a7fc0, 0x6b3524, 1);
    this.moon = new THREE.DirectionalLight(0xffb58a, 1);
    this.moon.position.set(-6, 11, 9);
    this.gateLight = new THREE.PointLight(0xffa860, 20, 18, 1.6);
    this.gateLight.position.set(0, 5.4, -10.6);
    // Cool back light: separates villagers and monsters from the warm yard.
    this.rim = new THREE.DirectionalLight(0x7fb4ff, 0.9);
    this.rim.position.set(2.5, 8, -12);
    scene.add(this.hemi, this.moon, this.gateLight, this.rim);

    this.buildSky();
    this.buildCity();
    this.buildYard();
    this.buildGate();
    this.buildTrees();
    this.buildLanterns();
    this.buildPetals();
    this.setYardLevel(0);
  }

  buildSky() {
    this.skyU = {
      uTop: { value: this.cur.top }, uMid: { value: this.cur.mid }, uLow: { value: this.cur.low },
      uTime: { value: 0 }, uStars: { value: 0.4 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(1, 0.85, 0.6) }
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.skyU,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    this.root.add(sky);
  }

  buildCity() {
    const r = seeded(2077);
    const N = 118;
    const geo = box(1, 1, 1);
    const seeds = new Float32Array(N);
    this.cityU = { uTime: { value: 0 }, uCity: { value: 1 }, uPower: { value: 1 }, uHaze: { value: this.cur.haze } };
    const city = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: this.cityU, vertexShader: CITY_VERT, fragmentShader: CITY_FRAG }), N);
    for (let i = 0; i < N; i++) {
      const layer = i % 3;
      const z = -34 - layer * 14 - r() * 9;
      const span = 15 + layer * 7;
      const x = (r() * 2 - 1) * span;
      const h = 4.6 + r() * 5.2 + layer * 1.5 + (r() > 0.9 ? 4.5 : 0);
      const w = 1.5 + r() * 1.9;
      seeds[i] = r();
      city.setMatrixAt(i, trs([x, h / 2 - 2, z], [0, r() * 0.5 - 0.25, 0], [w, h, w * (0.7 + r() * 0.5)]));
    }
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    city.frustumCulled = false;
    this.root.add(city);

    // Landmark tower with a needle and sweeping light beams.
    const tower = [];
    for (const [w, h, x] of [[2.6, 9, 0], [2.0, 11.5, 0.3], [1.4, 13.6, -0.1], [0.8, 15, 0.1]]) tower.push({ g: box(w, h, w), c: 0x1a2350, c2: 0x39285a, p: [x, h / 2 - 2, 0] });
    tower.push({ g: cone(0.22, 5, 6), c: 0x8fb4ff, p: [0.1, 15.4, 0] });
    const t = mesh(merge(tower), new THREE.MeshBasicMaterial({ vertexColors: true }), [8.6, 0, -46]);
    this.root.add(t);
    this.towerTip = mesh(ball(0.3, 8, 6), glowMat(0xff3355, 5), [8.7, 18.1, -46]);
    this.root.add(this.towerTip);
    this.beams = [];
    const beamGeo = new THREE.PlaneGeometry(1, 1);
    beamGeo.translate(0, 0.5, 0);
    const beamMat = (c) => new THREE.ShaderMaterial(additive({
      uniforms: { uC: { value: new THREE.Color(c) }, uA: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.x *= mix(0.25, 1.0, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'uniform vec3 uC; uniform float uA; varying vec2 vUv; void main(){ float a = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x); gl_FragColor = vec4(uC, a * (1.0 - vUv.y) * uA); }',
      side: THREE.DoubleSide
    }));
    for (const [x, z, c] of [[-9, -40, 0x59d8ff], [-3.5, -42, 0xff5cb0], [4.5, -41, 0xffd166], [10, -40, 0x9d7bff]]) {
      const b = mesh(beamGeo, beamMat(c), [x, 0, z], [0, 0, 0], [3.4, 40, 1]);
      this.beams.push(b);
      this.root.add(b);
    }

    // Neon signs between the towers.
    this.neon = [];
    const signs = [
      ['PHÁT TÀI', -7.0, 8.4, -31, 4.4, '#ff4fa3', '#ff1f7a'],
      ['2077', 6.2, 9.4, -31, 3.8, '#5fe8ff', '#19b8ff'],
      ['AN KHANG', 7.2, 6.7, -30.5, 4.2, '#ffd35c', '#ff9a1f'],
      ['BÁNH CHƯNG 24H', -7.4, 6.2, -30.5, 4.8, '#8dffb0', '#1fe07a']
    ];
    for (const [txt, x, y, z, w, color, glow] of signs) {
      const tex = signTexture(txt, { w: 768, h: 192, bg: null, border: color, color, glow, size: 112 });
      const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: new THREE.Color(1.5, 1.5, 1.5) });
      const s = mesh(new THREE.PlaneGeometry(w, w / 4), m, [x, y, z]);
      this.neon.push(s);
      this.root.add(s);
    }

    // Flying traffic: streaks crossing the sky lanes.
    const M = 34;
    const carGeo = new THREE.PlaneGeometry(0.9, 0.07);
    const lane = new Float32Array(M * 4);
    const colr = new Float32Array(M * 3);
    for (let i = 0; i < M; i++) {
      const dir = i % 2 ? 1 : -1;
      lane.set([r() * 60, 8.6 + (i % 4) * 1.7 + r() * 0.6, dir * (2.6 + r() * 3.4), -30 - (i % 4) * 5], i * 4);
      const c = new THREE.Color(dir > 0 ? 0xff5a3c : 0xbfe6ff);
      colr.set([c.r * 2, c.g * 2, c.b * 2], i * 3);
    }
    carGeo.setAttribute('aLane', new THREE.InstancedBufferAttribute(lane, 4));
    carGeo.setAttribute('aCol', new THREE.InstancedBufferAttribute(colr, 3));
    const cars = new THREE.InstancedMesh(carGeo, new THREE.ShaderMaterial(additive({
      uniforms: { uTime: this.cityU.uTime },
      vertexShader: 'attribute vec4 aLane; attribute vec3 aCol; uniform float uTime; varying vec3 vC; varying vec2 vUv; void main(){ vC = aCol; vUv = uv; float x = mod(aLane.x + aLane.z * uTime, 60.0) - 30.0; gl_Position = projectionMatrix * viewMatrix * vec4(position + vec3(x, aLane.y + sin(uTime + aLane.x) * 0.1, aLane.w), 1.0); }',
      fragmentShader: 'varying vec3 vC; varying vec2 vUv; void main(){ gl_FragColor = vec4(vC, smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.6, vUv.x)); }'
    })), M);
    cars.frustumCulled = false;
    this.root.add(cars);
  }

  buildYard() {
    const brick = brickTextures();
    brick.map.repeat.set(5, 7.2);
    brick.bump.repeat.set(5, 7.2);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(17, 24.6),
      new THREE.MeshStandardMaterial({ map: brick.map, bumpMap: brick.bump, bumpScale: 1.6, roughness: 0.78, metalness: 0.02, color: 0xb79f88 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = 0.7;
    this.floor = floor;
    this.root.add(floor);

    // Bronze drum emblem inlaid around the hearth; doubles as the shield / danger ring.
    this.drumU = { uMap: { value: drumTexture() }, uCol: { value: new THREE.Color(1, 0.62, 0.2) }, uTime: { value: 0 }, uPulse: { value: 0.35 } };
    const drum = new THREE.Mesh(new THREE.CircleGeometry(3.15, 56), new THREE.ShaderMaterial(additive({
      uniforms: this.drumU,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uCol; uniform float uTime, uPulse; varying vec2 vUv;
        void main(){ vec2 p = vUv - 0.5; float r = length(p) * 2.0; float a = uTime * 0.06; p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
        float m = texture2D(uMap, p + 0.5).r; float w = 0.55 + 0.45 * sin(r * 13.0 - uTime * 2.2);
        gl_FragColor = vec4(uCol * (0.5 + w * 0.8), m * uPulse * smoothstep(1.0, 0.9, r)); }`
    })));
    drum.rotation.x = -Math.PI / 2;
    drum.position.y = 0.025;
    this.root.add(drum);

    const steps = [];
    const n = 5;
    const depth = (YARD.stairFoot - YARD.stairTop) / n;
    const rise = YARD.terrace / n;
    for (let i = 0; i < n; i++) {
      const top = rise * (i + 1);
      steps.push({ g: box(7.4, top, depth), c: 0xa7988c, c2: 0x5b4e49, p: [0, top / 2, YARD.stairFoot - depth * (i + 0.5)] });
      steps.push({ g: box(7.5, 0.06, 0.1), c: 0xd8c7b2, p: [0, top - 0.02, YARD.stairFoot - depth * i] });
    }
    // Terrace, retaining walls and side walls.
    steps.push({ g: box(18, YARD.terrace, 9), c: 0x8d6a5a, c2: 0x3e2822, p: [0, YARD.terrace / 2, YARD.stairTop - 4.5] });
    for (const s of [-1, 1]) {
      steps.push({ g: box(5.4, YARD.terrace + 0.12, 0.5), c: 0xc98a4e, c2: 0x6b3526, p: [s * 6.45, YARD.terrace / 2, YARD.stairTop + 0.2] });
      steps.push({ g: box(5.6, 0.16, 0.66), c: 0x7d2b20, p: [s * 6.45, YARD.terrace + 0.1, YARD.stairTop + 0.2] });
      steps.push({ g: box(0.45, 2.2, 17), c: 0xd39a55, c2: 0x6b3a22, p: [s * 7.0, 1.1, -2.6] });
      steps.push({ g: box(0.8, 0.2, 17.2), c: 0x7d2b20, p: [s * 7.0, 2.28, -2.6] });
    }
    this.root.add(mesh(merge(steps), MAT.matte));

    // Stone dragons sliding down both sides of the stairs.
    const dragon = [];
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const k = i / 14;
        const z = YARD.stairTop - 0.5 + k * (YARD.stairFoot - YARD.stairTop + 1.3);
        pts.push(new THREE.Vector3(s * 3.95, groundHeight(z) + 0.42 + Math.sin(k * Math.PI * 4.5) * 0.17 + (k > 0.9 ? 0.24 : 0), z));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      dragon.push({ g: new THREE.TubeGeometry(curve, 44, 0.24, 9), c: 0xc9b89f, c2: 0x7b6b5e });
      for (let i = 1; i < 13; i++) {
        const p = curve.getPoint(i / 13);
        dragon.push({ g: cone(0.1, 0.28, 5), c: 0xe0b45a, p: [p.x, p.y + 0.3, p.z], r: [0.5, 0, 0] });
      }
      const h = curve.getPoint(1);
      dragon.push({ g: softBox(0.62, 0.52, 0.74, 0.18), c: 0xd8c8ae, c2: 0x8a7a6a, p: [h.x, h.y + 0.08, h.z + 0.16] });
      dragon.push({ g: softBox(0.44, 0.2, 0.44, 0.09), c: 0xd8c8ae, p: [h.x, h.y - 0.02, h.z + 0.6] });
      for (const e of [-1, 1]) {
        dragon.push({ g: ball(0.09, 8, 6), c: 0xffd166, p: [h.x + e * 0.2, h.y + 0.27, h.z + 0.44] });
        dragon.push({ g: cone(0.07, 0.6, 5), c: 0xe0b45a, p: [h.x + e * 0.19, h.y + 0.5, h.z - 0.08], r: [-0.8, 0, e * -0.3] });
      }
    }
    this.root.add(mesh(merge(dragon), MAT.matte));

    // Props: kumquat trees, water jars, firewood, a stack of wrapped cakes.
    const pot = kumquatPot();
    for (const [x, z, s] of [[-4.7, -8.9, 1.15], [4.7, -8.9, 1.15], [-3.4, -12.3, 1.05], [3.4, -12.3, 1.05]]) {
      this.root.add(mesh(pot, MAT.matte, [x, groundHeight(z), z], [0, x, 0], s));
    }
    const props = [];
    const jar = lathe([[0.02, 0], [0.3, 0], [0.52, 0.34], [0.5, 0.72], [0.34, 0.96], [0.4, 1.04], [0.32, 1.04]], 18);
    props.push({ g: jar, c: 0x8a4a2c, c2: 0x3f1f14, p: [-4.0, 0, 3.0] }, { g: jar, c: 0x7a4430, c2: 0x35190f, p: [-3.25, 0, 3.55], s: 0.72 });
    const r = seeded(4);
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4 - row; i++) {
        const p = [3.35 + i * 0.36 + row * 0.18, 0.18 + row * 0.31, 3.1 + r() * 0.12];
        props.push({ g: cyl(0.17, 0.17, 1.2, 8), c: 0x7a4a2c, c2: 0x4a2a18, p, r: [Math.PI / 2, 0, 0] });
        props.push({ g: cyl(0.14, 0.14, 0.02, 8), c: 0xd9a066, p: [p[0], p[1], p[2] + 0.61], r: [Math.PI / 2, 0, 0] });
      }
    }
    this.root.add(mesh(merge(props), MAT.matte));

    // Great drum on the terrace.
    const gd = [
      { g: cyl(0.82, 0.82, 1.15, 24), c: 0xc4242c, c2: 0x7a0f18, r: [Math.PI / 2, 0, 0] },
      { g: cyl(0.8, 0.8, 1.19, 24), c: 0xf2dcae, r: [Math.PI / 2, 0, 0] },
      { g: torus(0.82, 0.05, 6, 28), c: 0xffcf5a, p: [0, 0, 0.56] },
      { g: box(0.16, 1.5, 0.16), c: 0x6b1a14, p: [-0.95, -0.7, 0] },
      { g: box(0.16, 1.5, 0.16), c: 0x6b1a14, p: [0.95, -0.7, 0] },
      { g: box(2.1, 0.14, 0.2), c: 0x6b1a14, p: [0, -1.2, 0] }
    ];
    this.greatDrum = mesh(merge(gd), MAT.lacquer, [5.35, YARD.terrace + 1.45, -12.7], [0, -0.35, 0]);
    this.root.add(this.greatDrum);
  }

  buildGate() {
    const g = new THREE.Group();
    g.position.set(0, YARD.terrace, YARD.gateZ);
    this.root.add(g);
    this.gate = g;

    const H = 4.15;
    const parts = [];
    for (const x of [-5.3, -2.35, 2.35, 5.3]) {
      const big = Math.abs(x) < 3;
      const r = big ? 0.3 : 0.24;
      const h = big ? H : H - 0.75;
      parts.push({ g: cyl(r, r, h, 14), c: 0xc9252b, c2: 0x7a1016, p: [x, h / 2, 0.55] });
      parts.push({ g: cyl(r * 1.4, r * 1.55, 0.3, 14), c: 0xb7a894, p: [x, 0.15, 0.55] });
      for (const y of [0.42, h - 0.35, h - 0.75]) parts.push({ g: cyl(r * 1.1, r * 1.1, 0.09, 14), c: 0xffc94d, p: [x, y, 0.55] });
    }
    // Ochre wings with round longevity windows.
    for (const s of [-1, 1]) {
      parts.push({ g: box(2.7, 3.2, 0.3), c: 0xe3a24c, c2: 0x9c5526, p: [s * 3.83, 1.6, 0.3] });
      parts.push({ g: box(3.4, 3.0, 0.3), c: 0xd9964a, c2: 0x8a4a24, p: [s * 7.2, 1.5, 0.2] });
      parts.push({ g: box(3.5, 0.2, 0.7), c: 0x7d2b20, p: [s * 7.2, 3.08, 0.25] });
      parts.push({ g: torus(0.66, 0.09, 8, 28), c: 0x7a1a14, p: [s * 3.83, 1.95, 0.48] });
      parts.push({ g: box(1.15, 0.07, 0.07), c: 0x7a1a14, p: [s * 3.83, 1.95, 0.48] }, { g: box(0.07, 1.15, 0.07), c: 0x7a1a14, p: [s * 3.83, 1.95, 0.48] });
    }
    parts.push({ g: box(5.1, 0.42, 0.5), c: 0x8d1a1c, p: [0, H - 0.18, 0.55] });
    parts.push({ g: box(12.1, 0.26, 0.42), c: 0x7a1517, p: [0, H - 0.72, 0.5] });
    for (let i = -11; i <= 11; i++) parts.push({ g: box(0.13, 0.15, 0.5), c: 0xffc94d, p: [i * 0.52, H - 0.48, 0.72] });
    g.add(mesh(merge(parts), MAT.lacquer));

    const win = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.15, 0.42) });
    this.windowMat = win;
    for (const s of [-1, 1]) g.add(mesh(new THREE.CircleGeometry(0.62, 26), win, [s * 3.83, 1.95, 0.46]));

    // Roofs.
    const roofTex = roofTexture();
    roofTex.wrapS = THREE.RepeatWrapping;
    roofTex.wrapT = THREE.RepeatWrapping;
    const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.62, metalness: 0.08, side: THREE.DoubleSide });
    const roofs = [
      { w: 8.0, d: 4.0, h: 1.5, lift: 0.85, y: H + 0.02, x: 0 },
      { w: 5.0, d: 3.2, h: 1.05, lift: 0.62, y: H - 0.62, x: -4.95 },
      { w: 5.0, d: 3.2, h: 1.05, lift: 0.62, y: H - 0.62, x: 4.95 }
    ];
    const gold = [];
    for (const rf of roofs) {
      g.add(mesh(curvedRoof(rf.w, rf.d, rf.h, rf.lift), roofMat, [rf.x, rf.y, 0.35]));
      const T = new THREE.Matrix4().makeTranslation(rf.x, rf.y, 0.35);
      for (const p of ridgeParts(rf.w, rf.h, rf.lift * 0.5)) gold.push({ ...p, m: T });
      const eave = eaveCurve(rf.w, rf.d, rf.lift);
      gold.push({ g: new THREE.TubeGeometry(eave, 40, 0.065, 6), c: 0xffc94d, m: T });
      const dots = Math.round(rf.w * 2.4);
      for (let i = 0; i <= dots; i++) {
        const p = eave.getPoint(i / dots);
        gold.push({ g: cyl(0.095, 0.095, 0.06, 9), c: 0xffd978, m: trs([p.x + rf.x, p.y + rf.y - 0.1, p.z + 0.35], [Math.PI / 2, 0, 0]) });
      }
    }
    // Rooster of 2077 (Dinh Dau) crowning the ridge.
    const ry = H + 1.72;
    gold.push(
      { g: ball(0.34, 12, 9), c: 0xffcf4d, p: [0, ry + 0.2, 0.35], s: [1.15, 0.9, 0.7] },
      { g: ball(0.2, 10, 8), c: 0xffd978, p: [0.34, ry + 0.58, 0.35] },
      { g: cone(0.07, 0.2, 5), c: 0xff8a2a, p: [0.6, ry + 0.56, 0.35], r: [0, 0, -Math.PI / 2] }
    );
    for (let i = 0; i < 3; i++) gold.push({ g: cone(0.06, 0.2, 5), c: 0xff3b30, p: [0.25 + i * 0.09, ry + 0.82 - Math.abs(i - 1) * 0.03, 0.35] });
    for (let i = 0; i < 5; i++) gold.push({ g: cone(0.08, 0.72, 5), c: i % 2 ? 0xff7a2a : 0xffc94d, p: [-0.42 - i * 0.03, ry + 0.38 + i * 0.09, 0.35 + (i - 2) * 0.05], r: [0, 0, 1.15 - i * 0.24] });
    g.add(mesh(merge(gold), MAT.metal));

    // Portal light behind the doors.
    this.portalU = { uTime: { value: 0 }, uOpen: { value: 0 }, uPow: { value: 1 }, uA: { value: new THREE.Color(1.0, 0.42, 0.1) }, uB: { value: new THREE.Color(0.1, 0.5, 0.85) } };
    this.portal = mesh(new THREE.PlaneGeometry(4.3, 3.7), new THREE.ShaderMaterial({
      uniforms: this.portalU,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime, uOpen, uPow; uniform vec3 uA, uB; varying vec2 vUv;
        float h(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() { vec2 p = (vUv - vec2(0.5, 0.46)) * vec2(1.16, 1.0); float r = length(p); float a = atan(p.y, p.x);
          float s = n(vec2(a * 1.6 + r * 9.0 - uTime * 0.9, r * 7.0 - uTime * 1.3)) * 0.6 + n(vec2(a * 3.2 - uTime * 0.5, r * 15.0 - uTime * 2.2)) * 0.4;
          float ring = 0.5 + 0.5 * sin(r * 34.0 - uTime * 5.0 + s * 5.0);
          vec3 c = mix(uB * 0.35, uA, smoothstep(0.18, 0.75, s + 0.25 - r * 0.7)); c += uA * ring * 0.28 * smoothstep(0.62, 0.1, r); c += vec3(1.0, 0.85, 0.55) * smoothstep(0.2, 0.0, r) * 0.8;
          gl_FragColor = vec4(c * (0.35 + 0.85 * uOpen) * uPow, 1.0); }`
    }), [0, 1.85, -0.35]);
    g.add(this.portal);
    const doorTex = doorTexture();
    const doorMat = new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.42, metalness: 0.12 });
    this.doors = [];
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(s * 2.08, 0, 0.5);
      const leaf = mesh(box(2.06, 3.65, 0.13), doorMat, [-s * 1.03, 1.83, 0]);
      hinge.add(leaf);
      hinge.add(mesh(torus(0.17, 0.035, 6, 16), MAT.metal, [-s * 1.82, 1.8, 0.12]));
      g.add(hinge);
      this.doors.push({ hinge, s });
    }

    // Sign and couplets.
    this.signMat = new THREE.MeshBasicMaterial({ map: signTexture('TẾT 2077', { w: 1024, h: 256, size: 168 }), color: new THREE.Color(1.35, 1.35, 1.35) });
    g.add(mesh(new THREE.PlaneGeometry(3.5, 0.88), this.signMat, [0, H + 0.86, 2.02], [-0.2, 0, 0]));
    const left = bannerTexture(['TÂN', 'NIÊN', 'HẠNH', 'PHÚC', 'BÌNH', 'AN', 'TIẾN']);
    const right = bannerTexture(['XUÂN', 'NHẬT', 'VINH', 'HOA', 'PHÚ', 'QUÝ', 'LAI']);
    for (const [t, x] of [[left, -2.35], [right, 2.35]]) {
      g.add(mesh(new THREE.PlaneGeometry(0.52, 2.6), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0x551008, emissiveIntensity: 0.6 }), [x, 1.9, 0.87]));
    }

    // Hanging firecracker garlands: they burst when viewers send Roses.
    this.garlands = [];
    const crackers = [];
    for (let i = 0; i < 15; i++) {
      for (const s of [-1, 1]) crackers.push({ g: cyl(0.05, 0.05, 0.26, 6), c: i % 5 === 0 ? 0xffcf4d : 0xe0242b, p: [s * 0.075, -i * 0.165, 0], r: [0, 0, s * 0.85] });
    }
    crackers.push({ g: softBox(0.34, 0.34, 0.34, 0.08), c: 0xffcf4d, p: [0, 0.18, 0] });
    const cg = merge(crackers);
    for (const x of [-1.72, 1.72]) {
      const m = mesh(cg, MAT.lacquer, [x, 3.5, 1.15]);
      this.garlands.push(m);
      g.add(m);
    }
  }

  buildTrees() {
    this.blossoms = [];
    const flower = flowerGeometry();
    const make = (seed, pos, height, cols, turn) => {
      const { wood, tips } = buildTree(seed, height);
      const grp = new THREE.Group();
      grp.position.set(...pos);
      grp.rotation.y = turn;
      grp.add(mesh(wood, MAT.matte));
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, emissive: cols[2], emissiveIntensity: 0.12 });
      const inst = new THREE.InstancedMesh(flower, mat, tips.length);
      const r = seeded(seed + 1);
      const c = new THREE.Color();
      tips.forEach((p, i) => {
        inst.setMatrixAt(i, trs([p.x, p.y, p.z], [r() * 1.2 - 0.6, r() * 1.6 - 0.8, r() * 6], 1.15 + r() * 0.95));
        inst.setColorAt(i, c.set(r() > 0.35 ? cols[0] : cols[1]));
      });
      inst.userData.full = tips.length;
      grp.add(inst);
      this.blossoms.push(inst);
      this.root.add(grp);
      return grp;
    };
    this.treePos = [new THREE.Vector3(-5.0, 0, -5.4), new THREE.Vector3(5.0, 0, -5.4)];
    this.trees = [
      make(11, [-5.0, 0, -5.4], 5.6, [0xff7fae, 0xffc1d8, 0xd43a78], 0.5),
      make(23, [5.0, 0, -5.4], 5.6, [0xffd23c, 0xfff0a0, 0xd99a10], -0.6)
    ];
  }

  buildLanterns() {
    const spots = [];
    const wire = [];
    const strand = (a, b, n, sag, tier) => {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const k = i / 16;
        pts.push(new THREE.Vector3().lerpVectors(a, b, k).add(new THREE.Vector3(0, -Math.sin(k * Math.PI) * sag, 0)));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      wire.push({ g: new THREE.TubeGeometry(curve, 18, 0.014, 4), c: 0x2a1512 });
      for (let i = 0; i < n; i++) {
        const p = curve.getPoint((i + 0.5) / n);
        spots.push({ p: [p.x, p.y - 0.38, p.z], tier, s: 0.86 });
      }
    };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    strand(V(-3.4, 5.5, -13), V(-5.4, 4.6, -1.6), 5, 0.5, 0);
    strand(V(3.4, 5.5, -13), V(5.4, 4.6, -1.6), 5, 0.5, 0);
    strand(V(-5.6, 5.0, -7.5), V(5.6, 5.0, -7.5), 7, 0.55, 1);
    strand(V(-6.2, 6.1, -10.4), V(6.2, 6.1, -10.4), 8, 0.5, 2);
    for (const [x, y] of [[-5.9, 4.3], [-4.0, 4.3], [4.0, 4.3], [5.9, 4.3]]) spots.push({ p: [x, y, -13.1], tier: 0, s: 1.2 });
    this.root.add(mesh(merge(wire), MAT.matte));

    const { shell, trim } = lanternGeometry();
    this.lanternMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const n = spots.length;
    this.lanternShell = new THREE.InstancedMesh(shell, this.lanternMat, n);
    this.lanternTrim = new THREE.InstancedMesh(trim, MAT.metal, n);
    this.lanternShell.frustumCulled = false;
    this.lanternTrim.frustumCulled = false;
    const palette = [0xff2a22, 0xff5a1e, 0xffb020, 0xff2f6e, 0x22d3b8];
    this.lanterns = spots.map((s, i) => ({ ...s, i, phase: i * 1.7, color: new THREE.Color(palette[i % (s.tier === 0 ? 3 : 5)]), lit: s.tier === 0 ? 1 : 0 }));

    const glowGeo = new THREE.PlaneGeometry(1, 1);
    this.lanternGlowAttr = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.lanternPosAttr = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    glowGeo.setAttribute('aCol', this.lanternGlowAttr);
    glowGeo.setAttribute('aPos', this.lanternPosAttr);
    this.lanternGlow = new THREE.InstancedMesh(glowGeo, new THREE.ShaderMaterial(additive({
      uniforms: { uMap: { value: this.glowTex } },
      vertexShader: 'attribute vec4 aCol; attribute vec3 aPos; varying vec4 vC; varying vec2 vUv; void main(){ vC = aCol; vUv = uv; vec4 mv = viewMatrix * vec4(aPos, 1.0); mv.xy += position.xy * 2.6; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uMap; varying vec4 vC; varying vec2 vUv; void main(){ gl_FragColor = vec4(vC.rgb, texture2D(uMap, vUv).a * vC.a); }'
    })), n);
    this.lanternGlow.frustumCulled = false;
    this.root.add(this.lanternShell, this.lanternTrim, this.lanternGlow);
  }

  buildPetals() {
    const MAX = 170;
    const g = new THREE.PlaneGeometry(0.11, 0.08);
    const seed = new Float32Array(MAX * 4);
    const col = new Float32Array(MAX * 3);
    const r = seeded(66);
    const c = new THREE.Color();
    for (let i = 0; i < MAX; i++) {
      seed.set([r(), r(), r(), 0.5 + r()], i * 4);
      c.set(i % 5 < 3 ? 0xff8fb8 : 0xffd84a);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
    this.petalU = { uTime: { value: 0 } };
    this.petals = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: this.petalU,
      side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aSeed; attribute vec3 aCol; uniform float uTime; varying vec3 vC;
        void main(){ float t = uTime * 0.13 * aSeed.w + aSeed.y; float k = fract(t);
        float a = uTime * (1.2 + aSeed.w) + aSeed.x * 40.0;
        vec3 p = vec3((aSeed.x - 0.5) * 12.0 + sin(a * 0.5) * 0.6, 8.0 * (1.0 - k), -10.0 + aSeed.z * 17.0);
        float s = sin(a), c = cos(a); vec3 q = position; q.yz = mat2(c, -s, s, c) * q.yz; q.xy = mat2(c, s, -s, c) * q.xy;
        vC = aCol * (0.55 + 0.45 * abs(c)); gl_Position = projectionMatrix * viewMatrix * vec4(p + q, 1.0); }`,
      fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }'
    }), MAX);
    this.petals.frustumCulled = false;
    this.root.add(this.petals);
    this.petalBase = 40;
  }

  setPetalLevel(level) {
    this.petalBase = { off: 0, low: 40, medium: 80, high: 130 }[level] ?? 40;
    this.petals.count = this.petalBase === 0 ? 0 : Math.min(170, this.petalBase + this.yardLevel * 8);
  }

  /** Community gift milestones dress up the yard: more lanterns, fuller blossoms, brighter city. */
  setYardLevel(level) {
    this.yardLevel = clamp(level, 0, 5);
    const bloom = [0.55, 0.72, 1, 1, 1, 1][this.yardLevel];
    for (const b of this.blossoms) b.count = Math.floor(b.userData.full * bloom);
    for (const l of this.lanterns) l.on = l.tier === 0 || (l.tier === 1 && this.yardLevel >= 1) || (l.tier === 2 && this.yardLevel >= 3);
    for (const n of this.neon) n.userData.on = this.yardLevel >= 2;
    this.beamLevel = this.yardLevel >= 4 ? 0.5 : this.yardLevel >= 3 ? 0.22 : 0.06;
    this.setPetalLevel(Object.entries({ off: 0, low: 40, medium: 80, high: 130 }).find(([, v]) => v === this.petalBase)?.[0] ?? 'low');
  }

  setMood(i) {
    this.target = MOODS[clamp(i, 0, MOODS.length - 1)];
  }

  setPower(on) { this.powerTarget = on ? 1 : 0.02; }
  openDoor(open) { this.doorTarget = open ? 1 : 0; }

  skyFlash(hexColor = 0xffd9a0, amount = 0.6) {
    this.flash = Math.max(this.flash, amount);
    this.skyU.uFlashCol.value.set(hexColor);
  }

  setVisible(show) { this.root.visible = show; }

  update(dt, t) {
    const k = 1 - Math.exp(-0.9 * dt);
    const c = this._tmp || (this._tmp = new THREE.Color());
    for (const key of ['top', 'mid', 'low', 'haze', 'hemi', 'ground', 'moon']) this.cur[key].lerp(c.set(this.target[key]), k);
    const n = this.cur.nums;
    for (const key of ['moonI', 'hemiI', 'stars', 'city']) n[key] += (this.target[key] - n[key]) * k;
    this.power = damp(this.power, this.powerTarget, this.powerTarget > 0.5 ? 3 : 14, dt);
    const flick = this.power < 0.9 && this.powerTarget > 0.5 ? 0.6 + 0.4 * Math.sign(Math.sin(t * 31)) : 1;
    const power = this.power * flick;
    this.flash = Math.max(0, this.flash - dt * 1.4);

    this.hemi.color.copy(this.cur.hemi);
    this.hemi.groundColor.copy(this.cur.ground);
    this.hemi.intensity = n.hemiI * (0.42 + 0.58 * power) + this.flash * 1.1;
    this.moon.color.copy(this.cur.moon);
    this.moon.intensity = n.moonI * (0.5 + 0.5 * power);
    this.rim.intensity = 0.55 + 0.45 * power;
    this.skyU.uTime.value = t;
    this.skyU.uStars.value = n.stars;
    this.skyU.uFlash.value = this.flash * 0.55;
    this.cityU.uTime.value = t;
    this.cityU.uCity.value = n.city;
    this.cityU.uPower.value = power;
    this.petalU.uTime.value = t;
    this.drumU.uTime.value = t;
    this.gateLight.intensity = 21 * power * (1 + this.door * 0.8);
    this.windowMat.color.setRGB(1.25 * power + 0.03, 0.62 * power + 0.02, 0.2 * power + 0.02);
    this.signMat.color.setScalar(0.12 + 1.25 * power);
    for (const s of this.neon) {
      const on = s.userData.on ? 1 : 0.16;
      s.material.color.setScalar(Math.max(0.02, 1.6 * on * power * (0.93 + 0.07 * Math.sin(t * 9 + s.position.x))));
    }
    this.towerTip.material.color.setRGB((2.5 + 2.5 * Math.sin(t * 3)) * power, 0.3, 0.4);
    this.beams.forEach((b, i) => {
      b.rotation.z = Math.sin(t * 0.35 + i * 1.9) * 0.42;
      b.material.uniforms.uA.value = this.beamLevel * power;
    });

    this.door = damp(this.door, this.doorTarget, 3.2, dt);
    for (const d of this.doors) d.hinge.rotation.y = d.s * this.door * -1.75;
    this.portalU.uTime.value = t;
    this.portalU.uOpen.value = this.door;
    this.portalU.uPow.value = 0.35 + 0.65 * power;
    this.portalU.uA.value.copy(this.cur.low).multiplyScalar(1.15);

    // Lanterns sway and carry their glow with them.
    const e = this._lm || (this._lm = new THREE.Matrix4());
    for (const l of this.lanterns) {
      l.lit = damp(l.lit, l.on ? 1 : 0, 2, dt);
      const show = l.tier === 0 ? 1 : Math.max(0.0001, Math.min(1, l.lit * 1.4));
      const sway = Math.sin(t * 1.3 + l.phase) * 0.09;
      trs([l.p[0] + sway * 0.4, l.p[1], l.p[2]], [sway * 0.5, l.phase, sway], l.s * show, e);
      this.lanternShell.setMatrixAt(l.i, e);
      this.lanternTrim.setMatrixAt(l.i, e);
      const b = l.lit * power * (0.9 + 0.1 * Math.sin(t * 5 + l.phase * 3));
      this.lanternShell.setColorAt(l.i, c.copy(l.color).multiplyScalar(0.08 + b * 1.35));
      this.lanternGlowAttr.setXYZW(l.i, l.color.r, l.color.g, l.color.b, 0.34 * b);
      this.lanternPosAttr.setXYZ(l.i, l.p[0] + sway * 0.4, l.p[1], l.p[2] + 0.1);
    }
    this.lanternShell.instanceMatrix.needsUpdate = true;
    this.lanternTrim.instanceMatrix.needsUpdate = true;
    this.lanternShell.instanceColor.needsUpdate = true;
    this.lanternGlowAttr.needsUpdate = true;
    this.lanternPosAttr.needsUpdate = true;
    for (const [i, g] of this.garlands.entries()) g.rotation.z = Math.sin(t * 1.7 + i) * 0.05;
  }
}
