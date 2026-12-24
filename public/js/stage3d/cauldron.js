// The star of the show: bronze cauldron, floating cakes, shader fire, steam and shield.
import { THREE, MAT, additive, ball, box, clamp, cyl, damp, lathe, merge, mesh, seeded, softBox, torus, trs } from './kit.js?v=30';
import { smokeTexture } from './textures.js?v=30';

const NOISE = /* glsl */ `
  float h2(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return n2(p) * 0.55 + n2(p * 2.1 + 3.7) * 0.3 + n2(p * 4.3 + 9.1) * 0.15; }`;

function cakeGeometry() {
  const parts = [{ g: softBox(0.66, 0.3, 0.66, 0.07), c: 0x5ea83c, c2: 0x2c6424 }];
  for (const o of [-0.13, 0.13]) {
    parts.push({ g: box(0.035, 0.315, 0.675), c: 0xf4e3a0, p: [o, 0, 0] });
    parts.push({ g: box(0.675, 0.315, 0.035), c: 0xf4e3a0, p: [0, 0, o] });
  }
  for (const s of [-1, 1]) parts.push({ g: box(0.4, 0.012, 0.05), c: 0x3d7d2c, p: [s * 0.1, 0.152, s * 0.2], r: [0, 0.7 * s, 0] });
  return merge(parts);
}

export class Cauldron {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    this.fire = 0.4;
    this.cook = 0;
    this.shieldA = 0;
    this.kick = 0;
    this.lit = 1;

    // Body.
    const iron = [
      { g: lathe([[0.01, 0.42], [0.72, 0.43], [1.12, 0.62], [1.34, 1.0], [1.37, 1.34], [1.26, 1.66], [1.24, 1.74]], 40), c: 0x8a5a3a, c2: 0x2c1c18 }
    ];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      iron.push({ g: cyl(0.12, 0.16, 0.7, 8), c: 0x5a3a2a, c2: 0x241612, p: [Math.cos(a) * 1.0, 0.32, Math.sin(a) * 1.0], r: [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2] });
    }
    this.body = mesh(merge(iron), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55, side: THREE.DoubleSide }));
    this.root.add(this.body);

    const gold = [
      { g: lathe([[1.2, 1.72], [1.38, 1.74], [1.44, 1.82], [1.4, 1.92], [1.26, 1.92], [1.18, 1.84]], 44), c: 0xf3b950, c2: 0x9a5f1c },
      { g: torus(1.352, 0.035, 6, 48), c: 0xf6c25a, p: [0, 1.06, 0], r: [Math.PI / 2, 0, 0] },
      { g: torus(1.365, 0.035, 6, 48), c: 0xf6c25a, p: [0, 1.46, 0], r: [Math.PI / 2, 0, 0] }
    ];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      gold.push({ g: new THREE.TetrahedronGeometry(0.115), c: 0xffd070, p: [Math.cos(a) * 1.355, 1.26, Math.sin(a) * 1.355], r: [0.6, -a, 0.78] });
    }
    for (const s of [-1, 1]) {
      gold.push({ g: torus(0.3, 0.075, 8, 20, Math.PI), c: 0xd99a3a, p: [s * 1.38, 1.5, 0], r: [0, 0, s * -Math.PI / 2] });
      gold.push({ g: ball(0.13, 8, 6), c: 0xffd070, p: [s * 1.36, 1.8, 0] }, { g: ball(0.13, 8, 6), c: 0xffd070, p: [s * 1.36, 1.2, 0] });
    }
    this.root.add(mesh(merge(gold), MAT.metal));

    // Broth.
    this.brothU = { uTime: { value: 0 }, uHeat: { value: 0.4 }, uCook: { value: 0 }, uLit: { value: 1 } };
    const broth = mesh(new THREE.CircleGeometry(1.24, 40), new THREE.ShaderMaterial({
      uniforms: this.brothU,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime, uHeat, uCook, uLit; varying vec2 vP; ${NOISE}
        void main(){ float r = length(vP); float n = fbm(vP * 3.0 + vec2(uTime * 0.25, -uTime * 0.18));
        vec2 g = vP * 6.0; vec2 id = floor(g); vec2 f = fract(g) - 0.5; float s = h2(id);
        float life = fract(uTime * (0.5 + s) + s * 7.0); float bub = smoothstep(0.05, 0.0, abs(length(f) - life * 0.42)) * (1.0 - life) * step(1.0 - uHeat * 0.85, s);
        vec3 c = mix(vec3(0.20, 0.34, 0.10), vec3(0.36, 0.30, 0.07), uCook); c *= 0.7 + n * 0.8;
        c += vec3(0.95, 0.85, 0.45) * bub * 0.8; c += vec3(1.0, 0.42, 0.1) * smoothstep(0.85, 1.24, r) * 0.5 * uHeat;
        gl_FragColor = vec4(c * uLit, 1.0); }`
    }), [0, 1.68, 0], [-Math.PI / 2, 0, 0]);
    this.root.add(broth);

    // Cakes.
    this.cakeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 });
    const spots = [[0, 0.02, 0.1], [0.62, 0, 0.22], [-0.62, 0, 0.2], [0.34, 0, -0.52], [-0.36, 0, -0.5], [0.02, 0.16, -0.22], [0.36, 0, 0.72], [-0.34, 0, 0.74]];
    this.cakes = new THREE.InstancedMesh(cakeGeometry(), this.cakeMat, spots.length);
    this.cakeSpots = spots;
    this.cakes.frustumCulled = false;
    this.root.add(this.cakes);

    // Holographic rim ring, the "2077" part of the pot. Colour follows remaining health.
    this.ringU = { uTime: { value: 0 }, uCol: { value: new THREE.Color(0.2, 1.6, 2.0) }, uA: { value: 1 } };
    const ringMat = new THREE.ShaderMaterial(additive({
      uniforms: this.ringU,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uTime, uA; uniform vec3 uCol; varying vec2 vUv; void main(){ float d = step(0.16, fract(vUv.x * 12.0 + uTime * 0.18)); float s = 0.65 + 0.35 * sin(vUv.x * 44.0 - uTime * 5.0); gl_FragColor = vec4(uCol * (0.5 + s), d * uA); }'
    }));
    this.ring = mesh(torus(1.66, 0.035, 6, 90), ringMat, [0, 2.02, 0], [Math.PI / 2, 0, 0]);
    this.root.add(this.ring);

    // Logs, hearth stones, embers.
    const r = seeded(8);
    const wood = [];
    const emberParts = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.2;
      const d = 1.12 + r() * 0.25;
      const p = [Math.cos(a) * d, 0.15 + r() * 0.07, Math.sin(a) * d];
      wood.push({ g: cyl(0.12, 0.14, 1.15, 7), c: 0x6a3c22, c2: 0x2a150d, p, r: [0, -a, Math.PI / 2 - 0.16] });
      emberParts.push({ g: ball(0.15, 8, 6), c: 0xffffff, p: [Math.cos(a) * (d - 0.55), 0.24, Math.sin(a) * (d - 0.55)], s: [1.3, 0.8, 1.3] });
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      wood.push({ g: softBox(0.5, 0.52, 0.5, 0.14), c: 0x7d6a60, c2: 0x2a1c18, p: [Math.cos(a) * 1.02, 0.25, Math.sin(a) * 1.02], r: [0, a, 0] });
    }
    this.root.add(mesh(merge(wood), MAT.matte));
    this.emberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.8, 0.15) });
    this.root.add(mesh(merge(emberParts), this.emberMat));

    // Fire sheets: camera-facing planes hugging the front half of the pot.
    const N = 15;
    const fg = new THREE.PlaneGeometry(1, 1, 1, 1);
    fg.translate(0, 0.5, 0);
    const at = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const a = Math.PI * (-0.12 + (i / (N - 1)) * 1.24);
      const d = 1.0 + (i % 3) * 0.13;
      at.set([Math.cos(a) * d * 1.06, Math.sin(a) * d * 0.95, 0.72 + r() * 0.5, r() * 20], i * 4);
    }
    fg.setAttribute('aF', new THREE.InstancedBufferAttribute(at, 4));
    this.fireU = { uTime: { value: 0 }, uFire: { value: 0.4 } };
    this.flames = new THREE.InstancedMesh(fg, new THREE.ShaderMaterial(additive({
      uniforms: this.fireU,
      vertexShader: `attribute vec4 aF; uniform float uFire; varying vec2 vUv; varying float vS;
        void main(){ vUv = uv; vS = aF.w; vec4 mv = viewMatrix * vec4(aF.x, 0.06, aF.y, 1.0); float h = aF.z * (0.55 + uFire * 1.5);
        mv.xy += position.xy * vec2(0.95 + uFire * 0.35, h); mv.z += 0.1; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uTime, uFire; varying vec2 vUv; varying float vS; ${NOISE}
        void main(){ vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y); float t = uTime * 1.7 + vS;
        p.x += (fbm(vec2(p.y * 2.0 - t, vS)) - 0.5) * 0.7 * p.y;
        float n = fbm(vec2(p.x * 1.9 + vS, p.y * 2.0 - t * 1.3));
        float body = 1.0 - smoothstep(0.0, 1.0, abs(p.x) / max(0.08, 0.95 - p.y * 0.8));
        float f = clamp(body * 1.25 - p.y * 0.95 + (n - 0.5) * 1.15, 0.0, 1.0) * smoothstep(0.0, 0.1, p.y + 0.06);
        vec3 c = mix(vec3(0.55, 0.04, 0.0), vec3(0.95, 0.26, 0.02), smoothstep(0.08, 0.5, f)); c = mix(c, vec3(1.25, 0.74, 0.2), smoothstep(0.55, 1.0, f));
        gl_FragColor = vec4(c, smoothstep(0.0, 0.32, f) * (0.38 + 0.34 * uFire)); }`
    })), N);
    this.flames.frustumCulled = false;
    this.root.add(this.flames);

    // Steam column.
    const S = 30;
    const sg = new THREE.PlaneGeometry(1, 1);
    const ss = new Float32Array(S * 4);
    for (let i = 0; i < S; i++) ss.set([r(), i / S, r(), r()], i * 4);
    sg.setAttribute('aS', new THREE.InstancedBufferAttribute(ss, 4));
    this.steamU = { uTime: { value: 0 }, uMap: { value: smokeTexture() }, uAmt: { value: 0.4 }, uTint: { value: new THREE.Color(1, 0.86, 0.72) } };
    this.steam = new THREE.InstancedMesh(sg, new THREE.ShaderMaterial({
      uniforms: this.steamU,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 aS; uniform float uTime; varying vec2 vUv; varying float vK;
        void main(){ vUv = uv; float k = fract(aS.y + uTime * (0.1 + aS.w * 0.07)); vK = k; float a = aS.x * 6.283 + uTime * 0.25;
        vec3 c = vec3(cos(a) * (0.35 + k * 0.8) * aS.z, 1.8 + k * 2.9, sin(a) * (0.35 + k * 0.6) * aS.z - k * 0.8); c.x += sin(uTime * 0.6 + aS.w * 9.0) * k * 0.5;
        float r = a * 1.3; vec2 q = mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy; vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += q * (0.8 + k * 1.5); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'uniform sampler2D uMap; uniform float uAmt; uniform vec3 uTint; varying vec2 vUv; varying float vK; void main(){ float a = texture2D(uMap, vUv).a * smoothstep(0.0, 0.16, vK) * (1.0 - vK) * uAmt; gl_FragColor = vec4(uTint, a); }'
    }), S);
    this.steam.frustumCulled = false;
    this.steam.renderOrder = 6;
    this.root.add(this.steam);

    // Shield dome.
    this.shieldU = { uTime: { value: 0 }, uA: { value: 0 }, uHit: { value: 0 }, uCol: { value: new THREE.Color(0.3, 1.1, 1.9) } };
    this.shield = mesh(new THREE.SphereGeometry(2.25, 40, 22, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.ShaderMaterial(additive({
      uniforms: this.shieldU,
      side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP = position; vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform float uTime, uA, uHit; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        float hexd(vec2 p){ p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
        void main(){ float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
        vec2 q = vec2(atan(vP.z, vP.x) * 3.4, vP.y * 2.4) * 1.6; vec2 s = vec2(1.0, 1.7320508); vec2 a = mod(q, s) - s * 0.5; vec2 b = mod(q - s * 0.5, s) - s * 0.5; vec2 g = dot(a, a) < dot(b, b) ? a : b;
        float e = smoothstep(0.4, 0.5, hexd(g)); float w = 0.5 + 0.5 * sin(vP.y * 5.0 - uTime * 4.0);
        gl_FragColor = vec4(uCol * (1.0 + uHit * 2.0), (fr * 0.85 + e * (0.16 + 0.26 * w)) * uA); }`
    })), [0, 0.2, 0]);
    this.shield.visible = false;
    this.root.add(this.shield);

    this.light = new THREE.PointLight(0xff8a3a, 20, 15, 1.6);
    this.light.position.set(0, 3.5, 0.9);
    this.front = new THREE.PointLight(0xff8a3c, 5, 6, 1.6);
    this.front.position.set(0, 0.7, 2.35);
    this.root.add(this.light, this.front);
  }

  hit(strength = 1) {
    this.kick = Math.min(1.2, this.kick + 0.4 * strength);
    this.shieldU.uHit.value = 1;
  }

  /** fire 0..1, cook 0..1, hp 0..1 */
  update(dt, t, { fire, cook, hp, shield, alive, frozen }) {
    this.fire = damp(this.fire, alive ? fire : 0, 2.6, dt);
    this.cook = damp(this.cook, cook, 2, dt);
    this.lit = damp(this.lit, alive ? 1 : 0.18, 1.6, dt);
    const flick = 0.86 + Math.sin(t * 13) * 0.07 + Math.sin(t * 27.3) * 0.05 + Math.sin(t * 7.1) * 0.05;
    const f = this.fire;

    this.kick = Math.max(0, this.kick - dt * 3.4);
    this.root.rotation.z = Math.sin(t * 34) * 0.035 * this.kick;
    this.root.position.x = Math.sin(t * 41) * 0.05 * this.kick;

    this.fireU.uTime.value = t;
    this.fireU.uFire.value = f * (0.9 + 0.1 * flick) + 0.02;
    this.flames.visible = f > 0.015;
    this.emberMat.color.setRGB(0.2 + 1.9 * f * flick, 0.04 + 0.42 * f * flick, 0.02 + 0.06 * f);
    this.light.intensity = (4 + 25 * f) * flick;
    this.front.intensity = (0.8 + 5.5 * f) * flick;
    if (frozen) {
      this.light.color.setHex(0x6fc6ff);
      this.steamU.uTint.value.setRGB(0.7, 0.9, 1.1);
    } else {
      this.light.color.setHex(0xff8a3a);
      this.steamU.uTint.value.setRGB(1, 0.86, 0.72);
    }

    this.brothU.uTime.value = t;
    this.brothU.uHeat.value = f;
    this.brothU.uCook.value = this.cook;
    this.brothU.uLit.value = this.lit * (0.45 + f * 0.75);
    this.steamU.uTime.value = t;
    this.steamU.uAmt.value = (0.06 + f * 0.13) * (0.5 + this.cook * 0.6);

    const m = this._m || (this._m = new THREE.Matrix4());
    this.cakeSpots.forEach(([x, y, z], i) => {
      const bob = Math.sin(t * (1.6 + f * 2.4) + i * 1.9) * (0.018 + f * 0.045);
      trs([x * 0.94, 1.76 + y + bob, z * 0.94], [bob * 1.6, i * 0.7 + Math.sin(t * 0.3 + i) * 0.1, bob * 1.3], 0.94, m);
      this.cakes.setMatrixAt(i, m);
    });
    this.cakes.instanceMatrix.needsUpdate = true;
    // Leaves darken from fresh green to well-cooked olive.
    this.cakeMat.color.setRGB(1 + this.cook * 0.25, 1 - this.cook * 0.18, 1 - this.cook * 0.42);

    this.ringU.uTime.value = t;
    const c = this.ringU.uCol.value;
    if (hp > 0.55) c.setRGB(0.15, 1.25, 1.6);
    else if (hp > 0.3) c.setRGB(1.9, 1.0, 0.15);
    else c.setRGB(2.4 + Math.sin(t * 9) * 0.8, 0.22, 0.16);
    this.ringU.uA.value = alive ? 1 : 0.15;
    this.ring.rotation.z = t * 0.25;
    this.ring.position.y = 2.02 + Math.sin(t * 1.4) * 0.03;

    this.shieldA = damp(this.shieldA, shield ? 1 : 0, 5, dt);
    this.shield.visible = this.shieldA > 0.02;
    this.shieldU.uTime.value = t;
    this.shieldU.uA.value = clamp(this.shieldA, 0, 1);
    this.shieldU.uHit.value = Math.max(0, this.shieldU.uHit.value - dt * 3);
  }
}
