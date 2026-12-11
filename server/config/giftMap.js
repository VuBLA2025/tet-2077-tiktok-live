import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_OVERRIDE_PATH = path.join(__dirname, 'gift-map.local.json');

export const ACTION_META = {
  like: { label: 'Thả Tim • Tiếp Củi', side: 'guard', defaultCoins: 0 },
  firecracker: { label: 'Tràng Pháo Đỏ', side: 'guard', defaultCoins: 1 },
  lion: { label: 'Múa Lân Sư Rồng', side: 'guard', defaultCoins: 10 },
  carp: { label: 'Cá Chép Phản Lực', side: 'guard', defaultCoins: 99 },
  fireworks: { label: 'Pháo Hoa Giao Thừa', side: 'guard', defaultCoins: 500 },
  auntie: { label: 'Cô Hàng Xóm', side: 'chaos', defaultCoins: 15 },
  boss_kpi: { label: 'Sếp Giao KPI', side: 'chaos', defaultCoins: 30 },
  mecha_nian: { label: 'Quái Niên Thép', side: 'chaos', defaultCoins: 99 },
  traffic_rush: { label: 'Bão Kẹt Xe', side: 'chaos', defaultCoins: 1 }
};

export const DEFAULT_GIFT_CONFIG = {
  chatCommandsEnabled: false,
  chatCommands: {
    '!tim': 'like',
    '!cui': 'like',
    '!phao': 'firecracker',
    '!lan': 'lion',
    '!cachep': 'carp',
    '!giaothua': 'fireworks',
    '!cohangxom': 'auntie',
    '!sep': 'boss_kpi',
    '!kpi': 'boss_kpi',
    '!quainien': 'mecha_nian',
    '!ketxe': 'traffic_rush'
  },
  gifts: {
    firecracker: {
      names: ['rose', 'tiktok', 'hoa hồng', 'heart'],
      giftIds: [],
      minDiamonds: 1,
      side: 'guard'
    },
    traffic_rush: {
      names: ['finger heart', 'gg', 'ice cream cone', 'kẹt xe'],
      giftIds: [],
      minDiamonds: 1,
      side: 'chaos'
    },
    lion: {
      names: ['doughnut', 'paper crane', 'hand heart', 'perfume', 'bánh rán', 'panda'],
      giftIds: [],
      minDiamonds: 10,
      side: 'guard'
    },
    auntie: {
      names: ['rosa', 'heart me', 'friendship necklace', 'love you', 'tiny dino'],
      giftIds: [],
      minDiamonds: 15,
      side: 'chaos'
    },
    boss_kpi: {
      names: ['sunglasses', 'hat and mustache', 'corgi', 'cap', 'boxing'],
      giftIds: [],
      minDiamonds: 30,
      side: 'chaos'
    },
    carp: {
      names: ['money gun', 'hand wave', 'confetti', 'swan', 'whale', 'paper'],
      giftIds: [],
      minDiamonds: 99,
      side: 'guard'
    },
    mecha_nian: {
      names: ['mishka bear', 'boxing gloves', 'dragon', 'galaxy dragon'],
      giftIds: [],
      minDiamonds: 99,
      side: 'chaos'
    },
    fireworks: {
      names: ['galaxy', 'lion', 'tiktok universe', 'rocket', 'fireworks', 'interstellar', 'universe'],
      giftIds: [],
      minDiamonds: 500,
      side: 'guard'
    }
  }
};

function cloneDefaults() {
  return structuredClone(DEFAULT_GIFT_CONFIG);
}

function normalizeRule(rule, fallback) {
  const names = Array.isArray(rule?.names)
    ? rule.names.map((v) => String(v).trim().toLowerCase()).filter(Boolean)
    : [...fallback.names];
  const giftIds = Array.isArray(rule?.giftIds)
    ? rule.giftIds.map((v) => Number(v)).filter((n) => Number.isFinite(n) && n > 0)
    : [...fallback.giftIds];
  const minDiamonds = Number.isFinite(Number(rule?.minDiamonds))
    ? Math.max(0, Math.floor(Number(rule.minDiamonds)))
    : fallback.minDiamonds;
  return {
    names: Array.from(new Set(names)),
    giftIds: Array.from(new Set(giftIds)),
    minDiamonds,
    side: fallback.side
  };
}

function normalizeConfig(raw) {
  const base = cloneDefaults();
  if (!raw || typeof raw !== 'object') return base;

  base.chatCommandsEnabled = Boolean(raw.chatCommandsEnabled);
  if (raw.chatCommands && typeof raw.chatCommands === 'object') {
    const cleaned = {};
    for (const [cmd, action] of Object.entries(raw.chatCommands)) {
      const key = String(cmd).trim().toLowerCase();
      if (key && ACTION_META[action]) cleaned[key] = action;
    }
    if (Object.keys(cleaned).length > 0) base.chatCommands = cleaned;
  }

  if (raw.gifts && typeof raw.gifts === 'object') {
    for (const action of Object.keys(base.gifts)) {
      if (raw.gifts[action]) {
        base.gifts[action] = normalizeRule(raw.gifts[action], base.gifts[action]);
      }
    }
  }
  return base;
}

function loadInitialConfig() {
  try {
    if (fs.existsSync(LOCAL_OVERRIDE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_OVERRIDE_PATH, 'utf8'));
      return normalizeConfig(parsed);
    }
  } catch (err) {
    console.warn('[giftMap] Failed to load local override, using defaults:', err.message);
  }
  return cloneDefaults();
}

let currentConfig = loadInitialConfig();

export function getGiftConfig() {
  return structuredClone(currentConfig);
}

export function updateGiftConfig(nextRaw) {
  const normalized = normalizeConfig(nextRaw);
  currentConfig = normalized;
  try {
    fs.writeFileSync(LOCAL_OVERRIDE_PATH, JSON.stringify(normalized, null, 2), 'utf8');
  } catch (err) {
    console.warn('[giftMap] Could not persist gift-map.local.json:', err.message);
  }
  return getGiftConfig();
}

/**
 * Resolve a TikTok gift event to one of the 7 game gift actions.
 * Priority: explicit giftId -> explicit giftName -> guard diamond tier fallback.
 */
export function resolveGiftAction({ giftName = '', giftId = 0, diamondCount = 1, repeatCount = 1 } = {}) {
  const normName = String(giftName || '').trim().toLowerCase();
  const numId = Number(giftId) || 0;
  const totalDiamonds = Math.max(1, (Number(diamondCount) || 1) * (Number(repeatCount) || 1));

  // 1. Exact giftId match
  if (numId > 0) {
    for (const [action, rule] of Object.entries(currentConfig.gifts)) {
      if (rule.giftIds.includes(numId)) return action;
    }
  }

  // 2. Exact giftName match
  if (normName) {
    for (const [action, rule] of Object.entries(currentConfig.gifts)) {
      if (rule.names.includes(normName)) return action;
    }
  }

  // 3. Diamond tier fallback (sorted descending among guard rules so unknown gifts help defend)
  const tiers = ['fireworks', 'carp', 'lion', 'firecracker']
    .map((action) => ({ action, min: currentConfig.gifts[action]?.minDiamonds ?? 999999 }))
    .sort((a, b) => b.min - a.min);

  for (const tier of tiers) {
    if (totalDiamonds >= tier.min) return tier.action;
  }

  return 'firecracker';
}

export function resolveChatCommand(comment = '') {
  if (!currentConfig.chatCommandsEnabled) return null;
  const firstToken = String(comment || '').trim().split(/\s+/)[0]?.toLowerCase();
  if (!firstToken) return null;
  return currentConfig.chatCommands[firstToken] || null;
}
