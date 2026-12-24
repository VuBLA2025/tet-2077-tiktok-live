// Rules of Tet 2077. Pure simulation: no DOM, no timers and injectable randomness/storage,
// so the overlay, the balance simulator and the Node tests all run exactly the same game.
import {
  ACTION_INFO, ACTS, BOSS_LINES, BOSS_NAMES, CUES, FORTUNES, MC, MOCK_CHATS, MOCK_USERS, QUIZ, YARD_STEPS, actIndex, fill, storyClock
} from './storyScript.js?v=30';

const STATS_KEY = 'tet2077_round_stats_v1';
const SESSION_KEY = 'tet2077_session_v1';
const SESSION_TTL_MS = 3 * 3600 * 1000;
const MAX_VIEWERS = 3000;
const VIP_COINS = 5;

export const GATE_Z = -14.3;

/** Standing spots, metres from the pot. x is mirrored for the right-hand side. */
export const SLOTS = (() => {
  const rows = [
    [0.2, [2.1, 2.9, 3.65]], [-0.75, [2.1, 2.9, 3.7]], [1.15, [2.15, 2.95]],
    [-3.75, [2.0, 2.8, 3.6]], [-4.65, [2.05, 2.85, 3.65]], [-5.55, [2.0, 2.8, 3.6]], [-6.45, [2.05, 2.85, 3.65]], [-7.35, [2.0, 2.8, 3.6]],
    [2.1, [1.75, 2.6]]
  ];
  const out = [];
  for (const [z, xs] of rows) for (const x of xs) out.push({ x: -x, z }, { x, z });
  return out;
})();
const CHAOS_ORDER = SLOTS.map((_, i) => i).sort((a, b) => {
  const rank = (s) => (s.x > 0 ? 0 : 40) + (s.z < -3 ? s.z : 20 - s.z);
  return rank(SLOTS[a]) - rank(SLOTS[b]);
});

export const MOBS = {
  traffic: { hp: 72, speed: 2.15, dmg: 125, cook: 0.45, y: 0.9 },
  deadline: { hp: 118, speed: 1.55, dmg: 185, cook: 0.8, y: 0.9 },
  bill: { hp: 54, speed: 1.8, dmg: 95, cook: 0.35, y: 1.5 }
};
export const BOSSES = {
  auntie: { hp: 880, speed: 1.35, dmg: 165, cook: 0.55, every: 2.7, stop: [-1.35, -4.2], shot: 'bubble', y: 1.7, scale: 1 },
  boss_kpi: { hp: 1450, speed: 1.45, dmg: 230, cook: 0.8, every: 3.1, stop: [1.35, -4.9], shot: 'stamp', y: 2.0, scale: 0.98 },
  mecha_nian: { hp: 2700, speed: 1.1, dmg: 310, cook: 1.1, every: 3.5, stop: [0, -5.9], shot: 'fire', y: 2.4, scale: 1 }
};
const ACT_WAVES = [
  { every: 6.4, mix: ['traffic', 'traffic', 'bill'] },
  { every: 4.3, mix: ['bill', 'traffic', 'bill', 'traffic'] },
  { every: 3.1, mix: ['deadline', 'deadline', 'bill', 'traffic'] },
  { every: 3.7, mix: ['deadline', 'traffic', 'bill'] },
  { every: 2.3, mix: ['traffic', 'deadline', 'bill', 'deadline'] }
];
/** Story beats, fired once per round when the cakes reach this percentage. */
const BEATS = [
  { at: 6, k: 'fortune' }, { at: 20, k: 'quiz' }, { at: 32, k: 'auntie' }, { at: 48, k: 'boss_kpi' }, { at: 57, k: 'quiz' }, { at: 66, k: 'mecha_nian' }
];

/** Tuned by simulation (test/balance.test.js): rooms that help settle near three wins in four, rooms that pay for chaos lose more than half. */
export const BALANCE = {
  sparkDmg: 33, sparkFire: 0.22, npcBossHp: 0.42, giftBossHp: 0.6, mobDmg: 0.8, bossDmg: 0.6, regen: 0.002,
  crowdBossHp: 0.05, crowdMobHp: 0.024, crowdSpawn: 0.014, villagerDmg: 19, villagerLevel: 3, slipper: 13,
  // During an SOS the pot is a little tougher, so quick hands really can save it.
  sosGuard: 0.62, sosSaved: 0.42,
  // Each win makes the next night harder, each loss easier.
  threatUp: 1.13, threatDown: 0.8, threatMin: 0.55, threatMax: 2.4
};

const GUARD_TINTS = [0xd2232b, 0xe8792a, 0x1f8a5b, 0x2a6fd1, 0xc9356f, 0xd9a21b, 0x0f9aa8, 0x8a4fd0];
const CHAOS_TINTS = [0x5a2a86, 0x7a1f52, 0x3b2f7a, 0x6b1f2f];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const xpForLevel = (n) => Math.round(20 * Math.pow(Math.max(0, n - 1), 1.6));
export function levelOf(xp) {
  let n = 1;
  while (n < 99 && xp >= xpForLevel(n + 1)) n++;
  return n;
}

/** Lower-case, accent-free form used to understand chat ("Thủ!" -> "thu"). */
export function plain(text) {
  return String(text || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

export class TetBanhChungGame {
  constructor({ onEvent = () => {}, storage = null, rng = Math.random, now = () => Date.now(), settings = {} } = {}) {
    this.onEvent = onEvent;
    this.storage = storage;
    this.rng = rng;
    this.now = now;
    this.settings = {
      roundDuration: 180, potMaxHp: 10000, maxDefenders: 50, autoLive: false, botSpeed: 'medium', autoRestart: true,
      showSpotlight: true, transparentBg: false, quizEnabled: true, fortuneEnabled: true, likeGoal: 150, ...settings
    };
    this.t = 0;
    this.nextId = 1;
    this.viewers = new Map();
    this.slots = new Array(SLOTS.length).fill(null);
    this.combos = new Map();
    this.cues = [];
    this.lastPick = new Map();
    this.likes = 0;
    this.roomViewers = 0;
    this.totalLikesRoom = 0;
    this.totalCoins = 0;
    this.yardLevel = 0;
    this.kills = 0;
    this.roundNo = 0;
    this.threat = 1;
    this.winStreak = 0;
    this.goal = { value: 0, target: this.settings.likeGoal, n: 0, idle: 0 };
    this.chain = { n: 0, t: 0, last: '' };
    this.stats = this.readJson(STATS_KEY) || {};
    this.roundsWon = Math.max(0, Number(this.stats.roundsWon) || 0);
    this.roundsLost = Math.max(0, Number(this.stats.roundsLost) || 0);
    this.saveT = 10;
    this.botT = 1;
    this.quietT = 0;
    this.restoreSession();
    this.startRound(true);
  }

  // ---------------------------------------------------------------- helpers

  emit(type, payload = {}) { this.onEvent(type, payload); }
  rand(a, b) { return a + this.rng() * (b - a); }

  /** Random pick that avoids repeating the previous one for the same list. */
  pick(list, key = null) {
    if (list.length < 2) return list[0];
    let i = Math.floor(this.rng() * list.length);
    if (key !== null) {
      if (i === this.lastPick.get(key)) i = (i + 1) % list.length;
      this.lastPick.set(key, i);
    }
    return list[i];
  }

  say(key, vars = {}, { mood = 'excited', priority = false } = {}) {
    const list = Array.isArray(key) ? key : MC[key];
    if (!list) return;
    this.emit('mc', { key: Array.isArray(key) ? 'act' : key, text: fill(this.pick(list, Array.isArray(key) ? 'act' : key), vars), mood, priority });
  }

  cue(key, vars = {}, tone = 'info') {
    const raw = CUES[key];
    if (!raw) return;
    const text = fill(Array.isArray(raw) ? this.pick(raw, `cue:${key}`) : raw, vars);
    this.cues.unshift({ id: this.nextId++, key, text, tone, at: this.now() });
    this.cues.length = Math.min(this.cues.length, 6);
  }

  text(x, y, z, text, tone = 'gold') { this.emit('text', { x, y, z, text, tone }); }

  readJson(key) {
    try {
      return JSON.parse(this.storage?.getItem(key) || 'null');
    } catch {
      return null;
    }
  }

  writeJson(key, value) {
    try {
      this.storage?.setItem(key, JSON.stringify(value));
    } catch {
      // Storage can be full or blocked inside a browser source; the show goes on without it.
    }
  }

  restoreSession() {
    const s = this.readJson(SESSION_KEY);
    if (!s || this.now() - Number(s.at || 0) > SESSION_TTL_MS) return;
    this.totalCoins = Math.max(0, Number(s.coins) || 0);
    this.likes = Math.max(0, Number(s.likes) || 0);
    this.yardLevel = YARD_STEPS.filter((y) => this.totalCoins >= y.coins).length;
    for (const v of Array.isArray(s.viewers) ? s.viewers : []) {
      if (!v?.id || !v?.name) continue;
      const w = this.viewer({ id: String(v.id), name: v.name, avatarUrl: v.avatarUrl });
      Object.assign(w, {
        xp: Number(v.xp) || 0, coins: Number(v.coins) || 0, atk: Number(v.atk) || 0, likes: Number(v.likes) || 0,
        team: v.team === 'chaos' ? 'chaos' : 'guard', followed: Boolean(v.followed)
      });
      w.level = levelOf(w.xp);
    }
  }

  saveSession() {
    const viewers = [...this.viewers.values()].filter((v) => !v.bot && v.xp > 0)
      .sort((a, b) => b.coins - a.coins || b.xp - a.xp).slice(0, 200)
      .map(({ id, name, avatarUrl, xp, coins, atk, likes, team, followed }) => ({ id, name, avatarUrl, xp, coins, atk, likes, team, followed }));
    this.writeJson(SESSION_KEY, { at: this.now(), coins: this.totalCoins, likes: this.likes, viewers });
  }

  // ---------------------------------------------------------------- viewers

  viewer({ id = '', name = '', avatarUrl = '', bot = false } = {}) {
    const cleanName = String(name || id || 'Khách').trim().slice(0, 40) || 'Khách';
    const key = String(id || `n:${cleanName}`);
    let v = this.viewers.get(key);
    if (!v) {
      if (this.viewers.size >= MAX_VIEWERS) this.pruneViewers();
      let h = 7;
      for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
      // Extra mixing: look-alike ids (user01, user02…) must not end up dressed the same.
      const seed = (Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0) / 4294967296;
      v = {
        id: key, name: cleanName, avatarUrl: '', bot, team: 'guard', xp: 0, level: 1, coins: 0, atk: 0, likes: 0,
        roundCoins: 0, roundAtk: 0, roundScore: 0, likeXp: 0, lastSeen: this.t, chatXpT: -9, fortuneT: -999, shareT: -999, followed: false,
        boost: 0, throwT: 0, cd: 1 + seed * 2, slot: -1, born: this.t, seed, tint: GUARD_TINTS[Math.floor(seed * GUARD_TINTS.length)], crownT: 0, active: false
      };
      this.viewers.set(key, v);
    }
    v.name = cleanName;
    if (avatarUrl) v.avatarUrl = String(avatarUrl);
    v.lastSeen = this.t;
    return v;
  }

  pruneViewers() {
    const old = [...this.viewers.values()].filter((v) => v.coins === 0 && v.atk === 0 && v.slot < 0).sort((a, b) => a.lastSeen - b.lastSeen);
    for (const v of old.slice(0, Math.ceil(MAX_VIEWERS / 4))) this.viewers.delete(v.id);
  }

  /** Give the viewer a spot in the yard; the quietest free visitor makes room when it is full. */
  seat(v) {
    if (v.slot >= 0) return true;
    const cap = Math.min(this.settings.maxDefenders, SLOTS.length);
    const used = this.slots.reduce((n, s) => n + (s ? 1 : 0), 0);
    if (used >= cap) {
      let out = null;
      for (const id of this.slots) {
        const w = id && this.viewers.get(id);
        if (!w || w.lastSeen >= v.lastSeen) continue;
        const rank = (x) => (x.roundCoins + x.roundAtk > 0 ? 2 : 0) + (x.active ? 1 : 0);
        if (rank(w) > (v.active ? 1 : 0) && rank(w) >= 2) continue;
        if (!v.active && w.active) continue;
        if (!out || rank(w) < rank(out) || (rank(w) === rank(out) && w.lastSeen < out.lastSeen)) out = w;
      }
      if (!out) return false;
      this.unseat(out);
    }
    const order = v.team === 'chaos' ? CHAOS_ORDER : SLOTS.map((_, i) => i);
    const spot = order.find((i) => !this.slots[i]);
    if (spot === undefined) return false;
    this.slots[spot] = v.id;
    v.slot = spot;
    v.born = this.t;
    return true;
  }

  unseat(v) {
    if (v.slot >= 0) this.slots[v.slot] = null;
    v.slot = -1;
  }

  addXp(v, xp) {
    v.xp += xp;
    v.roundScore += xp;
    const level = levelOf(v.xp);
    if (level > v.level) {
      v.level = level;
      v.boost = Math.max(v.boost, 5);
      this.emit('level', { viewer: v, level });
      if ([3, 5, 8, 10, 15, 20].includes(level)) this.say('levelUp', { n: v.name, g: level });
    }
  }

  addTeam(side, points) { this.teams[side] += points; }

  /** 0 = Pha dominates, 1 = Thu dominates. */
  tug() { return (this.teams.guard + 40) / (this.teams.guard + this.teams.chaos + 80); }

  touch(v) {
    v.active = true;
    this.quietT = 0;
    this.seat(v);
  }

  pos(v) {
    if (this.thrones?.guard?.id === v.id) return { x: -3.25, y: 1.3, z: -2.3 };
    if (this.thrones?.chaos?.id === v.id) return { x: 3.25, y: 1.3, z: -2.3 };
    const s = SLOTS[v.slot];
    return s ? { x: s.x, y: 0, z: s.z } : { x: v.team === 'chaos' ? 2.4 : -2.4, y: 0, z: 0.4 };
  }

  // ---------------------------------------------------------------- viewer input

  handleJoin(who) {
    const v = this.viewer(who);
    const fresh = v.slot < 0;
    this.seat(v);
    if (fresh && v.slot >= 0) this.emit('join', { viewer: v });
  }

  handleLike(who, count = 1) {
    const v = this.viewer(who);
    const n = clamp(Math.round(Number(count) || 1), 1, 500);
    this.touch(v);
    v.likes += n;
    this.likes += n;
    v.likeXp += n;
    if (v.likeXp >= 5) {
      const gain = Math.floor(v.likeXp / 5);
      v.likeXp -= gain * 5;
      this.addXp(v, gain);
    }
    v.boost = Math.min(9, Math.max(v.boost, 1.6) + n * 0.12);
    this.likeRate += n;
    this.addTeam(v.team, n);
    if (this.phase === 'cooking') {
      // One tap matters in a quiet room and still counts, less, in a crowded one.
      const gain = (n * 1.5) / (1 + this.likeRate / 26);
      this.fire = v.team === 'chaos' ? Math.max(0, this.fire - gain * 0.35) : Math.min(100, this.fire + gain);
      if (v.team === 'guard') {
        if (this.sosT > 0) this.heal(this.maxHp * 0.0022 * Math.min(n, 30), false);
        if (this.blackoutT > 0) this.blackoutT = Math.max(0, this.blackoutT - Math.min(n, 30) * 0.05);
      }
    }
    this.goal.value += n;
    this.goal.idle = 0;
    this.emit('like', { viewer: v, n });
    if (this.goal.value >= this.goal.target) this.reachGoal();
    else if (!this.goal.called && this.goal.value >= this.goal.target * 0.82) {
      this.goal.called = true;
      this.cue('goal', {}, 'hot');
    }
  }

  reachGoal() {
    const n = this.goal.n + 1;
    const target = Math.min(5000, Math.ceil((this.goal.target * 1.35) / 50) * 50);
    this.goal = { value: 0, target, n, idle: 0, called: false };
    this.burstT = 8;
    this.fire = 100;
    for (const e of this.living()) this.hurt(e, 130 + 25 * n, null);
    this.emit('burst', { n });
    this.say('burst', {}, { priority: true });
  }

  handleChat(who, text) {
    const v = this.viewer(who);
    this.touch(v);
    if (this.t - v.chatXpT > 3) {
      v.chatXpT = this.t;
      this.addXp(v, 2);
      this.addTeam(v.team, 5);
    }
    v.boost = Math.max(v.boost, 2.5);
    const s = plain(text);
    if (!s) return;
    const answer = s.match(/^(?:dap an |chon |cau )?([abc])$/);
    if (answer && this.quiz?.phase === 'open') {
      this.answerQuiz(v, answer[1].toUpperCase());
      return;
    }
    if (/^(1|thu|giu|phe thu|giu bep|team thu|phe 1)$/.test(s)) this.setTeam(v, 'guard');
    else if (/^(2|pha|phe pha|pha bep|team pha|phe 2)$/.test(s)) this.setTeam(v, 'chaos');
    else if (this.settings.fortuneEnabled && s.length <= 28 && /\bloc\b/.test(s)) this.drawFortune(v);
  }

  setTeam(v, team) {
    if (v.team === team) return;
    v.team = team;
    v.tint = team === 'chaos' ? CHAOS_TINTS[Math.floor(v.seed * CHAOS_TINTS.length)] : GUARD_TINTS[Math.floor(v.seed * GUARD_TINTS.length)];
    this.unseat(v);
    this.seat(v);
    this.emit('team', { viewer: v, team });
  }

  drawFortune(v) {
    if (this.t - v.fortuneT < 90 || this.fortunes.length >= 10) return;
    v.fortuneT = this.t;
    this.addXp(v, 4);
    this.fortunes.push({ viewer: v, card: this.pick(FORTUNES, 'fortune') });
  }

  handleFollow(who) {
    const v = this.viewer(who);
    this.touch(v);
    if (v.followed) return;
    v.followed = true;
    this.addXp(v, 15);
    this.addTeam(v.team, 30);
    v.boost = Math.max(v.boost, 10);
    this.heal(this.maxHp * 0.015, false);
    this.emit('follow', { viewer: v });
    this.say('follow', { n: v.name });
  }

  handleShare(who) {
    const v = this.viewer(who);
    this.touch(v);
    if (this.t - v.shareT < 60) return;
    v.shareT = this.t;
    this.addXp(v, 15);
    this.addTeam(v.team, 30);
    v.boost = Math.max(v.boost, 10);
    this.frozenT = Math.max(this.frozenT, 3);
    for (const e of this.living()) if (!e.boss) e.z = Math.max(GATE_Z, e.z - 1.6);
    this.emit('share', { viewer: v });
    this.say('share', { n: v.name });
  }

  // ---------------------------------------------------------------- gifts

  /**
   * One gift event. `count` is how many items this event adds (never the running combo total),
   * `coins` is what those items cost together, `twin` replaces `action` when the sender plays for chaos.
   */
  handleGift(who, { action: wanted, twin = '', coins = 0, count = 1, giftName = '', giftIcon = '', comboCount = 0 } = {}) {
    const v = this.viewer(who);
    const action = twin && v.team === 'chaos' ? twin : wanted;
    const info = ACTION_INFO[action];
    if (!info) return;
    const n = clamp(Math.round(Number(count) || 1), 1, 9999);
    const paid = Math.max(0, Math.round(Number(coins) || 0));
    const side = info.side;
    this.touch(v);
    if (v.team !== side && v.roundCoins + v.roundAtk === 0) this.setTeam(v, side);
    v.boost = Math.max(v.boost, 12);
    if (side === 'guard') {
      v.coins += paid;
      v.roundCoins += paid;
    } else {
      v.atk += paid;
      v.roundAtk += paid;
    }
    this.addXp(v, Math.min(20000, paid * 10));
    this.addTeam(side, paid * 10);
    this.addCoins(paid);

    const ck = `${v.id}:${action}`;
    const old = this.combos.get(ck);
    const combo = old && this.t - old.t < 9 ? { n: old.n + n, coins: old.coins + paid, t: this.t } : { n, coins: paid, t: this.t };
    combo.n = Math.max(combo.n, Number(comboCount) || 0);
    this.combos.set(ck, combo);
    if (this.combos.size > 400) for (const [k, c] of this.combos) if (this.t - c.t > 30) this.combos.delete(k);

    if (this.chain.t <= 0) this.chain = { n: 0, t: 0, last: '' };
    if (this.chain.last !== v.id) this.chain.n += 1;
    this.chain.last = v.id;
    this.chain.t = 30;
    const mult = this.chainMult() * (this.sosT > 0 && side === 'guard' ? 2 : 1);

    this.crownThrone(side, v);
    this.emit('gift', {
      action, side, viewer: v, coins: paid, count: n, combo: combo.n, comboCoins: combo.coins, giftName, giftIcon, mult,
      vip: this.settings.showSpotlight !== false && paid >= VIP_COINS, first: combo.n === n
    });
    if (combo.n === n || [10, 30, 66, 99, 188, 520, 999].some((m) => combo.n >= m && combo.n - n < m)) {
      this.say(action, { n: v.name }, { priority: paid >= VIP_COINS, mood: side === 'chaos' ? 'sarcastic' : 'excited' });
    }
    if (paid >= 99) this.cue('bigGift', { n: v.name }, 'gift');
    if (this.phase === 'cooking') this.applyGift(action, n, mult, v);
  }

  chainMult() { return 1 + Math.min(1, Math.floor(this.chain.n / 3) * 0.25); }

  addCoins(paid) {
    this.totalCoins += paid;
    const level = YARD_STEPS.filter((y) => this.totalCoins >= y.coins).length;
    if (level > this.yardLevel) {
      this.yardLevel = level;
      this.emit('yard', { level, name: YARD_STEPS[level - 1].name });
      this.say('yard', { g: YARD_STEPS[level - 1].name });
    }
  }

  crownThrone(side, v) {
    const key = side === 'guard' ? 'roundCoins' : 'roundAtk';
    const cur = this.thrones[side];
    if (v[key] <= 0) return;
    if (cur && cur.id !== v.id && this.viewers.get(cur.id)?.[key] >= v[key]) return;
    const prev = cur && cur.id !== v.id ? cur : null;
    const fresh = !cur || cur.id !== v.id;
    this.thrones[side] = { id: v.id, name: v.name, avatarUrl: v.avatarUrl, coins: v[key] };
    const other = side === 'guard' ? 'chaos' : 'guard';
    if (this.thrones[other]?.id === v.id) this.thrones[other] = this.topThrone(other, v.id);
    if (fresh) {
      this.emit('throne', { side, leader: this.thrones[side], prev });
      if (prev) {
        this.say('throne', { n: v.name });
        this.cue('throne', { n: v.name }, 'gift');
      }
    }
  }

  topThrone(side, skipId) {
    const key = side === 'guard' ? 'roundCoins' : 'roundAtk';
    let best = null;
    for (const v of this.viewers.values()) if (v.id !== skipId && v[key] > 0 && (!best || v[key] > best[key])) best = v;
    return best ? { id: best.id, name: best.name, avatarUrl: best.avatarUrl, coins: best[key] } : null;
  }

  applyGift(action, n, mult, v) {
    const at = this.pos(v);
    switch (action) {
      case 'firecracker': {
        const shots = Math.min(9, 2 + n);
        const dmg = (62 * Math.max(1, (3 * n) / shots)) * mult;
        const foes = this.living().sort((a, b) => b.z - a.z);
        for (let i = 0; i < shots; i++) {
          const e = foes[i % Math.max(1, foes.length)];
          this.shoot({
            kind: 'cracker', big: n >= 5 || i === 0, from: [at.x, at.y + 1.2, at.z], target: e?.id ?? null, delay: i * 0.09,
            to: e ? [e.x, 0.9, e.z] : [this.rand(-1.6, 1.6), 0.2, this.rand(-6.5, -3.2)], dur: this.rand(0.45, 0.65), arc: 1.9, dmg, aoe: 1.3, by: v.id
          });
        }
        this.fire = Math.min(100, this.fire + 5 * Math.min(n, 12));
        this.addCook(0.1 * Math.min(n, 30));
        break;
      }
      case 'lion':
        this.summon('lion', 9, 3, n, v, mult);
        this.fire = Math.min(100, this.fire + 14);
        break;
      case 'carp':
        this.summon('carp', 9, 2.5, n, v, mult);
        this.shieldT = Math.max(this.shieldT, 7 + 1.5 * (n - 1));
        this.heal(this.maxHp * (0.13 + 0.05 * Math.min(8, n - 1)) * mult);
        this.addCook(3 * Math.min(n, 4));
        break;
      case 'fireworks':
        for (const e of this.living()) this.hurt(e, 460 * n * mult, v.id);
        this.heal(this.maxHp * 0.14 * mult);
        this.addCook(5);
        this.cookBoostT = Math.max(this.cookBoostT, 12);
        this.fire = 100;
        this.emit('skyName', { viewer: v, count: n });
        break;
      case 'dragon':
        this.summon('dragon', 13, 13, n, v, mult);
        this.shieldT = Math.max(this.shieldT, 14);
        this.heal(this.maxHp * 0.45 * mult);
        this.addCook(8);
        this.cookBoostT = Math.max(this.cookBoostT, 14);
        this.fire = 100;
        this.emit('skyName', { viewer: v, count: n, delay: 5.5 });
        break;
      case 'traffic_rush': {
        const k = Math.min(6, n);
        for (let i = 0; i < k; i++) this.spawn('traffic', { sender: v, scale: 1.12 + Math.min(0.55, (n - k) * 0.03), hp: 1.25 * Math.max(1, n / k) * mult, delay: i * 0.5 });
        break;
      }
      case 'auntie':
      case 'boss_kpi':
      case 'mecha_nian': {
        const cur = this.living().find((e) => e.type === action);
        if (cur) {
          // A second gift feeds the boss instead of stacking a clone.
          cur.maxHp += BOSSES[action].hp * 0.6 * n * mult;
          cur.hp = Math.min(cur.maxHp, cur.hp + BOSSES[action].hp * 0.8 * n * mult);
          cur.scale = Math.min(cur.baseScale * 1.3, cur.scale + 0.05 * n);
          cur.rage = Math.min(1.7, cur.rage + 0.12 * n);
          cur.sender = { name: v.name, avatarUrl: v.avatarUrl };
          this.emit('bossFed', { type: action, viewer: v });
        } else this.spawn(action, { sender: v, hp: (BALANCE.giftBossHp + 0.35 * (n - 1)) * mult });
        break;
      }
      case 'blackout':
        this.blackoutT = Math.max(this.blackoutT, 7 + 2 * (n - 1));
        this.shieldT = 0;
        this.fire = Math.max(0, this.fire - 45);
        for (let i = 0; i < 5; i++) this.spawn('traffic', { sender: i === 0 ? v : null, hp: 1.1 * mult, delay: i * 0.45 });
        this.emit('blackout', { viewer: v });
        break;
      default:
        break;
    }
  }

  summon(type, dur, extra, n, v, mult) {
    const sender = { name: v.name, avatarUrl: v.avatarUrl };
    const cur = this.summons.find((s) => s.type === type);
    if (cur && type !== 'dragon') {
      cur.dur = Math.min(cur.t + 32, cur.dur + extra * n);
      cur.power = Math.min(6, cur.power + n);
      cur.sender = sender;
      cur.by = v.id;
      return;
    }
    const s = { id: this.nextId++, type, t: 0, dur: type === 'dragon' ? dur : Math.min(30, dur + extra * (n - 1)), power: Math.min(6, n), mult, sender, by: v.id, tick: 0 };
    if (cur) {
      if (this.dragonQueue.length < 4) this.dragonQueue.push(s);
    } else this.summons.push(s);
    if (type === 'dragon' && n > 1) for (let i = 1; i < Math.min(n, 3); i++) this.dragonQueue.push({ ...s, id: this.nextId++, t: 0 });
  }

  // ---------------------------------------------------------------- combat

  living() { return this.enemies.filter((e) => !(e.deadT > 0) && e.wait <= 0); }

  crowd() {
    let guards = 0;
    let chaos = 0;
    for (const id of this.slots) {
      const v = id && this.viewers.get(id);
      if (!v) continue;
      if (v.team === 'chaos') chaos++;
      else guards++;
    }
    return { guards, chaos };
  }

  spawn(type, { sender = null, hp = 1, scale = 1, delay = 0 } = {}) {
    const boss = BOSSES[type];
    const def = boss || MOBS[type];
    if (!def || (!boss && this.enemies.length >= 34)) return null;
    const actK = [1, 1.12, 1.3, 1.42, 1.55][this.act];
    const max = def.hp * hp * actK * this.threat * (1 + this.guards * (boss ? BALANCE.crowdBossHp : BALANCE.crowdMobHp));
    const e = {
      id: this.nextId++, type, boss: Boolean(boss), x: boss ? boss.stop[0] * 0.3 : this.rand(-1.05, 1.05), z: GATE_Z - 0.4, tx: boss ? boss.stop[0] : this.rand(-1.0, 1.0),
      hp: max, maxHp: max, age: 0, seed: this.rng(), scale: scale * (boss?.scale ?? this.rand(0.92, 1.08)), baseScale: boss?.scale ?? 1, state: 'walk', atkT: 0, cd: 1.1, hitT: 0, deadT: 0,
      wait: delay, rage: 1, sender: sender ? { name: sender.name, avatarUrl: sender.avatarUrl } : null
    };
    this.enemies.push(e);
    if (boss) {
      this.emit('bossSpawn', { type, name: BOSS_NAMES[type], sender: e.sender });
      this.cue('boss', { b: BOSS_NAMES[type] }, 'hot');
    }
    return e;
  }

  hurt(e, dmg, byId) {
    if (e.deadT > 0) return;
    e.hp -= dmg;
    e.hitT = 0.12;
    if (dmg >= 40 && this.textBudget > 0) {
      this.textBudget -= 1;
      this.text(e.x, (BOSSES[e.type] || MOBS[e.type]).y + 1.1 + (e.boss ? 1.4 : 0.4), e.z, String(Math.round(dmg)), dmg >= 220 ? 'crit' : 'hit');
    }
    if (e.hp > 0) return;
    e.hp = 0;
    e.deadT = 0.55;
    this.kills++;
    const v = byId && this.viewers.get(byId);
    if (v) this.addXp(v, e.boss ? 20 : 1);
    this.emit('enemyDown', { type: e.type, boss: e.boss, x: e.x, z: e.z, by: v || null });
    if (e.boss) {
      this.addCook(2);
      this.heal(this.maxHp * 0.05);
      this.say('bossDown', { b: BOSS_NAMES[e.type] }, { priority: true });
    }
  }

  shoot({ kind, from, to, dur = 0.6, arc = 1.4, dmg = 0, cook = 0, target = null, aoe = 0, by = null, big = false, delay = 0, text = '', side = 'guard' }) {
    if (this.shots.length > 90) return;
    this.shots.push({ id: this.nextId++, kind, from, to: [...to], t: -delay, dur, arc, dmg, cook, target, aoe, by, big, text, side });
  }

  heal(amount, show = true) {
    if (this.phase !== 'cooking') return;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    if (show && this.hp - before > this.maxHp * 0.01) this.emit('heal', { amount: this.hp - before });
  }

  addCook(pct) {
    if (this.phase !== 'cooking') return;
    this.cook = Math.min(this.nianAlive() ? 90 : 100, this.cook + pct);
  }

  nianAlive() { return this.gate && this.enemies.some((e) => e.type === 'mecha_nian' && !(e.deadT > 0)); }

  hitPot(dmg, cook, kind) {
    if (this.phase !== 'cooking') return;
    if (this.shieldT > 0) {
      this.emit('potHit', { shield: true, kind, dmg: 0 });
      return;
    }
    const real = dmg * (this.burstT > 0 ? 0.5 : 1) * (this.sosT > 0 ? BALANCE.sosGuard : 1) * (0.85 + 0.15 * this.threat);
    this.hp = Math.max(0, this.hp - real);
    this.cook = Math.max(ACTS[this.act].at, this.cook - cook);
    this.cookDropFlash = 0.8;
    this.sinceHit = 0;
    this.emit('potHit', { shield: false, kind, dmg: real });
    if (this.hp <= 0) this.endRound(false);
    else if (this.hp < this.maxHp * 0.3 && this.sosCd <= 0) {
      this.sosT = 13;
      this.sosCd = 45;
      this.emit('sos', { state: 'on' });
      this.say('sos', {}, { priority: true });
      this.cue('sos', {}, 'hot');
    }
  }

  // ---------------------------------------------------------------- quiz

  openQuiz(force = false) {
    if (this.quiz || this.phase !== 'cooking' || (!force && !this.settings.quizEnabled)) return false;
    if (!this.quizBag?.length) {
      this.quizBag = QUIZ.map((_, i) => i);
      for (let i = this.quizBag.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [this.quizBag[i], this.quizBag[j]] = [this.quizBag[j], this.quizBag[i]];
      }
    }
    const item = QUIZ[this.quizBag.pop()];
    const opts = item.o.map((text, i) => ({ text, right: i === 0 }));
    for (let i = opts.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [opts[i], opts[j]] = [opts[j], opts[i]];
    }
    this.quiz = {
      q: item.q, fact: item.f, phase: 'open', t: 25, dur: 25, answers: new Map(), counts: { A: 0, B: 0, C: 0 }, fastest: null,
      options: opts.map((o, i) => ({ k: 'ABC'[i], ...o }))
    };
    this.emit('quiz', { phase: 'open', quiz: this.quiz });
    this.say('quizOpen', { q: item.q }, { priority: true });
    this.cue('quizOpen', {}, 'hot');
    return true;
  }

  answerQuiz(v, key) {
    const z = this.quiz;
    if (!z || z.phase !== 'open' || z.answers.has(v.id)) return;
    z.answers.set(v.id, key);
    z.counts[key] += 1;
    if (!z.fastest && z.options.find((o) => o.k === key)?.right) z.fastest = v;
    this.emit('answer', { viewer: v, key });
  }

  closeQuiz() {
    const z = this.quiz;
    const right = z.options.find((o) => o.right);
    z.phase = 'reveal';
    z.t = 6;
    let ok = 0;
    for (const [id, key] of z.answers) {
      if (key !== right.k) continue;
      ok++;
      const v = this.viewers.get(id);
      if (!v) continue;
      this.addXp(v, 25);
      this.addTeam(v.team, 50);
      v.boost = Math.max(v.boost, 12);
    }
    z.right = right.k;
    z.ok = ok;
    if (z.fastest) z.fastest.crownT = 60;
    if (ok > 0) {
      this.fire = Math.min(100, this.fire + 25);
      if (ok * 2 >= z.answers.size) this.addCook(3);
    }
    this.emit('quiz', { phase: 'reveal', quiz: z });
    this.say('quizReveal', { a: right.text, f: z.fact }, { priority: true });
    if (z.fastest) this.say('quizCrown', { n: z.fastest.name });
    this.cue('quizReveal', {}, 'info');
  }

  // ---------------------------------------------------------------- rounds

  startRound(first = false) {
    this.phase = 'cooking';
    this.phaseT = 0;
    this.roundNo += 1;
    this.maxHp = this.settings.potMaxHp;
    this.hp = this.maxHp;
    this.cook = 0;
    this.act = 0;
    this.fire = 42;
    this.likeRate = 0;
    this.enemies = [];
    this.shots = [];
    this.summons = [];
    this.dragonQueue = [];
    this.fortunes = [];
    this.fortuneT = 0;
    this.beats = BEATS.map((b) => ({ ...b, done: false }));
    this.quiz = null;
    this.gate = false;
    this.spawnT = 5;
    this.sparkT = 1;
    this.shieldT = 0;
    this.frozenT = 0;
    this.blackoutT = 0;
    this.burstT = 0;
    this.cookBoostT = 0;
    this.sosT = 0;
    this.sosCd = 0;
    this.sinceHit = 99;
    this.cookDropFlash = 0;
    this.countN = 0;
    this.guards = 0;
    this.textBudget = 8;
    this.roundKills = this.kills;
    this.teams = { guard: 0, chaos: 0 };
    this.thrones = { guard: null, chaos: null };
    for (const v of this.viewers.values()) {
      v.roundCoins = 0;
      v.roundAtk = 0;
      v.roundScore = 0;
    }
    this.emit('round', { first, no: this.roundNo });
    this.emit('act', { index: 0, act: ACTS[0] });
    this.say(ACTS[0].mc, {}, { priority: !first });
  }

  endRound(win) {
    if (this.phase !== 'cooking') return;
    this.phase = win ? 'victory' : 'defeat';
    this.phaseT = win ? 16 : 13;
    this.shots = [];
    this.quiz = null;
    this.emit('quiz', { phase: 'close' });
    this.fortunes = [];
    if (win) {
      this.roundsWon += 1;
      this.winStreak += 1;
      this.threat = Math.min(BALANCE.threatMax, this.threat * BALANCE.threatUp);
      this.cook = 100;
      for (const e of this.living()) {
        e.hp = 0;
        e.deadT = 0.55;
        this.emit('enemyDown', { type: e.type, boss: e.boss, x: e.x, z: e.z, by: null });
      }
      this.summons = this.summons.filter((s) => s.type === 'dragon');
    } else {
      this.roundsLost += 1;
      this.winStreak = 0;
      this.threat = Math.max(BALANCE.threatMin, this.threat * BALANCE.threatDown);
      this.summons = [];
      this.fire = 0;
    }
    this.writeJson(STATS_KEY, { roundsWon: this.roundsWon, roundsLost: this.roundsLost });
    const side = win ? 'guard' : 'chaos';
    const coin = win ? 'roundCoins' : 'roundAtk';
    const top3 = [...this.viewers.values()].filter((v) => v[coin] > 0 || (v.team === side && v.roundScore > 0))
      .sort((a, b) => b[coin] - a[coin] || b.roundScore - a.roundScore).slice(0, 3)
      .map((v) => ({ id: v.id, name: v.name, avatarUrl: v.avatarUrl, coins: v[coin], score: v.roundScore, level: v.level }));
    this.result = { win, side, top3, kills: this.kills - this.roundKills, streak: this.winStreak, fortune: this.pick(FORTUNES, 'end'), auto: this.settings.autoRestart !== false };
    this.emit(win ? 'victory' : 'defeat', this.result);
    this.say(win ? 'victory' : 'defeat', {}, { priority: true, mood: win ? 'excited' : 'sarcastic' });
    this.cue(win ? 'victory' : 'defeat', {}, 'hot');
    this.saveSession();
  }

  resetGame() { this.startRound(false); }

  resetRoundStats() {
    this.roundsWon = 0;
    this.roundsLost = 0;
    this.winStreak = 0;
    this.threat = 1;
    this.writeJson(STATS_KEY, { roundsWon: 0, roundsLost: 0 });
  }

  /** New broadcast: forget coins, levels and the decorated yard. */
  resetSession() {
    this.viewers.clear();
    this.slots.fill(null);
    this.combos.clear();
    this.totalCoins = 0;
    this.likes = 0;
    this.yardLevel = 0;
    this.goal = { value: 0, target: this.settings.likeGoal, n: 0, idle: 0 };
    this.chain = { n: 0, t: 0, last: '' };
    this.writeJson(SESSION_KEY, null);
    this.emit('yard', { level: 0, name: '' });
    this.startRound(false);
  }

  applySettings(next) {
    const s = this.settings;
    const oldMax = this.maxHp;
    const oldGoal = s.likeGoal;
    Object.assign(s, Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined)));
    if (s.potMaxHp !== oldMax) {
      this.hp = Math.max(1, (this.hp / oldMax) * s.potMaxHp);
      this.maxHp = s.potMaxHp;
    }
    if (s.likeGoal !== oldGoal) this.goal = { value: 0, target: s.likeGoal, n: this.goal.n, idle: 0 };
    let used = 0;
    for (const id of [...this.slots]) {
      if (!id) continue;
      used++;
      if (used > s.maxDefenders) this.unseat(this.viewers.get(id));
    }
    if (!s.autoLive) this.removeBots();
  }

  removeBots() {
    for (const v of [...this.viewers.values()]) {
      if (!v.bot) continue;
      this.unseat(v);
      this.viewers.delete(v.id);
      for (const side of ['guard', 'chaos']) if (this.thrones[side]?.id === v.id) this.thrones[side] = this.topThrone(side, v.id);
    }
  }

  setStreamMetrics({ viewerCount, totalLikes } = {}) {
    if (Number.isFinite(viewerCount)) this.roomViewers = viewerCount;
    if (Number.isFinite(totalLikes)) this.totalLikesRoom = totalLikes;
  }

  // ---------------------------------------------------------------- simulation step

  update(rawDt) {
    const dt = clamp(rawDt, 0, 0.1);
    this.t += dt;
    this.guards = this.crowd().guards;
    this.textBudget = Math.min(8, this.textBudget + dt * 9);
    for (const k of ['shieldT', 'frozenT', 'blackoutT', 'burstT', 'cookBoostT', 'sosCd', 'cookDropFlash']) this[k] = Math.max(0, this[k] - dt);
    this.likeRate *= Math.exp(-dt / 5);
    this.sinceHit += dt;
    if (this.chain.t > 0) this.chain.t -= dt;
    this.goal.idle += dt;
    if (this.goal.idle > 100 && this.goal.target > this.settings.likeGoal) {
      this.goal.target = Math.max(this.settings.likeGoal, Math.round((this.goal.target * 0.75) / 10) * 10);
      this.goal.idle = 40;
      if (this.goal.value >= this.goal.target) this.reachGoal();
    }

    if (this.phase === 'cooking') this.stepCooking(dt);
    else {
      this.phaseT -= dt;
      this.fire = Math.max(this.phase === 'victory' ? 55 : 0, this.fire - dt * 20);
      for (const e of this.enemies) e.age += dt;
      if (this.phaseT <= 0 && this.settings.autoRestart !== false) this.startRound(false);
    }
    this.stepSummons(dt);
    this.stepShots(dt);
    this.stepViewers(dt);
    for (const e of this.enemies) {
      if (e.hitT > 0) e.hitT -= dt;
      if (e.atkT > 0) e.atkT -= dt;
      if (e.deadT > 0) {
        e.deadT -= dt;
        if (e.deadT <= 0) e.gone = true;
      }
    }
    if (this.enemies.some((e) => e.gone)) this.enemies = this.enemies.filter((e) => !e.gone);

    this.stepFortunes(dt);
    if (this.settings.autoLive) this.stepBots(dt);
    else {
      this.quietT += dt;
      if (this.quietT > 50) {
        this.quietT = 0;
        this.cue('quiet');
      }
    }
    this.saveT -= dt;
    if (this.saveT <= 0) {
      this.saveT = 10;
      this.saveSession();
    }
  }

  stepCooking(dt) {
    this.fire = Math.max(0, this.fire - ((this.fire - 26) * 0.055 + 0.7) * dt);
    if (this.burstT > 0) this.fire = 100;

    // SOS window: either the room saves the pot or the moment passes.
    if (this.sosT > 0) {
      this.sosT -= dt;
      if (this.hp > this.maxHp * BALANCE.sosSaved) {
        this.sosT = 0;
        this.emit('sos', { state: 'saved' });
        this.say('saved', {}, { priority: true });
        this.cue('saved', {}, 'gift');
      } else if (this.sosT <= 0) this.emit('sos', { state: 'over' });
    }
    if (this.sinceHit > 4) this.heal(this.maxHp * BALANCE.regen * dt, false);

    const tug = this.tug();
    let speed = 0.66 + (this.fire / 100) * 0.8;
    speed *= 0.9 + 0.2 * tug;
    if (this.burstT > 0) speed *= 1.9;
    if (this.cookBoostT > 0) speed *= 1.6;
    if (this.blackoutT > 0) speed *= 0.4;
    const before = this.cook;
    this.addCook((100 / this.settings.roundDuration) * speed * dt);
    if (this.cook >= 90 && before < 90 && this.nianAlive()) this.text(0, 3.4, 0, 'Hạ Quái Niên để đón Giao Thừa!', 'warn');

    const act = Math.max(this.act, actIndex(this.cook));
    if (act !== this.act) {
      this.act = act;
      this.emit('act', { index: act, act: ACTS[act] });
      this.say(ACTS[act].mc, {}, { priority: true });
      this.cue('act');
    }
    if (!this.quiz) {
      const beat = this.beats.find((b) => !b.done && this.cook >= b.at);
      if (beat) {
        beat.done = true;
        this.playBeat(beat.k);
      }
    } else {
      this.quiz.t -= dt;
      if (this.quiz.t <= 0) {
        if (this.quiz.phase === 'open') this.closeQuiz();
        else {
          this.quiz = null;
          this.emit('quiz', { phase: 'close' });
        }
      }
    }
    if (this.cook >= 90) {
      const n = Math.ceil(100 - this.cook);
      if (n !== this.countN && n >= 1 && n <= 10 && !this.nianAlive()) {
        this.countN = n;
        this.emit('countdown', { n });
      }
    }
    if (this.cook >= 100) {
      this.endRound(true);
      return;
    }

    // Waves: thicker with the act, the crowd and a room that favours chaos.
    this.spawnT -= dt * (0.78 + 0.44 * (1 - tug)) * (1 + this.guards * BALANCE.crowdSpawn) * this.threat * (this.sosT > 0 ? 0.55 : 1);
    if (this.spawnT <= 0) {
      const w = ACT_WAVES[this.act];
      this.spawn(this.pick(w.mix));
      this.spawnT = w.every * this.rand(0.75, 1.25);
    }
    this.stepEnemies(dt);
    if (this.phase !== 'cooking') return;

    // The pot defends itself with sparks; a hotter fire spits harder.
    this.sparkT -= dt;
    if (this.sparkT <= 0) {
      this.sparkN = (this.sparkN || 0) + 1;
      // Every other spark goes for a boss, otherwise small fry would shield it forever.
      const e = (this.sparkN % 2 === 0 && this.living().find((x) => x.boss)) || this.nearest(-10.8);
      this.sparkT = e ? 0.7 : 0.3;
      if (e) this.shoot({ kind: 'spark', from: [0, 2.1, -0.4], to: [e.x, 1, e.z], target: e.id, dur: 0.42, arc: 1.1, dmg: BALANCE.sparkDmg + this.fire * BALANCE.sparkFire });
    }
  }

  playBeat(k) {
    if (k === 'quiz') this.openQuiz();
    else if (k === 'fortune') {
      if (!this.settings.fortuneEnabled) return;
      this.emit('fortuneOpen');
      this.say('fortuneOpen');
      this.cue('fortune');
    } else {
      if (k === 'mecha_nian') this.gate = true;
      if (!this.living().some((e) => e.type === k)) this.spawn(k, { hp: BALANCE.npcBossHp });
    }
  }

  nearest(minZ) {
    let best = null;
    for (const e of this.enemies) if (!(e.deadT > 0) && e.wait <= 0 && e.z > minZ && (!best || e.z > best.z)) best = e;
    return best;
  }

  stepEnemies(dt) {
    const pace = this.frozenT > 0 ? 0 : (this.blackoutT > 0 ? 1.35 : 1) * (0.92 + 0.08 * this.threat);
    for (const e of this.enemies) {
      if (e.wait > 0) {
        e.wait -= dt;
        continue;
      }
      if (e.deadT > 0) continue;
      e.age += dt;
      if (pace === 0) continue;
      if (!e.boss) {
        const def = MOBS[e.type];
        const goal = -1.75;
        e.z += def.speed * pace * dt;
        e.x += (e.tx - e.x) * Math.min(1, dt * 0.7);
        if (e.type === 'bill') e.x += Math.sin(e.age * 2.4 + e.seed * 9) * dt * 0.7;
        if (e.z >= goal) {
          this.hitPot(def.dmg * BALANCE.mobDmg * (e.sender ? 1.35 : 1), def.cook, e.type);
          e.deadT = 0.35;
          this.emit('crash', { type: e.type, x: e.x, z: e.z });
          if (this.phase !== 'cooking') return;
        }
        continue;
      }
      const def = BOSSES[e.type];
      if (e.z < def.stop[1]) {
        e.z = Math.min(def.stop[1], e.z + def.speed * pace * dt);
        e.x += (def.stop[0] - e.x) * Math.min(1, dt * 0.8);
        if (e.z >= def.stop[1]) {
          e.state = 'attack';
          this.emit('bossArrive', { type: e.type, x: e.x, z: e.z });
        }
        continue;
      }
      e.state = 'attack';
      e.cd -= dt * e.rage;
      if (e.cd <= 0) {
        e.cd = def.every * this.rand(0.9, 1.15);
        e.atkT = 0.75;
        const text = this.pick(BOSS_LINES[e.type], e.type);
        this.shoot({
          kind: def.shot, side: 'chaos', from: [e.x, def.y, e.z + 1.1], to: [this.rand(-0.5, 0.5), 1.7, 0], dur: def.shot === 'bubble' ? 1.5 : 0.95, delay: 0.25,
          arc: def.shot === 'fire' ? 0.7 : 1.5, dmg: def.dmg * BALANCE.bossDmg * (e.sender ? 1.15 : 1), cook: def.cook, text
        });
        this.emit('bossAttack', { type: e.type, text });
      }
    }
  }

  stepShots(dt) {
    if (this.shots.length === 0) return;
    const keep = [];
    for (const s of this.shots) {
      s.t += dt;
      const e = s.target !== null ? this.enemies.find((x) => x.id === s.target && !(x.deadT > 0)) : null;
      if (e) {
        s.to[0] = e.x;
        s.to[2] = e.z;
        s.to[1] = (BOSSES[e.type] || MOBS[e.type]).y;
      }
      if (s.t < s.dur) {
        keep.push(s);
        continue;
      }
      if (s.side === 'chaos') this.hitPot(s.dmg, s.cook, s.kind);
      else if (s.kind === 'envelope') this.heal(s.dmg, false);
      else {
        if (e) this.hurt(e, s.dmg, s.by);
        if (s.aoe > 0) for (const o of this.living()) if (o !== e && Math.hypot(o.x - s.to[0], o.z - s.to[2]) < s.aoe) this.hurt(o, s.dmg * 0.5, s.by);
      }
      this.emit('impact', { kind: s.kind, x: s.to[0], y: s.to[1], z: s.to[2], big: s.big, side: s.side });
      if (this.phase !== 'cooking') return;
    }
    this.shots = keep;
  }

  stepSummons(dt) {
    if (this.summons.length === 0) return;
    for (const s of this.summons) {
      s.t += dt;
      s.tick -= dt;
      if (s.tick > 0 || this.phase !== 'cooking') continue;
      if (s.type === 'lion' && s.t > 1.1 && s.t < s.dur - 1) {
        s.tick = 0.87;
        const dmg = 78 * (1 + 0.35 * (s.power - 1)) * s.mult;
        const x = Math.sin(s.t * 1.05) * 1.25;
        for (const e of this.living()) {
          if (Math.hypot(e.x - x, e.z + 4.5) > 3.6 + s.power * 0.15) continue;
          this.hurt(e, dmg, s.by);
          if (!e.boss) e.z = Math.max(GATE_Z, e.z - 0.8);
        }
      } else if (s.type === 'carp' && s.t > 1) {
        s.tick = 0.42;
        const w = s.t * 1.12 - 1.1;
        this.shoot({ kind: 'envelope', from: [Math.sin(w) * 4, 4.1, -3.1 + Math.cos(w) * 3], to: [this.rand(-0.7, 0.7), 1.8, this.rand(-0.5, 0.5)], dur: 0.75, arc: 0.8, dmg: this.maxHp * 0.0035 * s.power * s.mult });
      } else if (s.type === 'dragon' && s.t > 2.6 && s.t < 10.8) {
        s.tick = 0.4;
        for (const e of this.living()) this.hurt(e, e.boss ? e.maxHp * 0.042 : 160 * s.mult, s.by);
      }
    }
    this.summons = this.summons.filter((s) => s.t < s.dur);
    if (this.dragonQueue.length > 0 && !this.summons.some((s) => s.type === 'dragon')) this.summons.push(this.dragonQueue.shift());
  }

  stepViewers(dt) {
    const { chaos } = this.crowd();
    const share = 1 / (1 + 0.04 * this.guards);
    const mischief = 1 / (1 + 0.07 * chaos);
    for (let i = 0; i < this.slots.length; i++) {
      const v = this.slots[i] && this.viewers.get(this.slots[i]);
      if (!v) continue;
      if (v.boost > 0) v.boost = Math.max(0, v.boost - dt);
      if (v.throwT > 0) v.throwT -= dt;
      if (v.crownT > 0) v.crownT -= dt;
      if (this.t - v.lastSeen > 600 && !v.bot) {
        this.unseat(v);
        continue;
      }
      if (this.phase !== 'cooking') continue;
      v.cd -= dt * (v.boost > 0 ? 2 : 1);
      if (v.cd > 0) continue;
      const p = this.pos(v);
      if (v.team === 'chaos') {
        v.cd = this.rand(4.2, 6);
        if (this.shots.length > 60) continue;
        v.throwT = 0.32;
        this.shoot({ kind: 'slipper', side: 'chaos', from: [p.x, p.y + 1.2, p.z], to: [this.rand(-0.6, 0.6), 1.6, 0], dur: 0.8, arc: 1.8, dmg: (BALANCE.slipper + v.level * 1.2) * mischief });
        continue;
      }
      const e = this.nearest(-11);
      v.cd = e ? this.rand(2.8, 3.8) : 0.8;
      if (!e || this.shots.length > 60) continue;
      v.throwT = 0.32;
      this.shoot({ kind: 'cracker', from: [p.x, p.y + 1.2, p.z], to: [e.x, 1, e.z], target: e.id, dur: 0.55, arc: 1.5, dmg: (BALANCE.villagerDmg + v.level * BALANCE.villagerLevel) * share, by: v.id });
    }
  }

  stepFortunes(dt) {
    this.fortuneT -= dt;
    if (this.fortuneT > 0 || this.fortunes.length === 0 || this.quiz) return;
    const f = this.fortunes.shift();
    this.fortuneT = this.fortunes.length > 3 ? 3 : 4.6;
    this.emit('fortune', { viewer: f.viewer, card: f.card, dur: this.fortuneT - 0.2 });
  }

  // ---------------------------------------------------------------- rehearsal bots

  stepBots(dt) {
    this.botT -= dt;
    if (this.botT > 0) return;
    this.botT = { slow: 1.7, medium: 0.8, fast: 0.36 }[this.settings.botSpeed] * this.rand(0.5, 1.5);
    const name = MOCK_USERS[Math.floor(this.rng() * MOCK_USERS.length)];
    const who = { id: `bot:${name}`, name, bot: true };
    if (this.quiz?.phase === 'open' && this.rng() < 0.55) {
      const right = this.quiz.options.find((o) => o.right).k;
      this.handleChat(who, this.rng() < 0.62 ? right : this.pick(['A', 'B', 'C']));
      return;
    }
    const r = this.rng();
    if (r < 0.52) this.handleLike(who, Math.ceil(this.rand(3, 16)));
    else if (r < 0.76) {
      const text = this.pick(MOCK_CHATS);
      this.handleChat(who, text);
      this.emit('botChat', { who, text });
    } else if (r < 0.79) this.handleJoin(who);
    else if (r < 0.8) this.handleFollow(who);
    else if (r < 0.812) this.handleShare(who);
    else {
      const table = [
        ['firecracker', 1, 40], ['traffic_rush', 1, 30], ['lion', 30, 9], ['auntie', 10, 7], ['carp', 99, 4], ['boss_kpi', 99, 3], ['mecha_nian', 299, 1.1], ['fireworks', 500, 1.5], ['dragon', 1000, 0.7], ['blackout', 699, 0.7]
      ];
      let k = this.rng() * table.reduce((s, x) => s + x[2], 0);
      const [action, price] = table.find((x) => (k -= x[2]) <= 0) || table[0];
      const count = price === 1 ? Math.ceil(this.rand(0, 5)) : 1;
      this.handleGift(who, { action, coins: price * count, count, giftName: 'Quà mô phỏng' });
    }
  }

  // ---------------------------------------------------------------- views

  /** Villagers for the 3D stage. Leaders sit on their thrones, so they leave the crowd. */
  actors() {
    const out = [];
    for (let i = 0; i < this.slots.length; i++) {
      const v = this.slots[i] && this.viewers.get(this.slots[i]);
      if (!v || this.thrones.guard?.id === v.id || this.thrones.chaos?.id === v.id) continue;
      const s = SLOTS[i];
      out.push({
        key: v.id, name: v.name, avatarUrl: v.avatarUrl, team: v.team, level: v.level, x: s.x, y: 0, z: s.z, tint: v.tint, seed: v.seed,
        crown: v.crownT, boost: v.boost, throwT: v.throwT, age: this.t - v.born, quiet: this.t - v.lastSeen, scale: 1 + Math.min(0.16, v.level * 0.008)
      });
    }
    return out;
  }

  topDonors(limit = 5) {
    return [...this.viewers.values()].filter((v) => v.coins + v.atk > 0).sort((a, b) => b.coins + b.atk - a.coins - a.atk).slice(0, limit)
      .map((v) => ({ name: v.name, avatarUrl: v.avatarUrl, coins: v.coins + v.atk, level: v.level }));
  }

  topActive(limit = 5) {
    return [...this.viewers.values()].filter((v) => v.roundScore > 0).sort((a, b) => b.roundScore - a.roundScore).slice(0, limit)
      .map((v) => ({ name: v.name, avatarUrl: v.avatarUrl, score: Math.round(v.roundScore), level: v.level }));
  }

  bosses() {
    return this.living().filter((e) => e.boss).map((e) => ({ id: e.id, type: e.type, name: BOSS_NAMES[e.type], hp: e.hp, maxHp: e.maxHp, sender: e.sender?.name || '' }));
  }

  getTelemetry() {
    const top = this.topDonors(5);
    return {
      running: this.phase === 'cooking',
      phase: this.phase,
      autoLive: this.settings.autoLive,
      transparentBg: this.settings.transparentBg,
      act: this.act + 1,
      actName: ACTS[this.act].name,
      clock: this.phase === 'victory' ? '00:00' : storyClock(this.cook),
      cookProgress: this.cook,
      cookDropFlash: this.cookDropFlash,
      fire: Math.round(this.fire),
      potHp: this.hp,
      potMaxHp: this.maxHp,
      potShieldTimer: this.shieldT,
      freezeTimer: this.frozenT,
      sosTimer: this.sosT,
      likes: this.likes,
      likeGoal: { value: this.goal.value, target: this.goal.target },
      viewers: this.roomViewers,
      totalCoins: this.totalCoins,
      yardLevel: this.yardLevel,
      kills: this.kills,
      roundsWon: this.roundsWon,
      roundsLost: this.roundsLost,
      winStreak: this.winStreak,
      defendersCount: this.slots.filter(Boolean).length,
      tug: this.tug(),
      quiz: this.quiz ? { q: this.quiz.q, phase: this.quiz.phase, left: Math.ceil(this.quiz.t), answer: this.quiz.options.find((o) => o.right).text, counts: this.quiz.counts } : null,
      topDonor: top[0] ? `${top[0].name} (${top[0].coins} Xu)` : 'Chưa có',
      topDonors: top,
      cues: this.cues
    };
  }
}
