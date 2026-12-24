// Villagers (instanced chibi bodies with live TikTok avatars as heads), team leaders and the podium.
import { THREE, MAT, ball, box, clamp, cone, cyl, damp, easeBack, glowMat, lathe, merge, mesh, softBox, torus, trs } from './kit.js?v=30';
import { FONT, canvasOf, fitLabel, toTexture } from './textures.js?v=30';
import { loadAvatar, pickAvatarColor } from '../avatarCache.js?v=30';

export const MAX_ACTORS = 80;
const COLS = 9;
const CELL = 112;
const LABEL_COLS = 4;
const LABEL_W = 256;
const LABEL_H = 50;
const GOLD = '#ffd45c';

/** Paint a round avatar (or an initial while it loads). Returns true when the real picture was used. */
export function paintAvatar(x, url, name, cx, cy, r, ring) {
  const entry = url ? loadAvatar(url) : null;
  const ready = entry?.status === 'ready' && entry.img?.naturalWidth > 0;
  x.save();
  x.beginPath();
  x.arc(cx, cy, r, 0, Math.PI * 2);
  x.clip();
  x.fillStyle = pickAvatarColor(name);
  x.fillRect(cx - r, cy - r, r * 2, r * 2);
  if (ready) {
    x.drawImage(entry.img, cx - r, cy - r, r * 2, r * 2);
  } else {
    x.fillStyle = '#fff';
    x.font = `800 ${Math.round(r * 1.1)}px ${FONT}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText((String(name || '?').trim()[0] || '?').toUpperCase(), cx, cy + r * 0.07);
  }
  x.restore();
  if (ring) {
    x.strokeStyle = ring;
    x.lineWidth = r * 0.15;
    x.beginPath();
    x.arc(cx, cy, r - x.lineWidth / 2, 0, Math.PI * 2);
    x.stroke();
  }
  return ready;
}

function bodyParts() {
  return {
    // Tunic: tinted per villager.
    tunic: merge([
      { g: lathe([[0.02, 0.2], [0.27, 0.2], [0.23, 0.42], [0.16, 0.64], [0.13, 0.76], [0.02, 0.78]], 14), c: 0xffffff, c2: 0x9a9a9a }
    ]),
    trim: merge([
      { g: torus(0.255, 0.018, 5, 18), c: 0xffd45c, p: [0, 0.22, 0], r: [Math.PI / 2, 0, 0] },
      { g: box(0.035, 0.5, 0.02), c: 0xffd45c, p: [0, 0.48, 0.2], r: [-0.2, 0, 0] },
      { g: torus(0.12, 0.022, 5, 14), c: 0xffe9a8, p: [0, 0.76, 0], r: [Math.PI / 2, 0, 0] },
      { g: softBox(0.12, 0.14, 0.17, 0.05), c: 0x2a2030, p: [-0.09, 0.07, 0.03] },
      { g: softBox(0.12, 0.14, 0.17, 0.05), c: 0x2a2030, p: [0.09, 0.07, 0.03] }
    ]),
    arm: merge([
      { g: cyl(0.045, 0.062, 0.3, 7), c: 0xffffff, p: [0, -0.14, 0] },
      { g: ball(0.062, 8, 6), c: 0xffd9b5, p: [0, -0.31, 0] }
    ]),
    // Conical hat, turban and crown are earned by level or gifts.
    hat: merge([
      { g: cone(0.46, 0.27, 22), c: 0xf6e3b0, c2: 0xc99e5c },
      { g: torus(0.445, 0.012, 4, 26), c: 0xa8743a, p: [0, -0.13, 0], r: [Math.PI / 2, 0, 0] }
    ]),
    turban: merge([
      { g: torus(0.27, 0.075, 8, 22), c: 0xc4242c, r: [Math.PI / 2, 0, 0] },
      { g: torus(0.25, 0.05, 6, 22), c: 0xffd45c, p: [0, 0.09, 0], r: [Math.PI / 2, 0, 0] },
      { g: ball(0.065, 8, 6), c: 0x2fe0c8, p: [0, 0.05, 0.3] }
    ]),
    crown: merge([
      { g: cyl(0.25, 0.22, 0.13, 16, true), c: 0xffcf4d, c2: 0xc98516 },
      ...[0, 1, 2, 3, 4, 5].flatMap((i) => {
        const a = (i / 6) * Math.PI * 2 + 0.52;
        return [
          { g: cone(0.06, 0.2, 5), c: 0xffe08a, p: [Math.cos(a) * 0.235, 0.15, Math.sin(a) * 0.235] },
          { g: ball(0.03, 6, 5), c: i % 2 ? 0xff3355 : 0x33d6ff, p: [Math.cos(a) * 0.245, 0.0, Math.sin(a) * 0.245] }
        ];
      })
    ]),
    horns: merge([-1, 1].flatMap((s) => [
      { g: cone(0.085, 0.3, 7), c: 0xff4a5e, c2: 0x7a0f2a, p: [s * 0.2, 0.05, 0], r: [0, 0, s * -0.42] }
    ])),
    cape: merge([{ g: new THREE.PlaneGeometry(0.5, 0.62, 3, 3), c: 0xffffff, c2: 0x8a8a8a, p: [0, 0.42, -0.21], r: [0.2, Math.PI, 0] }]),
    spear: merge([
      { g: cyl(0.017, 0.017, 1.15, 5), c: 0x8a5a34, p: [0, 0.1, 0] },
      { g: cone(0.055, 0.24, 6), c: 0xe9f3ff, p: [0, 0.78, 0] },
      { g: cone(0.075, 0.16, 7), c: 0xff2a3a, p: [0, 0.6, 0], r: [Math.PI, 0, 0] }
    ])
  };
}

const PARTS = bodyParts();

/** Single high-detail figure for thrones and the podium. */
export class Hero {
  constructor(tint = 0xc4242c, scale = 1) {
    this.group = new THREE.Group();
    this.group.scale.setScalar(scale);
    this.tunicMat = MAT.lacquer.clone();
    this.tunicMat.color = new THREE.Color(tint);
    this.group.add(mesh(PARTS.tunic, this.tunicMat), mesh(PARTS.trim, MAT.metal));
    this.capeMat = MAT.double.clone();
    this.capeMat.color = new THREE.Color(tint).lerp(new THREE.Color(0xffc040), 0.25);
    this.cape = mesh(PARTS.cape, this.capeMat, [0, 0, -0.02], [0, 0, 0], [1.35, 1.2, 1]);
    this.group.add(this.cape);
    this.arms = [-1, 1].map((s) => {
      const a = mesh(PARTS.arm, this.tunicMat, [s * 0.17, 0.7, 0], [0, 0, s * 0.5]);
      this.group.add(a);
      return a;
    });
    [this.canvas, this.ctx] = canvasOf(256);
    this.tex = toTexture(this.canvas);
    this.head = new THREE.Group();
    this.head.position.y = 1.16;
    const disc = mesh(cyl(0.41, 0.41, 0.09, 40), MAT.metal, [0, 0, -0.05], [Math.PI / 2, 0, 0]);
    this.face = mesh(new THREE.CircleGeometry(0.4, 40), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true }), [0, 0, 0.002]);
    this.head.add(disc, this.face);
    this.crown = mesh(PARTS.crown, MAT.metal, [0, 0.45, 0], [0.12, 0, 0], 1.12);
    this.horns = mesh(PARTS.horns, MAT.lacquer, [0, 0.42, 0], [0, 0, 0], 1.35);
    this.horns.visible = false;
    this.head.add(this.crown, this.horns);
    this.group.add(this.head);
    this.key = '';
    this.pending = false;
  }

  set(name, url, { chaos = false, crown = true } = {}) {
    const key = `${name}|${url}|${chaos}|${crown}`;
    if (key === this.key) return;
    this.key = key;
    this.name = name;
    this.url = url;
    this.ring = chaos ? '#ff4a78' : GOLD;
    this.crown.visible = crown;
    this.horns.visible = chaos && !crown;
    this.paint();
  }

  paint() {
    this.ctx.clearRect(0, 0, 256, 256);
    const ok = paintAvatar(this.ctx, this.url, this.name, 128, 128, 126, this.ring);
    this.pending = Boolean(this.url) && !ok;
    this.tex.needsUpdate = true;
  }

  update(t, camera, cheer = 0) {
    if (this.pending && loadAvatar(this.url)?.status !== 'loading') this.paint();
    this.head.quaternion.copy(camera.quaternion);
    if (this.group.parent) {
      const q = this._q || (this._q = new THREE.Quaternion());
      this.group.getWorldQuaternion(q);
      this.head.quaternion.premultiply(q.invert());
    }
    this.head.position.y = 1.16 + Math.sin(t * 2.2) * 0.02;
    const wave = cheer > 0 ? Math.sin(t * 10) * 0.35 + 2.4 : 0.5 + Math.sin(t * 1.8) * 0.06;
    this.arms[0].rotation.z = -wave;
    this.arms[1].rotation.z = wave;
    this.cape.rotation.x = Math.sin(t * 2.4) * 0.08;
  }
}

export class Crowd {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    const inst = (g, m) => {
      const im = new THREE.InstancedMesh(g, m, MAX_ACTORS);
      im.frustumCulled = false;
      im.count = 0;
      this.root.add(im);
      return im;
    };
    this.tunic = inst(PARTS.tunic, MAT.lacquer);
    this.trim = inst(PARTS.trim, MAT.metal);
    this.armL = inst(PARTS.arm, MAT.matte);
    this.armR = inst(PARTS.arm, MAT.matte);
    this.hat = inst(PARTS.hat, MAT.matte);
    this.turban = inst(PARTS.turban, MAT.lacquer);
    this.crown = inst(PARTS.crown, MAT.metal);
    this.horns = inst(PARTS.horns, MAT.lacquer);
    this.cape = inst(PARTS.cape, MAT.double);
    this.spear = inst(PARTS.spear, MAT.metal);

    // Head discs share one avatar atlas; labels share another. Both upload at most a few times a second.
    const aw = COLS * CELL;
    [this.faceCanvas, this.faceCtx] = canvasOf(aw, aw);
    this.faceTex = toTexture(this.faceCanvas, { aniso: 2 });
    const lw = LABEL_COLS * LABEL_W;
    const lh = Math.ceil(MAX_ACTORS / LABEL_COLS) * LABEL_H;
    [this.labelCanvas, this.labelCtx] = canvasOf(lw, lh);
    this.labelTex = toTexture(this.labelCanvas, { mip: false, aniso: 1 });
    this.faces = this.atlasLayer(this.faceTex, COLS, COLS, 1, 5);
    this.labels = this.atlasLayer(this.labelTex, LABEL_COLS, Math.ceil(MAX_ACTORS / LABEL_COLS), LABEL_W / LABEL_H, 7);
    this.slots = new Map();
    this.free = Array.from({ length: MAX_ACTORS }, (_, i) => MAX_ACTORS - 1 - i);
    this.dirtyFace = false;
    this.dirtyLabel = false;
    this.lastUpload = 0;
    this.color = new THREE.Color();
    this.tmp = { up: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), sv: new THREE.Vector3() };
    this.mat = new THREE.Matrix4();
    this.base = new THREE.Matrix4();
  }

  atlasLayer(tex, cols, rows, aspect, order) {
    const g = new THREE.PlaneGeometry(aspect, 1);
    const pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ACTORS * 4), 4);
    const uv = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ACTORS * 2), 2);
    pos.setUsage(THREE.DynamicDrawUsage);
    uv.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPos', pos);
    g.setAttribute('aCell', uv);
    const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { uMap: { value: tex }, uGrid: { value: new THREE.Vector2(cols, rows) } },
      transparent: true,
      depthWrite: order === 5,
      vertexShader: 'attribute vec4 aPos; attribute vec2 aCell; uniform vec2 uGrid; varying vec2 vUv; void main(){ vUv = vec2((aCell.x + uv.x) / uGrid.x, 1.0 - (aCell.y + 1.0 - uv.y) / uGrid.y); vec4 mv = viewMatrix * vec4(aPos.xyz, 1.0); mv.xy += position.xy * aPos.w; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; void main(){ vec4 c = texture2D(uMap, vUv); if (c.a < 0.06) discard; gl_FragColor = c; }'
    }), MAX_ACTORS);
    m.frustumCulled = false;
    m.renderOrder = order;
    m.count = 0;
    this.root.add(m);
    return { m, pos, uv, cols };
  }

  ring(a) {
    if (a.team === 'chaos') return '#ff4a78';
    if (a.crown > 0) return GOLD;
    return a.level >= 10 ? '#7df0ff' : a.level >= 5 ? '#ffd45c' : '#f3e2c0';
  }

  paintFace(slot, a) {
    const cx = (slot.i % COLS) * CELL;
    const cy = Math.floor(slot.i / COLS) * CELL;
    this.faceCtx.clearRect(cx, cy, CELL, CELL);
    slot.ok = paintAvatar(this.faceCtx, a.avatarUrl, a.name, cx + CELL / 2, cy + CELL / 2, CELL / 2 - 3, this.ring(a));
    slot.faceKey = `${a.name}|${a.avatarUrl}|${this.ring(a)}`;
    this.dirtyFace = true;
  }

  paintLabel(slot, a) {
    const x = this.labelCtx;
    const lx = (slot.i % LABEL_COLS) * LABEL_W;
    const ly = Math.floor(slot.i / LABEL_COLS) * LABEL_H;
    x.clearRect(lx, ly, LABEL_W, LABEL_H);
    x.font = `700 25px ${FONT}`;
    const text = fitLabel(x, a.name, a.level > 1 ? 158 : 200);
    const lv = a.level > 1 ? `${a.level}` : '';
    const tw = x.measureText(text).width;
    const badge = lv ? 34 : 0;
    const w = tw + 26 + badge;
    slot.w = w / LABEL_W;
    const x0 = lx + (LABEL_W - w) / 2;
    x.fillStyle = a.team === 'chaos' ? 'rgba(58,6,26,0.86)' : 'rgba(18,10,14,0.82)';
    x.beginPath();
    x.roundRect(x0, ly + 5, w, 40, 20);
    x.fill();
    if (lv) {
      x.fillStyle = a.level >= 10 ? '#57e6ff' : '#ffcf4d';
      x.beginPath();
      x.arc(x0 + 21, ly + 25, 16, 0, 7);
      x.fill();
      x.fillStyle = '#2a1206';
      x.font = `800 ${lv.length > 1 ? 18 : 21}px ${FONT}`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(lv, x0 + 21, ly + 26);
      x.font = `700 25px ${FONT}`;
    }
    x.textAlign = 'left';
    x.textBaseline = 'middle';
    x.fillStyle = a.team === 'chaos' ? '#ffb3c8' : a.crown > 0 ? '#ffe28a' : '#ffffff';
    x.fillText(text, x0 + 13 + badge, ly + 26);
    slot.labelKey = this.labelKey(a);
    this.dirtyLabel = true;
  }

  labelKey(a) { return `${a.name}|${a.level}|${a.team}|${a.crown > 0}`; }

  /** actors: [{ key, name, avatarUrl, team, level, x, y, z, tint, crown, boost, throwT, born, hop, scale }] */
  update(dt, t, actors, camera, { frozen = false, labelLimit = 26 } = {}) {
    const seen = new Set();
    let n = 0;
    let hats = 0, turbans = 0, crowns = 0, horns = 0, capes = 0, spears = 0, labels = 0;
    const set = (im, i, m, c) => {
      im.setMatrixAt(i, m);
      if (c) im.setColorAt(i, c);
    };
    const f = this.faces;
    const l = this.labels;
    const wanted = [];
    const { up, q, q2, e, p, sv } = this.tmp;
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    for (const a of actors) {
      if (n >= MAX_ACTORS) break;
      let slot = this.slots.get(a.key);
      if (!slot) {
        if (this.free.length === 0) break;
        slot = { i: this.free.pop(), ok: false, x: a.x, z: a.z, faceKey: '', labelKey: '' };
        this.slots.set(a.key, slot);
      }
      seen.add(a.key);
      const loaded = !slot.ok && a.avatarUrl && loadAvatar(a.avatarUrl)?.status === 'ready';
      if (loaded || slot.faceKey !== `${a.name}|${a.avatarUrl}|${this.ring(a)}`) this.paintFace(slot, a);
      if (slot.labelKey !== this.labelKey(a)) this.paintLabel(slot, a);

      slot.x = damp(slot.x, a.x, 5, dt);
      slot.z = damp(slot.z, a.z, 5, dt);
      const age = a.age ?? 9;
      const pop = age < 0.6 ? easeBack(age / 0.6) : 1;
      const s = (a.scale ?? 1) * pop;
      const beat = frozen ? 0 : Math.abs(Math.sin(t * (a.boost > 0 ? 7 : 3.1) + a.seed * 6.28));
      const hop = beat * (a.boost > 0 ? 0.17 : 0.045) + (a.hop || 0);
      const y = a.y + hop;
      const face = Math.atan2(-slot.x * 0.35, 6) + Math.sin(t * 1.3 + a.seed * 9) * 0.12;
      trs([slot.x, y, slot.z], [0, face, 0], s, this.base);
      this.color.set(frozen ? 0x86d8ff : a.tint);
      set(this.tunic, n, this.base, this.color);
      set(this.trim, n, this.base);
      const swing = a.throwT > 0 ? -2.7 + (1 - clamp(a.throwT / 0.32, 0, 1)) * 2.4 : 0;
      const cheer = a.boost > 0 && a.throwT <= 0 ? 2.35 + Math.sin(t * 9 + a.seed * 5) * 0.35 : 0.42;
      set(this.armL, n, this.mat.multiplyMatrices(this.base, trs([-0.16, 0.7, 0], [0, 0, -cheer], 1, this._a || (this._a = new THREE.Matrix4()))), this.color);
      set(this.armR, n, this.mat.multiplyMatrices(this.base, trs([0.16, 0.7, 0], [swing, 0, swing ? 0.2 : cheer], 1, this._a)), this.color);

      // Headgear follows the camera like the avatar disc does, so it never hides a viewer's face.
      const hy = 1.1;
      const hx = slot.x;
      const hy0 = y + hy * s;
      const tilt = Math.sin(t * 2 + a.seed * 8) * 0.07;
      const put = (im, i, off, sc = 1) => {
        e.set(0.14, 0, tilt);
        q.copy(camera.quaternion).multiply(q2.setFromEuler(e));
        p.set(hx + up.x * off * s, hy0 + up.y * off * s, slot.z + up.z * off * s);
        set(im, i, this.mat.compose(p, q, sv.setScalar(sc * s)));
      };
      if (a.team === 'chaos') put(this.horns, horns++, 0.36, 1.15);
      if (a.crown > 0) put(this.crown, crowns++, 0.45);
      else if (a.level >= 8 && a.team !== 'chaos') put(this.turban, turbans++, 0.36, 1);
      else if (a.level >= 3 && a.team !== 'chaos') put(this.hat, hats++, 0.43, 0.88);
      if (a.level >= 5 || a.crown > 0) set(this.cape, capes++, this.base, this.color.set(a.crown > 0 ? 0xffb52e : a.level >= 10 ? 0x25c7e8 : 0xe02c45));
      if (a.level >= 10) set(this.spear, spears++, this.mat.multiplyMatrices(this.base, trs([0.3, 0.55, 0.05], [0.1, 0, -0.1], 1, this._a)));

      f.pos.setXYZW(n, slot.x, y + hy * s, slot.z + 0.05, 0.8 * s);
      f.uv.setXY(n, slot.i % COLS, Math.floor(slot.i / COLS));
      wanted.push({ slot, a });
      n++;
    }
    // Whoever acted last shows their name; a name that would run into a neighbour's waits its turn.
    wanted.sort((m, o) => (m.a.quiet ?? 0) - (o.a.quiet ?? 0));
    const H = 0.3;
    const half = (H * LABEL_W) / LABEL_H / 2;
    const placed = [];
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    for (const { slot, a } of wanted) {
      if (labels >= labelLimit) break;
      const hw = half * slot.w;
      // Keep the name inside the picture for people standing at the very edge.
      const edge = Math.max(0.5, tan * (camera.position.z - slot.z - 0.6) * camera.aspect - hw - 0.05);
      const x = clamp(slot.x, -edge, edge);
      if (placed.some((o) => Math.abs(o.z - slot.z) < 0.5 && Math.abs(o.x - x) < o.hw + hw + 0.05)) continue;
      // A villager in the next row would cover it.
      if (wanted.some((o) => o.slot.z > slot.z + 0.3 && o.slot.z < slot.z + 1.7 && Math.abs(o.slot.x - x) < hw + 0.3)) continue;
      placed.push({ x, z: slot.z, hw });
      l.pos.setXYZW(labels, x, a.y + 0.2, slot.z + 0.6, H);
      l.uv.setXY(labels, slot.i % LABEL_COLS, Math.floor(slot.i / LABEL_COLS));
      labels++;
    }
    for (const [key, slot] of this.slots) {
      if (!seen.has(key)) {
        this.free.push(slot.i);
        this.slots.delete(key);
      }
    }
    for (const [im, c] of [[this.tunic, n], [this.trim, n], [this.armL, n], [this.armR, n], [this.hat, hats], [this.turban, turbans], [this.crown, crowns], [this.horns, horns], [this.cape, capes], [this.spear, spears]]) {
      im.count = c;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    f.m.count = n;
    l.m.count = labels;
    f.pos.needsUpdate = f.uv.needsUpdate = l.pos.needsUpdate = l.uv.needsUpdate = true;
    if ((this.dirtyFace || this.dirtyLabel) && t - this.lastUpload > 0.18) {
      if (this.dirtyFace) this.faceTex.needsUpdate = true;
      if (this.dirtyLabel) this.labelTex.needsUpdate = true;
      this.dirtyFace = this.dirtyLabel = false;
      this.lastUpload = t;
    }
  }
}

/** Two thrones flanking the pot: each side's biggest supporter of the round sits here until dethroned. */
export class Thrones {
  constructor(scene) {
    this.seats = {};
    for (const side of ['guard', 'chaos']) {
      const s = side === 'guard' ? -1 : 1;
      const g = new THREE.Group();
      g.position.set(s * 3.25, 0, -2.3);
      g.rotation.y = -s * 0.22;
      const main = side === 'guard' ? 0xc4242c : 0x4a1666;
      const dark = side === 'guard' ? 0x6b0f16 : 0x1e0a30;
      const accent = side === 'guard' ? 0xffd45c : 0xff5c9a;
      g.add(mesh(merge([
        { g: cyl(0.92, 1.05, 0.32, 8), c: 0xc9b89f, c2: 0x6b5a50, p: [0, 0.16, 0] },
        { g: cyl(0.78, 0.86, 0.26, 8), c: main, c2: dark, p: [0, 0.44, 0] },
        { g: softBox(0.95, 1.5, 0.2, 0.08), c: main, c2: dark, p: [0, 1.35, -0.42] },
        { g: softBox(0.95, 0.22, 0.7, 0.08), c: main, c2: dark, p: [0, 0.72, -0.05] }
      ]), MAT.lacquer));
      const gold = [
        { g: torus(0.8, 0.04, 6, 8), c: accent, p: [0, 0.56, 0], r: [Math.PI / 2, 0, 0] },
        { g: torus(0.98, 0.035, 6, 8), c: accent, p: [0, 0.31, 0], r: [Math.PI / 2, 0, 0] }
      ];
      for (const e of [-1, 1]) {
        gold.push({ g: cyl(0.06, 0.07, 1.75, 8), c: accent, p: [e * 0.5, 1.45, -0.42] });
        gold.push({ g: ball(0.12, 10, 8), c: accent, p: [e * 0.5, 2.36, -0.42] });
        gold.push({ g: cyl(0.045, 0.045, 0.62, 6), c: accent, p: [e * 0.48, 1.0, -0.05], r: [Math.PI / 2, 0, 0] });
        if (side === 'chaos') gold.push({ g: cone(0.09, 0.5, 6), c: 0xff3355, p: [e * 0.36, 2.35, -0.42], r: [0, 0, e * -0.35] });
      }
      g.add(mesh(merge(gold), MAT.metal));
      const hero = new Hero(side === 'guard' ? 0xd2232b : 0x7a2aa8, 1.32);
      hero.group.position.set(0, 0.62, 0.06);
      hero.group.visible = false;
      g.add(hero.group);
      const orb = mesh(ball(0.13, 10, 8), glowMat(side === 'guard' ? 0xffb52e : 0xff3d8a, 2.2), [0, 2.45, -0.42]);
      g.add(orb);
      scene.add(g);
      this.seats[side] = { g, hero, orb, pop: 0 };
    }
  }

  set(side, leader) {
    const seat = this.seats[side];
    if (!leader) {
      seat.hero.group.visible = false;
      return;
    }
    if (seat.hero.name !== leader.name || !seat.hero.group.visible) seat.pop = 1;
    seat.hero.group.visible = true;
    seat.hero.set(leader.name, leader.avatarUrl, { chaos: side === 'chaos' });
  }

  labelPos(side, out) {
    return this.seats[side].g.localToWorld(out.set(0, 2.95, 0));
  }

  update(dt, t, camera) {
    for (const seat of Object.values(this.seats)) {
      seat.pop = Math.max(0, seat.pop - dt * 1.4);
      const h = seat.hero;
      if (h.group.visible) {
        h.update(t, camera, seat.pop);
        h.group.position.y = 0.62 + Math.sin(seat.pop * Math.PI) * 0.6;
      }
      seat.orb.position.y = 2.45 + Math.sin(t * 2) * 0.05;
      seat.orb.scale.setScalar(1 + seat.pop * 0.9);
    }
  }
}

/** Victory podium that rises from the yard at the end of a round. */
export class Podium {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.position.set(0, 0, 3.0);
    this.group.visible = false;
    this.k = 0;
    this.on = false;
    this.slots = [[0, 1.5, 1.32], [-1.42, 1.02, 1.12], [1.42, 0.72, 1.08]].map(([x, h, s], i) => {
      const g = new THREE.Group();
      g.position.x = x;
      const c = [0xffc53d, 0xd9e2f2, 0xe08a4a][i];
      g.add(mesh(merge([
        { g: softBox(1.32, h, 1.1, 0.07), c: 0xb01c24, c2: 0x5e0b14, p: [0, h / 2, 0] },
        { g: softBox(1.4, 0.13, 1.18, 0.05), c, p: [0, h, 0] },
        { g: torus(0.26, 0.05, 8, 24), c, p: [0, h * 0.52, 0.57] }
      ]), MAT.lacquer));
      const [cv, x2] = canvasOf(128);
      x2.fillStyle = ['#ffd45c', '#eef3ff', '#ffb27a'][i];
      x2.font = `800 104px ${FONT}`;
      x2.textAlign = 'center';
      x2.textBaseline = 'middle';
      x2.fillText(String(i + 1), 64, 70);
      g.add(mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: toTexture(cv), transparent: true }), [0, h * 0.52, 0.6]));
      const hero = new Hero(0xd2232b, s);
      hero.group.position.y = h + 0.06;
      g.add(hero.group);
      this.group.add(g);
      return { g, hero, h };
    });
    scene.add(this.group);
  }

  show(top3, chaos) {
    this.on = true;
    this.k = 0;
    this.group.visible = true;
    this.slots.forEach((s, i) => {
      const d = top3[i];
      s.hero.group.visible = Boolean(d);
      if (d) {
        s.hero.tunicMat.color.set(chaos ? 0x7a2aa8 : [0xd2232b, 0x1f7fd1, 0x1f9d5b][i]);
        s.hero.set(d.name, d.avatarUrl, { chaos, crown: i === 0 });
      }
    });
  }

  hide() { this.on = false; }

  update(dt, t, camera) {
    if (!this.group.visible) return;
    this.k = clamp(this.k + (this.on ? dt * 0.9 : -dt * 2.2), 0, 1.6);
    if (!this.on && this.k <= 0) this.group.visible = false;
    this.slots.forEach((s, i) => {
      const local = clamp((this.k - [0.5, 0.25, 0][i]) / 0.6, 0, 1);
      s.g.position.y = -s.h - 2.6 + easeBack(local) * (s.h + 2.6);
      s.hero.update(t + i, camera, this.k > 1 ? 1 : 0);
    });
  }
}
