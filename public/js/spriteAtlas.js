const ASSET_KEYS = [
  'bg-courtyard',
  'pot-hearth',
  'boss-auntie',
  'boss-kpi',
  'boss-mecha-nian',
  'summon-lion',
  'summon-carp',
  'enemy-traffic',
  'enemy-deadline',
  'enemy-bill',
  'item-envelope'
];

const sprites = new Map();
let started = false;

export function preloadSprites(version = '5') {
  if (started) return;
  started = true;
  for (const key of ASSET_KEYS) {
    const entry = { ready: false, error: false, img: null };
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      entry.ready = true;
      entry.img = img;
    };
    img.onerror = () => {
      entry.error = true;
    };
    img.src = `/assets/${key}.webp?v=${version}`;
    sprites.set(key, entry);
  }
}

export function getSprite(key) {
  const entry = sprites.get(key);
  if (entry?.ready && entry.img && entry.img.naturalWidth > 0) {
    return entry.img;
  }
  return null;
}

/**
 * Draw a sprite centered at (cx, cy) scaled proportionally to fit maxW x maxH,
 * preserving natural aspect ratio.
 */
export function drawCenteredSprite(ctx, img, cx, cy, maxW, maxH, hitFlash = 0) {
  if (!img) return;
  const natW = img.naturalWidth || maxW;
  const natH = img.naturalHeight || maxH;
  const scale = Math.min(maxW / natW, maxH / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  if (hitFlash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.65, hitFlash * 7);
    ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  }
  ctx.restore();
}
