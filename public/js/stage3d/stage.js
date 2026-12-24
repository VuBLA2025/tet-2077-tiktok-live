// Three.js r188 (WebGL2). Owns the renderer, the camera director and every visual reaction to game events.
import { THREE, clamp, damp, rand } from './kit.js?v=30';
import { Environment, YARD } from './environment.js?v=30';
import { Cauldron } from './cauldron.js?v=30';
import { PostChain } from './post.js?v=30';
import { Effects } from './effects.js?v=30';
import { Crowd, Podium, Thrones } from './actors.js?v=30';
import { Monsters } from './monsters.js?v=30';
import { Summons } from './summons.js?v=30';

const TIERS = [
  { name: 'high', scale: 1, samples: 4, bloom: true, density: 1 },
  { name: 'medium', scale: 0.8, samples: 4, bloom: true, density: 0.8 },
  { name: 'low', scale: 0.66, samples: 0, bloom: true, density: 0.55 },
  { name: 'min', scale: 0.5, samples: 0, bloom: false, density: 0.4 }
];
const MAX_PIXELS = 1080 * 1920;
const REF_ASPECT = 9 / 16;

const WIDE = { pos: [0, 9.2, 13.6], look: [0, 3.15, -8.4], fov: 50 };
const RED_PAPER = [0xd81e2a, 0xf23a3a, 0xb3121f, 0xffc94d];

export class Stage3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.setPixelRatio(1);
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, REF_ASPECT, 0.1, 160);
    this.transparent = false;
    this.mode = 'auto';
    this.tier = 0;
    this.fps = 60;
    this.slow = 0;
    this.smooth = 0;
    this.shake = 0;
    this.lost = false;
    this.t = 0;
    this.cam = { pos: new THREE.Vector3(...WIDE.pos), look: new THREE.Vector3(...WIDE.look), fov: WIDE.fov };
    this.shot = null;
    this.shotQueue = [];
    this.nextCut = 0;
    this._v = new THREE.Vector3();
    this._w = new THREE.Vector3();
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.resize(true);
    });
  }

  build() {
    this.buildReflections();
    this.env = new Environment(this.scene);
    this.pot = new Cauldron(this.scene);
    this.fx = new Effects(this.scene);
    this.fx.camera = this.camera;
    this.fx.onSky = (color, amount) => this.env.skyFlash(color, amount * 0.4);
    this.crowd = new Crowd(this.scene);
    this.thrones = new Thrones(this.scene);
    this.podium = new Podium(this.scene);
    this.monsters = new Monsters(this.scene);
    this.summons = new Summons(this.scene);
    this.monsters.warm();
    this.summons.warm();
    this.post = new PostChain(this.renderer);
    this.resize(true);
    this.warmUp();
  }

  /** Small emissive set rendered into an environment map: gives lacquer and gold something to reflect. */
  buildReflections() {
    const pm = new THREE.PMREMGenerator(this.renderer);
    const set = new THREE.Scene();
    set.background = new THREE.Color(0x1a1430);
    const lamps = [[0, -3, 6, 0xff7a2a, 9, 4], [-6, 4, -4, 0xff4a2a, 7, 2.4], [6, 4, -4, 0xffb04a, 7, 2.4], [0, 8, 0, 0x5a6cff, 2.4, 7], [0, 2, -9, 0xff9a4a, 5, 3], [4, 7, 8, 0xffe2b8, 5, 2.2]];
    for (const [x, y, z, c, power, r] of lamps) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(power) }));
      m.position.set(x, y, z);
      set.add(m);
    }
    this.scene.environment = pm.fromScene(set, 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pm.dispose();
  }

  /** Draw every model once off screen so the first big gift does not stall on shader and buffer uploads. */
  warmUp() {
    const hidden = [];
    this.scene.traverse((o) => {
      if (o.visible === false) hidden.push(o);
      o.visible = true;
    });
    const counts = [];
    this.scene.traverse((o) => {
      if (o.isInstancedMesh && o.count === 0) {
        counts.push(o);
        o.count = 1;
      }
    });
    const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
    this.renderer.setRenderTarget(rt);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    rt.dispose();
    for (const o of counts) o.count = 0;
    for (const o of hidden) o.visible = false;
  }

  // ---------------------------------------------------------------- quality

  setQuality(mode) {
    this.mode = ['auto', 'high', 'medium', 'low'].includes(mode) ? mode : 'auto';
    const wanted = this.mode === 'auto' ? 0 : TIERS.findIndex((x) => x.name === this.mode);
    this.slow = 0;
    if (wanted !== this.tier) {
      this.tier = wanted;
      this.resize(true);
    }
  }

  setTransparent(on) {
    this.transparent = Boolean(on);
    this.env.setVisible(!this.transparent);
  }

  setPetals(level) { this.env.setPetalLevel(level); }

  resize(force = false) {
    const rect = this.canvas.getBoundingClientRect();
    const tier = TIERS[this.tier];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = Math.max(16, rect.width * dpr);
    let h = Math.max(16, rect.height * dpr);
    const k = Math.min(1, Math.sqrt(MAX_PIXELS / (w * h))) * tier.scale;
    w = Math.round(w * k);
    h = Math.round(h * k);
    if (!force && w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h, false);
    this.post.setSize(w, h, { samples: tier.samples, bloom: tier.bloom });
    this.post.compU.uBloom.value = tier.bloom ? 0.42 : 0;
    this.fx.density = tier.density;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Steps quality down when frames stay slow, so the broadcast never stutters. Never steps back up by itself. */
  watchFrameRate(realDt) {
    if (realDt <= 0 || realDt > 0.5) return;
    this.smooth = this.smooth ? this.smooth + (realDt - this.smooth) * 0.04 : realDt;
    this.fps = 1 / this.smooth;
    if (this.mode !== 'auto' || this.t < 5) return;
    this.slow = this.fps < 42 ? this.slow + realDt : Math.max(0, this.slow - realDt * 2);
    if (this.slow > 3.5 && this.tier < TIERS.length - 1) {
      this.tier += 1;
      this.slow = 0;
      this.smooth = 0;
      this.resize(true);
    }
  }

  // ---------------------------------------------------------------- camera

  /** Queue a camera move. `rank` decides who wins when two moments collide. */
  cut(shot) {
    const now = this.t;
    if (this.shot && now < this.shot.end) {
      if (shot.rank <= this.shot.rank) return;
    } else if (now < this.nextCut && shot.rank < 3) return;
    this.shot = { ...shot, start: now, end: now + shot.dur };
    this.nextCut = now + shot.dur + 4.5;
  }

  aim(dt) {
    let { pos, look, fov } = WIDE;
    let rate = 2.3;
    if (this.shot) {
      if (this.t >= this.shot.end) {
        this.shot = null;
        if (this.shotQueue.length > 0) this.cut(this.shotQueue.shift());
      } else {
        const s = typeof this.shot.at === 'function' ? this.shot.at() : this.shot;
        if (s) {
          ({ pos, look } = s);
          fov = s.fov ?? 50;
          rate = this.shot.rate ?? 3.4;
        }
      }
    }
    const t = this.t;
    const c = this.cam;
    for (const [i, k] of ['x', 'y', 'z'].entries()) {
      c.pos[k] = damp(c.pos[k], pos[i], rate, dt);
      c.look[k] = damp(c.look[k], look[i], rate, dt);
    }
    c.fov = damp(c.fov, fov, rate, dt);
    this.shake = Math.max(0, this.shake - dt * 1.9);
    const sh = this.shake * this.shake;
    this.camera.position.set(c.pos.x + Math.sin(t * 0.23) * 0.42 + Math.sin(t * 61) * 0.11 * sh, c.pos.y + Math.sin(t * 0.31) * 0.16 + Math.sin(t * 73) * 0.1 * sh, c.pos.z);
    this.camera.lookAt(c.look.x + Math.sin(t * 47) * 0.1 * sh, c.look.y + Math.sin(t * 53) * 0.1 * sh, c.look.z);
    // Keep the same width of yard in frame on windows narrower than 9:16.
    const aspect = this.camera.aspect;
    const half = Math.tan((c.fov * Math.PI) / 360);
    const v = aspect < REF_ASPECT ? (Math.atan((half * REF_ASPECT) / aspect) * 360) / Math.PI : c.fov;
    if (Math.abs(v - this.camera.fov) > 1e-3) {
      this.camera.fov = v;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
  }

  project(x, y, z) {
    this._v.set(x, y, z).project(this.camera);
    return { x: this._v.x * 0.5 + 0.5, y: 0.5 - this._v.y * 0.5, on: this._v.z < 1 };
  }

  throneLabel(side) {
    this.thrones.labelPos(side, this._w);
    return this.project(this._w.x, this._w.y, this._w.z);
  }

  closeUp(p) {
    return { pos: [p.x * 0.62, p.y + 3.5, p.z + 5.6], look: [p.x * 0.95, p.y + 1.05, p.z], fov: 42 };
  }

  // ---------------------------------------------------------------- events

  on(type, e, game) {
    const fx = this.fx;
    switch (type) {
      case 'like': {
        const p = game.pos(e.viewer);
        const n = Math.min(5, 1 + Math.floor(e.n / 4));
        const chaos = e.viewer.team === 'chaos';
        for (let i = 0; i < n; i++) fx.after(i * 0.07, () => fx.heart(p.x, p.y + 1.5, p.z, chaos ? 0xb04aff : null, !chaos));
        break;
      }
      case 'impact':
        if (e.kind === 'cracker') {
          if (e.big) fx.crackerPop(e.x, e.y, e.z, 1);
          else {
            fx.burst(e.x, e.y, e.z, 7, 0xffb84a, { speed: 3.2, life: 0.4, size: 0.18 });
            fx.confetti(e.x, e.y, e.z, 3, RED_PAPER, { speed: 1.6, up: 1.8, size: 0.1 });
          }
        } else if (e.kind === 'spark') fx.burst(e.x, e.y, e.z, 6, 0xff9a3a, { speed: 2.8, life: 0.35, size: 0.2 });
        else if (e.kind === 'envelope') fx.burst(e.x, e.y, e.z, 5, 0xffe08a, { speed: 1.6, life: 0.5, size: 0.2, grav: -1 });
        else if (e.kind === 'fire') {
          fx.burst(e.x, e.y, e.z, 34, 0xff6a1e, { speed: 5, life: 0.7, size: 0.42, power: 2.4 });
          fx.ring(0, 0, 7, 0xff5a1e, 0.6);
        }
        break;
      case 'potHit': {
        const heavy = e.dmg > 120;
        this.pot.hit(e.shield ? 0.5 : heavy ? 1.6 : 0.7);
        if (e.shield) fx.burst(rand(-1.2, 1.2), 2.6, rand(-1, 1), 8, 0x6fd8ff, { speed: 3, life: 0.4, size: 0.2 });
        else {
          this.shake = Math.min(1, this.shake + (heavy ? 0.5 : 0.16));
          fx.burst(0, 2, 0, heavy ? 16 : 5, 0xb8e08a, { speed: 3, up: 3, life: 0.6, size: 0.2, power: 0.9 });
        }
        break;
      }
      case 'crash':
        fx.burst(e.x, 1, e.z, 14, 0xffc36a, { speed: 4, life: 0.5, size: 0.24 });
        fx.confetti(e.x, 1, e.z, 8, e.type === 'traffic' ? [0xffa01f, 0x46a04a] : [0xffffff, 0xe01f36], { speed: 3, up: 3, size: 0.13 });
        break;
      case 'enemyDown':
        fx.burst(e.x, 1.3, e.z, e.boss ? 60 : 13, 0xffd27a, { speed: e.boss ? 7 : 4, life: e.boss ? 1.1 : 0.6, size: e.boss ? 0.38 : 0.24 });
        fx.confetti(e.x, 1.3, e.z, e.boss ? 60 : 8, [0xffd45c, 0xffffff, 0xff7a4a], { speed: e.boss ? 5 : 2.6, up: e.boss ? 6 : 3, size: 0.12 });
        if (e.boss) {
          this.monsters.launch(e.type);
          this.shake = 1;
          fx.ring(e.x, e.z, 13, 0xffd27a, 1);
          fx.light(0xffd890, 90, e.x, 3, e.z + 1);
        }
        break;
      case 'bossSpawn':
        this.env.openDoor(true);
        this.cut({ rank: 2, dur: 2.7, pos: [0, 3.4, -3.4], look: [0, 3.35, YARD.gateZ], fov: 50, rate: 4.2 });
        this.shake = 0.7;
        for (let i = 0; i < 3; i++) fx.after(i * 0.35, () => fx.ring(0, -13, 9, 0xff5a3a, 0.8));
        break;
      case 'bossArrive':
        this.shake = 0.6;
        fx.ring(e.x, e.z, 7, 0xffb06a, 0.7);
        break;
      case 'gift':
        this.onGift(e, game);
        break;
      case 'skyName': {
        const delay = e.delay || 0.9;
        fx.after(Math.max(0, delay - 0.9), () => this.cut({ rank: 4, dur: 5.2, pos: [0, 6.6, 12.4], look: [0, 8.4, -13], fov: 54, rate: 3 }));
        for (let i = 0; i < 5; i++) fx.firework(rand(-5, 5), rand(8.5, 11.5), rand(-19, -15), { kind: ['peony', 'willow', 'ring'][i % 3], delay: delay - 0.7 + i * 0.32 });
        fx.skyText(e.viewer.name, { delay: delay + 0.9 });
        for (let i = 0; i < 4; i++) fx.firework(rand(-5.5, 5.5), rand(8, 12.5), rand(-20, -16), { delay: delay + 2.6 + i * 0.35 });
        break;
      }
      case 'burst':
        this.shake = 0.9;
        fx.ring(0, 0, 18, 0xff8a2a, 1.1);
        fx.burst(0, 1.6, 0, 110, 0xff8a2a, { speed: 7, up: 6, life: 1.3, size: 0.42, grav: 5 });
        fx.light(0xff9a3a, 120, 0, 4, 1);
        this.env.skyFlash(0xff8a3a, 0.5);
        this.cut({ rank: 2, dur: 1.9, pos: [0, 6.4, 9.2], look: [0, 1.7, -0.6], fov: 48 });
        break;
      case 'follow': {
        this.summons.lanterns.add({ name: e.viewer.name, avatarUrl: e.viewer.avatarUrl });
        const p = game.pos(e.viewer);
        fx.burst(p.x, p.y + 1.4, p.z, 16, 0xffd27a, { speed: 2, up: 3, life: 0.9, size: 0.2, grav: 0 });
        break;
      }
      case 'share':
        for (let i = 0; i < 4; i++) fx.after(i * 0.22, () => fx.ring(0, -6, 17, 0x6fd8ff, 1.1));
        break;
      case 'level': {
        const p = game.pos(e.viewer);
        fx.ring(p.x, p.z, 2.6, 0xffe08a, 0.8);
        fx.burst(p.x, p.y + 1.2, p.z, 14, 0xffe08a, { speed: 1.8, up: 3.2, life: 0.8, size: 0.2, grav: 2 });
        break;
      }
      case 'heal':
        fx.ring(0, 0, 6, 0x7dffb0, 0.8);
        fx.burst(0, 1.6, 0, 16, 0x8dffb8, { speed: 1.6, up: 3, life: 0.9, size: 0.24, grav: -1, power: 1.4 });
        break;
      case 'throne': {
        const x = e.side === 'guard' ? -3.25 : 3.25;
        const color = e.side === 'guard' ? 0xffd45c : 0xff4a8a;
        fx.ring(x, -2.3, 5, color, 1);
        fx.burst(x, 3, -2.3, 40, color, { speed: 3.4, up: 3, life: 1, size: 0.26 });
        fx.confetti(x, 3.2, -2.3, 26, e.side === 'guard' ? [0xffd45c, 0xe3242c] : [0xff4a8a, 0x5a2a86], { up: 4 });
        this.cut({ rank: 2, dur: 2.3, pos: [x * 0.55, 4.1, 5.0], look: [x * 0.9, 2.0, -2.3], fov: 44 });
        break;
      }
      case 'yard':
        this.env.setYardLevel(e.level);
        if (e.level > 0 && !e.quiet) {
          for (let i = 0; i < 6; i++) fx.firework(rand(-5, 5), rand(8, 11.5), rand(-19, -14), { delay: i * 0.3, size: 0.9 });
          this.cut({ rank: 3, dur: 3.4, pos: [0, 7.4, 12.6], look: [0, 6.4, -12], fov: 52 });
        }
        break;
      case 'blackout':
        this.shake = 0.8;
        fx.light(0xbfe0ff, 90, 0, 7, -9);
        break;
      case 'countdown':
        fx.ring(0, 0, 9, 0xffd45c, 0.8);
        this.env.skyFlash(0xffb04a, 0.25);
        if (e.n <= 3) for (const x of [-3.6, 3.6]) fx.firework(x, rand(8, 10), -15, { delay: 0, size: 0.8 });
        break;
      case 'quiz':
        if (e.phase === 'reveal' && e.quiz.fastest) {
          const p = game.pos(e.quiz.fastest);
          fx.confetti(p.x, p.y + 1.8, p.z, 26, [0xffd45c, 0xffffff, 0x4fd8ff], { up: 4 });
          this.cut({ rank: 1, dur: 2.6, ...this.closeUp(p) });
        }
        break;
      case 'round':
        this.podium.hide();
        fx.clear();
        this.shot = null;
        this.shotQueue = [];
        break;
      case 'victory':
        this.finish(true, e);
        break;
      case 'defeat':
        this.finish(false, e);
        break;
      default:
        break;
    }
  }

  onGift(e, game) {
    const fx = this.fx;
    const p = game.pos(e.viewer);
    if (e.action === 'firecracker') {
      // The gate garlands go off too, so every Rose is loud and leaves red paper on the bricks.
      const side = p.x < 0 ? 0 : 1;
      const gx = side ? 1.72 : -1.72;
      const pops = Math.min(10, 3 + e.count);
      for (let i = 0; i < pops; i++) {
        fx.after(i * 0.07, () => {
          const y = YARD.terrace + 3.4 - (i / pops) * 2.3;
          fx.burst(gx + rand(-0.2, 0.2), y, YARD.gateZ + 1.3, 7, 0xffc46a, { speed: 3, life: 0.4, size: 0.26, power: 2.6 });
          fx.confetti(gx, y, YARD.gateZ + 1.6, 4, RED_PAPER, { speed: 2.4, up: 1.4, size: 0.13 });
        });
      }
      fx.confetti(p.x, p.y + 1.6, p.z, Math.min(40, 9 + e.count * 3), RED_PAPER, { speed: 2.3, up: 3, size: 0.12 });
    }
    if (e.side === 'chaos') fx.burst(p.x, p.y + 1.4, p.z, 14, 0xff4a8a, { speed: 2.4, up: 2, life: 0.7, size: 0.22 });
    if (!e.vip || e.action === 'dragon' || e.action === 'fireworks') return;
    fx.ring(p.x, p.z, 3.4, e.side === 'guard' ? 0xffd45c : 0xff4a8a, 1);
    this.cut({ rank: 1, dur: 2.4, ...this.closeUp(p) });
  }

  finish(win, e) {
    const fx = this.fx;
    if (win) {
      this.shot = null;
      this.cut({ rank: 5, dur: 5.4, pos: [0, 6.8, 12.6], look: [0, 8.0, -13], fov: 54, rate: 2.6 });
      fx.finale(12);
      fx.skyText('CHÚC MỪNG NĂM MỚI', { delay: 1.3, y: 10.2, hold: 3.9 });
      fx.burst(0, 2, 0, 90, 0xffd27a, { speed: 6, up: 8, life: 1.6, size: 0.36 });
      this.shake = 0.6;
    } else {
      this.shot = null;
      this.shake = 1;
      fx.burst(0, 1.4, 0, 60, 0x8a8f9c, { speed: 3, up: 4, life: 1.8, size: 0.7, grav: 0.5, power: 0.4 });
      this.cut({ rank: 5, dur: 4.2, pos: [0, 5.6, 8.4], look: [0, 1.4, -0.4], fov: 46 });
    }
    // The result panel fills the upper half of the HUD, so the podium is framed in the lower half.
    this.shotQueue = [{ rank: 5, dur: win ? 10 : 8.2, pos: [0, 5.0, 13.4], look: [0, 4.35, 2.6], fov: 47 }];
    fx.after(win ? 5.2 : 4, () => {
      this.podium.show(e.top3, !win);
      const colors = win ? [0xffd45c, 0xe3242c, 0xffffff, 0x4fd8ff] : [0xff4a8a, 0x5a2a86, 0xffffff];
      for (let i = 0; i < 5; i++) fx.after(0.8 + i * 0.7, () => fx.confetti(rand(-2.4, 2.4), 6, 3.4, 40, colors, { speed: 3.4, up: 1 }));
    });
  }

  // ---------------------------------------------------------------- frame

  frame(game, realDt) {
    if (this.lost) return;
    const dt = clamp(realDt, 0, 0.05);
    this.t += dt;
    const t = this.t;
    this.watchFrameRate(realDt);
    const cooking = game.phase === 'cooking';
    const win = game.phase === 'victory';
    this.aim(dt);

    this.env.setMood(cooking ? game.act : win ? 5 : 6);
    this.env.setPower(!(game.blackoutT > 0) && game.phase !== 'defeat');
    this.env.openDoor(game.act > 0 || game.enemies.some((e) => e.z < -11) || win);
    this.env.update(dt, t);
    const dark = 1 - this.env.power;
    const frozen = game.frozenT > 0;
    this.pot.update(dt, t, {
      fire: game.fire / 100, cook: game.cook / 100, hp: game.hp / game.maxHp, shield: game.shieldT > 0, alive: game.phase !== 'defeat', frozen: false
    });
    this.tintEmblem(game, t);

    const fx = this.fx;
    fx.begin();
    fx.shadow(0, 0, 3.1, 0.9);
    this.monsters.update(dt, t, game.enemies.filter((e) => e.wait <= 0), fx, this.camera, { frozen, dark });
    this.summons.update(dt, t, game.summons, fx, this.camera);
    const actors = game.actors();
    // Near the podium the front rows would block the winners, so they step aside for the ceremony.
    const shown = this.podium.on ? actors.filter((a) => a.z < 1) : actors;
    this.crowd.update(dt, t, shown, this.camera, { labelLimit: 40 });
    for (const a of shown) fx.shadow(a.x, a.z, 0.86, 0.7);
    this.thrones.set('guard', game.thrones.guard);
    this.thrones.set('chaos', game.thrones.chaos);
    this.thrones.update(dt, t, this.camera);
    for (const x of [-3.25, 3.25]) fx.shadow(x, -2.3, 2.4, 0.9);
    this.podium.update(dt, t, this.camera);
    fx.drawShots(game.shots, t);
    fx.end(dt, t, 0.35 + 0.65 * this.env.power);

    const u = this.post.compU;
    u.uTime.value = t % 10;
    u.uExposure.value = damp(u.uExposure.value, game.blackoutT > 0 ? 0.62 : game.phase === 'defeat' ? 0.9 : 1.2, 5, dt);
    u.uDanger.value = damp(u.uDanger.value, cooking && game.hp < game.maxHp * 0.3 ? 0.62 + 0.38 * Math.sin(t * 7) : 0, 6, dt);
    u.uCold.value = damp(u.uCold.value, frozen ? 0.7 : 0, 5, dt);
    this.renderer.info.reset();
    this.post.render(this.scene, this.camera, this.transparent);
  }

  /** The bronze drum emblem doubles as a status light: gold, cyan with a shield, red when the pot is dying. */
  tintEmblem(game, t) {
    const c = this.env.drumU.uCol.value;
    const target = this._c || (this._c = new THREE.Color());
    let pulse = 0.3 + 0.25 * (game.fire / 100);
    if (game.sosT > 0 || game.hp < game.maxHp * 0.3) {
      target.setRGB(1.6, 0.12, 0.1);
      pulse = 0.75 + 0.35 * Math.sin(t * 7);
    } else if (game.shieldT > 0) {
      target.setRGB(0.25, 0.95, 1.5);
      pulse = 0.7;
    } else if (game.burstT > 0) {
      target.setRGB(1.8, 0.75, 0.2);
      pulse = 1;
    } else target.setRGB(1, 0.62, 0.2);
    c.lerp(target, 0.12);
    this.env.drumU.uPulse.value += (pulse - this.env.drumU.uPulse.value) * 0.12;
  }

  get tierName() { return TIERS[this.tier].name; }
}
