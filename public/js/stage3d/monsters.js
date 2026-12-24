// Everything that storms the gate: instanced small fry plus three animated bosses.
import {
  THREE, MAT, additive, ball, box, clamp, cone, cyl, damp, easeBack, glowMat, lathe, merge, mesh, softBox, torus, trs
} from './kit.js?v=30';
import { DISPLAY_FONT, FONT, canvasOf, floralTexture, toTexture } from './textures.js?v=30';
import { groundHeight } from './environment.js?v=30';

const MAX_MOB = 36;
const SKIN = 0xffcfa3;
const TINTS = [0xe8322f, 0x2f7fe0, 0xf5b81f, 0x24a865, 0xd8479a, 0xf2f2f2];

function clockFace() {
  const [c, x] = canvasOf(256);
  x.fillStyle = '#fff4dc';
  x.beginPath();
  x.arc(128, 128, 127, 0, 7);
  x.fill();
  x.strokeStyle = '#2a1016';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    x.lineWidth = i % 3 ? 5 : 11;
    x.beginPath();
    x.moveTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
    x.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118);
    x.stroke();
  }
  // Eyes under angry brows, mouth full of teeth, hands stuck at one minute to midnight.
  for (const s of [-1, 1]) {
    x.fillStyle = '#fff';
    x.lineWidth = 6;
    x.beginPath();
    x.ellipse(128 + s * 40, 102, 27, 31, 0, 0, 7);
    x.fill();
    x.stroke();
    x.fillStyle = '#d3122b';
    x.beginPath();
    x.arc(128 + s * 34, 108, 13, 0, 7);
    x.fill();
    x.fillStyle = '#1a0509';
    x.beginPath();
    x.arc(128 + s * 34, 108, 6, 0, 7);
    x.fill();
    x.lineWidth = 15;
    x.beginPath();
    x.moveTo(128 + s * 76, 56);
    x.lineTo(128 + s * 14, 84);
    x.stroke();
  }
  x.fillStyle = '#4a0713';
  x.beginPath();
  x.roundRect(66, 152, 124, 48, 16);
  x.fill();
  x.fillStyle = '#fff';
  for (let i = 0; i < 6; i++) {
    x.beginPath();
    x.moveTo(72 + i * 20, 152);
    x.lineTo(82 + i * 20, 174);
    x.lineTo(92 + i * 20, 152);
    x.fill();
  }
  x.fillStyle = '#d3122b';
  x.font = `800 30px ${FONT}`;
  x.textAlign = 'center';
  x.fillText('DEADLINE', 128, 230);
  return toTexture(c);
}

function billFace() {
  const [c, x] = canvasOf(256, 340);
  x.fillStyle = '#fffaf0';
  x.fillRect(0, 0, 256, 340);
  x.fillStyle = '#e01f36';
  x.fillRect(0, 0, 256, 62);
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.font = `36px ${DISPLAY_FONT}`;
  x.fillText('HÓA ĐƠN', 128, 45);
  x.strokeStyle = '#2a1016';
  for (const s of [-1, 1]) {
    x.fillStyle = '#fff';
    x.lineWidth = 6;
    x.beginPath();
    x.ellipse(128 + s * 44, 122, 29, 25, 0, 0, 7);
    x.fill();
    x.stroke();
    x.fillStyle = '#1a0509';
    x.beginPath();
    x.arc(128 + s * 36, 126, 11, 0, 7);
    x.fill();
    x.lineWidth = 13;
    x.beginPath();
    x.moveTo(128 + s * 82, 82);
    x.lineTo(128 + s * 18, 104);
    x.stroke();
  }
  x.textAlign = 'left';
  x.font = `700 25px ${FONT}`;
  x.fillStyle = '#4a3a3e';
  ['Tiền điện', 'Tiền nhà', 'Tiền lì xì'].forEach((t, i) => {
    x.fillText(t, 22, 190 + i * 34);
    x.fillStyle = '#d3122b';
    x.fillText('$$$', 184, 190 + i * 34);
    x.fillStyle = '#4a3a3e';
  });
  x.save();
  x.translate(130, 300);
  x.rotate(-0.1);
  x.strokeStyle = '#d3122b';
  x.lineWidth = 6;
  x.strokeRect(-92, -25, 184, 44);
  x.fillStyle = '#d3122b';
  x.textAlign = 'center';
  x.font = `28px ${DISPLAY_FONT}`;
  x.fillText('CHƯA TRẢ', 0, 9);
  x.restore();
  return toTexture(c);
}

function scooter() {
  const paint = merge([
    { g: softBox(0.34, 0.28, 0.86, 0.12), c: 0xffffff, c2: 0xa8a8a8, p: [0, 0.44, -0.05] },
    { g: softBox(0.42, 0.62, 0.12, 0.06), c: 0xffffff, c2: 0xc0c0c0, p: [0, 0.6, 0.44], r: [-0.24, 0, 0] },
    { g: softBox(0.18, 0.09, 0.42, 0.045), c: 0xffffff, p: [0, 0.44, 0.62], r: [0.12, 0, 0] },
    { g: new THREE.SphereGeometry(0.255, 16, 9, 0, Math.PI * 2, 0, Math.PI * 0.56), c: 0xffffff, c2: 0xb8b8b8, p: [0, 1.3, 0.0] },
    { g: softBox(0.4, 0.05, 0.2, 0.025), c: 0xffffff, p: [0, 1.31, 0.22] }
  ]);
  const detail = [
    { g: softBox(0.3, 0.12, 0.56, 0.06), c: 0x1d1a22, p: [0, 0.63, -0.14] },
    { g: cyl(0.03, 0.03, 0.62, 6), c: 0x2a2730, p: [0, 0.98, 0.36], r: [0, 0, Math.PI / 2] },
    { g: softBox(0.4, 0.5, 0.3, 0.12), c: 0x35507f, c2: 0x1d2c4c, p: [0, 0.88, -0.05] },
    { g: ball(0.225, 14, 10), c: SKIN, p: [0, 1.26, 0.02] },
    { g: softBox(0.36, 0.17, 0.16, 0.07), c: 0xff9ec4, p: [0, 1.17, 0.16] },
    { g: ball(0.045, 8, 6), c: 0x1a1014, p: [-0.085, 1.29, 0.225] },
    { g: ball(0.045, 8, 6), c: 0x1a1014, p: [0.085, 1.29, 0.225] },
    // Kumquat tree strapped on the back: the most Tet thing on two wheels.
    { g: lathe([[0.02, 0], [0.17, 0], [0.24, 0.26], [0.2, 0.3]], 12), c: 0x3f6fd0, c2: 0x26458c, p: [0, 0.62, -0.62] },
    { g: new THREE.IcosahedronGeometry(0.42, 1), c: 0x46a04a, c2: 0x17502a, p: [0, 1.36, -0.66], flat: true },
    { g: new THREE.IcosahedronGeometry(0.3, 1), c: 0x55b055, c2: 0x1f6032, p: [0, 1.8, -0.66], flat: true }
  ];
  for (const s of [-1, 1]) {
    detail.push({ g: cyl(0.055, 0.065, 0.46, 7), c: 0x35507f, p: [s * 0.24, 0.95, 0.16], r: [1.15, 0, s * -0.16] });
    detail.push({ g: ball(0.07, 8, 6), c: SKIN, p: [s * 0.26, 0.99, 0.37] });
    detail.push({ g: cyl(0.075, 0.07, 0.42, 7), c: 0x2b2a35, p: [s * 0.17, 0.55, 0.14], r: [0.5, 0, 0] });
  }
  for (const z of [0.6, -0.42]) {
    detail.push({ g: torus(0.18, 0.075, 8, 18), c: 0x1a181e, p: [0, 0.25, z], r: [0, Math.PI / 2, 0] });
    detail.push({ g: cyl(0.11, 0.11, 0.08, 10), c: 0xcfd6e4, p: [0, 0.25, z], r: [0, 0, Math.PI / 2] });
  }
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4;
    const h = 1.1 + (i / 17) * 0.88;
    const rad = 0.42 * Math.sqrt(Math.max(0.12, 1 - Math.pow((h - 1.4) / 0.72, 2)));
    detail.push({ g: ball(0.062, 7, 5), c: 0xffa01f, p: [Math.cos(a) * rad, h, -0.66 + Math.sin(a) * rad] });
  }
  return { paint, detail: merge(detail), light: merge([{ g: ball(0.1, 10, 8), c: 0xffffff, p: [0, 0.8, 0.52] }]) };
}

function clock() {
  const shell = [
    { g: cyl(0.52, 0.52, 0.34, 30), c: 0xff4458, c2: 0xa8142c, p: [0, 0.92, 0], r: [Math.PI / 2, 0, 0] },
    { g: torus(0.5, 0.075, 8, 32), c: 0xffc94d, p: [0, 0.92, 0.17] },
    { g: cyl(0.035, 0.035, 0.24, 6), c: 0xffc94d, p: [0, 1.52, 0] },
    { g: ball(0.07, 8, 6), c: 0xffc94d, p: [0, 1.66, 0] }
  ];
  for (const s of [-1, 1]) {
    shell.push({ g: new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), c: 0xffd869, c2: 0xc98a1c, p: [s * 0.32, 1.42, 0], r: [0, 0, s * -0.6] });
    shell.push({ g: cyl(0.06, 0.06, 0.36, 7), c: 0x3a1a24, p: [s * 0.2, 0.3, 0] });
    shell.push({ g: softBox(0.24, 0.16, 0.36, 0.07), c: 0xe8322f, c2: 0x7a0f1c, p: [s * 0.21, 0.09, 0.05] });
    shell.push({ g: cyl(0.045, 0.045, 0.44, 7), c: 0x3a1a24, p: [s * 0.66, 0.95, 0.06], r: [0, 0, s * 0.9] });
    shell.push({ g: ball(0.105, 9, 7), c: 0xffffff, p: [s * 0.83, 1.08, 0.08] });
  }
  return merge(shell);
}

function billSheet() {
  const g = new THREE.PlaneGeometry(0.86, 1.14, 1, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 0.57;
    p.setZ(i, -0.2 * y * y + 0.1);
  }
  g.computeVertexNormals();
  return g;
}

function batWing() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.16);
  s.quadraticCurveTo(0.35, 0.52, 0.85, 0.46);
  s.quadraticCurveTo(0.72, 0.2, 0.74, -0.06);
  s.quadraticCurveTo(0.56, 0.06, 0.46, -0.14);
  s.quadraticCurveTo(0.3, 0.02, 0, -0.14);
  return merge([{ g: new THREE.ShapeGeometry(s, 5), c: 0xb0265e, c2: 0x3c0c38 }]);
}

class Mobs {
  constructor(scene) {
    const inst = (g, m) => {
      const im = new THREE.InstancedMesh(g, m, MAX_MOB);
      im.frustumCulled = false;
      im.count = 0;
      scene.add(im);
      return im;
    };
    const s = scooter();
    this.traffic = [inst(s.paint, MAT.lacquer), inst(s.detail, MAT.matte), inst(s.light, glowMat(0xffe2a0, 4))];
    this.deadline = [inst(clock(), MAT.lacquer), inst(new THREE.CircleGeometry(0.46, 30), new THREE.MeshStandardMaterial({ map: clockFace(), roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.12 }))];
    this.bill = [inst(billSheet(), new THREE.MeshStandardMaterial({ map: billFace(), roughness: 0.8, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.1 })), inst(batWing(), MAT.double), inst(batWing(), MAT.double)];
    this.m = new THREE.Matrix4();
    this.b = new THREE.Matrix4();
    this.c = new THREE.Color();
    this.dark = 0;
  }

  draw(enemies, t, fx, frozen) {
    const n = { traffic: 0, deadline: 0, bill: 0 };
    for (const e of enemies) {
      if (e.boss || n[e.type] === undefined || n[e.type] >= MAX_MOB) continue;
      const i = n[e.type]++;
      const gy = groundHeight(e.z);
      const dead = e.deadT > 0 ? 1 - e.deadT / 0.55 : 0;
      const s = (e.scale || 1) * (dead > 0 ? 1 - dead * dead * 0.9 : Math.min(1, 0.3 + e.age * 3));
      const spin = dead * 9;
      const lift = dead > 0 ? Math.sin(dead * Math.PI * 0.75) * 2.6 : 0;
      const back = dead * -1.8;
      const w = frozen ? 0 : t * (7 + (e.seed % 1) * 3) + e.seed * 9;
      const flash = e.hitT > 0 ? 1.9 : 1;
      if (e.type === 'traffic') {
        const slope = e.z < -8.4 && e.z > -11.4 ? 0.5 : 0;
        trs([e.x, gy + Math.abs(Math.sin(w * 1.5)) * 0.07 + lift, e.z + back], [slope + spin, Math.sin(w * 0.32) * 0.16 + (e.face || 0), Math.sin(w * 0.5) * 0.1], s, this.b);
        this.traffic[0].setMatrixAt(i, this.b);
        this.traffic[0].setColorAt(i, this.c.set(frozen ? 0x8fdcff : TINTS[Math.floor(e.seed * 97) % TINTS.length]).multiplyScalar(flash));
        this.traffic[1].setMatrixAt(i, this.b);
        this.traffic[1].setColorAt(i, this.c.setScalar(flash));
        this.traffic[2].setMatrixAt(i, this.b);
        if (!dead) fx.glows.add(e.x, gy + 0.85 * s, e.z + 0.75, 1.5 * s + this.dark * 1.3, 1.6, 1.25, 0.6, 0.42 + this.dark * 0.5);
      } else if (e.type === 'deadline') {
        const wad = Math.sin(w * 1.25);
        trs([e.x, gy + Math.abs(wad) * 0.15 + lift, e.z + back], [spin, (e.face || 0), wad * 0.2], s, this.b);
        this.deadline[0].setMatrixAt(i, this.b);
        this.deadline[0].setColorAt(i, this.c.set(frozen ? 0x9fe2ff : 0xffffff).multiplyScalar(flash));
        this.deadline[1].setMatrixAt(i, this.m.multiplyMatrices(this.b, trs([0, 0.92, 0.185], [0, 0, 0], 1, this._t || (this._t = new THREE.Matrix4()))));
        this.deadline[1].setColorAt(i, this.c.setScalar(flash));
      } else {
        const y = gy + 1.45 + Math.sin(w * 0.55) * 0.22 + lift;
        trs([e.x, y, e.z + back], [-0.16 + spin, Math.sin(w * 0.3) * 0.3, Math.sin(w * 0.4) * 0.14], s, this.b);
        this.bill[0].setMatrixAt(i, this.b);
        this.bill[0].setColorAt(i, this.c.set(frozen ? 0x9fe2ff : 0xffffff).multiplyScalar(flash));
        const flap = Math.sin(w * 2.6) * 0.75;
        this.bill[1].setMatrixAt(i, this.m.multiplyMatrices(this.b, trs([0.38, 0.16, -0.06], [0, flap, 0], 1, this._t || (this._t = new THREE.Matrix4()))));
        this.bill[2].setMatrixAt(i, this.m.multiplyMatrices(this.b, trs([-0.38, 0.16, -0.06], [0, Math.PI - flap, 0], 1, this._t)));
      }
      if (dead > 0) continue;
      fx.shadow(e.x, e.z, (e.type === 'bill' ? 0.85 : 1.15) * s, e.type === 'bill' ? 0.5 : 0.95);
      const top = gy + (e.type === 'bill' ? 2.35 : e.type === 'traffic' ? 2.35 : 2.0) * s;
      if (e.sender) fx.addBadge(e.sender.name, e.sender.avatarUrl, e.x, e.type === 'traffic' ? gy + 1.3 * s : top + 0.36, e.z + (e.type === 'traffic' ? 0.2 * s : 0), e.type === 'traffic' ? 0.68 * s : 0.62);
      if (e.hp < e.maxHp) fx.bars.add(e.x, top + (e.sender && e.type !== 'traffic' ? 0.78 : 0.08), e.z, 0.95, clamp(e.hp / e.maxHp, 0, 1), 0);
    }
    for (const key of ['traffic', 'deadline', 'bill']) {
      for (const im of this[key]) {
        im.count = n[key];
        im.visible = n[key] > 0;
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      }
    }
  }
}

/** Shared behaviour: hit flash, spawn pop, walk cycle and the cartoon launch into orbit on defeat. */
class Boss {
  constructor(scene, height) {
    this.g = new THREE.Group();
    this.g.visible = false;
    this.height = height;
    this.mats = [MAT.lacquer, MAT.metal, MAT.matte].map((m) => m.clone());
    [this.lac, this.met, this.mat] = this.mats;
    this.flash = 0;
    this.out = 0;
    this.id = null;
    scene.add(this.g);
  }

  launch() {
    this.out = 0.001;
    this.from = this.g.position.clone();
  }

  update(dt, t, e, fx, camera) {
    if (this.out > 0) {
      this.out += dt / 1.5;
      const k = this.out;
      this.g.position.set(this.from.x + k * 5.5, this.from.y + k * 17 - k * k * 2.5, this.from.z - k * 15);
      this.g.rotation.set(k * 9, k * 5, k * 11);
      this.g.scale.setScalar(Math.max(0.01, 1 - k * 0.72));
      if (k >= 1) {
        fx.burst(this.g.position.x, this.g.position.y, this.g.position.z, 26, 0xfff2c0, { speed: 5, life: 0.8, size: 0.5, grav: 0, power: 3 });
        this.g.visible = false;
        this.out = 0;
        this.g.rotation.set(0, 0, 0);
      }
      return;
    }
    if (!e) {
      this.g.visible = false;
      return;
    }
    if (this.id !== e.id) {
      this.id = e.id;
      this.g.rotation.set(0, 0, 0);
    }
    this.g.visible = true;
    const gy = groundHeight(e.z);
    this.g.position.set(e.x, gy, e.z);
    this.g.scale.setScalar((e.scale || 1) * easeBack(clamp(e.age / 0.8, 0.02, 1)));
    this.flash = e.hitT > 0 && this.flash < 0.05 ? 1 : damp(this.flash, 0, 7, dt);
    for (const m of this.mats) m.emissive.setRGB(this.flash * 0.34, this.flash * 0.2, this.flash * 0.14);
    this.pose(dt, t, e, e.frozen, fx);
    fx.shadow(e.x, e.z, this.height * 1.05, 1);
    if (e.sender) fx.addBadge(e.sender.name, e.sender.avatarUrl, e.x, gy + this.height * (e.scale || 1) + 0.62, e.z, 0.86);
  }
}

class Auntie extends Boss {
  constructor(scene) {
    super(scene, 3.0);
    const cloth = new THREE.MeshStandardMaterial({ map: floralTexture(), roughness: 0.82 });
    this.mats.push(cloth);
    const g = this.g;
    this.body = new THREE.Group();
    g.add(this.body);
    this.body.add(mesh(lathe([[0.02, 0.34], [0.74, 0.34], [0.86, 0.66], [0.82, 1.05], [0.6, 1.42], [0.4, 1.72], [0.02, 1.76]], 30), cloth));
    this.body.add(mesh(merge([
      { g: softBox(0.3, 0.2, 0.52, 0.09), c: 0x8a3a8f, p: [-0.3, 0.1, 0.12] },
      { g: softBox(0.3, 0.2, 0.52, 0.09), c: 0x8a3a8f, p: [0.3, 0.1, 0.12] },
      { g: cyl(0.16, 0.2, 0.3, 10), c: SKIN, p: [-0.3, 0.3, 0] },
      { g: cyl(0.16, 0.2, 0.3, 10), c: SKIN, p: [0.3, 0.3, 0] }
    ]), this.lac));
    this.body.add(mesh(merge([{ g: torus(0.43, 0.05, 8, 26), c: 0xffcf4d }]), this.met, [0, 1.66, 0.05], [Math.PI / 2 - 0.2, 0, 0]));

    this.head = new THREE.Group();
    this.head.position.y = 2.18;
    const face = [
      { g: ball(0.6, 22, 16), c: SKIN, c2: 0xf0b184, s: [1, 0.94, 0.94] },
      { g: ball(0.13, 10, 8), c: 0xff8fa0, p: [-0.36, -0.12, 0.43], s: [1, 0.7, 0.5] },
      { g: ball(0.13, 10, 8), c: 0xff8fa0, p: [0.36, -0.12, 0.43], s: [1, 0.7, 0.5] },
      { g: ball(0.09, 10, 8), c: 0xf2ab7c, p: [0, -0.02, 0.6] },
      { g: box(0.24, 0.05, 0.06), c: 0x2a1016, p: [-0.24, 0.32, 0.54], r: [0, 0, -0.42] },
      { g: box(0.24, 0.05, 0.06), c: 0x2a1016, p: [0.24, 0.32, 0.54], r: [0, 0, 0.42] }
    ];
    for (const s of [-1, 1]) {
      face.push({ g: torus(0.19, 0.03, 8, 22), c: 0xe0202e, p: [s * 0.23, 0.12, 0.57] });
      face.push({ g: ball(0.165, 12, 9), c: 0xffffff, p: [s * 0.23, 0.12, 0.5], s: [1, 1, 0.5] });
      face.push({ g: ball(0.07, 9, 7), c: 0x1a0a10, p: [s * 0.2, 0.1, 0.585], s: [1, 1, 0.5] });
      face.push({ g: ball(0.09, 9, 7), c: 0x23d1a0, p: [s * 0.6, -0.26, 0.05] });
    }
    // Permed hair, the auntie signature.
    const curl = 0x3b1b3f;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 * 3;
      const h = 0.62 - (i / 26) * 0.72;
      const rad = Math.sqrt(Math.max(0.05, 0.42 - h * h * 0.62));
      const z = Math.sin(a) * rad;
      if (z > 0.3 && h < 0.42) continue;
      face.push({ g: ball(0.23, 9, 7), c: curl, c2: 0x1c0a20, p: [Math.cos(a) * rad, h + 0.1, z - 0.08] });
    }
    this.head.add(mesh(merge(face), this.lac));
    this.mouth = mesh(merge([{ g: ball(0.17, 12, 9), c: 0xc81432, c2: 0x5c0418 }]), this.lac, [0, -0.28, 0.5], [0, 0, 0], [1, 0.4, 0.5]);
    this.head.add(this.mouth);
    this.body.add(this.head);

    this.arms = [-1, 1].map((s) => {
      const a = new THREE.Group();
      a.position.set(s * 0.52, 1.5, 0.05);
      a.add(mesh(cyl(0.17, 0.2, 0.4, 12), cloth, [0, -0.16, 0]));
      const parts = [
        { g: cyl(0.1, 0.12, 0.48, 10), c: SKIN, p: [0, -0.52, 0] },
        { g: ball(0.15, 10, 8), c: SKIN, p: [0, -0.8, 0] },
        { g: torus(0.135, 0.035, 7, 18), c: 0x2fd6a0, p: [0, -0.64, 0], r: [Math.PI / 2, 0, 0] }
      ];
      if (s > 0) {
        parts.push({ g: cyl(0.34, 0.09, 0.62, 18, true), c: 0xffffff, c2: 0xe0202e, p: [0, -1.12, 0.1], r: [Math.PI, 0, 0] });
        parts.push({ g: cyl(0.1, 0.09, 0.2, 12), c: 0xe0202e, p: [0, -0.78, 0.1] });
      } else {
        const fan = new THREE.CircleGeometry(0.46, 18, 0.35, Math.PI - 0.7);
        parts.push({ g: fan, c: 0xffd45c, c2: 0xe0202e, p: [0, -0.86, 0.12], r: [0, 0, Math.PI] });
      }
      const m = this.mat.clone();
      m.side = THREE.DoubleSide;
      this.mats.push(m);
      a.add(mesh(merge(parts), m));
      this.body.add(a);
      return a;
    });
  }

  pose(dt, t, e, frozen) {
    const w = frozen ? 0 : t;
    const walk = e.state === 'walk' && !frozen;
    this.body.rotation.z = Math.sin(w * (walk ? 7 : 2.4)) * (walk ? 0.11 : 0.04);
    this.body.position.y = Math.abs(Math.sin(w * 7)) * (walk ? 0.14 : 0.03);
    const shout = e.atkT > 0 ? Math.min(1, e.atkT * 3) : 0;
    this.head.rotation.y = Math.sin(w * 1.7) * 0.2;
    this.head.rotation.x = -shout * 0.25;
    this.mouth.scale.set(1 + shout * 0.35, 0.35 + shout * 1.0 + Math.abs(Math.sin(w * 9)) * 0.22, 0.5);
    this.arms[1].rotation.set(-1.0 - shout * 0.85, 0, 0.35 + Math.sin(w * 3) * 0.08);
    this.arms[0].rotation.set(-0.95 + Math.sin(w * 8) * 0.12, 0, -0.55 + Math.sin(w * 8) * 0.32);
  }
}

class KpiBoss extends Boss {
  constructor(scene) {
    super(scene, 3.2);
    const g = this.g;
    this.body = new THREE.Group();
    this.body.position.y = 0.75;
    g.add(this.body);
    const suit = 0x31467e;
    const suitD = 0x18223f;
    this.body.add(mesh(merge([
      { g: softBox(1.12, 1.06, 0.7, 0.24), c: suit, c2: suitD, p: [0, 0.86, 0] },
      { g: softBox(0.42, 0.66, 0.1, 0.04), c: 0xffffff, c2: 0xd8def0, p: [0, 1.02, 0.33] },
      { g: cone(0.12, 0.62, 5), c: 0xe0202e, c2: 0xa0101e, p: [0, 0.94, 0.41], r: [0, 0, 0] },
      { g: softBox(0.17, 0.14, 0.1, 0.04), c: 0xe0202e, p: [0, 1.27, 0.4] },
      { g: softBox(0.3, 0.62, 0.12, 0.05), c: suit, p: [-0.28, 1.05, 0.35], r: [0, 0, -0.2] },
      { g: softBox(0.3, 0.62, 0.12, 0.05), c: suit, p: [0.28, 1.05, 0.35], r: [0, 0, 0.2] },
      { g: softBox(0.36, 0.3, 0.78, 0.12), c: suitD, p: [-0.28, 0.28, 0.34] },
      { g: softBox(0.36, 0.3, 0.78, 0.12), c: suitD, p: [0.28, 0.28, 0.34] },
      { g: softBox(0.3, 0.24, 0.46, 0.09), c: 0x120c14, p: [-0.28, -0.06, 0.72] },
      { g: softBox(0.3, 0.24, 0.46, 0.09), c: 0x120c14, p: [0.28, -0.06, 0.72] }
    ]), this.lac));
    // Jet-powered executive chair.
    const chair = [
      { g: softBox(1.3, 0.24, 1.05, 0.1), c: 0x2a2430, c2: 0x120e18, p: [0, 0.08, 0] },
      { g: softBox(1.25, 1.75, 0.26, 0.12), c: 0x3a3142, c2: 0x17121e, p: [0, 1.0, -0.5] },
      { g: cyl(0.12, 0.16, 0.34, 10), c: 0x8f98ab, p: [0, -0.18, 0] },
      { g: cyl(0.5, 0.34, 0.16, 18), c: 0xb9c4d8, p: [0, -0.4, 0] },
      { g: torus(0.44, 0.05, 8, 24), c: 0xff4a5e, p: [0, -0.4, 0], r: [Math.PI / 2, 0, 0] }
    ];
    for (const s of [-1, 1]) {
      chair.push({ g: softBox(0.16, 0.12, 0.8, 0.05), c: 0x2a2430, p: [s * 0.74, 0.62, 0.02] });
      chair.push({ g: cyl(0.16, 0.12, 0.46, 12), c: 0xb9c4d8, p: [s * 0.78, 0.02, -0.34] });
    }
    this.body.add(mesh(merge(chair), this.met));
    this.jetU = { uTime: { value: 0 } };
    const jetG = new THREE.PlaneGeometry(0.42, 1.1);
    jetG.translate(0, -0.55, 0);
    const jetM = new THREE.ShaderMaterial(additive({
      uniforms: this.jetU,
      side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float w = abs(vUv.x - 0.5) * 2.0; float y = 1.0 - vUv.y; float a = smoothstep(1.0 - y * 0.85, 0.0, w) * (1.0 - y) * (0.75 + 0.25 * sin(uTime * 40.0 + y * 20.0)); gl_FragColor = vec4(mix(vec3(0.3, 0.9, 2.2), vec3(1.6, 1.9, 2.2), a), a); }'
    }));
    for (const [x, y, z] of [[0, -0.45, 0], [-0.78, -0.18, -0.34], [0.78, -0.18, -0.34]]) this.body.add(mesh(jetG, jetM, [x, y, z]));

    this.head = new THREE.Group();
    this.head.position.y = 1.86;
    const f = [
      { g: softBox(0.98, 0.94, 0.86, 0.3), c: 0xffc79a, c2: 0xe89c6c },
      // Slicked-back side parting: thin on top, longer at the back, bare forehead.
      { g: softBox(0.9, 0.2, 0.8, 0.1), c: 0x2c2636, c2: 0x15111c, p: [0.05, 0.47, -0.1] },
      { g: softBox(1.04, 0.72, 0.34, 0.16), c: 0x1b1722, p: [0, 0.14, -0.34] },
      { g: ball(0.17, 12, 8), c: 0x2c2636, p: [0.24, 0.5, 0.26], s: [1.5, 0.75, 1] },
      { g: softBox(0.13, 0.3, 0.3, 0.05), c: 0x1b1722, p: [-0.5, 0.16, -0.02] },
      { g: softBox(0.13, 0.3, 0.3, 0.05), c: 0x1b1722, p: [0.5, 0.16, -0.02] },
      { g: torus(0.17, 0.026, 7, 20), c: 0xffcf4d, p: [-0.22, 0.08, 0.47] },
      { g: torus(0.17, 0.026, 7, 20), c: 0xffcf4d, p: [0.22, 0.08, 0.47] },
      { g: softBox(0.17, 0.2, 0.2, 0.07), c: 0xf0a878, p: [0, -0.06, 0.46] },
      { g: softBox(0.42, 0.09, 0.08, 0.035), c: 0x1b1722, p: [0, -0.2, 0.44] }
    ];
    for (const s of [-1, 1]) {
      f.push({ g: ball(0.13, 12, 9), c: 0xffffff, p: [s * 0.22, 0.08, 0.38], s: [1, 0.8, 0.6] });
      f.push({ g: ball(0.06, 9, 7), c: 0xc01020, p: [s * 0.19, 0.06, 0.455], s: [1, 1, 0.5] });
      f.push({ g: softBox(0.32, 0.09, 0.1, 0.04), c: 0x1b1722, p: [s * 0.23, 0.22, 0.43], r: [0, 0, s * 0.42] });
      f.push({ g: ball(0.11, 9, 7), c: 0xf0a878, p: [s * 0.5, 0, 0] });
    }
    this.head.add(mesh(merge(f), this.lac));
    this.jaw = mesh(merge([{ g: softBox(0.34, 0.14, 0.12, 0.05), c: 0x5c0418 }]), this.lac, [0, -0.32, 0.41]);
    this.head.add(this.jaw);
    this.body.add(this.head);

    this.arms = [-1, 1].map((s) => {
      const a = new THREE.Group();
      a.position.set(s * 0.6, 1.28, 0.05);
      const parts = [
        { g: cyl(0.17, 0.15, 0.66, 12), c: suit, c2: suitD, p: [0, -0.3, 0] },
        { g: cyl(0.13, 0.13, 0.08, 12), c: 0xffffff, p: [0, -0.64, 0] },
        { g: ball(0.16, 10, 8), c: 0xffc79a, p: [0, -0.77, 0] }
      ];
      if (s > 0) {
        parts.push({ g: cyl(0.1, 0.14, 0.42, 10), c: 0x8a5a34, p: [0, -0.92, 0.05] });
        parts.push({ g: softBox(0.72, 0.3, 0.72, 0.07), c: 0xe0202e, c2: 0x900f1c, p: [0, -1.22, 0.05] });
      } else {
        parts.push({ g: softBox(0.62, 0.05, 0.44, 0.02), c: 0xc9d2e4, p: [0, -0.86, 0.22], r: [0.2, 0, 0] });
        parts.push({ g: softBox(0.62, 0.44, 0.05, 0.02), c: 0xc9d2e4, p: [0, -0.62, 0.02], r: [-0.3, 0, 0] });
      }
      a.add(mesh(merge(parts), this.lac));
      this.body.add(a);
      return a;
    });

    // Holographic KPI chart that never stops demanding more.
    const [c, x] = canvasOf(512, 384);
    x.strokeStyle = '#ff5570';
    x.fillStyle = 'rgba(255,60,90,0.12)';
    x.lineWidth = 8;
    x.fillRect(4, 4, 504, 376);
    x.strokeRect(6, 6, 500, 372);
    [70, 110, 90, 170, 210, 262].forEach((h, i) => {
      x.fillStyle = i === 5 ? '#ffd45c' : '#ff4a68';
      x.fillRect(48 + i * 74, 350 - h, 46, h);
    });
    x.strokeStyle = '#fff';
    x.lineWidth = 12;
    x.beginPath();
    x.moveTo(50, 250);
    x.lineTo(190, 210);
    x.lineTo(290, 150);
    x.lineTo(460, 52);
    x.stroke();
    x.fillStyle = '#fff';
    x.font = `58px ${DISPLAY_FONT}`;
    x.fillText('KPI x3', 34, 84);
    this.holo = mesh(new THREE.PlaneGeometry(2.5, 1.9), new THREE.MeshBasicMaterial(additive({ map: toTexture(c), side: THREE.DoubleSide, color: new THREE.Color(1.3, 1.3, 1.3) })), [0, 2.7, -0.95], [-0.12, 0, 0]);
    this.body.add(this.holo);
  }

  pose(dt, t, e, frozen) {
    const w = frozen ? 0 : t;
    this.jetU.uTime.value = w;
    this.body.position.y = 0.95 + Math.sin(w * 2.6) * 0.12;
    this.body.rotation.x = e.state === 'walk' ? 0.13 : 0;
    this.body.rotation.z = Math.sin(w * 1.7) * 0.05;
    const slam = e.atkT > 0 ? Math.sin(clamp(e.atkT * 2.2, 0, 1) * Math.PI) : 0;
    this.arms[1].rotation.set(-1.15 - slam * 1.5, 0, 0.28);
    this.arms[0].rotation.set(-0.85, 0, -0.18);
    this.head.rotation.y = Math.sin(w * 1.3) * 0.18;
    this.jaw.scale.y = 0.7 + Math.abs(Math.sin(w * 8)) * (0.5 + slam * 1.4);
    this.holo.material.opacity = 0.75 + Math.sin(w * 11) * 0.12;
    this.holo.position.y = 2.7 + Math.sin(w * 1.9) * 0.06;
  }
}

class MechaNian extends Boss {
  constructor(scene) {
    super(scene, 4.1);
    const g = this.g;
    this.body = new THREE.Group();
    this.body.position.y = 1.65;
    g.add(this.body);
    const red = 0xd8232c;
    const redD = 0x6e0d18;
    const steel = 0x8f9db8;
    this.glow = glowMat(0xff7a1e, 3);
    this.eyeMat = glowMat(0xffe05c, 4);
    this.body.add(mesh(merge([
      { g: softBox(2.1, 1.5, 2.7, 0.5), c: red, c2: redD, p: [0, 0, -0.75] },
      { g: softBox(1.7, 1.2, 0.9, 0.36), c: red, c2: redD, p: [0, 0.35, 0.75] }
    ]), this.lac));
    const plates = [];
    for (let i = 0; i < 5; i++) {
      plates.push({ g: softBox(1.75 - i * 0.08, 0.2, 0.44, 0.08), c: steel, c2: 0x4a546c, p: [0, 0.76 - i * 0.03, 0.35 - i * 0.52], r: [0.12, 0, 0] });
      plates.push({ g: cone(0.17, 0.58, 6), c: 0xffcf4d, c2: 0xb0701a, p: [0, 1.06 - i * 0.05, 0.28 - i * 0.52], r: [-0.45, 0, 0] });
    }
    this.body.add(mesh(merge(plates), this.met));
    const seams = [];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) seams.push({ g: box(0.05, 0.5, 0.09), c: 0xffffff, p: [s * 1.06, 0.1, 0.25 - i * 0.52], r: [0.3, 0, 0] });
      seams.push({ g: cyl(0.2, 0.2, 0.08, 16), c: 0xffffff, p: [s * 0.86, 0.25, 0.78], r: [0, 0, Math.PI / 2] });
    }
    this.body.add(mesh(merge(seams), this.glow));

    this.legs = [];
    for (const [x, z] of [[-0.92, 0.55], [0.92, 0.55], [-0.92, -1.6], [0.92, -1.6]]) {
      const l = new THREE.Group();
      l.position.set(x, -0.25, z);
      l.add(mesh(merge([
        { g: ball(0.46, 14, 10), c: red, c2: redD },
        { g: cyl(0.27, 0.34, 0.9, 12), c: red, c2: redD, p: [0, -0.55, 0] },
        { g: softBox(0.82, 0.42, 1.0, 0.18), c: red, c2: redD, p: [0, -1.18, 0.16] }
      ]), this.lac));
      const claws = [{ g: torus(0.35, 0.07, 8, 20), c: 0xffcf4d, p: [0, -0.86, 0], r: [Math.PI / 2, 0, 0] }];
      for (const k of [-0.25, 0, 0.25]) claws.push({ g: cone(0.1, 0.36, 6), c: 0xf4f0e4, p: [k, -1.28, 0.74], r: [Math.PI / 2, 0, 0] });
      l.add(mesh(merge(claws), this.met));
      this.body.add(l);
      this.legs.push(l);
    }

    // Head: gold brows, one great horn, a mane of flame.
    this.head = new THREE.Group();
    this.head.position.set(0, 0.95, 1.45);
    const skull = [
      { g: softBox(1.95, 1.25, 1.35, 0.46), c: red, c2: redD },
      { g: softBox(1.3, 0.6, 0.85, 0.26), c: 0xffb52e, c2: 0xd8571e, p: [0, -0.22, 0.82] },
      { g: ball(0.17, 12, 9), c: 0x2a0a10, p: [-0.27, -0.1, 1.2] },
      { g: ball(0.17, 12, 9), c: 0x2a0a10, p: [0.27, -0.1, 1.2] }
    ];
    this.head.add(mesh(merge(skull), this.lac));
    const mane = [];
    for (let ring = 0; ring < 3; ring++) {
      const n = 15 + ring * 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.2;
        const rad = 0.94 + ring * 0.16;
        mane.push({ g: cone(0.24, 0.98 - ring * 0.1, 6), c: [0xffc93d, 0xff7a1e, 0xe02a24][ring], c2: [0xff8a1e, 0xd8301e, 0x8a0f1c][ring], p: [Math.cos(a) * rad * 1.12, Math.sin(a) * rad * 0.94 + 0.06, -0.28 - ring * 0.3], r: [-0.42, 0, a - Math.PI / 2] });
      }
    }
    this.mane = mesh(merge(mane), this.mat);
    this.head.add(this.mane);
    const trim = [
      { g: cone(0.24, 1.15, 10), c: 0xffe08a, c2: 0xd08a1c, p: [0, 0.98, 0.32], r: [0.32, 0, 0] },
      { g: torus(0.26, 0.055, 8, 20), c: 0xffcf4d, p: [0, 0.58, 0.32], r: [Math.PI / 2 - 0.3, 0, 0] },
      { g: softBox(0.62, 0.17, 0.12, 0.05), c: 0xffcf4d, p: [0, 0.3, 0.72] }
    ];
    for (const s of [-1, 1]) {
      trim.push({ g: softBox(0.74, 0.22, 0.26, 0.1), c: 0xffcf4d, c2: 0xc07a14, p: [s * 0.47, 0.46, 0.7], r: [0, 0, s * 0.42] });
      trim.push({ g: cone(0.17, 0.56, 7), c: 0xffcf4d, p: [s * 0.86, 0.66, 0.1], r: [0, 0, s * -0.6] });
      for (let i = 0; i < 3; i++) trim.push({ g: cone(0.085, i === 0 ? 0.42 : 0.25, 6), c: 0xfffbe8, p: [s * (0.54 - i * 0.2), -0.56, 1.1 + i * 0.04], r: [Math.PI, 0, 0] });
    }
    this.head.add(mesh(merge(trim), this.met));
    this.eyes = mesh(merge([-1, 1].map((s) => ({ g: ball(0.22, 14, 10), c: 0xffffff, p: [s * 0.47, 0.2, 0.68], s: [1.2, 0.85, 0.5] }))), this.eyeMat);
    this.head.add(this.eyes, mesh(merge([-1, 1].map((s) => ({ g: ball(0.09, 9, 7), c: 0x1a0205, p: [s * 0.44, 0.18, 0.79], s: [0.6, 1.3, 0.5] }))), this.mat));
    this.jaw = new THREE.Group();
    this.jaw.position.set(0, -0.44, 0.2);
    const jw = [{ g: softBox(1.16, 0.26, 1.15, 0.12), c: 0xd8571e, c2: 0x7a1a14, p: [0, -0.1, 0.52] }];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) jw.push({ g: cone(0.075, 0.24, 6), c: 0xfffbe8, p: [s * (0.46 - i * 0.17), 0.1, 0.96 + i * 0.03] });
    for (let i = -2; i <= 2; i++) jw.push({ g: cone(0.12, 0.62, 6), c: 0xffc93d, c2: 0xe02a24, p: [i * 0.2, -0.36, 0.8 - Math.abs(i) * 0.1], r: [Math.PI - 0.3, 0, 0] });
    this.jaw.add(mesh(merge(jw), this.lac));
    this.maw = mesh(new THREE.PlaneGeometry(0.98, 0.8), glowMat(0xff5a14, 2.4), [0, -0.42, 0.5], [-1.1, 0, 0]);
    this.head.add(this.jaw, this.maw);
    this.body.add(this.head);

    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.35, -2.0);
    this.tail.add(mesh(merge([
      { g: cyl(0.2, 0.34, 1.1, 10), c: red, c2: redD, p: [0, 0.4, -0.3], r: [-0.7, 0, 0] },
      { g: cone(0.44, 1.2, 8), c: 0xffc93d, c2: 0xe0301e, p: [0, 1.25, -0.85], r: [-0.35, 0, 0] }
    ]), this.lac));
    this.body.add(this.tail);
  }

  pose(dt, t, e, frozen, fx) {
    const w = frozen ? 0 : t;
    const walk = e.state === 'walk' && !frozen;
    const step = Math.sin(w * 4.6);
    this.body.position.y = 1.65 + (walk ? Math.abs(step) * 0.16 : Math.sin(w * 1.9) * 0.05);
    this.body.rotation.z = walk ? step * 0.045 : 0;
    this.legs.forEach((l, i) => { l.rotation.x = walk ? Math.sin(w * 4.6 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.42 : 0; });
    const roar = e.atkT > 0 ? clamp(e.atkT * 2, 0, 1) : 0;
    this.head.rotation.x = Math.sin(w * 1.6) * 0.06 - roar * 0.24;
    this.head.rotation.y = Math.sin(w * 1.1) * 0.16;
    this.jaw.rotation.x = 0.14 + Math.abs(Math.sin(w * 2.2)) * 0.1 + roar * 0.6;
    this.mane.scale.setScalar(1 + Math.sin(w * 6) * 0.025 + roar * 0.1);
    this.tail.rotation.y = Math.sin(w * 2.8) * 0.5;
    const pulse = 0.75 + 0.25 * Math.sin(w * 5);
    const rage = e.hp / e.maxHp < 0.4 ? 1.7 : 1;
    this.glow.color.setRGB(3.2 * pulse * rage, 1.1 * pulse, 0.2);
    this.maw.material.color.setRGB(1.2 + roar * 2.4, 0.3 + roar * 0.7, 0.06);
    this.maw.scale.y = 0.45 + roar * 0.9;
    this.eyeMat.color.setRGB(3.6, rage > 1 ? 0.5 : 2.6, rage > 1 ? 0.3 : 0.6);
    const s = e.scale || 1;
    fx.glows.add(e.x, groundHeight(e.z) + 2.8 * s, e.z + 2.4 * s, 3.4 * s, 1.4, 0.4, 0.08, 0.28 + roar * 0.4);
  }
}

export const BOSS_TYPES = ['auntie', 'boss_kpi', 'mecha_nian'];

export class Monsters {
  constructor(scene) {
    this.mobs = new Mobs(scene);
    this.scene = scene;
    this.bosses = {};
  }

  /** Bosses are built on first use, or ahead of time through warm(). */
  boss(type) {
    if (!this.bosses[type]) {
      this.bosses[type] = type === 'auntie' ? new Auntie(this.scene) : type === 'boss_kpi' ? new KpiBoss(this.scene) : new MechaNian(this.scene);
    }
    return this.bosses[type];
  }

  warm() { for (const k of BOSS_TYPES) this.boss(k); }

  launch(type) { this.bosses[type]?.launch(); }

  update(dt, t, enemies, fx, camera, { frozen = false, dark = 0 } = {}) {
    this.mobs.dark = dark;
    this.mobs.draw(enemies, t, fx, frozen);
    for (const type of BOSS_TYPES) {
      const b = this.bosses[type];
      const e = enemies.find((x) => x.type === type && !(x.deadT > 0));
      if (!b && !e) continue;
      if (e) e.frozen = frozen;
      this.boss(type).update(dt, t, e, fx, camera);
    }
  }
}
