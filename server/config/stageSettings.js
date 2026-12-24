import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_SETTINGS_PATH = path.join(process.env.TET_CONFIG_DIR || __dirname, 'stage-settings.local.json');

const ALLOWED_VOICES = new Set([
  'hoaimy',
  'hoaimy_slow',
  'namminh',
  'gtts_vi',
  'ava',
  'emma',
  'Fenrir',
  'Puck',
  'Aoede',
  'Kore',
  'Sulafat'
]);
const ALLOWED_PETAL_LEVELS = new Set(['off', 'low', 'medium', 'high']);
const ALLOWED_RENDER_QUALITY = new Set(['auto', 'high', 'medium', 'low']);
const ALLOWED_BOT_SPEEDS = new Set(['slow', 'medium', 'fast']);
const ALLOWED_BGM_TRACKS = new Set(['tet_remix', 'tet_dong_day', 'tet_que_em', 'synth_lan', 'custom']);

export const DEFAULT_STAGE_SETTINGS = {
  transparentBg: false,
  renderQuality: 'auto',
  petalLevel: 'low',
  roundDuration: 180,
  potMaxHp: 10000,
  maxDefenders: 50,
  quizEnabled: true,
  fortuneEnabled: true,
  likeGoal: 150,
  autoLive: false,
  botSpeed: 'medium',
  sfxEnabled: true,
  sfxVolume: 80,
  bgmEnabled: true,
  bgmVolume: 45,
  bgmTrack: 'tet_remix',
  bgmCustomUrl: '',
  aiVoiceEnabled: false,
  voiceName: 'hoaimy',
  voiceVolume: 95,
  autoRestart: true,
  showComments: false,
  showGiftToasts: true,
  showAiCaption: true,
  showSpotlight: true,
  showLeaderboard: true,
  showGiftLegend: true,
  layout: {
    hud: { x: 0, y: 0, scale: 100 },
    caption: { x: 0, y: 0, scale: 100 },
    toast: { x: 0, y: 0, scale: 100 },
    chat: { x: 0, y: 0, scale: 100 },
    leaderboard: { x: 0, y: 0, scale: 100 },
    guardLegend: { x: 0, y: 0, scale: 100 },
    attackLegend: { x: 0, y: 0, scale: 100 }
  }
};

function clampInt(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function normalizeLayoutBox(box, fallback) {
  return {
    x: clampInt(box?.x, -20, 20, fallback.x),
    y: clampInt(box?.y, -20, 20, fallback.y),
    scale: clampInt(box?.scale, 50, 150, fallback.scale)
  };
}

function normalizeSettings(raw, base = DEFAULT_STAGE_SETTINGS) {
  const next = structuredClone(base);
  if (!raw || typeof raw !== 'object') return next;

  if (typeof raw.transparentBg === 'boolean') next.transparentBg = raw.transparentBg;
  if (ALLOWED_RENDER_QUALITY.has(raw.renderQuality)) next.renderQuality = raw.renderQuality;
  if (ALLOWED_PETAL_LEVELS.has(raw.petalLevel)) next.petalLevel = raw.petalLevel;
  if (raw.roundDuration !== undefined) next.roundDuration = clampInt(raw.roundDuration, 30, 300, base.roundDuration);
  if (raw.potMaxHp !== undefined) next.potMaxHp = clampInt(raw.potMaxHp, 500, 100000, base.potMaxHp);
  if (raw.maxDefenders !== undefined) next.maxDefenders = clampInt(raw.maxDefenders, 4, 50, base.maxDefenders);
  if (typeof raw.quizEnabled === 'boolean') next.quizEnabled = raw.quizEnabled;
  if (typeof raw.fortuneEnabled === 'boolean') next.fortuneEnabled = raw.fortuneEnabled;
  if (raw.likeGoal !== undefined) next.likeGoal = clampInt(raw.likeGoal, 20, 5000, base.likeGoal);
  if (typeof raw.autoLive === 'boolean') next.autoLive = raw.autoLive;
  if (ALLOWED_BOT_SPEEDS.has(raw.botSpeed)) next.botSpeed = raw.botSpeed;
  if (typeof raw.sfxEnabled === 'boolean') next.sfxEnabled = raw.sfxEnabled;
  if (raw.sfxVolume !== undefined) next.sfxVolume = clampInt(raw.sfxVolume, 0, 100, base.sfxVolume);
  if (typeof raw.bgmEnabled === 'boolean') next.bgmEnabled = raw.bgmEnabled;
  if (raw.bgmVolume !== undefined) next.bgmVolume = clampInt(raw.bgmVolume, 0, 100, base.bgmVolume);
  if (ALLOWED_BGM_TRACKS.has(raw.bgmTrack)) next.bgmTrack = raw.bgmTrack;
  if (typeof raw.bgmCustomUrl === 'string') {
    const u = raw.bgmCustomUrl.trim().slice(0, 500);
    if (u === '' || /^https?:\/\//i.test(u) || u.startsWith('/audio/')) {
      next.bgmCustomUrl = u;
    }
  }
  if (typeof raw.aiVoiceEnabled === 'boolean') next.aiVoiceEnabled = raw.aiVoiceEnabled;
  if (ALLOWED_VOICES.has(raw.voiceName)) next.voiceName = raw.voiceName;
  if (raw.voiceVolume !== undefined) next.voiceVolume = clampInt(raw.voiceVolume, 0, 100, base.voiceVolume);
  if (typeof raw.autoRestart === 'boolean') next.autoRestart = raw.autoRestart;
  if (typeof raw.showComments === 'boolean') next.showComments = raw.showComments;
  if (typeof raw.showGiftToasts === 'boolean') next.showGiftToasts = raw.showGiftToasts;
  if (typeof raw.showAiCaption === 'boolean') next.showAiCaption = raw.showAiCaption;
  if (typeof raw.showSpotlight === 'boolean') next.showSpotlight = raw.showSpotlight;
  if (typeof raw.showLeaderboard === 'boolean') next.showLeaderboard = raw.showLeaderboard;
  if (typeof raw.showGiftLegend === 'boolean') next.showGiftLegend = raw.showGiftLegend;

  if (raw.layout && typeof raw.layout === 'object') {
    for (const key of Object.keys(DEFAULT_STAGE_SETTINGS.layout)) {
      if (raw.layout[key]) {
        next.layout[key] = normalizeLayoutBox(raw.layout[key], next.layout[key]);
      }
    }
  }

  return next;
}

function loadInitialSettings() {
  try {
    if (fs.existsSync(LOCAL_SETTINGS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_SETTINGS_PATH, 'utf8'));
      return normalizeSettings(parsed, DEFAULT_STAGE_SETTINGS);
    }
  } catch (err) {
    console.warn('[stageSettings] Could not load stage-settings.local.json:', err.message);
  }
  return structuredClone(DEFAULT_STAGE_SETTINGS);
}

function persist(settings) {
  try {
    fs.writeFileSync(LOCAL_SETTINGS_PATH, JSON.stringify(settings, null, 2), 'utf8');
  } catch (err) {
    console.warn('[stageSettings] Could not persist stage-settings.local.json:', err.message);
  }
}

let currentSettings = loadInitialSettings();

export function getStageSettings() {
  return structuredClone(currentSettings);
}

export function updateStageSettings(patch) {
  currentSettings = normalizeSettings(patch, currentSettings);
  persist(currentSettings);
  return getStageSettings();
}

export function resetLayoutSettings(key = null) {
  if (key && Object.hasOwn(DEFAULT_STAGE_SETTINGS.layout, key)) {
    currentSettings.layout[key] = structuredClone(DEFAULT_STAGE_SETTINGS.layout[key]);
  } else {
    currentSettings.layout = structuredClone(DEFAULT_STAGE_SETTINGS.layout);
  }
  persist(currentSettings);
  return getStageSettings();
}

export function resetStageSettings() {
  currentSettings = structuredClone(DEFAULT_STAGE_SETTINGS);
  persist(currentSettings);
  return getStageSettings();
}
