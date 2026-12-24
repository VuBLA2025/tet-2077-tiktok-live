// Gift summons: the lion dance, the Kitchen God riding a jet carp, the golden dragon, and follower lanterns.
import {
  THREE, MAT, ball, clamp, cone, cyl, damp, easeOut, glowMat, lathe, lerp, merge, mesh, rand, softBox, torus, trs
} from './kit.js?v=30';
import { groundHeight } from './environment.js?v=30';
import { Hero } from './actors.js?v=30';

const _m = new THREE.Matrix4();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** 0 -> 1 on entry, 1 -> 0 on exit, so any duration can be extended mid-show by a gift combo. */
const envelope = (s, inT = 1, outT = 1) => Math.min(clamp(s.t / inT, 0, 1), clamp((s.dur - s.t) / outT, 0, 1));

class Lion {
  constructor(scene) {
    this.g = new THREE.Group();
    this.g.visible = false;
    scene.add(this.g);
    this.scale = 1;
    this.lastHop = 0;

    const red = 0xe3242c;
    const gold = 0xffcf4d;
    this.head = new THREE.Group();
    this.g.add(this.head);
    const skull = [
      { g: softBox(1.5, 1.05, 1.15, 0.4), c: red, c2: 0x9c101c },
      { g: softBox(1.2, 0.34, 0.6, 0.16), c: gold, c2: 0xe87a1e, p: [0, -0.2, 0.62] },
      { g: ball(0.14, 10, 8), c: 0x23d1a0, p: [0, 0.02, 0.86] },
      { g: cyl(0.21, 0.21, 0.06, 20), c: 0xeaf7ff, p: [0, 0.4, 0.57], r: [Math.PI / 2 - 0.25, 0, 0] }
    ];
    // White fur trim makes the silhouette read as a lion head from across the yard.
    const fur = [];
    const puff = (x, y, z, r, c = 0xffffff) => fur.push({ g: new THREE.IcosahedronGeometry(r, 1), c, c2: 0xe8c8b8, p: [x, y, z], flat: true });
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI;
      puff(Math.cos(a) * 0.84, Math.sin(a) * 0.62 + 0.06, -0.1, 0.19, i % 3 === 1 ? 0xff5a4a : 0xffffff);
      puff(Math.cos(a) * 0.9, Math.sin(a) * 0.7 + 0.04, -0.42, 0.22, i % 2 ? 0xffd45c : 0xff8a3a);
    }
    for (let i = 0; i <= 8; i++) puff(-0.62 + i * 0.155, -0.36, 0.86 - Math.pow((i - 4) / 4, 2) * 0.2, 0.125);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        puff(s * 0.42 + Math.cos(a) * 0.3, 0.2 + Math.sin(a) * 0.27, 0.6, 0.095);
      }
      skull.push({ g: ball(0.25, 16, 12), c: 0xffffff, p: [s * 0.42, 0.2, 0.52], s: [1, 1, 0.7] });
      skull.push({ g: ball(0.13, 12, 9), c: 0x14080c, p: [s * 0.4, 0.18, 0.68], s: [1, 1, 0.5] });
      skull.push({ g: ball(0.045, 7, 6), c: 0xffffff, p: [s * 0.4 + 0.05, 0.24, 0.755] });
      skull.push({ g: softBox(0.44, 0.13, 0.16, 0.06), c: 0x1fae7a, p: [s * 0.42, 0.55, 0.52], r: [0, 0, s * 0.25] });
    }
    this.head.add(mesh(merge(skull), MAT.lacquer), mesh(merge(fur), MAT.matte));
    this.head.add(mesh(merge([
      { g: cone(0.15, 0.66, 9), c: 0xffe08a, c2: 0xc98516, p: [0, 0.82, 0.14], r: [0.3, 0, 0] },
      { g: torus(0.21, 0.035, 7, 22), c: gold, p: [0, 0.4, 0.6], r: [-0.25, 0, 0] }
    ]), MAT.metal));
    this.ears = [-1, 1].map((s) => {
      const e = mesh(merge([{ g: cone(0.19, 0.5, 7), c: gold, c2: red, p: [0, 0.2, 0] }]), MAT.lacquer, [s * 0.7, 0.42, 0.05]);
      this.head.add(e);
      return e;
    });
    this.jaw = new THREE.Group();
    this.jaw.position.set(0, -0.36, 0.1);
    this.jaw.add(mesh(merge([
      { g: softBox(1.08, 0.16, 0.92, 0.07), c: gold, c2: 0xd8571e, p: [0, -0.06, 0.38] },
      { g: softBox(0.6, 0.06, 0.6, 0.03), c: 0xff6a8a, p: [0, 0.05, 0.42] },
      ...[-2, -1, 0, 1, 2].map((i) => ({ g: cone(0.1, 0.52, 6), c: 0xffffff, c2: 0xffd45c, p: [i * 0.17, -0.32, 0.68 - Math.abs(i) * 0.08], r: [Math.PI - 0.2, 0, 0] }))
    ]), MAT.lacquer));
    this.head.add(this.jaw, mesh(new THREE.PlaneGeometry(0.92, 0.5), new THREE.MeshBasicMaterial({ color: 0x3a0610 }), [0, -0.34, 0.46], [-1.15, 0, 0]));

    // Cloth body: arched ribs chasing the head.
    this.N = 11;
    const rib = merge([
      { g: new THREE.CylinderGeometry(0.6, 0.66, 0.36, 16, 1, true, -Math.PI * 0.62, Math.PI * 1.24), c: 0xffffff, c2: 0xc8c8c8, r: [Math.PI / 2, 0, 0], p: [0, 0.6, 0] },
      { g: torus(0.63, 0.06, 6, 16, Math.PI * 1.1), c: 0xffffff, p: [0, 0.6, 0.17], r: [0, 0, -Math.PI * 0.05] }
    ]);
    this.ribs = new THREE.InstancedMesh(rib, MAT.double, this.N);
    this.ribs.frustumCulled = false;
    const cols = [0xe3242c, 0xffcf4d, 0xe3242c, 0xffffff];
    for (let i = 0; i < this.N; i++) this.ribs.setColorAt(i, new THREE.Color(cols[i % 4]));
    this.g.add(this.ribs);
    const leg = merge([
      { g: cyl(0.17, 0.13, 0.5, 9), c: 0xffcf4d, c2: 0xe87a1e, p: [0, 0.36, 0] },
      { g: torus(0.15, 0.06, 6, 14), c: 0xffffff, p: [0, 0.2, 0], r: [Math.PI / 2, 0, 0] },
      { g: softBox(0.24, 0.17, 0.4, 0.07), c: 0xe3242c, p: [0, 0.09, 0.06] }
    ]);
    this.legs = [0, 1, 2, 3].map(() => {
      const l = mesh(leg, MAT.lacquer);
      this.g.add(l);
      return l;
    });
  }

  update(dt, t, s, fx) {
    this.g.visible = Boolean(s);
    if (!s) return;
    const env = envelope(s, 1.1, 1.1);
    const leaving = s.dur - s.t < 1.1;
    this.scale = damp(this.scale, 1.25 + Math.min(4, s.power - 1) * 0.2, 4, dt);
    const T = s.t;
    const hopT = T * 1.15;
    const hop = hopT % 1;
    const y = Math.max(0, Math.sin(clamp(hop / 0.62, 0, 1) * Math.PI)) * 1.15;
    const x = lerp(leaving ? 7.6 : -7.6, Math.sin(T * 1.05) * 1.25, easeOut(env));
    const z = -4.5 + Math.sin(T * 0.62) * 0.9;
    this.g.position.set(x, groundHeight(z), z);
    this.g.scale.setScalar(this.scale);
    const turn = lerp(leaving ? 1.35 : 1.2, Math.sin(T * 1.05 + 1.2) * 0.5, env);
    this.g.rotation.y = turn;
    if (Math.floor(hopT) !== this.lastHop && env > 0.85) {
      this.lastHop = Math.floor(hopT);
      fx.ring(x, z, 6.4 * this.scale, 0xffc94d, 0.6);
      fx.confetti(x, 0.4, z, 12, [0xffc94d, 0xe3242c, 0xffffff], { speed: 3, up: 3 });
    }
    this.head.position.set(Math.sin(T * 6) * 0.1, 1.42 + y, 0.95);
    this.head.rotation.set(Math.sin(T * 7) * 0.2 - y * 0.14, Math.sin(T * 3.1) * 0.35, Math.sin(T * 4.3) * 0.24);
    this.jaw.rotation.x = 0.15 + Math.abs(Math.sin(T * 9)) * 0.55;
    this.ears.forEach((e, i) => { e.rotation.z = (i ? -1 : 1) * (0.7 + Math.sin(T * 12) * 0.3); });
    for (let i = 0; i < this.N; i++) {
      const k = i / (this.N - 1);
      const lag = T - k * 0.34;
      const lh = (lag * 1.15) % 1;
      const ly = Math.max(0, Math.sin(clamp(lh / 0.62, 0, 1) * Math.PI)) * 1.05 * (1 - k * 0.35);
      const w = Math.sin(lag * 5) * 0.16 * k;
      const sc = 1 - Math.pow(Math.max(0, k - 0.6) / 0.4, 2) * 0.55;
      this.ribs.setMatrixAt(i, trs([w, ly + 0.42 + Math.sin(k * Math.PI) * 0.12, 0.62 - i * 0.29], [0.05 * Math.sin(lag * 6), Math.sin(lag * 5) * 0.16, 0], [sc, sc, 1], _m));
      if (i === 2 || i === 8) {
        for (const e of [0, 1]) {
          const l = this.legs[(i === 2 ? 0 : 2) + e];
          const st = Math.sin(T * 9 + e * Math.PI + i);
          l.position.set(w + (e ? 0.26 : -0.26), ly * 0.96 + Math.max(0, st) * 0.16, 0.62 - i * 0.29);
          l.rotation.x = st * 0.4;
        }
      }
    }
    this.ribs.instanceMatrix.needsUpdate = true;
    fx.shadow(x, z, 2.7 * this.scale, 0.9 - y * 0.3);
    if (s.sender) {
      // The gifter's face sits in the mirror on the lion's forehead.
      this.g.updateMatrixWorld(true);
      this.head.localToWorld(_a.set(0, 0.46, 0.7));
      fx.addBadge(s.sender.name, s.sender.avatarUrl, _a.x, _a.y, _a.z, 0.62 * this.scale, '#ffd45c', 0.25);
    }
  }
}

class CarpRider {
  constructor(scene) {
    this.g = new THREE.Group();
    this.g.visible = false;
    scene.add(this.g);
    const parts = [
      { g: ball(0.66, 24, 16), c: 0xff4a1e, c2: 0xffd98a, s: [0.78, 0.92, 1.72] },
      { g: ball(0.5, 18, 12), c: 0xff6a2a, c2: 0xfff0c8, p: [0, 0.02, 0.86], s: [0.84, 0.88, 0.86] },
      { g: torus(0.17, 0.065, 8, 18), c: 0xffb8a0, p: [0, -0.08, 1.26] }
    ];
    for (let r = 0; r < 7; r++) {
      for (let k = 0; k < 9; k++) {
        const a = -0.35 + (k / 8) * (Math.PI + 0.7);
        const z = 0.5 - r * 0.22;
        const rad = Math.sqrt(Math.max(0.05, 1 - Math.pow(z / 1.14, 2)));
        const x = Math.cos(a) * 0.52 * rad;
        const y = Math.sin(a) * 0.615 * rad;
        parts.push({ g: new THREE.CircleGeometry(0.125, 9), c: (r + k) % 2 ? 0xffc93d : 0xff7a2a, p: [x * 1.01, y * 1.01, z], r: [-a + Math.PI / 2 - Math.PI / 2, Math.cos(a) * 1.35, 0], s: 1 });
      }
    }
    for (const s of [-1, 1]) {
      parts.push({ g: ball(0.15, 12, 9), c: 0xffffff, p: [s * 0.36, 0.18, 1.02] });
      parts.push({ g: ball(0.085, 9, 7), c: 0x14080c, p: [s * 0.43, 0.19, 1.1] });
      parts.push({ g: cyl(0.025, 0.012, 0.6, 5), c: 0xffcf4d, p: [s * 0.32, -0.32, 1.32], r: [0.8, 0, s * 0.7] });
    }
    this.g.add(mesh(merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.15, side: THREE.DoubleSide })));
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.quadraticCurveTo(0.35, 0.75, 1.15, 0.85);
    finShape.quadraticCurveTo(0.8, 0.3, 0.95, -0.05);
    finShape.quadraticCurveTo(0.5, 0.1, 0, 0);
    const fin = merge([{ g: new THREE.ShapeGeometry(finShape, 8), c: 0xffd45c, c2: 0xff3b1e }]);
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0, -1.02);
    this.tail.add(mesh(fin, MAT.double, [0, 0, 0], [0, Math.PI / 2, 0], 1.15), mesh(fin, MAT.double, [0, 0, 0], [Math.PI, Math.PI / 2, 0], 1.15));
    this.g.add(this.tail, mesh(fin, MAT.double, [0, 0.5, 0.25], [0, Math.PI / 2, 0], 0.72));
    this.fins = [-1, 1].map((s) => {
      const f = mesh(fin, MAT.double, [s * 0.42, -0.16, 0.5], [0.4, s > 0 ? 0.5 : Math.PI - 0.5, 0], 0.72);
      this.g.add(f);
      return f;
    });
    const jets = [];
    for (const s of [-1, 1]) {
      jets.push({ g: cyl(0.17, 0.14, 0.62, 14), c: 0xd3deef, c2: 0x6b7893, p: [s * 0.58, -0.24, -0.25], r: [Math.PI / 2, 0, 0] });
      jets.push({ g: torus(0.165, 0.035, 7, 18), c: 0x35e0ff, p: [s * 0.58, -0.24, -0.55] });
    }
    this.g.add(mesh(merge(jets), MAT.metal));

    // Ong Tao: official hat, red robe, tall boots and, faithfully, no trousers. The gifter's face goes on top.
    this.rider = new Hero(0xd2232b, 1.2);
    this.rider.group.position.set(0, 0.42, -0.1);
    this.rider.crown.visible = false;
    this.rider.head.add(mesh(merge([
      { g: cyl(0.3, 0.34, 0.24, 18), c: 0x1c1420, c2: 0x0c080e, p: [0, 0.42, -0.02] },
      { g: cyl(0.2, 0.26, 0.24, 14), c: 0x1c1420, p: [0, 0.6, -0.08] },
      { g: softBox(0.5, 0.13, 0.04, 0.02), c: 0x1c1420, p: [-0.52, 0.44, -0.06], r: [0, 0, 0.12] },
      { g: softBox(0.5, 0.13, 0.04, 0.02), c: 0x1c1420, p: [0.52, 0.44, -0.06], r: [0, 0, -0.12] },
      { g: cyl(0.085, 0.085, 0.05, 14), c: 0xffcf4d, p: [0, 0.44, 0.31], r: [Math.PI / 2, 0, 0] }
    ]), MAT.lacquer));
    this.g.add(this.rider.group);
  }

  update(dt, t, s, fx, camera) {
    this.g.visible = Boolean(s);
    if (!s) return;
    const env = envelope(s, 1.3, 1.3);
    const w = s.t * 1.12 - 1.1;
    const place = (a, out) => out.set(Math.sin(a) * 4.0, 4.15 + Math.sin(a * 2 + 0.6) * 0.75, -3.1 + Math.cos(a) * 3.0);
    place(w, _a);
    place(w + 0.06, _b);
    const off = (1 - easeOut(env)) * (s.t < 2 ? -9 : 9);
    _a.x += off;
    _a.y += (1 - env) * 3;
    _b.x += off;
    _b.y += (1 - env) * 3;
    this.g.position.copy(_a);
    this.g.up.copy(UP);
    this.g.lookAt(_b.x, _b.y, _b.z);
    this.g.rotateZ(Math.sin(s.t * 2) * 0.12 - 0.2);
    this.g.scale.setScalar(1.05 + Math.min(4, s.power - 1) * 0.14);
    this.tail.rotation.y = Math.sin(t * 9) * 0.55;
    this.fins.forEach((f, i) => { f.rotation.z = Math.sin(t * 7 + i) * 0.35; });
    this.rider.set(s.sender?.name || 'Ông Táo', s.sender?.avatarUrl || '', { crown: false });
    this.rider.horns.visible = false;
    this.rider.update(t, camera, 1);
    if (Math.random() < 0.9) fx.sparks.emit(_a.x, _a.y - 0.2, _a.z, rand(-0.6, 0.6), rand(-1, 0), rand(-0.6, 0.6), 0.5, 1.9, 2.6, { life: 0.6, size: 0.4, grav: 0 });
    if (Math.random() < 0.35) fx.confetti(_a.x, _a.y - 0.4, _a.z, 1, [0xffc94d, 0xe3242c, 0xffe9a8], { speed: 0.6, up: 0.2, size: 0.13 });
    fx.glows.add(_a.x, _a.y, _a.z, 4.4, 1, 0.5, 0.15, 0.2);
    fx.shadow(_a.x, _a.z, 1.9, 0.4);
  }
}

const DRAGON_PATH = [
  [-15, 8.5, -31], [-7.5, 10.2, -20], [0.5, 9.4, -13.4], [5.6, 6.2, -8.6], [4.9, 3.9, -1.4], [0.4, 3.5, 3.0], [-4.7, 3.9, -0.8],
  [-4.4, 4.8, -6.4], [0.4, 5.2, -9.2], [4.6, 5.0, -5.6], [2.6, 4.9, -0.8], [-2.4, 5.4, -1.2], [-2.6, 6.6, -5.6], [1.8, 8.4, -7.6], [3.4, 12, -13], [-4, 21, -28]
];

class GoldenDragon {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.visible = false;
    scene.add(this.root);
    this.curve = new THREE.CatmullRomCurve3(DRAGON_PATH.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
    this.curve.arcLengthDivisions = 300;
    this.len = this.curve.getLength();
    this.N = 54;
    this.bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.62, emissive: 0x7a3a00, emissiveIntensity: 0.35 });
    const seg = merge([
      { g: ball(0.5, 16, 11), c: 0xffd25a, c2: 0xe0391e, s: [1, 1, 0.74] },
      { g: torus(0.475, 0.05, 6, 20), c: 0xfff0a8 }
    ]);
    const fin = merge([{ g: cone(0.17, 0.72, 5), c: 0xff5a1e, c2: 0xd01a24, p: [0, 0.72, -0.1], r: [-0.5, 0, 0] }]);
    this.body = new THREE.InstancedMesh(seg, this.bodyMat, this.N);
    this.fins = new THREE.InstancedMesh(fin, MAT.lacquer, this.N);
    this.body.frustumCulled = false;
    this.fins.frustumCulled = false;
    this.root.add(this.body, this.fins);

    this.head = new THREE.Group();
    const gold = 0xffd25a;
    const face = [
      { g: softBox(1.05, 0.82, 1.15, 0.32), c: gold, c2: 0xe0701e },
      { g: softBox(0.78, 0.46, 1.05, 0.2), c: gold, c2: 0xe0701e, p: [0, -0.08, 0.92] },
      { g: ball(0.17, 12, 9), c: 0xffe9a0, p: [-0.22, 0.12, 1.38] },
      { g: ball(0.17, 12, 9), c: 0xffe9a0, p: [0.22, 0.12, 1.38] }
    ];
    const mane = [];
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < 13; i++) {
        const a = (i / 12) * Math.PI * 1.35 - Math.PI * 0.175;
        mane.push({ g: cone(0.17, 1.05 - r * 0.08, 6), c: r === 1 ? 0xffb52e : 0xff3b1e, c2: 0xa8101c, p: [Math.cos(a) * (0.62 + r * 0.1), Math.sin(a) * (0.55 + r * 0.1), -0.34 - r * 0.28], r: [-1.0, 0, a - Math.PI / 2] });
      }
    }
    for (const s of [-1, 1]) {
      // Antlers with one fork each.
      const horn = new THREE.CatmullRomCurve3([[0.3, 0.36, -0.1], [0.46, 0.86, -0.42], [0.66, 1.16, -0.95], [0.6, 1.62, -1.35]].map(([x, y, z]) => new THREE.Vector3(x * s, y, z)));
      face.push({ g: new THREE.TubeGeometry(horn, 16, 0.075, 7), c: 0xfff3cf, c2: 0xc98a2a });
      face.push({ g: cone(0.065, 0.5, 6), c: 0xfff3cf, p: [s * 0.8, 1.2, -0.62], r: [-0.4, 0, s * -0.7] });
      face.push({ g: softBox(0.46, 0.17, 0.36, 0.08), c: 0xff5a1e, p: [s * 0.34, 0.42, 0.42], r: [0.2, 0, s * 0.36] });
      for (let i = 0; i < 4; i++) face.push({ g: cone(0.055, 0.24, 6), c: 0xffffff, p: [s * 0.32, -0.36, 1.3 - i * 0.24], r: [Math.PI, 0, 0] });
      mane.push({ g: cone(0.13, 0.66, 6), c: 0xffb52e, c2: 0xd01a24, p: [s * 0.62, -0.18, 0.1], r: [-0.9, 0, s * -1.15] });
    }
    this.head.add(mesh(merge(face), this.bodyMat), mesh(merge(mane), MAT.lacquer));
    this.head.add(mesh(merge([-1, 1].map((s) => ({ g: ball(0.17, 14, 10), c: 0xffffff, p: [s * 0.4, 0.2, 0.5], s: [0.7, 1, 1] }))), glowMat(0x7dfcff, 3.4)));
    this.whiskers = [-1, 1].map((s) => {
      const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0.5, 0.15, -0.2], [0.95, 0.05, -0.9], [1.25, 0.35, -1.7]].map(([x, y, z]) => new THREE.Vector3(x * s, y, z)));
      const w = mesh(merge([{ g: new THREE.TubeGeometry(c, 18, 0.035, 5), c: 0xffe08a }]), MAT.metal, [s * 0.3, 0.0, 1.3]);
      this.head.add(w);
      return w;
    });
    this.jaw = new THREE.Group();
    this.jaw.position.set(0, -0.3, 0.25);
    this.jaw.add(mesh(merge([
      { g: softBox(0.66, 0.18, 1.15, 0.08), c: 0xe0701e, c2: 0xa8301c, p: [0, -0.06, 0.56] },
      { g: softBox(0.32, 0.06, 0.9, 0.03), c: 0xff4a6a, p: [0, 0.06, 0.6] },
      ...[-1, 0, 1].map((i) => ({ g: cone(0.11, 0.66, 6), c: 0xffb52e, c2: 0xe0301e, p: [i * 0.2, -0.36, 0.7 - Math.abs(i) * 0.2], r: [Math.PI - 0.55, 0, 0] })),
      ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => ({ g: cone(0.045, 0.18, 5), c: 0xffffff, p: [s * 0.26, 0.1, 1.02 - i * 0.24] })))
    ]), this.bodyMat));
    this.head.add(this.jaw);
    this.root.add(this.head);

    const leg = merge([
      { g: ball(0.27, 10, 8), c: gold, c2: 0xe0701e },
      { g: cyl(0.12, 0.17, 0.62, 8), c: gold, c2: 0xe0701e, p: [0, -0.36, 0.06], r: [-0.25, 0, 0] },
      ...[-0.16, 0, 0.16].map((k) => ({ g: cone(0.06, 0.32, 5), c: 0xffffff, p: [k, -0.72, 0.26], r: [2.0, 0, 0] })),
      { g: ball(0.15, 8, 6), c: gold, p: [0, -0.66, 0.1] }
    ]);
    this.legs = [[9, -1], [9, 1], [27, -1], [27, 1]].map(([i, s]) => {
      const l = mesh(leg, this.bodyMat);
      this.root.add(l);
      return { l, i, s };
    });
    // The flaming pearl every dragon chases.
    this.pearl = mesh(ball(0.32, 16, 12), glowMat(0xfff0b0, 3.6));
    this.root.add(this.pearl);
    this.q = new THREE.Quaternion();
    this.pts = Array.from({ length: this.N }, () => new THREE.Vector3());
  }

  at(d, out) {
    const u = clamp(d / this.len, 0, 1);
    return this.curve.getPointAt(u, out);
  }

  update(dt, t, s, fx) {
    this.root.visible = Boolean(s);
    if (!s) {
      this.focus = null;
      return;
    }
    const gap = 0.31;
    const tail = this.N * gap;
    const k = s.t / s.dur;
    const lead = k * (this.len + tail + 1);
    const size = 1.08;
    for (let i = 0; i < this.N; i++) {
      const d = lead - 1.05 - i * gap;
      const p = this.pts[i];
      this.at(d, p);
      const hide = d <= 0 || d >= this.len;
      const wob = Math.sin(t * 4.2 - i * 0.34);
      p.x += wob * 0.2 * Math.min(1, i / 6);
      p.y += Math.cos(t * 3.4 - i * 0.3) * 0.17 * Math.min(1, i / 6);
      this.at(d + 0.3, _b);
      _a.copy(_b).sub(p).normalize();
      if (_a.lengthSq() < 0.5) _a.set(0, 0, 1);
      this.q.setFromRotationMatrix(_m.lookAt(_a, _b.set(0, 0, 0), UP));
      const f = i / (this.N - 1);
      const r = hide ? 0.0001 : size * (0.72 + 0.62 * Math.sin(Math.min(1, f * 1.7 + 0.22) * Math.PI * 0.5) - Math.pow(f, 2.2) * 1.12);
      _m.compose(p, this.q, _b.setScalar(Math.max(0.0001, r)));
      this.body.setMatrixAt(i, _m);
      this.fins.setMatrixAt(i, _m);
      if (!hide && i % 5 === 0 && Math.random() < 0.5) fx.sparks.emit(p.x, p.y, p.z, rand(-0.5, 0.5), rand(-0.4, 0.5), rand(-0.5, 0.5), 2.6, 1.6, 0.4, { life: 0.9, size: 0.22, grav: 0.8, twinkle: 0.6 });
      for (const lg of this.legs) {
        if (lg.i !== i) continue;
        lg.l.visible = !hide;
        lg.l.position.copy(p).add(_b.set(lg.s * 0.42, -0.34, 0).applyQuaternion(this.q).multiplyScalar(size));
        lg.l.quaternion.copy(this.q);
        lg.l.rotateX(Math.sin(t * 5 + lg.i + lg.s) * 0.5);
        lg.l.scale.setScalar(size);
      }
    }
    this.body.instanceMatrix.needsUpdate = true;
    this.fins.instanceMatrix.needsUpdate = true;

    const hd = lead;
    this.at(hd, this.head.position);
    this.head.visible = hd < this.len;
    this.at(hd + 1.4, _b);
    _b.y += Math.sin(t * 2.6) * 0.12;
    if (hd + 1.4 < this.len) this.head.lookAt(_b);
    this.head.scale.setScalar(size * 1.12);
    this.pearl.visible = this.head.visible;
    this.at(hd + 3.1, this.pearl.position);
    this.pearl.position.y += Math.sin(t * 6) * 0.22;
    const breathing = k > 0.2 && k < 0.8;
    this.jaw.rotation.x = 0.16 + (breathing ? 0.42 + Math.sin(t * 7) * 0.12 : 0);
    this.whiskers.forEach((w, i) => { w.rotation.set(Math.sin(t * 3 + i) * 0.2, Math.sin(t * 2.4 + i * 2) * 0.22, 0); });
    this.bodyMat.emissiveIntensity = 0.3 + Math.sin(t * 5) * 0.1;
    const h = this.head.position;
    this.focus = this.head.visible ? h : null;
    fx.glows.add(this.pearl.position.x, this.pearl.position.y, this.pearl.position.z, 2.6, 2, 1.5, 0.6, 0.7);
    fx.glows.add(h.x, h.y, h.z, 6.5, 1.3, 0.7, 0.15, 0.13);
    fx.shadow(h.x, h.z, 2.8, 0.45);
    if (s.sender && this.head.visible) fx.addBadge(s.sender.name, s.sender.avatarUrl, h.x, h.y + 1.3, h.z, 1.12, '#ffd45c', 0.9);
    if (breathing) {
      _a.copy(this.pearl.position).sub(h).normalize();
      for (let i = 0; i < 4; i++) {
        const sp = rand(5, 9);
        fx.sparks.emit(h.x + _a.x * 1.7, h.y - 0.25 + _a.y * 1.7, h.z + _a.z * 1.7, _a.x * sp + rand(-1, 1), _a.y * sp - 1.6 + rand(-1, 1), _a.z * sp + rand(-1, 1), 2.8, rand(0.9, 1.7), 0.25, { life: rand(0.45, 0.85), size: rand(0.4, 0.9), grav: 1, drag: 1.2 });
      }
    }
    fx.light(0xffb84a, 16, h.x, h.y + 0.6, h.z + 1);
  }
}

const MAX_LANTERNS = 14;

/** Followers send a paper lantern with their face up over the gate. */
class SkyLanterns {
  constructor(scene) {
    this.items = [];
    this.shell = new THREE.InstancedMesh(merge([
      { g: lathe([[0.3, 0], [0.4, 0.25], [0.42, 0.62], [0.3, 0.92], [0.02, 1.0]], 14), c: 0xfff0c0, c2: 0xff7a1e },
      { g: torus(0.3, 0.025, 6, 16), c: 0x9a4a1a, r: [Math.PI / 2, 0, 0] }
    ]), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.35, 1.2, 1.05) }), MAX_LANTERNS);
    this.shell.frustumCulled = false;
    this.shell.count = 0;
    scene.add(this.shell);
  }

  add(sender) {
    if (this.items.length >= MAX_LANTERNS) this.items.shift();
    const side = this.items.length % 2 ? 1 : -1;
    this.items.push({ sender, t: 0, x: side * rand(1.3, 3.3), z: rand(-6.4, -3), seed: Math.random() * 9 });
  }

  update(dt, t, fx) {
    this.items = this.items.filter((l) => l.t < 17);
    let n = 0;
    for (const l of this.items) {
      l.t += dt;
      const k = l.t / 17;
      const y = 0.9 + l.t * 0.42 + k * k * 5.2;
      const x = l.x + Math.sin(l.t * 0.7 + l.seed) * 0.5;
      const z = l.z - k * 8;
      const s = Math.min(1, l.t * 1.6) * 1.15;
      this.shell.setMatrixAt(n++, trs([x, y, z], [Math.sin(t + l.seed) * 0.08, l.seed, Math.cos(t * 0.9 + l.seed) * 0.08], s, _m));
      fx.glows.add(x, y + 0.4, z, 2.4 * s, 1.5, 0.72, 0.2, 0.42);
      if (l.sender) fx.addBadge(l.sender.name, l.sender.avatarUrl, x, y + 0.52 * s, z, 0.62 * s, '#ffd45c', 0.5);
    }
    this.shell.count = n;
    this.shell.visible = n > 0;
    this.shell.instanceMatrix.needsUpdate = true;
  }
}

export class Summons {
  constructor(scene) {
    this.scene = scene;
    this.lanterns = new SkyLanterns(scene);
    this.units = {};
  }

  unit(type) {
    if (!this.units[type]) this.units[type] = new { lion: Lion, carp: CarpRider, dragon: GoldenDragon }[type](this.scene);
    return this.units[type];
  }

  warm() { for (const k of ['lion', 'carp', 'dragon']) this.unit(k); }

  update(dt, t, summons, fx, camera) {
    for (const type of ['lion', 'carp', 'dragon']) {
      const s = summons.find((x) => x.type === type);
      if (!s && !this.units[type]) continue;
      this.unit(type).update(dt, t, s, fx, camera);
    }
    this.lanterns.update(dt, t, fx);
  }
}
