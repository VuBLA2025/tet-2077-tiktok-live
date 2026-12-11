import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { ACTION_META, getGiftConfig, updateGiftConfig } from './config/giftMap.js';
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
app.use(express.json({ limit: '128kb' }));
app.use(express.static(PUBLIC_DIR));

const tiktokService = new TikTokService(io);
let latestTelemetry = null;

// Clean HTML entry routes
app.get('/', (_req, res) => {
  res.redirect('/dashboard');
});

app.get('/dashboard', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'dashboard.html'));
});

app.get('/overlay', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'overlay.html'));
});

app.get('/preview', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'preview.html'));
});

// API routes
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    port: PORT,
    tts: getTtsConfigInfo(),
    tiktok: tiktokService.getStatus()
  });
});

app.get('/api/avatar', avatarProxyHandler);

app.post('/api/tts', async (req, res) => {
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
    model: result.model,
    voiceName: result.voiceName
  });
});

app.get('/api/gift-map', (_req, res) => {
  res.json({
    ok: true,
    actions: ACTION_META,
    config: getGiftConfig()
  });
});

app.put('/api/gift-map', (req, res) => {
  const updated = updateGiftConfig(req.body || {});
  io.emit('gift:config', updated);
  res.json({ ok: true, config: updated });
});

// Socket.IO realtime orchestration
io.on('connection', (socket) => {
  socket.emit('tiktok:status', tiktokService.getStatus());
  socket.emit('gift:config', getGiftConfig());
  if (latestTelemetry) {
    socket.emit('game:state_sync', latestTelemetry);
  }

  socket.on('tiktok:connect', async (payload = {}, ack) => {
    try {
      const status = await tiktokService.connect(payload.username);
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

  socket.on('director:action', (payload = {}) => {
    const action = String(payload.action || '').trim();
    if (!ACTION_META[action]) return;
    io.emit('game:action', {
      action,
      user: String(payload.user || 'Minh Quân 2077').trim() || 'Minh Quân 2077',
      avatarUrl: String(payload.avatarUrl || '').trim(),
      coins: payload.coins ?? ACTION_META[action].defaultCoins,
      giftName: String(payload.giftName || ACTION_META[action].label),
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
  console.log(`[tet-2077] Bảng Đạo Diễn: http://localhost:${PORT}/dashboard`);
  console.log(`[tet-2077] OBS Overlay (1080x1920): http://localhost:${PORT}/overlay`);
  console.log(`[tet-2077] Mobile Preview: http://localhost:${PORT}/preview`);

  const defaultUser = String(process.env.TIKTOK_DEFAULT_USERNAME || '').trim();
  if (defaultUser) {
    tiktokService.connect(defaultUser).catch((err) => {
      console.warn('[tiktok] Auto-connect thất bại:', err.message);
    });
  }
});
