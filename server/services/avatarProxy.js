const ALLOWED_HOST_RE = /(^|\.)(tiktokcdn|tiktokcdn-us|tiktokcdn-eu|tiktokcdn-in|ibytedtos|muscdn|ttwstatic|byteoversea|tiktokv)\.com$/i;
const MAX_CACHE_ENTRIES = 150;
const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_BYTES = 2 * 1024 * 1024;

/** @type {Map<string, { buffer: Buffer, contentType: string, ts: number }>} */
const cache = new Map();

function isValidTargetUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string' || rawUrl.length > 2048) return null;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  const host = parsed.hostname;
  if (!host || host === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) {
    return null;
  }
  if (!ALLOWED_HOST_RE.test(host)) return null;
  return parsed.toString();
}

function setCached(key, entry) {
  if (cache.has(key)) cache.delete(key);
  cache.set(key, entry);
  while (cache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
}

export function buildAvatarProxyPath(rawUrl) {
  const valid = isValidTargetUrl(rawUrl);
  if (!valid) return null;
  return `/api/avatar?url=${encodeURIComponent(valid)}`;
}

export async function avatarProxyHandler(req, res) {
  const targetUrl = isValidTargetUrl(req.query?.url);
  if (!targetUrl) {
    return res.status(400).json({ error: 'Invalid or disallowed avatar URL' });
  }

  const now = Date.now();
  const hit = cache.get(targetUrl);
  if (hit && now - hit.ts < CACHE_TTL_MS) {
    cache.delete(targetUrl);
    cache.set(targetUrl, hit);
    res.set({
      'Content-Type': hit.contentType,
      'Cache-Control': 'public, max-age=1800',
      'Access-Control-Allow-Origin': '*',
      'Cross-Origin-Resource-Policy': 'cross-origin'
    });
    return res.send(hit.buffer);
  }

  try {
    const upstream = await fetch(targetUrl, {
      signal: AbortSignal.timeout(4500),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'image/*'
      }
    });

    if (!upstream.ok) {
      return res.status(502).json({ error: `Upstream HTTP ${upstream.status}` });
    }

    const contentType = upstream.headers.get('content-type') || '';
    if (!contentType.toLowerCase().startsWith('image/')) {
      return res.status(415).json({ error: 'Upstream response is not an image' });
    }

    const arrBuf = await upstream.arrayBuffer();
    if (arrBuf.byteLength === 0 || arrBuf.byteLength > MAX_BYTES) {
      return res.status(413).json({ error: 'Avatar exceeds allowed byte bounds' });
    }

    const buffer = Buffer.from(arrBuf);
    setCached(targetUrl, { buffer, contentType, ts: now });

    res.set({
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=1800',
      'Access-Control-Allow-Origin': '*',
      'Cross-Origin-Resource-Policy': 'cross-origin'
    });
    return res.send(buffer);
  } catch (err) {
    return res.status(504).json({ error: 'Avatar fetch failed', detail: err.message });
  }
}
