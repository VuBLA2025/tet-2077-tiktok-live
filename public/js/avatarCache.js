const MAX_AVATAR_CACHE = 180;

/** @type {Map<string, { status: 'loading' | 'ready' | 'error', img?: HTMLImageElement }>} */
const avatarStore = new Map();

const FALLBACK_COLORS = [
  '#b91c1c', '#d97706', '#047857', '#be123c', '#0369a1', '#6d28d9'
];

export function resolveSafeAvatarSrc(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/api/avatar?') || trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  if (trimmed.startsWith('https://')) {
    return `/api/avatar?url=${encodeURIComponent(trimmed)}`;
  }
  return '';
}

export function pickAvatarColor(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length];
}

export function loadAvatar(rawUrl) {
  const src = resolveSafeAvatarSrc(rawUrl);
  if (!src) return null;

  const existing = avatarStore.get(src);
  if (existing) return existing;

  // Evict oldest entries when full
  while (avatarStore.size >= MAX_AVATAR_CACHE) {
    const oldest = avatarStore.keys().next().value;
    avatarStore.delete(oldest);
  }

  const entry = { status: 'loading', img: null };
  avatarStore.set(src, entry);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.onload = () => {
    entry.status = 'ready';
    entry.img = img;
  };
  img.onerror = () => {
    entry.status = 'error';
  };
  img.src = src;
  return entry;
}

/**
 * Draw circular clipped avatar (or initial badge fallback) on a 2D canvas context.
 */
export function drawCircularAvatar(ctx, rawUrl, name, x, y, radius, ringColor = '#fde047') {
  const entry = loadAvatar(rawUrl);
  const initial = (String(name || '?').trim()[0] || '?').toUpperCase();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = pickAvatarColor(name);
  ctx.fill();

  if (entry?.status === 'ready' && entry.img && entry.img.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, radius - 0.8), 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(entry.img, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.max(8, Math.round(radius * 1.05))}px 'Be Vietnam Pro', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initial, x, y + 0.5);
  }

  ctx.strokeStyle = ringColor;
  ctx.lineWidth = Math.max(1.2, radius * 0.16);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
