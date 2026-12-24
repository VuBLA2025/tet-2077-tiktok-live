// HDR post chain: multi-level bloom, filmic tone map, vignette and dithering in one composite.
import { THREE } from './kit.js?v=30';

const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

function pass(fragmentShader, uniforms, extra = {}) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...extra });
}

export class PostChain {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.cam = new THREE.Camera();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(g);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.levels = [];
    this.bloom = true;

    this.bright = pass(`uniform sampler2D tA; uniform vec2 uPx; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tA, vUv + uPx * vec2(-1.0, -1.0)).rgb + texture2D(tA, vUv + uPx * vec2(1.0, -1.0)).rgb + texture2D(tA, vUv + uPx * vec2(-1.0, 1.0)).rgb + texture2D(tA, vUv + uPx * vec2(1.0, 1.0)).rgb;
      c = min(c * 0.25, vec3(9.0)); float l = max(c.r, max(c.g, c.b)); float k = max(0.0, l - 0.95); k = k * k / (k + 0.5); gl_FragColor = vec4(c * (k / max(l, 1e-4)), 1.0); }`,
      { tA: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.down = pass(`uniform sampler2D tA; uniform vec2 uPx; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tA, vUv).rgb * 4.0; c += texture2D(tA, vUv + uPx * vec2(-1.0, -1.0)).rgb; c += texture2D(tA, vUv + uPx * vec2(1.0, -1.0)).rgb; c += texture2D(tA, vUv + uPx * vec2(-1.0, 1.0)).rgb; c += texture2D(tA, vUv + uPx * vec2(1.0, 1.0)).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }`,
      { tA: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.up = pass(`uniform sampler2D tA; uniform vec2 uPx; uniform float uK; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tA, vUv).rgb * 4.0; c += (texture2D(tA, vUv + uPx * vec2(-1.0, 0.0)).rgb + texture2D(tA, vUv + uPx * vec2(1.0, 0.0)).rgb + texture2D(tA, vUv + uPx * vec2(0.0, -1.0)).rgb + texture2D(tA, vUv + uPx * vec2(0.0, 1.0)).rgb) * 2.0;
      c += texture2D(tA, vUv + uPx * vec2(-1.0, -1.0)).rgb + texture2D(tA, vUv + uPx * vec2(1.0, -1.0)).rgb + texture2D(tA, vUv + uPx * vec2(-1.0, 1.0)).rgb + texture2D(tA, vUv + uPx * vec2(1.0, 1.0)).rgb; gl_FragColor = vec4(c / 16.0 * uK, 1.0); }`,
      { tA: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.compU = {
      tScene: { value: null }, tBloom: { value: null }, uBloom: { value: 0.42 }, uExposure: { value: 1.2 }, uVig: { value: 0.42 },
      uTime: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uDanger: { value: 0 }, uCold: { value: 0 }, uAlpha: { value: 0 }, uPx: { value: new THREE.Vector2() }
    };
    this.comp = pass(`uniform sampler2D tScene, tBloom; uniform float uBloom, uExposure, uVig, uTime, uDanger, uCold, uAlpha; uniform vec3 uTint; varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
      void main(){ vec4 s = texture2D(tScene, vUv); vec3 c = s.rgb + texture2D(tBloom, vUv).rgb * uBloom;
        c = aces(c * uExposure * uTint * 0.82);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.08);
        vec2 q = vUv - vec2(0.5, 0.47); float v = smoothstep(0.32, 0.86, length(q * vec2(1.0, 0.92)));
        c *= 1.0 - v * uVig * (1.0 - uAlpha);
        c = mix(c, vec3(0.75, 0.02, 0.02), v * uDanger * 0.62 * (1.0 - uAlpha)); c = mix(c, vec3(0.45, 0.85, 1.0), v * uCold * 0.5 * (1.0 - uAlpha));
        c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        c += (hash(gl_FragCoord.xy) - 0.5) / 160.0 * (1.0 - uAlpha);
        // Glow has colour but no coverage; colour above alpha is invalid data for streaming apps that un-premultiply.
        c = clamp(c, 0.0, 1.0);
        gl_FragColor = vec4(c, mix(1.0, max(clamp(s.a, 0.0, 1.0), max(c.r, max(c.g, c.b))), uAlpha)); }`, this.compU);
  }

  setSize(w, h, { samples = 4, bloom = true } = {}) {
    this.dispose();
    this.bloom = bloom;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: true });
    this.levels = [];
    let lw = Math.max(8, Math.round(w / 4));
    let lh = Math.max(8, Math.round(h / 4));
    for (let i = 0; i < (bloom ? 5 : 1); i++) {
      this.levels.push(new THREE.WebGLRenderTarget(lw, lh, { type: THREE.HalfFloatType, depthBuffer: false }));
      lw = Math.max(4, lw >> 1);
      lh = Math.max(4, lh >> 1);
    }
  }

  dispose() {
    this.rt?.dispose();
    for (const l of this.levels) l.dispose();
  }

  draw(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
  }

  render(scene, camera, transparent) {
    const r = this.renderer;
    r.setRenderTarget(this.rt);
    r.setClearColor(0x000000, transparent ? 0 : 1);
    r.clear();
    r.render(scene, camera);
    const auto = r.autoClear;
    r.autoClear = false;
    if (this.bloom) {
      this.bright.uniforms.tA.value = this.rt.texture;
      this.bright.uniforms.uPx.value.set(1 / this.rt.width, 1 / this.rt.height);
      this.draw(this.bright, this.levels[0]);
      for (let i = 1; i < this.levels.length; i++) {
        this.down.uniforms.tA.value = this.levels[i - 1].texture;
        this.down.uniforms.uPx.value.set(1 / this.levels[i - 1].width, 1 / this.levels[i - 1].height);
        this.draw(this.down, this.levels[i]);
      }
      for (let i = this.levels.length - 1; i > 0; i--) {
        this.up.uniforms.tA.value = this.levels[i].texture;
        this.up.uniforms.uPx.value.set(1 / this.levels[i].width, 1 / this.levels[i].height);
        this.up.uniforms.uK.value = 0.86;
        this.draw(this.up, this.levels[i - 1]);
      }
    }
    this.compU.tScene.value = this.rt.texture;
    this.compU.tBloom.value = this.levels[0].texture;
    this.compU.uAlpha.value = transparent ? 1 : 0;
    this.draw(this.comp, null);
    r.autoClear = auto;
  }
}
