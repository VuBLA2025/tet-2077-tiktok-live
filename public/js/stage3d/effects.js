// Particles, fireworks, paper scraps, projectiles, health bars, blob shadows and avatar badges.
// Everything is simulated on the GPU from its launch state, so a burst costs one buffer write.
import { THREE, MAT, additive, ball, clamp, cyl, glowMat, merge, mesh, rand, softBox, torus, trs } from './kit.js?v=30';
import { blobTexture, bubbleTexture, canvasOf, glowTexture, heartTexture, sampleText, toTexture } from './textures.js?v=30';
import { groundHeight } from './environment.js?v=30';
import { paintAvatar } from './actors.js?v=30';
import { loadAvatar } from '../avatarCache.js?v=30';

const _c = new THREE.Color();
const _m = new THREE.Matrix4();

function dyn(count, size) {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);
  a.setUsage(THREE.DynamicDrawUsage);
  return a;
}

/** Uploads only the slice of a ring buffer written since the last frame. */
class Ring {
  constructor(max, attrs) {
    this.max = max;
    this.attrs = attrs;
    this.head = 0;
    this.lo = Infinity;
    this.hi = -1;
  }

  next() {
    const i = this.head;
    this.head = (i + 1) % this.max;
    this.lo = Math.min(this.lo, i);
    this.hi = Math.max(this.hi, i);
    return i;
  }

  flush() {
    if (this.hi < 0) return;
    for (const a of this.attrs) {
      a.clearUpdateRanges();
      a.addUpdateRange(this.lo * a.itemSize, (this.hi - this.lo + 1) * a.itemSize);
      a.needsUpdate = true;
    }
    this.lo = Infinity;
    this.hi = -1;
  }
}

class Sparks {
  constructor(scene, max = 7000) {
    this.p = dyn(max, 4); // xyz, start time
    this.v = dyn(max, 4); // velocity, life
    this.c = dyn(max, 4); // rgb (HDR), size
    this.k = dyn(max, 4); // gravity, drag, twinkle, stretch
    this.p.array.fill(-999);
    const g = new THREE.PlaneGeometry(1, 1);
    g.setAttribute('aP', this.p);
    g.setAttribute('aV', this.v);
    g.setAttribute('aC', this.c);
    g.setAttribute('aK', this.k);
    this.u = { uTime: { value: 0 }, uMap: { value: glowTexture() } };
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial(additive({
      uniforms: this.u,
      vertexShader: `attribute vec4 aP, aV, aC, aK; uniform float uTime; varying vec4 vC; varying vec2 vUv;
        void main(){ float age = uTime - aP.w; float k = age / max(aV.w, 0.001);
        if (age < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float e = exp(-aK.y * age); float d = aK.y > 0.001 ? (1.0 - e) / aK.y : age;
        vec3 pos = aP.xyz + aV.xyz * d; pos.y -= 0.5 * aK.x * age * age * mix(1.0, 0.45, clamp(aK.y * 0.35, 0.0, 1.0));
        vec3 vel = aV.xyz * e; vel.y -= aK.x * age * 0.6;
        float fade = 1.0 - smoothstep(0.45, 1.0, k);
        float tw = mix(1.0, 0.45 + 0.75 * step(0.35, fract(sin(aP.x * 91.7 + aP.y * 37.1 + floor(uTime * 22.0)) * 4375.5)), aK.z);
        vec4 mv = viewMatrix * vec4(pos, 1.0); vec2 dir = (viewMatrix * vec4(vel, 0.0)).xy; float sp = length(dir);
        vec2 ax = sp > 0.01 ? dir / sp : vec2(0.0, 1.0); float st = 1.0 + min(5.0, sp * 0.22) * aK.w;
        vec2 q = position.xy * aC.w * (0.45 + 0.55 * (1.0 - k)); mv.xy += ax * q.y * st + vec2(ax.y, -ax.x) * q.x;
        vC = vec4(aC.rgb, fade * tw); vUv = uv; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'uniform sampler2D uMap; varying vec4 vC; varying vec2 vUv; void main(){ float a = texture2D(uMap, vUv).a; gl_FragColor = vec4(vC.rgb * (0.7 + a * 1.1), a * vC.a); }'
    })), max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    scene.add(this.mesh);
    this.ring = new Ring(max, [this.p, this.v, this.c, this.k]);
  }

  emit(x, y, z, vx, vy, vz, r, g, b, { life = 1, size = 0.2, grav = 6, drag = 0, twinkle = 0, stretch = 0, delay = 0 } = {}) {
    const i = this.ring.next();
    this.p.setXYZW(i, x, y, z, this.u.uTime.value + delay);
    this.v.setXYZW(i, vx, vy, vz, life);
    this.c.setXYZW(i, r, g, b, size);
    this.k.setXYZW(i, grav, drag, twinkle, stretch);
  }

  update(t) {
    this.u.uTime.value = t;
    this.ring.flush();
  }
}

/** Red firecracker paper: tumbles down, lands, and stays as the carpet every Tet yard should have. */
class Scraps {
  constructor(scene, max = 1500) {
    this.p = dyn(max, 4);
    this.v = dyn(max, 4); // velocity, landing time
    this.c = dyn(max, 4); // rgb, size
    this.p.array.fill(-9999);
    const g = new THREE.PlaneGeometry(1, 0.62);
    g.setAttribute('aP', this.p);
    g.setAttribute('aV', this.v);
    g.setAttribute('aC', this.c);
    this.u = { uTime: { value: 0 }, uLight: { value: 1 } };
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: this.u,
      side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aP, aV, aC; uniform float uTime, uLight; varying vec3 vC;
        const float DRAG = 1.9; const float TERM = 1.7;
        void main(){ float age = uTime - aP.w; if (age < 0.0 || age > 150.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float tt = min(age, aV.w); float d = (1.0 - exp(-DRAG * tt)) / DRAG; vec3 pos = aP.xyz + vec3(aV.x, aV.y + TERM, aV.z) * d; pos.y -= TERM * tt;
        float s = fract(aP.x * 13.7 + aP.z * 7.3); pos.x += sin(tt * 3.0 + s * 20.0) * 0.12 * min(1.0, tt);
        float a = tt * (6.0 + s * 9.0) + s * 40.0; vec3 q = position * aC.w; float landed = step(aV.w, age);
        float ca = cos(a), sa = sin(a); vec3 air = vec3(q.x * ca, q.x * sa * 0.7 + q.y * ca, q.y * sa); vec3 flat3 = vec3(q.x * ca - q.y * sa, 0.0, q.x * sa + q.y * ca);
        q = mix(air, flat3, landed); float gone = 1.0 - smoothstep(130.0, 150.0, age); q *= gone;
        vC = aC.rgb * mix(0.55 + 0.6 * abs(ca), 0.72, landed) * uLight; gl_Position = projectionMatrix * viewMatrix * vec4(pos + q, 1.0); }`,
      fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }'
    }), max);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.ring = new Ring(max, [this.p, this.v, this.c]);
  }

  emit(x, y, z, vx, vy, vz, hexColor, size = 0.1, delay = 0) {
    const D = 1.9;
    const TERM = 1.7;
    let land = 6;
    for (let s = 0.05; s < 6; s += 0.08) {
      const d = (1 - Math.exp(-D * s)) / D;
      const py = y + (vy + TERM) * d - TERM * s;
      if (py <= groundHeight(z + vz * d) + 0.03) {
        land = s;
        break;
      }
    }
    const i = this.ring.next();
    _c.set(hexColor);
    this.p.setXYZW(i, x, y, z, this.u.uTime.value + delay);
    this.v.setXYZW(i, vx, vy, vz, land);
    this.c.setXYZW(i, _c.r, _c.g, _c.b, size);
  }

  update(t, light) {
    this.u.uTime.value = t;
    this.u.uLight.value = light;
    this.ring.flush();
  }
}

/** Per-frame list of billboards or ground quads: begin(), add()..., end(). */
class QuadList {
  constructor(scene, max, material, order, flat = false) {
    this.max = max;
    this.a = dyn(max, 4);
    this.b = dyn(max, 4);
    const g = new THREE.PlaneGeometry(1, 1);
    if (flat) g.rotateX(-Math.PI / 2);
    g.setAttribute('aA', this.a);
    g.setAttribute('aB', this.b);
    this.mesh = new THREE.InstancedMesh(g, material, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.n = 0;
    scene.add(this.mesh);
  }

  begin() { this.n = 0; }

  add(ax, ay, az, aw, bx = 0, by = 0, bz = 0, bw = 0) {
    if (this.n >= this.max) return;
    this.a.setXYZW(this.n, ax, ay, az, aw);
    this.b.setXYZW(this.n, bx, by, bz, bw);
    this.n++;
  }

  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.a.needsUpdate = true;
    this.b.needsUpdate = true;
  }
}

const BADGES = 32;
const BADGE_COLS = 8;
const BADGE_PX = 96;

const FIREWORK_COLORS = [0xff3b5c, 0xffc23d, 0x4fd8ff, 0xff6ad5, 0x7dff8a, 0xffa040, 0xb98cff];

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.time = 0;
    this.density = 1;
    this.sparks = new Sparks(scene);
    this.scraps = new Scraps(scene);
    this.jobs = [];

    this.shadows = new QuadList(scene, 170, new THREE.ShaderMaterial({
      uniforms: { uMap: { value: blobTexture() } },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      vertexShader: 'attribute vec4 aA, aB; varying vec2 vUv; varying float vA; void main(){ vUv = uv; vA = aB.w; vec3 p = position * vec3(aA.w, 1.0, aB.x); float c = cos(aB.y), s = sin(aB.y); p.xz = mat2(c, -s, s, c) * p.xz; gl_Position = projectionMatrix * viewMatrix * vec4(p + aA.xyz, 1.0); }',
      fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; varying float vA; void main(){ gl_FragColor = vec4(0.05, 0.01, 0.03, texture2D(uMap, vUv).a * vA); }'
    }), 1, true);

    this.glows = new QuadList(scene, 90, new THREE.ShaderMaterial(additive({
      uniforms: { uMap: { value: glowTexture() } },
      vertexShader: 'attribute vec4 aA, aB; varying vec2 vUv; varying vec4 vC; void main(){ vUv = uv; vC = aB; vec4 mv = viewMatrix * vec4(aA.xyz, 1.0); mv.xy += position.xy * aA.w; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb, texture2D(uMap, vUv).a * vC.a); }'
    })), 7);

    this.bars = new QuadList(scene, 60, new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'attribute vec4 aA, aB; varying vec2 vUv; varying vec2 vF; void main(){ vUv = uv; vF = aB.xy; vec4 mv = viewMatrix * vec4(aA.xyz, 1.0); mv.xy += position.xy * vec2(aA.w, 0.13); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec2 vUv; varying vec2 vF; void main(){ vec2 e = min(vUv, 1.0 - vUv); float edge = step(0.18, e.y) * step(0.03, e.x);
        vec3 full = vF.y > 0.5 ? vec3(1.0, 0.22, 0.42) : vec3(1.0, 0.42, 0.12); vec3 c = mix(vec3(0.04, 0.01, 0.03), vUv.x < vF.x ? full * (0.75 + 0.6 * vUv.y) : vec3(0.12, 0.03, 0.06), edge); gl_FragColor = vec4(c, 0.92); }`
    }), 9);

    // Avatars pinned on summoned monsters so senders can find "their" creature.
    const [bc, bx] = canvasOf(BADGE_COLS * BADGE_PX, (BADGES / BADGE_COLS) * BADGE_PX);
    this.badgeCanvas = bc;
    this.badgeCtx = bx;
    this.badgeTex = toTexture(bc, { mip: false });
    this.badgeSlots = new Map();
    this.badgeDirty = false;
    this.badges = new QuadList(scene, BADGES, new THREE.ShaderMaterial({
      uniforms: { uMap: { value: this.badgeTex }, uGrid: { value: new THREE.Vector2(BADGE_COLS, BADGES / BADGE_COLS) } },
      transparent: true,
      depthWrite: false,
      vertexShader: 'attribute vec4 aA, aB; uniform vec2 uGrid; varying vec2 vUv; void main(){ vUv = vec2((aB.x + uv.x) / uGrid.x, 1.0 - (aB.y + 1.0 - uv.y) / uGrid.y); vec4 mv = viewMatrix * vec4(aA.xyz, 1.0); mv.xy += position.xy * aA.w; mv.z += aB.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; void main(){ vec4 c = texture2D(uMap, vUv); if (c.a < 0.05) discard; gl_FragColor = c; }'
    }), 6);

    // Projectile bodies.
    this.crackers = this.pool(merge([
      { g: cyl(0.09, 0.09, 0.4, 8), c: 0xe0242b, c2: 0x9a0f1c },
      { g: cyl(0.095, 0.095, 0.07, 8), c: 0xffcf4d, p: [0, 0.16, 0] },
      { g: cyl(0.095, 0.095, 0.07, 8), c: 0xffcf4d, p: [0, -0.16, 0] }
    ]), MAT.lacquer, 60);
    this.envelopes = this.pool(merge([
      { g: softBox(0.26, 0.38, 0.05, 0.02), c: 0xe3202c, c2: 0xb01020 },
      { g: cyl(0.07, 0.07, 0.06, 12), c: 0xffd45c, r: [Math.PI / 2, 0, 0] },
      { g: softBox(0.27, 0.05, 0.055, 0.02), c: 0xffd45c, p: [0, 0.1, 0] }
    ]), MAT.lacquer, 60);
    this.stamps = this.pool(merge([
      { g: softBox(0.5, 0.2, 0.5, 0.05), c: 0xd01f2e, c2: 0x8a0d1c, p: [0, -0.2, 0] },
      { g: cyl(0.1, 0.14, 0.34, 10), c: 0x7a4a2c, p: [0, 0.05, 0] },
      { g: ball(0.15, 10, 8), c: 0x9a6238, p: [0, 0.27, 0] }
    ]), MAT.lacquer, 10);
    // Honeycomb slippers, the ammunition of every angry aunt and of the Pha team.
    this.slippers = this.pool(merge([
      { g: softBox(0.24, 0.07, 0.56, 0.035), c: 0xf2d38a, c2: 0xb98a3c },
      { g: torus(0.12, 0.045, 7, 14, Math.PI), c: 0xf7dfa4, p: [0, 0.03, 0.08], s: [1, 0.9, 2.2] }
    ]), MAT.matte, 30);
    this.orbs = this.pool(ball(0.2, 12, 8), glowMat(0xff6a14, 1.5), 24);
    this.bubbles = [];
    this.bubbleTex = new Map();

    // Hearts fly from whoever taps Like into the hearth: the firewood of this show.
    this.hearts = [];
    this.heartQuads = new QuadList(scene, 70, new THREE.ShaderMaterial({
      uniforms: { uMap: { value: heartTexture() } },
      transparent: true,
      depthWrite: false,
      vertexShader: 'attribute vec4 aA, aB; varying vec2 vUv; varying vec4 vC; void main(){ vUv = uv; vC = aB; vec4 mv = viewMatrix * vec4(aA.xyz, 1.0); mv.xy += position.xy * aA.w; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; varying vec4 vC; void main(){ vec4 c = texture2D(uMap, vUv); if (c.a * vC.a < 0.03) discard; gl_FragColor = vec4(c.rgb * vC.rgb, c.a * vC.a); }'
    }), 8);

    // Shock rings on the ground.
    this.rings = [];
    const rg = new THREE.PlaneGeometry(1, 1);
    rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 7; i++) {
      const u = { uK: { value: 1 }, uC: { value: new THREE.Color() } };
      const r = mesh(rg, new THREE.ShaderMaterial(additive({
        uniforms: u,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform float uK; uniform vec3 uC; varying vec2 vUv; void main(){ float r = length(vUv) * 2.0; float a = smoothstep(0.62, 0.92, r) * smoothstep(1.0, 0.94, r) + 0.16 * smoothstep(1.0, 0.0, r); gl_FragColor = vec4(uC, a * (1.0 - uK) * (1.0 - uK)); }'
      })));
      r.visible = false;
      r.renderOrder = 2;
      scene.add(r);
      this.rings.push({ r, u, life: 0, dur: 1, size: 1 });
    }

    this.flashLight = new THREE.PointLight(0xffc46a, 0, 26, 1.4);
    this.flashLight.position.set(0, 6, -4);
    scene.add(this.flashLight);
    this.flashA = 0;
  }

  pool(geo, mat, max) {
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.frustumCulled = false;
    m.count = 0;
    this.scene.add(m);
    return m;
  }

  heart(x, y, z, tint = null, toFire = true) {
    if (this.hearts.length >= 70) return;
    _c.set(tint ?? [0xff4a78, 0xff7a4a, 0xffc24a][Math.floor(Math.random() * 3)]);
    this.hearts.push({ x: x + rand(-0.2, 0.2), y, z, t: 0, dur: rand(0.75, 1.15), s: rand(0.34, 0.52), side: rand(-0.8, 0.8), r: _c.r * 1.5, g: _c.g * 1.5, b: _c.b * 1.5, toFire });
  }

  after(delay, fn) { this.jobs.push({ at: this.time + delay, fn }); }

  light(hexColor, power, x = 0, y = 6, z = -4) {
    if (power < this.flashA * 0.7) return;
    this.flashLight.color.set(hexColor);
    this.flashLight.position.set(x, y, z);
    this.flashA = power;
  }

  ring(x, z, size, hexColor, dur = 0.7) {
    const slot = this.rings.find((r) => r.life <= 0) || this.rings[0];
    slot.life = dur;
    slot.dur = dur;
    slot.size = size;
    slot.u.uC.value.set(hexColor).multiplyScalar(1.8);
    slot.r.position.set(x, groundHeight(z) + 0.05, z);
    slot.r.visible = true;
  }

  burst(x, y, z, n, hexColor, { speed = 4, up = 1.5, life = 0.8, size = 0.2, grav = 7, power = 2, twinkle = 0, stretch = 0.7, delay = 0, drag = 0.8 } = {}) {
    const count = Math.ceil(n * this.density);
    _c.set(hexColor);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const u = Math.random() * 2 - 1;
      const s = speed * (0.35 + Math.random() * 0.75);
      const f = Math.sqrt(1 - u * u);
      const w = rand(0.75, 1.35) * power;
      this.sparks.emit(x, y, z, Math.cos(a) * f * s, u * s + up, Math.sin(a) * f * s, _c.r * w, _c.g * w, _c.b * w, { life: life * rand(0.6, 1.1), size: size * rand(0.7, 1.25), grav, drag, twinkle, stretch, delay });
    }
  }

  confetti(x, y, z, n, colors, { speed = 3.4, up = 3, size = 0.1, delay = 0 } = {}) {
    const count = Math.ceil(n * this.density);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * Math.sqrt(Math.random());
      this.scraps.emit(x, y, z, Math.cos(a) * s, up * rand(0.5, 1.2), Math.sin(a) * s, colors[i % colors.length], size * rand(0.7, 1.4), delay + Math.random() * 0.12);
    }
  }

  crackerPop(x, y, z, strength = 1) {
    this.burst(x, y, z, 16 * strength, 0xffb84a, { speed: 4.6, life: 0.5, size: 0.24, power: 2.6 });
    this.burst(x, y, z, 2, 0xffd9a0, { speed: 0.6, life: 0.14, size: 0.9, power: 1.6, grav: 0 });
    this.confetti(x, y, z, 11 * strength, [0xd81e2a, 0xf23a3a, 0xb3121f, 0xffc94d], { speed: 2.4, up: 2.4, size: 0.12 });
    this.light(0xffb060, 26 * strength, x, y + 1, z + 1);
  }

  /** kind: peony | willow | ring | heart. Everything after the rocket is pre-scheduled on the GPU. */
  firework(x, y, z, { color = null, kind = 'peony', size = 1, delay = 0, rocket = true } = {}) {
    // Long waits stay on the CPU: queued particles would be recycled by busier effects before they show.
    if (delay > 0) {
      this.after(delay, () => this.firework(x, y, z, { color, kind, size, rocket }));
      return;
    }
    const fuse = rocket ? 0.75 : 0;
    const hexColor = color ?? FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
    _c.set(hexColor);
    const [cr, cg, cb] = [_c.r, _c.g, _c.b];
    if (rocket) {
      const y0 = Math.max(1.5, y - 7);
      for (let i = 0; i < 20; i++) {
        const k = i / 20;
        this.sparks.emit(x + rand(-0.05, 0.05), y0 + (y - y0) * (1 - (1 - k) * (1 - k)), z, rand(-0.2, 0.2), -0.4, 0, 2.4, 1.5, 0.7, { life: 0.42, size: 0.2, grav: 1, delay: k * fuse });
      }
    }
    const at = fuse;
    const n = Math.round((kind === 'willow' ? 90 : 120) * size * this.density);
    for (let i = 0; i < n; i++) {
      let dx;
      let dy;
      let dz;
      if (kind === 'heart') {
        const a = (i / n) * Math.PI * 2;
        dx = Math.pow(Math.sin(a), 3);
        dy = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 15;
        dz = rand(-0.08, 0.08);
      } else if (kind === 'ring') {
        const a = (i / n) * Math.PI * 2;
        dx = Math.cos(a);
        dy = Math.sin(a) * 0.42;
        dz = Math.sin(a) * 0.9;
      } else {
        const u = Math.random() * 2 - 1;
        const a = Math.random() * Math.PI * 2;
        const f = Math.sqrt(1 - u * u);
        const shell = kind === 'willow' ? rand(0.5, 1) : rand(0.86, 1);
        dx = Math.cos(a) * f * shell;
        dy = u * shell;
        dz = Math.sin(a) * f * shell;
      }
      const s = (kind === 'willow' ? 5.2 : 6.6) * size;
      const white = Math.random() > 0.82 ? 1.2 : 0;
      const w = rand(1.5, 2.6);
      this.sparks.emit(x, y, z, dx * s, dy * s, dz * s, cr * w + white, cg * w + white, cb * w + white, {
        life: (kind === 'willow' ? 2.3 : 1.45) * rand(0.75, 1.1), size: 0.27 * size, grav: kind === 'willow' ? 1.7 : 1.1, drag: kind === 'willow' ? 1.35 : 1.9, twinkle: kind === 'willow' ? 0.8 : 0.35, stretch: 1, delay: at
      });
    }
    this.sparks.emit(x, y, z, 0, 0, 0, 2.2, 2, 1.7, { life: 0.3, size: 4.2 * size, grav: 0, delay: at });
    this.after(at, () => {
      this.light(hexColor, 46 * size, x * 0.5, y, z + 6);
      this.onSky?.(hexColor, 0.42 * size);
    });
  }

  /** Writes a viewer's name in sparks above the gate. */
  skyText(text, { y = 10.6, z = -13.5, width = 8.4, color = 0xffd45c, delay = 0, hold = 3.4 } = {}) {
    if (delay > 0) {
      this.after(delay, () => this.skyText(text, { y, z, width, color, hold }));
      return;
    }
    const pts = sampleText(text, Math.round(760 * this.density));
    let half = 0.5;
    for (const p of pts) half = Math.max(half, Math.abs(p[0]));
    const s = Math.min(width / (half * 2), 2.6);
    _c.set(color);
    const D = 3.4;
    for (const [px, py] of pts) {
      const w = rand(1.5, 2.5);
      const hot = Math.random() > 0.8 ? 0.9 : 0;
      this.sparks.emit(0, y, z, px * s * D, py * s * D, rand(-0.3, 0.3), _c.r * w + hot, _c.g * w + hot, _c.b * w + hot, { life: hold * rand(0.85, 1.1), size: 0.17, grav: 0.1, drag: D, twinkle: 0.45, delay: rand(0, 0.08) });
    }
    this.light(color, 55, 0, y - 2, z + 8);
    this.onSky?.(color, 0.7);
  }

  finale(seconds = 9) {
    const kinds = ['peony', 'willow', 'ring', 'peony', 'heart'];
    for (let s = 0, i = 0; s < seconds; s += rand(0.28, 0.5), i++) {
      this.after(s, () => this.firework(rand(-5, 5), rand(8.2, 12), rand(-18, -13), { kind: kinds[i % kinds.length], size: rand(0.8, 1.2) }));
    }
  }

  badge(name, url, ring) {
    const key = `${name}|${url || ''}`;
    let slot = this.badgeSlots.get(key);
    if (!slot) {
      if (this.badgeSlots.size >= BADGES) {
        let old = null;
        for (const [k, s] of this.badgeSlots) if (!old || s.used < old.s.used) old = { k, s };
        this.badgeSlots.delete(old.k);
        slot = { i: old.s.i };
      } else slot = { i: this.badgeSlots.size };
      slot.ok = false;
      slot.painted = false;
      this.badgeSlots.set(key, slot);
    }
    slot.used = this.time;
    if (!slot.painted || (!slot.ok && url && loadAvatar(url)?.status === 'ready')) {
      const cx = (slot.i % BADGE_COLS) * BADGE_PX;
      const cy = Math.floor(slot.i / BADGE_COLS) * BADGE_PX;
      this.badgeCtx.clearRect(cx, cy, BADGE_PX, BADGE_PX);
      slot.ok = paintAvatar(this.badgeCtx, url, name, cx + BADGE_PX / 2, cy + BADGE_PX / 2, BADGE_PX / 2 - 3, ring);
      slot.painted = true;
      this.badgeDirty = true;
    }
    return slot.i;
  }

  addBadge(name, url, x, y, z, size, ring = '#ff4a78', lift = 0.3) {
    const i = this.badge(name, url, ring);
    this.badges.add(x, y, z, size, i % BADGE_COLS, Math.floor(i / BADGE_COLS), lift);
  }

  /** Shadow leaning away from the fire at the origin. */
  shadow(x, z, size, strength = 1, y = null) {
    const d = Math.hypot(x, z) + 0.001;
    const push = clamp(size * 0.32, 0, 0.6);
    this.shadows.add(x + (x / d) * push, (y ?? groundHeight(z)) + 0.035, z + (z / d) * push, size * 1.25, size * 1.6, Math.atan2(x, z), 0, strength);
  }

  bubble(text) {
    if (!this.bubbleTex.has(text)) this.bubbleTex.set(text, bubbleTexture(text));
    return this.bubbleTex.get(text);
  }

  begin() {
    this.shadows.begin();
    this.glows.begin();
    this.bars.begin();
    this.badges.begin();
  }

  drawShots(shots, t) {
    const n = { cracker: 0, envelope: 0, stamp: 0, slipper: 0, orb: 0, bubble: 0 };
    for (const s of shots) {
      if (s.t < 0) continue;
      const k = clamp(s.t / s.dur, 0, 1);
      const x = s.from[0] + (s.to[0] - s.from[0]) * k;
      const z = s.from[2] + (s.to[2] - s.from[2]) * k;
      const y = s.from[1] + (s.to[1] - s.from[1]) * k + Math.sin(k * Math.PI) * (s.arc ?? 1.4);
      if (s.kind === 'cracker' && n.cracker < 60) {
        this.crackers.setMatrixAt(n.cracker++, trs([x, y, z], [t * 15 + s.id, 0, t * 9], s.big ? 1.9 : 1, _m));
        if (Math.random() < 0.55 * this.density) this.sparks.emit(x, y, z, rand(-0.5, 0.5), rand(0, 0.8), rand(-0.5, 0.5), 2.8, 1.5, 0.5, { life: 0.28, size: 0.16, grav: 2 });
      } else if (s.kind === 'envelope' && n.envelope < 60) {
        this.envelopes.setMatrixAt(n.envelope++, trs([x, y, z], [t * 7 + s.id, t * 5, 0.3], 1.1, _m));
      } else if (s.kind === 'stamp' && n.stamp < 10) {
        this.stamps.setMatrixAt(n.stamp++, trs([x, y, z], [k * 6.28, 0, 0.2], 1.35, _m));
      } else if (s.kind === 'slipper' && n.slipper < 30) {
        this.slippers.setMatrixAt(n.slipper++, trs([x, y, z], [t * 13 + s.id, t * 4, 0.4], 1.15, _m));
      } else if (s.kind === 'bubble') {
        let b = this.bubbles[n.bubble];
        if (!b) {
          b = mesh(new THREE.PlaneGeometry(2.6, 0.98), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
          b.renderOrder = 9;
          this.scene.add(b);
          this.bubbles.push(b);
        }
        const tex = this.bubble(s.text || 'Bao giờ cưới?');
        if (b.material.map !== tex) {
          b.material.map = tex;
          b.material.needsUpdate = true;
        }
        b.position.set(x, y, z);
        b.quaternion.copy(this.camera.quaternion);
        b.scale.setScalar(0.55 + 0.5 * Math.min(1, k * 4));
        b.visible = true;
        n.bubble++;
      } else if (n.orb < 24) {
        const hot = s.kind === 'fire';
        if (hot) this.orbs.setMatrixAt(n.orb++, trs([x, y, z], [t * 5, t * 7, 0], 1.25 + Math.sin(t * 30) * 0.15, _m));
        this.glows.add(x, y, z, hot ? 3.2 : 0.95, 1.7, hot ? 0.6 : 0.85, hot ? 0.12 : 0.3, 0.95);
        for (let i = hot ? 3 : 1; i > 0; i--) if (Math.random() < 0.9 * this.density) this.sparks.emit(x, y, z, rand(-0.7, 0.7), rand(-0.2, 1), rand(-0.7, 0.7), 2.4, rand(0.7, 1.3), 0.2, { life: 0.42, size: hot ? 0.55 : 0.18, grav: -1 });
      }
    }
    for (const [m, c] of [[this.crackers, n.cracker], [this.envelopes, n.envelope], [this.stamps, n.stamp], [this.slippers, n.slipper], [this.orbs, n.orb]]) {
      m.count = c;
      m.visible = c > 0;
      m.instanceMatrix.needsUpdate = true;
    }
    for (let i = n.bubble; i < this.bubbles.length; i++) this.bubbles[i].visible = false;
  }

  end(dt, t, light = 1) {
    this.time = t;
    if (this.jobs.length > 0) {
      const due = this.jobs.filter((j) => j.at <= t);
      if (due.length > 0) {
        this.jobs = this.jobs.filter((j) => j.at > t);
        for (const j of due) j.fn();
      }
    }
    this.heartQuads.begin();
    for (const h of this.hearts) {
      h.t += dt;
      const k = clamp(h.t / h.dur, 0, 1);
      const e = k * k;
      const tx = h.toFire ? 0 : h.x + h.side;
      const ty = h.toFire ? 0.6 : h.y + 2.2;
      const tz = h.toFire ? 0.9 : h.z;
      const y = h.y + (ty - h.y) * e + Math.sin(k * Math.PI) * 1.25;
      this.heartQuads.add(h.x + (tx - h.x) * e + Math.sin(k * 7) * 0.12, y, h.z + (tz - h.z) * e, h.s * Math.min(1, k * 6) * (1 - 0.35 * k), h.r, h.g, h.b, Math.min(1, (1 - k) * 5));
      if (k >= 1 && h.toFire && Math.random() < 0.7) this.sparks.emit(rand(-0.5, 0.5), 0.5, 1.1, rand(-0.6, 0.6), rand(1.6, 3.2), rand(0, 0.8), 2.6, 1.2, 0.3, { life: 0.7, size: 0.2, grav: -0.5 });
    }
    this.hearts = this.hearts.filter((h) => h.t < h.dur);
    this.heartQuads.end();
    this.sparks.update(t);
    this.scraps.update(t, light);
    this.shadows.end();
    this.glows.end();
    this.bars.end();
    this.badges.end();
    if (this.badgeDirty) {
      this.badgeTex.needsUpdate = true;
      this.badgeDirty = false;
    }
    for (const r of this.rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      const k = 1 - clamp(r.life / r.dur, 0, 1);
      r.u.uK.value = k;
      r.r.scale.setScalar(r.size * (0.15 + 0.85 * (1 - Math.pow(1 - k, 3))));
      r.r.visible = r.life > 0;
    }
    this.flashA = Math.max(0, this.flashA - dt * Math.max(30, this.flashA * 5));
    this.flashLight.intensity = this.flashA;
  }

  clear() { this.jobs = []; }
}
