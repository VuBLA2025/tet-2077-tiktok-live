// Canvas-drawn textures: nothing to download, sharp at any quality level.
import { THREE, clamp, seeded } from './kit.js?v=30';

export const FONT = "'Be Vietnam Pro', 'Segoe UI', sans-serif";
export const DISPLAY_FONT = "'Dela Gothic One', 'Be Vietnam Pro', 'Segoe UI', sans-serif";

export function canvasOf(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function toTexture(canvas, { srgb = true, repeat = null, aniso = 4, mip = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.anisotropy = aniso;
  if (!mip) {
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
  }
  return t;
}

export function glowTexture() {
  const [c, x] = canvasOf(128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return toTexture(c);
}

export function blobTexture() {
  const [c, x] = canvasOf(128);
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.78)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.42)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return toTexture(c);
}

export function smokeTexture() {
  const [c, x] = canvasOf(128);
  const r = seeded(5);
  for (let i = 0; i < 26; i++) {
    const px = 64 + (r() - 0.5) * 62;
    const py = 64 + (r() - 0.5) * 62;
    const pr = 14 + r() * 24;
    const g = x.createRadialGradient(px, py, 0, px, py, pr);
    g.addColorStop(0, 'rgba(255,255,255,0.13)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  }
  return toTexture(c);
}

export function heartTexture() {
  const [c, x] = canvasOf(128);
  x.fillStyle = '#fff';
  x.shadowColor = 'rgba(255,255,255,0.7)';
  x.shadowBlur = 8;
  x.beginPath();
  x.moveTo(64, 108);
  x.bezierCurveTo(8, 70, 10, 20, 40, 18);
  x.bezierCurveTo(54, 17, 62, 28, 64, 36);
  x.bezierCurveTo(66, 28, 74, 17, 88, 18);
  x.bezierCurveTo(118, 20, 120, 70, 64, 108);
  x.fill();
  return toTexture(c);
}

/** Bat Trang herringbone brick, plus a height map for relief under the fire light. */
export function brickTextures() {
  const S = 1024;
  const [c, x] = canvasOf(S);
  const [b, y] = canvasOf(S);
  const r = seeded(77);
  x.fillStyle = '#2b211e';
  x.fillRect(0, 0, S, S);
  y.fillStyle = '#1c1c1c';
  y.fillRect(0, 0, S, S);
  const w = 64;
  const l = 128;
  const gap = 5;
  const tones = ['#8d7566', '#9c8372', '#7d6759', '#a88f7c', '#87705f', '#725c50'];
  const brick = (px, py, bw, bh) => {
    const tone = tones[Math.floor(r() * tones.length)];
    const lum = 120 + Math.floor(r() * 90);
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const X = px + ox;
        const Y = py + oy;
        if (X > S || Y > S || X + bw < 0 || Y + bh < 0) continue;
        x.fillStyle = tone;
        x.fillRect(X + gap / 2, Y + gap / 2, bw - gap, bh - gap);
        x.fillStyle = 'rgba(255,226,200,0.12)';
        x.fillRect(X + gap / 2, Y + gap / 2, bw - gap, 4);
        x.fillStyle = 'rgba(20,4,0,0.22)';
        x.fillRect(X + gap / 2, Y + bh - gap / 2 - 5, bw - gap, 5);
        y.fillStyle = `rgb(${lum},${lum},${lum})`;
        y.fillRect(X + gap, Y + gap, bw - gap * 2, bh - gap * 2);
      }
    }
  };
  // Two-brick herringbone cell, tiled on a 4w diagonal lattice.
  for (let i = -2; i < 18; i++) {
    for (let j = -2; j < 18; j++) {
      if ((i + j) % 4 === 0) brick(i * w, j * w, l, w);
      if ((i + j + 400) % 4 === 1) brick(i * w + w, j * w, w, l);
    }
  }
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = r() > 0.5 ? 'rgba(255,190,140,0.07)' : 'rgba(0,0,0,0.11)';
    const s = 1 + r() * 4;
    x.fillRect(r() * S, r() * S, s, s);
  }
  return {
    map: toTexture(c, { repeat: [1, 1], aniso: 8 }),
    bump: toTexture(b, { srgb: false, repeat: [1, 1], aniso: 4 })
  };
}

export function roofTexture() {
  const [c, x] = canvasOf(256);
  x.fillStyle = '#4a1a14';
  x.fillRect(0, 0, 256, 256);
  const r = seeded(9);
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 9; col++) {
      const px = col * 32 + (row % 2) * 16;
      const py = row * 32;
      const g = x.createLinearGradient(0, py, 0, py + 38);
      const k = 0.82 + r() * 0.36;
      g.addColorStop(0, `rgb(${Math.round(92 * k)},${Math.round(32 * k)},${Math.round(24 * k)})`);
      g.addColorStop(1, `rgb(${Math.round(196 * k)},${Math.round(84 * k)},${Math.round(54 * k)})`);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(px + 1, py);
      x.lineTo(px + 31, py);
      x.lineTo(px + 31, py + 18);
      x.quadraticCurveTo(px + 16, py + 46, px + 1, py + 18);
      x.closePath();
      x.fill();
      x.strokeStyle = 'rgba(25,5,2,0.75)';
      x.lineWidth = 2.4;
      x.stroke();
    }
  }
  return toTexture(c, { repeat: [1, 1], aniso: 8 });
}

export function doorTexture() {
  const [c, x] = canvasOf(256, 512);
  const g = x.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#7d1016');
  g.addColorStop(0.5, '#a3191f');
  g.addColorStop(1, '#7d1016');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 512);
  x.strokeStyle = 'rgba(40,2,4,0.55)';
  x.lineWidth = 3;
  for (let i = 1; i < 5; i++) {
    x.beginPath();
    x.moveTo(i * 51, 0);
    x.lineTo(i * 51, 512);
    x.stroke();
  }
  x.strokeStyle = '#e8b54a';
  x.lineWidth = 9;
  x.strokeRect(14, 14, 228, 484);
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 4; col++) {
      const px = 50 + col * 52;
      const py = 62 + row * 64;
      const s = x.createRadialGradient(px - 4, py - 5, 1, px, py, 14);
      s.addColorStop(0, '#fff3bd');
      s.addColorStop(0.45, '#e9b13f');
      s.addColorStop(1, '#7a4a0c');
      x.fillStyle = s;
      x.beginPath();
      x.arc(px, py, 13, 0, Math.PI * 2);
      x.fill();
    }
  }
  return toTexture(c);
}

/** Dong Son bronze drum face: the emblem glowing around the hearth. */
export function drumTexture() {
  const S = 1024;
  const [c, x] = canvasOf(S);
  x.translate(S / 2, S / 2);
  x.strokeStyle = '#fff';
  x.fillStyle = '#fff';
  const ring = (r, w = 4) => {
    x.lineWidth = w;
    x.beginPath();
    x.arc(0, 0, r, 0, Math.PI * 2);
    x.stroke();
  };
  const around = (n, r, fn) => {
    for (let i = 0; i < n; i++) {
      x.save();
      x.rotate((i / n) * Math.PI * 2);
      x.translate(0, -r);
      fn(i);
      x.restore();
    }
  };
  around(14, 0, () => {
    x.beginPath();
    x.moveTo(-17, -40);
    x.lineTo(0, -150);
    x.lineTo(17, -40);
    x.closePath();
    x.fill();
  });
  ring(160, 6);
  ring(178, 3);
  around(56, 192, () => { x.beginPath(); x.arc(0, 0, 5, 0, 7); x.fill(); });
  ring(208, 3);
  around(64, 226, () => {
    x.beginPath();
    x.moveTo(-9, 11);
    x.lineTo(0, -11);
    x.lineTo(9, 11);
    x.closePath();
    x.fill();
  });
  ring(246, 5);
  // Flying Lac birds.
  around(12, 302, () => {
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(-58, 8);
    x.quadraticCurveTo(-20, -6, 18, 0);
    x.lineTo(62, -10);
    x.lineTo(20, 9);
    x.quadraticCurveTo(-12, 16, -58, 8);
    x.fill();
    x.beginPath();
    x.moveTo(-8, 0);
    x.quadraticCurveTo(-26, -44, -56, -38);
    x.quadraticCurveTo(-26, -24, 10, 2);
    x.fill();
    x.beginPath();
    x.moveTo(-6, 6);
    x.quadraticCurveTo(-24, 40, -48, 38);
    x.quadraticCurveTo(-18, 22, 10, 6);
    x.fill();
  });
  ring(358, 5);
  around(72, 376, () => { x.beginPath(); x.arc(0, 0, 8, 0, 7); x.stroke(); });
  ring(394, 3);
  around(88, 414, () => x.fillRect(-3, -13, 6, 26));
  ring(434, 4);
  around(96, 452, () => {
    x.beginPath();
    x.moveTo(-10, 10);
    x.lineTo(0, -10);
    x.lineTo(10, 10);
    x.closePath();
    x.fill();
  });
  ring(474, 9);
  ring(496, 3);
  return toTexture(c, { srgb: false, aniso: 8 });
}

export function floralTexture() {
  const [c, x] = canvasOf(256);
  x.fillStyle = '#8f2152';
  x.fillRect(0, 0, 256, 256);
  const r = seeded(31);
  for (let i = 0; i < 26; i++) {
    const px = r() * 256;
    const py = r() * 256;
    const s = 9 + r() * 9;
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        x.fillStyle = ['#ffb1cf', '#ffd884', '#f87aa8'][i % 3];
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          x.beginPath();
          x.arc(px + ox + Math.cos(a) * s * 0.7, py + oy + Math.sin(a) * s * 0.7, s * 0.55, 0, 7);
          x.fill();
        }
        x.fillStyle = '#fff6d0';
        x.beginPath();
        x.arc(px + ox, py + oy, s * 0.34, 0, 7);
        x.fill();
      }
    }
  }
  return toTexture(c, { repeat: [2, 1] });
}

/** Neon / lacquer sign board. */
export function signTexture(lines, { w = 1024, h = 256, bg = '#6d0b12', border = '#f0bf55', color = '#ffe08a', glow = '#ff9d2e', size = 150 } = {}) {
  const [c, x] = canvasOf(w, h);
  if (bg) {
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
  }
  if (border) {
    x.strokeStyle = border;
    x.lineWidth = h * 0.05;
    x.strokeRect(h * 0.045, h * 0.045, w - h * 0.09, h - h * 0.09);
  }
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const rows = [].concat(lines);
  rows.forEach((t, i) => {
    let fs = size;
    x.font = `${fs}px ${DISPLAY_FONT}`;
    const max = w * 0.88;
    const tw = x.measureText(t).width;
    if (tw > max) {
      fs *= max / tw;
      x.font = `${fs}px ${DISPLAY_FONT}`;
    }
    const cy = (h / rows.length) * (i + 0.5) + fs * 0.05;
    x.shadowColor = glow;
    x.shadowBlur = h * 0.12;
    x.fillStyle = color;
    x.fillText(t, w / 2, cy);
    x.shadowBlur = 0;
  });
  return toTexture(c);
}

/** Vertical parallel-sentence banner (cau doi). */
export function bannerTexture(words) {
  const [c, x] = canvasOf(128, 640);
  const g = x.createLinearGradient(0, 0, 0, 640);
  g.addColorStop(0, '#c8161d');
  g.addColorStop(1, '#8d0c14');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 640);
  x.strokeStyle = '#ffd36b';
  x.lineWidth = 6;
  x.strokeRect(8, 8, 112, 624);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#ffe08a';
  const step = 640 / (words.length + 0.4);
  words.forEach((t, i) => {
    let fs = 54;
    x.font = `${fs}px ${DISPLAY_FONT}`;
    const tw = x.measureText(t).width;
    if (tw > 98) x.font = `${(fs *= 98 / tw)}px ${DISPLAY_FONT}`;
    x.fillText(t, 64, step * (i + 0.7));
  });
  return toTexture(c);
}

/** Speech bubble used as a boss projectile; cached per text by the caller. */
export function bubbleTexture(text, { bg = '#ffffff', fg = '#3b0a22', edge = '#ff5c9a' } = {}) {
  const [c, x] = canvasOf(512, 192);
  x.font = `800 40px ${FONT}`;
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (x.measureText(next).width > 420 && cur) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  lines.push(cur);
  const bw = Math.min(496, Math.max(...lines.map((l) => x.measureText(l).width)) + 64);
  const bh = lines.length * 50 + 40;
  const bx = (512 - bw) / 2;
  const by = (176 - bh) / 2;
  x.fillStyle = bg;
  x.strokeStyle = edge;
  x.lineWidth = 8;
  x.beginPath();
  x.roundRect(bx, by, bw, bh, 34);
  x.fill();
  x.stroke();
  x.beginPath();
  x.moveTo(238, by + bh - 3);
  x.lineTo(256, by + bh + 24);
  x.lineTo(276, by + bh - 3);
  x.fill();
  x.fillStyle = fg;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  lines.forEach((l, i) => x.fillText(l, 256, by + 46 + i * 50));
  return toTexture(c, { mip: false });
}

/** Sample glyph pixels so a name can be drawn with firework sparks. Returns [[x, y], ...] centred on 0. */
export function sampleText(text, maxPoints = 900) {
  const W = 720;
  const H = 150;
  const [c, x] = canvasOf(W, H);
  let fs = 92;
  x.font = `800 ${fs}px ${FONT}`;
  const tw = x.measureText(text).width;
  if (tw > W * 0.94) x.font = `800 ${(fs *= (W * 0.94) / tw)}px ${FONT}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#fff';
  x.fillText(text, W / 2, H / 2 + 4);
  const data = x.getImageData(0, 0, W, H).data;
  const hits = [];
  const step = 3;
  for (let py = 0; py < H; py += step) {
    for (let px = 0; px < W; px += step) {
      if (data[(py * W + px) * 4 + 3] > 120) hits.push([(px - W / 2) / H, (H / 2 - py) / H]);
    }
  }
  if (hits.length <= maxPoints) return hits;
  const keep = maxPoints / hits.length;
  return hits.filter((_, i) => Math.floor(i * keep) !== Math.floor((i - 1) * keep));
}

export function fitLabel(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t}…`;
}

export const hex = (n) => `#${clamp(n, 0, 0xffffff).toString(16).padStart(6, '0')}`;
