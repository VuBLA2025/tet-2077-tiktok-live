import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { ACTION_META, getGiftConfig, updateGiftConfig } from './config/giftMap.js';
import {
  DEFAULT_STAGE_SETTINGS,
  getStageSettings,
  resetLayoutSettings,
  resetStageSettings,
  updateStageSettings
} from './config/stageSettings.js';
import { avatarProxyHandler } from './services/avatarProxy.js';
import { getTtsConfigInfo, synthesizeSpeech } from './services/ttsService.js';
import { TikTokService } from './services/tiktokService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const PORT = Number(process.env.PORT || 3000);

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: '*' }
});

app.use(cors());
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json({ limit: '128kb' }));

const DIRECTOR_TOKEN = String(process.env.DIRECTOR_TOKEN || '').trim();
function requireDirectorAuth(req, res, next) {
  if (!DIRECTOR_TOKEN) return next();
  const headerToken = String(req.headers['x-director-token'] || '').trim();
  const authHeader = String(req.headers.authorization || '').trim();
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const supplied = headerToken || bearer;
  const expectedBuf = Buffer.from(DIRECTOR_TOKEN, 'utf8');
  const suppliedBuf = Buffer.from(supplied, 'utf8');
  if (expectedBuf.length !== suppliedBuf.length || !crypto.timingSafeEqual(expectedBuf, suppliedBuf)) {
    return res.status(401).json({ ok: false, error: 'Unauthorized director token' });
  }
  return next();
}

const TTS_RATE_LIMIT_MAX = 15;
const TTS_RATE_WINDOW_MS = 60_000;
/** @type {Map<string, number[]>} */
const ttsRateBuckets = new Map();

function getClientIp(req) {
  return String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.ip || 'unknown')
    .split(',')[0]
    .trim();
}

function maskIpAddress(ip) {
  if (!ip || ip === 'unknown') return 'unknown';
  const clean = ip.replace(/^::ffff:/i, '');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) {
    const parts = clean.split('.');
    return `${parts[0]}.${parts[1]}.${parts[2]}.x`;
  }
  if (clean.includes(':')) {
    const parts = clean.split(':').filter(Boolean);
    return `${parts.slice(0, 3).join(':') || 'ipv6'}::xxxx`;
  }
  return 'masked';
}

function checkTtsRateLimit(ip) {
  const now = Date.now();
  const cutoff = now - TTS_RATE_WINDOW_MS;
  if (ttsRateBuckets.size > 500) {
    for (const [k, stamps] of ttsRateBuckets) {
      const kept = stamps.filter((t) => t > cutoff);
      if (kept.length === 0) ttsRateBuckets.delete(k);
      else ttsRateBuckets.set(k, kept);
    }
  }
  const stamps = (ttsRateBuckets.get(ip) || []).filter((t) => t > cutoff);
  if (stamps.length >= TTS_RATE_LIMIT_MAX) {
    ttsRateBuckets.set(ip, stamps);
    const retryAfterSec = Math.max(1, Math.ceil((stamps[0] + TTS_RATE_WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  stamps.push(now);
  ttsRateBuckets.set(ip, stamps);
  return { allowed: true, retryAfterSec: 0 };
}

/** Free actions the dashboard can rehearse next to the gifts of ACTION_META. */
const SOCIAL_ACTIONS = new Set(['follow', 'share']);

const tiktokService = new TikTokService(io);
let latestTelemetry = null;

// Recent HTTP page visits ring buffer (max 80 entries, masked IP)
const recentVisits = [];
function recordVisit(req) {
  const ip = maskIpAddress(getClientIp(req));
  const ua = String(req.headers['user-agent'] || '').slice(0, 120);
  recentVisits.unshift({
    time: new Date().toISOString(),
    ip,
    path: req.originalUrl || req.path,
    ua
  });
  while (recentVisits.length > 80) recentVisits.pop();
}

// Page routes (serve control panel at / and /dashboard; live stage at /overlay or /?mode=live)
app.get('/', (req, res) => {
  recordVisit(req);
  if (req.query?.mode === 'live') {
    const qs = new URLSearchParams(req.query);
    qs.delete('mode');
    const suffix = qs.toString();
    return res.redirect(`/overlay${suffix ? `?${suffix}` : ''}`);
  }
  return res.sendFile(path.join(PUBLIC_DIR, 'dashboard.html'));
});

app.get('/dashboard', (req, res) => {
  recordVisit(req);
  res.sendFile(path.join(PUBLIC_DIR, 'dashboard.html'));
});

app.get('/overlay', (req, res) => {
  recordVisit(req);
  res.sendFile(path.join(PUBLIC_DIR, 'overlay.html'));
});

app.get('/preview', (req, res) => {
  recordVisit(req);
  res.sendFile(path.join(PUBLIC_DIR, 'preview.html'));
});

app.use(
  express.static(PUBLIC_DIR, {
    setHeaders(res) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    }
  })
);

// API routes
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    port: PORT,
    tts: getTtsConfigInfo(),
    tiktok: tiktokService.getStatus()
  });
});

app.get('/api/visits', (_req, res) => {
  res.json({ ok: true, visits: recentVisits });
});

app.get('/api/settings', (_req, res) => {
  res.json({
    ok: true,
    settings: getStageSettings(),
    defaults: DEFAULT_STAGE_SETTINGS
  });
});

app.put('/api/settings', requireDirectorAuth, (req, res) => {
  const updated = updateStageSettings(req.body || {});
  io.emit('stage:settings', updated);
  res.json({ ok: true, settings: updated });
});

app.post('/api/settings/reset', requireDirectorAuth, (req, res) => {
  const { scope, key } = req.body || {};
  const updated =
    scope === 'layout' ? resetLayoutSettings(key || null) : resetStageSettings();
  io.emit('stage:settings', updated);
  res.json({ ok: true, settings: updated });
});

app.get('/api/avatar', avatarProxyHandler);

app.post('/api/tts', async (req, res) => {
  const rate = checkTtsRateLimit(getClientIp(req));
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({
      ok: false,
      fallback: true,
      reason: `TTS rate limit exceeded (max ${TTS_RATE_LIMIT_MAX} req/min)`
    });
  }
  const { text, voiceName, mood } = req.body || {};
  const result = await synthesizeSpeech({ text, voiceName, mood });
  if (!result.ok) {
    return res.status(result.status || 500).json({
      ok: false,
      fallback: Boolean(result.fallback),
      reason: result.reason
    });
  }
  return res.json({
    ok: true,
    audioBase64: result.audioBase64,
    mimeType: result.mimeType,
    engine: result.engine,
    model: result.model,
    voiceName: result.voiceName,
    voiceLabel: result.voiceLabel
  });
});

app.get('/api/gift-map', (_req, res) => {
  res.json({
    ok: true,
    actions: ACTION_META,
    config: getGiftConfig(),
    legend: tiktokService.getLegend()
  });
});

app.put('/api/gift-map', requireDirectorAuth, (req, res) => {
  const updated = updateGiftConfig(req.body || {});
  io.emit('gift:config', updated);
  tiktokService.emitLegend();
  res.json({ ok: true, config: updated });
});

// Socket.IO realtime orchestration
io.on('connection', (socket) => {
  socket.emit('tiktok:status', tiktokService.getStatus());
  socket.emit('gift:config', getGiftConfig());
  socket.emit('gift:legend', tiktokService.getLegend());
  socket.emit('stage:settings', getStageSettings());
  if (latestTelemetry) {
    socket.emit('game:state_sync', latestTelemetry);
  }

  socket.on('tiktok:connect', async (payload = {}, ack) => {
    try {
      const status = await tiktokService.connect(payload.username, {
        sessionId: payload.sessionId || ''
      });
      if (typeof ack === 'function') ack({ ok: true, status });
    } catch (err) {
      if (typeof ack === 'function') {
        ack({ ok: false, error: err?.message || 'Kết nối thất bại' });
      }
    }
  });

  socket.on('tiktok:disconnect', async (ack) => {
    const status = await tiktokService.disconnect();
    if (typeof ack === 'function') ack({ ok: true, status });
  });

  socket.on('director:settings', (patch = {}) => {
    const updated = updateStageSettings(patch);
    io.emit('stage:settings', updated);
  });

  socket.on('director:action', (payload = {}) => {
    const action = String(payload.action || '').trim();
    if (!ACTION_META[action] && !SOCIAL_ACTIONS.has(action)) return;
    // A rehearsal gift looks exactly like the real one: same name, price and icon as on screen.
    const gift = tiktokService.getLegend().items[action];
    const count = Math.max(1, Math.min(999, Math.round(Number(payload.count) || 1)));
    io.emit('game:action', {
      action,
      user: String(payload.user || 'Minh Quân 2077').trim() || 'Minh Quân 2077',
      avatarUrl: String(payload.avatarUrl || '').trim(),
      coins: payload.coins ?? (gift ? gift.coins * count : 0),
      count,
      likeCount: action === 'like' ? count : 0,
      giftName: String(payload.giftName || gift?.gift || ''),
      giftIcon: gift?.icon || '',
      source: 'director'
    });
  });

  socket.on('director:chat', (payload = {}) => {
    const text = String(payload.text || '').trim();
    if (!text) return;
    io.emit('game:chat', {
      user: String(payload.user || 'MC AI').trim(),
      avatarUrl: String(payload.avatarUrl || '').trim(),
      text,
      isHost: Boolean(payload.isHost),
      source: 'director'
    });
  });

  socket.on('director:control', (payload = {}) => {
    if (!payload?.type) return;
    io.emit('game:control', {
      type: payload.type,
      payload: payload.payload || {}
    });
  });

  socket.on('overlay:telemetry', (telemetry) => {
    if (!telemetry || typeof telemetry !== 'object') return;
    latestTelemetry = telemetry;
    socket.broadcast.emit('game:state_sync', telemetry);
  });
});

server.listen(PORT, () => {
  console.log(`[tet-2077] Server đang chạy tại http://localhost:${PORT}`);
  console.log(`[tet-2077] Bảng Đạo Diễn: http://localhost:${PORT}/`);
  console.log(`[tet-2077] OBS Overlay (1080x1920): http://localhost:${PORT}/overlay`);
  console.log(`[tet-2077] Mobile Preview: http://localhost:${PORT}/preview`);

  const defaultUser = String(process.env.TIKTOK_DEFAULT_USERNAME || '').trim();
  if (defaultUser) {
    tiktokService.connect(defaultUser).catch((err) => {
      console.warn('[tiktok] Auto-connect thất bại:', err.message);
    });
  }
});
