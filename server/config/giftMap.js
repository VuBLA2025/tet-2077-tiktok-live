import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_OVERRIDE_PATH = path.join(process.env.TET_CONFIG_DIR || __dirname, 'gift-map.local.json');

export const ACTION_META = {
  like: { label: 'Thả Tim • Tiếp Củi', side: 'guard', defaultCoins: 0 },
  firecracker: { label: 'Tràng Pháo Đỏ', side: 'guard', defaultCoins: 1 },
  lion: { label: 'Múa Lân Sư Rồng', side: 'guard', defaultCoins: 30 },
  carp: { label: 'Ông Táo Cá Chép', side: 'guard', defaultCoins: 99 },
  fireworks: { label: 'Pháo Hoa Tên Bạn', side: 'guard', defaultCoins: 500 },
  dragon: { label: 'Rồng Vàng 2077', side: 'guard', defaultCoins: 1000 },
  traffic_rush: { label: 'Bão Kẹt Xe', side: 'chaos', defaultCoins: 1 },
  auntie: { label: 'Cô Hàng Xóm', side: 'chaos', defaultCoins: 10 },
  boss_kpi: { label: 'Sếp Giao KPI', side: 'chaos', defaultCoins: 99 },
  mecha_nian: { label: 'Quái Niên Thép', side: 'chaos', defaultCoins: 299 },
  blackout: { label: 'Cúp Điện', side: 'chaos', defaultCoins: 699 }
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
    '!rong': 'dragon',
    '!cohangxom': 'auntie',
    '!sep': 'boss_kpi',
    '!kpi': 'boss_kpi',
    '!quainien': 'mecha_nian',
    '!ketxe': 'traffic_rush',
    '!cupdien': 'blackout'
  },
  // The first name of each list is the one advertised on screen; prices are TikTok's own.
  gifts: {
    firecracker: {
      names: ['rose', 'tiktok', 'heart me', 'hoa hồng'],
      giftIds: [],
      minDiamonds: 1,
      side: 'guard'
    },
    lion: {
      names: ['doughnut', 'perfume', 'capybara', 'bánh rán'],
      giftIds: [],
      minDiamonds: 20,
      side: 'guard'
    },
    carp: {
      names: ['paper crane', 'hand heart', 'confetti', 'hạc giấy'],
      giftIds: [],
      minDiamonds: 99,
      side: 'guard'
    },
    fireworks: {
      names: ['money gun', 'gem gun', 'love balloon'],
      giftIds: [],
      minDiamonds: 450,
      side: 'guard'
    },
    dragon: {
      names: ['galaxy', 'fireworks', 'interstellar', 'lion', 'tiktok universe'],
      giftIds: [],
      minDiamonds: 1000,
      side: 'guard'
    },
    traffic_rush: {
      names: ['gg', 'ice cream cone', 'finger heart', 'traffic cone', 'scooter'],
      giftIds: [],
      minDiamonds: 1,
      side: 'chaos'
    },
    auntie: {
      names: ['rosa', 'friendship necklace'],
      giftIds: [],
      minDiamonds: 10,
      side: 'chaos'
    },
    boss_kpi: {
      names: ['hat and mustache', 'cap', 'office penguin'],
      giftIds: [],
      minDiamonds: 99,
      side: 'chaos'
    },
    mecha_nian: {
      names: ['boxing gloves', 'corgi', 'sunglasses'],
      giftIds: [],
      minDiamonds: 199,
      side: 'chaos'
    },
    blackout: {
      names: ['swan', 'bat headwear'],
      giftIds: [],
      minDiamonds: 699,
      side: 'chaos'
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
    // A table saved before an effect existed keeps its gifts: the new effect only gets names nobody uses yet.
    const taken = new Set(Object.keys(base.gifts).filter((a) => raw.gifts[a]).flatMap((a) => base.gifts[a].names));
    for (const action of Object.keys(base.gifts)) {
      if (!raw.gifts[action]) base.gifts[action].names = base.gifts[action].names.filter((n) => !taken.has(n));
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

/** Action of the side whose price tier fits one item. */
function actionByPrice(side, price) {
  const tier = Object.entries(currentConfig.gifts)
    .filter(([, rule]) => rule.side === side)
    .sort((a, b) => b[1].minDiamonds - a[1].minDiamonds)
    .find(([, rule]) => price >= rule.minDiamonds);
  return tier ? tier[0] : { guard: 'firecracker', chaos: 'traffic_rush' }[side];
}

/**
 * Resolve one TikTok gift to a game action.
 * Priority: explicit giftId -> explicit giftName -> price tier.
 * A gift nobody configured helps the guards, unless its sender plays for the other side: then `twin` applies.
 */
export function resolveGift({ giftName = '', giftId = 0, diamondCount = 1 } = {}) {
  const normName = String(giftName || '').trim().toLowerCase();
  const numId = Number(giftId) || 0;
  const rules = Object.entries(currentConfig.gifts);

  const byId = numId > 0 && rules.find(([, rule]) => rule.giftIds.includes(numId));
  if (byId) return { action: byId[0], twin: '' };

  const byName = normName && rules.find(([, rule]) => rule.names.includes(normName));
  if (byName) return { action: byName[0], twin: '' };

  // Price of one item, not of the whole combo: thirty Roses are thirty firecrackers, never one lion.
  const price = Math.max(1, Number(diamondCount) || 1);
  return { action: actionByPrice('guard', price), twin: actionByPrice('chaos', price) };
}

export function resolveChatCommand(comment = '') {
  if (!currentConfig.chatCommandsEnabled) return null;
  const firstToken = String(comment || '').trim().split(/\s+/)[0]?.toLowerCase();
  if (!firstToken) return null;
  return currentConfig.chatCommands[firstToken] || null;
}
