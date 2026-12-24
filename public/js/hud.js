// HUD of the 9:16 stage: plain DOM in a 384x682 layer that scales with the canvas.
// Everything typed by viewers goes through textContent, never through innerHTML.
import { ACTION_INFO, ACTS, BOSS_NAMES, CALLS, YARD_STEPS, storyClock } from './storyScript.js?v=30';
import { pickAvatarColor, resolveSafeAvatarSrc } from './avatarCache.js?v=30';

const W = 384;
const H = 682;
const GUARD = ['firecracker', 'lion', 'carp', 'fireworks', 'dragon'];
const CHAOS = ['traffic_rush', 'auntie', 'boss_kpi', 'mecha_nian', 'blackout'];
const MAX_TOASTS = 3;
const MAX_FLOATERS = 16;

/** Names and prices shown until the server sends the ones of the connected room. */
const DEFAULT_LEGEND = {
  firecracker: { gift: 'Rose', coins: 1 }, lion: { gift: 'Doughnut', coins: 30 }, carp: { gift: 'Paper Crane', coins: 99 },
  fireworks: { gift: 'Money Gun', coins: 500 }, dragon: { gift: 'Galaxy', coins: 1000 },
  traffic_rush: { gift: 'GG', coins: 1 }, auntie: { gift: 'Rosa', coins: 10 }, boss_kpi: { gift: 'Hat and Mustache', coins: 99 },
  mecha_nian: { gift: 'Boxing Gloves', coins: 299 }, blackout: { gift: 'Swan', coins: 699 }
};
const ART = {
  firecracker: '🧨', lion: '/assets/summon-lion.webp?v=5', carp: '/assets/summon-carp.webp?v=5', fireworks: '🎆', dragon: '🐉',
  traffic_rush: '/assets/enemy-traffic.webp?v=5', auntie: '/assets/boss-auntie.webp?v=5', boss_kpi: '/assets/boss-kpi.webp?v=5',
  mecha_nian: '/assets/boss-mecha-nian.webp?v=5', blackout: '🔌'
};

const $ = (id) => document.getElementById(id);
const vi = (n) => Math.round(Number(n) || 0).toLocaleString('vi-VN');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const coinsShort = (n) => (n >= 10000 ? `${vi(n / 1000)}K` : vi(n));

function h(tag, cls = '', text = '') {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== '') el.textContent = text;
  return el;
}

function setText(el, text) {
  const s = String(text);
  if (el.dataset.t === s) return;
  el.dataset.t = s;
  el.textContent = s;
}

function replay(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function avatar(name, url) {
  const box = h('span', 'ava', ([...String(name || '?').trim()][0] || '?').toUpperCase());
  box.style.background = pickAvatarColor(String(name || ''));
  const src = resolveSafeAvatarSrc(url);
  if (src) {
    const img = new Image();
    img.alt = '';
    img.onerror = () => img.remove();
    img.src = src;
    box.append(img);
  }
  return box;
}

/** Real TikTok icon when known, otherwise the artwork of the effect. */
function giftIcon(action, url) {
  const box = h('span', 'icon');
  const useArt = () => {
    const art = ART[action] || '🎁';
    if (!art.startsWith('/')) {
      box.textContent = art;
      return;
    }
    const img = new Image();
    img.alt = '';
    img.src = art;
    box.replaceChildren(img);
  };
  const src = resolveSafeAvatarSrc(url);
  if (!src) useArt();
  else {
    const img = new Image();
    img.alt = '';
    img.onerror = useArt;
    img.src = src;
    box.append(img);
  }
  return box;
}

/** "Thêm *120 Xu* nữa" -> text with the starred part highlighted. */
function rich(el, text) {
  el.replaceChildren(...text.split('*').map((part, i) => (i % 2 ? h('em', '', part) : document.createTextNode(part))));
}

export class Hud {
  constructor({ onRestart = () => {} } = {}) {
    this.ui = $('uiScaleLayer');
    this.t = 0;
    this.slowT = 0;
    this.timers = [];
    this.heads = [];
    this.head = null;
    this.toasts = new Map();
    this.rows = {};
    this.legend = DEFAULT_LEGEND;
    this.safeTop = 86;
    this.show = { toasts: true, legend: true, board: true, caption: true, chat: false };
    this.boardMode = 'coins';
    this.boardT = 0;
    this.callT = 0;
    this.callN = -1;
    this.callText = '';
    this.cinema = [0, 0];
    this.floaters = 0;
    this.captionT = 0;
    this.end = null;
    this.quizKey = null;
    $('btnRestart').addEventListener('click', onRestart);
    this.renderLegend();
    this.layout();
    document.fonts?.ready?.then(() => this.layout()).catch(() => {});
  }

  // ---------------------------------------------------------------- layout

  resize(container) {
    const r = container.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    this.ui.style.transform = `scale(${Math.min(r.width / W, r.height / H)})`;
    this.layout();
  }

  /** Stack the blocks below TikTok's own header; hidden blocks give their room back. */
  layout() {
    let y = this.safeTop;
    const place = (id, gap) => {
      const el = $(id);
      el.style.top = `${y}px`;
      return el.hidden ? 0 : el.offsetHeight + gap;
    };
    y += place('hudTopBar', 5);
    y += place('leaderboardBox', 5);
    const legend = Math.max(place('giftGuardBox', 6), place('giftAttackBox', 6));
    $('centerCol').style.top = `${y}px`;
    const under = this.safeTop + $('hudTopBar').offsetHeight + 8;
    const lower = y + (legend || 100);
    $('endPanel').style.top = `${under}px`;
    $('lowerCol').style.top = `${lower}px`;
    // While the panels step back for a big scene, the headline moves up into their place.
    this.ui.style.setProperty('--lift', `${under - lower}px`);
  }

  applySettings(s, { comments }) {
    this.show = {
      toasts: s.showGiftToasts !== false, legend: s.showGiftLegend !== false, board: s.showLeaderboard !== false, caption: s.showAiCaption !== false, chat: comments
    };
    $('leaderboardBox').hidden = !this.show.board;
    $('giftGuardBox').hidden = !this.show.legend;
    $('giftAttackBox').hidden = !this.show.legend;
    $('giftToastContainer').hidden = !this.show.toasts;
    if (!this.show.caption) this.hideCaption();
    $('liveChatFeed').hidden = !comments;
    if (!comments) $('liveChatFeed').replaceChildren();
    const boxes = {
      hud: ['hudTopBar', 'top center'], leaderboard: ['leaderboardBox', 'top center'], caption: ['aiCaptionBox', 'top right'], toast: ['giftToastContainer', 'top left'],
      chat: ['liveChatFeed', 'bottom left'], guardLegend: ['giftGuardBox', 'top left'], attackLegend: ['giftAttackBox', 'top right']
    };
    for (const [key, [id, origin]] of Object.entries(boxes)) {
      const b = s.layout?.[key];
      if (!b) continue;
      const el = $(id);
      const k = clamp(Number(b.scale || 100) / 100, 0.5, 1.5);
      const moved = Number(b.x || 0) !== 0 || Number(b.y || 0) !== 0 || k !== 1;
      el.style.transformOrigin = origin;
      el.style.transform = moved ? `translate(${Number(b.x || 0)}%, ${Number(b.y || 0)}%) scale(${k})` : '';
    }
    this.layout();
  }

  // ---------------------------------------------------------------- gift columns

  setLegend(items) {
    if (!items || typeof items !== 'object') return;
    this.legend = { ...DEFAULT_LEGEND, ...items };
    this.renderLegend();
    this.layout();
  }

  renderLegend() {
    for (const [id, actions] of [['giftGuardList', GUARD], ['giftAttackList', CHAOS]]) {
      $(id).replaceChildren(...actions.map((action) => {
        const it = this.legend[action];
        const li = h('li', 'gift');
        const cost = h('span', 'cost');
        cost.append(giftIcon(action, it.icon), h('b', '', vi(it.coins)));
        const text = h('div');
        text.append(h('strong', '', ACTION_INFO[action].short), h('p', '', it.gift));
        li.append(cost, text);
        this.rows[action] = li;
        return li;
      }));
    }
  }

  iconUrl(action, giftName, own) {
    const it = this.legend[action];
    return own || (it && it.gift.toLowerCase() === String(giftName).toLowerCase() ? it.icon : '') || '';
  }

  /** Panels step back between `from` and `to` seconds from now, so the 3D scene gets the whole picture. */
  dim(from, to) {
    const running = this.cinema[1] > this.t;
    this.cinema = [running ? Math.min(this.cinema[0], this.t + from) : this.t + from, Math.max(this.cinema[1], this.t + to)];
  }

  // ---------------------------------------------------------------- frame

  after(sec, fn) { this.timers.push({ at: this.t + sec, fn }); }

  tick(dt, game, stage) {
    this.t += dt;
    if (this.timers.length > 0) {
      const due = this.timers.filter((x) => x.at <= this.t);
      if (due.length > 0) {
        this.timers = this.timers.filter((x) => x.at > this.t);
        for (const x of due) x.fn();
      }
    }
    this.placeThrones(game, stage);
    this.stepHeadline();
    this.slowT -= dt;
    if (this.slowT <= 0) {
      this.slowT = 0.1;
      this.refresh(game);
    }
  }

  refresh(game) {
    const cooking = game.phase === 'cooking';
    setText($('storyClock'), game.phase === 'victory' ? '00:00' : storyClock(game.cook));
    setText($('actNo'), `HỒI ${game.act + 1}`);
    setText($('actName'), ACTS[game.act].name);
    setText($('statWinsCount'), game.roundsWon);
    setText($('statLossesCount'), game.roundsLost);

    $('cookProgressBar').style.transform = `scaleX(${clamp(game.cook / 100, 0, 1)})`;
    setText($('cookPercentText'), `${Math.floor(game.cook)}%`);
    const cm = $('cookMeter').classList;
    cm.toggle('is-burst', game.burstT > 0);
    cm.toggle('is-dark', game.blackoutT > 0);
    cm.toggle('is-drop', game.cookDropFlash > 0.35);
    const waiting = cooking && game.cook >= 90 && game.nianAlive();
    setText($('cookLabel'), waiting ? 'Hạ Quái Niên mới tới Giao Thừa!' : game.blackoutT > 0 ? 'Cúp điện, bánh chín chậm' : game.burstT > 0 ? 'Bùng lửa! Chín gấp đôi' : game.cookBoostT > 0 ? 'Đang chín nhanh' : 'Độ chín bánh');

    const hp = clamp(game.hp / game.maxHp, 0, 1);
    $('potHpBar').style.transform = `scaleX(${hp})`;
    $('potHpGhost').style.transform = `scaleX(${hp})`;
    setText($('potHpText'), vi(Math.ceil(game.hp)));
    const hm = $('hpMeter').classList;
    hm.toggle('is-shield', game.shieldT > 0);
    hm.toggle('is-low', cooking && hp < 0.3);
    setText($('hpLabel'), game.shieldT > 0 ? `Khiên Ông Táo ${Math.ceil(game.shieldT)}s` : game.frozenT > 0 ? 'Quái đóng băng' : 'Sức nồi');

    const tug = game.tug();
    $('tugFill').style.transform = `scaleX(${tug})`;
    $('tugKnot').style.transform = `translateX(${tug * 370}px)`;
    setText($('tugGuard'), `${Math.round(tug * 100)}%`);
    setText($('tugChaos'), `${100 - Math.round(tug * 100)}%`);

    const goal = game.goal;
    $('goalFill').style.transform = `scaleX(${clamp(goal.value / goal.target, 0, 1)})`;
    setText($('goalText'), game.burstT > 0 ? 'BÙNG LỬA!' : `${vi(goal.value)}/${vi(goal.target)} tim → BÙNG LỬA`);
    $('goalBox').classList.toggle('is-near', goal.value >= goal.target * 0.8);
    $('goalBox').hidden = Boolean(game.quiz) || !cooking;

    this.refreshCall(game);
    this.refreshBoard(game);
    this.refreshBosses(game);
    this.refreshQuiz(game);
    this.refreshHints(game, hp);

    $('sosBanner').hidden = !(cooking && game.sosT > 0);
    if (game.sosT > 0) setText($('sosTime'), Math.ceil(game.sosT));
    if (this.end && !$('endPanel').hidden) {
      setText($('autoRestartNote'), game.settings.autoRestart === false ? '' : `Mẻ mới sau ${Math.max(0, Math.ceil(game.phaseT))} giây, tặng quà ngay để giành ngai!`);
      $('btnRestart').hidden = game.settings.autoRestart !== false;
    }
    this.ui.classList.toggle('is-cinema', !cooking || (this.t >= this.cinema[0] && this.t < this.cinema[1]));
    for (const [key, x] of this.toasts) if (this.t > x.until) this.dropToast(key);
    if (this.captionT > 0 && this.t > this.captionT) this.hideCaption();
  }

  refreshCall(game) {
    const left = Math.ceil(game.chain.t);
    const mult = game.chainMult();
    let text = '';
    if (game.blackoutT > 0) text = 'Cúp điện rồi! *Thả tim* để có điện lại';
    else if (game.chain.t > 0 && mult > 1) text = `Chuỗi quà ×${game.chain.n}: mọi quà mạnh *+${Math.round((mult - 1) * 100)}%* (${left}s)`;
    else if (game.chain.t > 0 && game.chain.n === 2) text = `Thêm *1 người tặng* là mọi quà mạnh +25% (${left}s)`;
    if (text) {
      if (text !== this.callText) rich($('callLine'), text);
      this.callText = text;
      this.callT = this.t + 2;
      return;
    }
    if (this.t < this.callT) return;
    const list = CALLS.filter((c) => c.k !== 'fortune' || game.settings.fortuneEnabled);
    const next = YARD_STEPS[game.yardLevel];
    if (next) list.push({ text: `Thêm *${vi(next.coins - game.totalCoins)} Xu* cả phòng: ${next.name}` });
    if (game.thrones.guard) list.push({ text: `Tặng hơn *${vi(game.thrones.guard.coins)} Xu* để soán ngai Giữ Bếp` });
    this.callN = (this.callN + 1) % list.length;
    this.callText = list[this.callN].text;
    this.callT = this.t + 5;
    rich($('callLine'), this.callText);
    replay($('callLine'), 'swap');
  }

  refreshBoard(game) {
    if (!this.show.board || this.t < this.boardT) return;
    const donors = game.topDonors(5);
    const active = game.topActive(5);
    this.boardTurn = (this.boardTurn || 0) + 1;
    this.boardT = this.t + 0.6;
    const mode = donors.length > 0 && (active.length === 0 || this.boardTurn % 24 < 14) ? 'coins' : 'active';
    const list = mode === 'coins' ? donors : active;
    const key = `${mode}|${game.totalCoins}|${list.map((d) => `${d.name}${d.coins ?? d.score}${d.avatarUrl}`).join('|')}`;
    if (key === this.boardKey) return;
    this.boardKey = key;
    $('leaderboardBox').classList.toggle('is-active', mode === 'active');
    setText($('boardTitle'), mode === 'coins' ? 'TOP XU' : 'NHIỆT TÌNH');
    setText($('leaderboardTotalCoins'), mode === 'coins' ? `${coinsShort(game.totalCoins)} Xu` : 'mẻ này');
    const items = list.map((d) => {
      const li = h('li');
      const text = h('div');
      text.append(h('strong', '', d.name), h('span', '', mode === 'coins' ? `${coinsShort(d.coins)} Xu` : coinsShort(d.score)));
      li.append(avatar(d.name, d.avatarUrl), text);
      return li;
    });
    if (list.length < 3) items.push(h('li', 'is-hint', list.length === 0 ? 'Thả tim, chat hoặc tặng quà để lên bảng!' : 'Còn chỗ trống, mời bạn!'));
    $('leaderboardList').replaceChildren(...items);
  }

  refreshBosses(game) {
    const list = game.phase === 'cooking' ? game.bosses() : [];
    const box = $('bossList');
    const ids = list.map((b) => b.id + b.sender).join(',');
    if (box.dataset.ids !== ids) {
      box.dataset.ids = ids;
      box.replaceChildren(...list.map((b) => {
        const row = h('div', 'boss');
        const label = h('span');
        label.append(document.createTextNode(b.name), h('small', '', b.sender ? `của ${b.sender}` : ''));
        row.append(h('i'), label);
        return row;
      }));
    }
    list.forEach((b, i) => { box.children[i].firstChild.style.transform = `scaleX(${clamp(b.hp / b.maxHp, 0, 1)})`; });
  }

  /** One gentle nudge per side: the gift that helps most right now. */
  refreshHints(game, hp) {
    const cooking = game.phase === 'cooking';
    $('giftGuardBox').classList.toggle('is-double', cooking && game.sosT > 0);
    let guard = '';
    if (cooking) {
      if (hp < 0.5) guard = 'carp';
      else if (game.enemies.some((e) => e.boss)) guard = 'lion';
      else if (game.enemies.length > 5) guard = 'firecracker';
    }
    const chaos = cooking && game.cook > 74 && !game.nianAlive() ? 'mecha_nian' : '';
    for (const [action, li] of Object.entries(this.rows)) li.classList.toggle('is-hot', action === guard || action === chaos);
  }

  // ---------------------------------------------------------------- 3D-pinned labels

  placeThrones(game, stage) {
    for (const [side, id] of [['guard', 'throneGuard'], ['chaos', 'throneChaos']]) {
      const el = $(id);
      const p = stage.throneLabel(side);
      const on = p.on && !this.head && p.y > 0.56 && p.y < 1 && p.x > 0 && p.x < 1;
      el.style.opacity = on ? '' : '0';
      if (!on) continue;
      el.style.transform = `translate(${clamp(p.x * W - 48, 3, W - 99).toFixed(1)}px, ${(p.y * H - 27).toFixed(1)}px)`;
      const king = game.thrones[side];
      setText(el.firstElementChild, king ? king.name : side === 'guard' ? 'Ngai Giữ trống' : 'Ngai Phá trống');
      setText(el.lastElementChild, king ? `${coinsShort(king.coins)} Xu, ai soán?` : 'Tặng quà lên ngai');
    }
  }

  floater(p, text, tone = 'gold') {
    if (!p.on || p.x < 0.02 || p.x > 0.98 || p.y < 0.14 || p.y > 0.98 || this.floaters >= MAX_FLOATERS) return;
    this.floaters += 1;
    const el = h('div', `floater is-${tone}`);
    el.append(h('span', '', text));
    // Hits land on the same spot many times a second, so numbers are scattered to stay readable.
    const spread = tone === 'hit' || tone === 'crit' ? 17 : 0;
    const x = p.x * W + (Math.random() * 2 - 1) * spread;
    const y = p.y * H + (Math.random() * 2 - 1) * spread * 0.7;
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    $('worldLayer').append(el);
    setTimeout(() => {
      el.remove();
      this.floaters -= 1;
    }, 1060);
  }

  over(viewer, text, tone, game, stage) {
    const p = game.pos(viewer);
    this.floater(stage.project(p.x, p.y + 2.2, p.z), text, tone);
  }

  // ---------------------------------------------------------------- headline: one big message at a time

  headline(item) {
    const same = item.key && (this.head?.key === item.key ? this.head : this.heads.find((x) => x.key === item.key));
    if (same) {
      Object.assign(same, { ...item, prio: Math.max(same.prio, item.prio ?? 1) });
      if (same === this.head) {
        same.stop = Math.max(same.stop, this.t + 2);
        this.paintHeadline(same, false);
      }
      return;
    }
    this.heads.push({ prio: 1, dur: 2.8, ttl: 7, ...item, born: this.t });
    if (this.heads.length > 8) this.heads.sort((a, b) => b.prio - a.prio).pop();
  }

  stepHeadline() {
    if (this.head && this.t >= this.head.stop) {
      this.head = null;
      $('headline').hidden = true;
    }
    if (this.heads.length === 0) return;
    this.heads = this.heads.filter((x) => this.t - x.born < x.ttl);
    this.heads.sort((a, b) => b.prio - a.prio || a.born - b.born);
    const next = this.heads[0];
    if (!next || (this.head && !(next.prio >= this.head.prio + 2 && this.t - this.head.start > 1))) return;
    this.heads.shift();
    next.start = this.t;
    next.stop = this.t + next.dur * (this.heads.length > 2 ? 0.65 : 1);
    this.head = next;
    this.paintHeadline(next, true);
  }

  paintHeadline(x, animate) {
    const el = $('headline');
    el.className = `headline ${x.vip ? 'is-vip' : ''} ${x.tone ? `is-${x.tone}` : ''}`;
    if (x.vip) {
      const who = h('div', 'who');
      who.append(h('small', '', x.small), h('strong', '', x.title), h('span', '', x.sub));
      const icon = giftIcon(x.vip.action, x.vip.icon);
      if (x.vip.n > 1) icon.append(h('em', '', `×${vi(x.vip.n)}`));
      el.replaceChildren(avatar(x.vip.name, x.vip.avatarUrl), who, icon);
    } else {
      const parts = [];
      if (x.small) parts.push(h('small', '', x.small));
      parts.push(h('strong', '', x.title));
      if (x.sub) parts.push(h('span', '', x.sub));
      el.replaceChildren(...parts);
    }
    el.hidden = false;
    if (animate) {
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    }
  }

  // ---------------------------------------------------------------- toasts and caption

  toast({ key, name, avatarUrl, title, sub, tone = '', n = 0, hold = 3.6 }) {
    if (!this.show.toasts) return;
    let x = this.toasts.get(key);
    if (!x) {
      const el = h('div', `toast ${tone ? `is-${tone}` : ''}`);
      const text = h('div');
      const sub2 = h('span', '', sub);
      text.append(h('strong', '', title || name), sub2);
      const count = h('b', 'n');
      el.append(avatar(name, avatarUrl), text, count);
      x = { el, sub: sub2, count, until: 0 };
      this.toasts.set(key, x);
      $('giftToastContainer').prepend(el);
      while (this.toasts.size > MAX_TOASTS) this.dropToast([...this.toasts].reduce((a, b) => (b[1].until < a[1].until ? b : a))[0], true);
    }
    x.until = this.t + hold;
    setText(x.sub, sub);
    if (n > 1) {
      setText(x.count, `×${vi(n)}`);
      replay(x.count, 'bump');
    }
  }

  dropToast(key, now = false) {
    const x = this.toasts.get(key);
    if (!x) return;
    this.toasts.delete(key);
    if (now) {
      x.el.remove();
      return;
    }
    x.el.classList.add('is-out');
    setTimeout(() => x.el.remove(), 360);
  }

  /** `hold` in seconds keeps a silent caption on screen; without it the voice decides when to hide. */
  caption(text, tag = 'MC BẾP LÀNG', hold = 0) {
    if (!this.show.caption) return;
    setText($('aiCaptionText'), text);
    setText($('aiEngineTag'), tag);
    $('aiCaptionBox').hidden = false;
    this.captionT = hold > 0 ? this.t + hold : 0;
  }

  get captionBusy() { return this.captionT > this.t; }

  hideCaption() {
    this.captionT = 0;
    $('aiCaptionBox').hidden = true;
  }

  chat({ name, avatarUrl = '', text, isHost = false, level = 0 }) {
    if (!this.show.chat) return;
    const feed = $('liveChatFeed');
    const p = h('p');
    p.append(avatar(name, avatarUrl), h('small', isHost ? 'is-host' : '', isHost ? 'CHỦ PHÒNG' : `Cấp ${level || 1}`), h('strong', '', name), h('span', '', text));
    feed.append(p);
    while (feed.children.length > 2) feed.firstChild.remove();
    setTimeout(() => { p.style.opacity = '0'; }, 4500);
    setTimeout(() => p.remove(), 4850);
  }

  // ---------------------------------------------------------------- quiz

  openQuiz(z) {
    this.quizKey = z.q;
    setText($('quizQuestion'), z.q);
    $('quizOptions').replaceChildren(...z.options.map((o) => {
      const li = h('li');
      li.append(h('i'), h('b', '', o.k), h('span', '', o.text), h('em', '', '0'));
      return li;
    }));
    setText($('quizFoot'), 'Gõ A, B hoặc C để trả lời');
    $('quizBox').hidden = false;
  }

  refreshQuiz(game) {
    const z = game.quiz;
    if (!z) {
      $('quizBox').hidden = true;
      this.quizKey = null;
      return;
    }
    if (this.quizKey !== z.q) this.openQuiz(z);
    setText($('quizTime'), z.phase === 'open' ? Math.ceil(z.t) : 'HẾT GIỜ');
    const total = Math.max(1, z.counts.A + z.counts.B + z.counts.C);
    [...$('quizOptions').children].forEach((li, i) => {
      const n = z.counts[z.options[i].k];
      li.firstChild.style.transform = `scaleX(${n / total})`;
      setText(li.lastChild, n);
    });
  }

  revealQuiz(z) {
    [...$('quizOptions').children].forEach((li, i) => li.classList.add(z.options[i].right ? 'is-right' : 'is-wrong'));
    setText($('quizFoot'), z.fastest ? `${z.fact} Nhanh nhất: ${z.fastest.name}!` : z.fact);
  }

  // ---------------------------------------------------------------- end of round

  showEnd(r, game) {
    this.end = r;
    const el = $('endPanel');
    el.classList.toggle('is-loss', !r.win);
    setText($('endBadge'), r.win ? (r.streak > 1 ? `PHE GIỮ BẾP THẮNG ${r.streak} MẺ LIỀN` : 'PHE GIỮ BẾP THẮNG') : 'PHE PHÁ BẾP THẮNG');
    setText($('endTitle'), r.win ? 'Bánh chín rồi!' : 'Bếp tắt mất rồi!');
    const rows = r.top3.map((d, i) => {
      const li = h('li');
      li.append(h('b', '', String(i + 1)), avatar(d.name, d.avatarUrl), h('span', 'name', d.name), h('em', '', d.coins > 0 ? `${vi(d.coins)} Xu` : `${vi(d.score)} điểm`));
      return li;
    });
    if (rows.length === 0) rows.push(h('li', 'is-none', 'Mẻ sau ai lên bục? Tim, chat, quà đều tính điểm!'));
    $('winnerList').replaceChildren(...rows);
    setText($('endFortuneTitle'), `Quẻ cả phòng: ${r.fortune.t}.`);
    setText($('endFortuneText'), r.fortune.x);
    el.hidden = false;
    this.refresh(game);
  }

  clearRound() {
    this.end = null;
    this.timers = [];
    this.heads = [];
    this.head = null;
    this.cinema = [0, 0];
    for (const id of ['endPanel', 'headline', 'fortuneCard', 'countdown', 'quizBox', 'sosBanner']) $(id).hidden = true;
  }

  // ---------------------------------------------------------------- game events

  on(type, e, game, stage) {
    switch (type) {
      case 'round':
        this.clearRound();
        break;
      case 'act':
        this.headline({ prio: 3, dur: 3.4, small: `HỒI ${e.index + 1} • ${storyClock(e.act.at)}`, title: e.act.name, sub: e.act.hint });
        break;
      case 'text':
        this.floater(stage.project(e.x, e.y, e.z), e.text, e.tone);
        break;
      case 'level':
        this.over(e.viewer, `Lên cấp ${e.level}!`, 'gold', game, stage);
        break;
      case 'team':
        this.over(e.viewer, e.team === 'guard' ? 'Giữ bếp!' : 'Phá bếp!', e.team, game, stage);
        break;
      case 'answer':
        this.over(e.viewer, `Chọn ${e.key}`, 'hit', game, stage);
        break;
      case 'follow':
        this.toast({ key: `f:${e.viewer.id}`, name: e.viewer.name, avatarUrl: e.viewer.avatarUrl, sub: 'theo dõi, đèn trời bay lên!', tone: 'cool' });
        break;
      case 'share':
        this.toast({ key: `s:${e.viewer.id}`, name: e.viewer.name, avatarUrl: e.viewer.avatarUrl, sub: 'chia sẻ live, quái đứng hình 3s!', tone: 'cool' });
        break;
      case 'gift':
        this.onGift(e);
        break;
      case 'throne':
        if (e.prev) this.headline({ key: `throne:${e.side}`, prio: 2, dur: 2.6, tone: e.side === 'chaos' ? 'chaos' : '', small: `ĐỔI NGÔI ${e.side === 'guard' ? 'GIỮ BẾP' : 'PHÁ BẾP'}`, title: e.leader.name, sub: `soán ngai của ${e.prev.name} với ${vi(e.leader.coins)} Xu` });
        break;
      case 'yard':
        if (e.level > 0) this.headline({ prio: 3, dur: 3.2, small: 'CẢ PHÒNG GÓP ĐỦ XU, SÂN LÀNG LÊN ĐỜI', title: e.name });
        break;
      case 'skyName':
        this.dim(Math.max(0, (e.delay || 0.9) - 0.9), (e.delay || 0.9) + 4.2);
        break;
      case 'burst':
        this.headline({ prio: 3, dur: 2.6, small: 'ĐỦ TIM RỒI', title: 'Bùng lửa!', sub: 'Bánh chín gấp đôi, quái cháy khét lẹt' });
        break;
      case 'bossSpawn':
        // The act banner has just introduced the story's own Nian.
        if (e.type === 'mecha_nian' && !e.sender) break;
        this.headline({ prio: 3, dur: 2.6, tone: 'chaos', small: e.sender ? `${e.sender.name} mời tới` : 'Coi chừng', title: e.name, sub: e.type === 'mecha_nian' ? 'Hạ nó thì Giao Thừa mới tới!' : 'Hoa Hồng = pháo đỏ, đốt đi cả nhà!' });
        break;
      case 'bossFed':
        this.toast({ key: `fed:${e.type}`, name: e.viewer.name, avatarUrl: e.viewer.avatarUrl, sub: `bơm máu cho ${BOSS_NAMES[e.type]}`, tone: 'chaos' });
        break;
      case 'enemyDown':
        if (e.boss && game.phase === 'cooking') this.headline({ prio: 3, dur: 2.4, small: e.by ? `${e.by.name} ra đòn cuối` : 'Cả phòng quá mạnh', title: `Hạ ${BOSS_NAMES[e.type]}!` });
        break;
      case 'blackout':
        this.headline({ prio: 4, dur: 2.8, tone: 'chaos', small: `${e.viewer.name} kéo cầu dao`, title: 'Cúp điện!', sub: 'Khiên tắt, lửa yếu. Thả tim để có điện lại!' });
        break;
      case 'sos':
        if (e.state === 'saved') this.headline({ prio: 5, dur: 2.6, tone: 'cool', small: 'CẢ PHÒNG QUÁ ĐỈNH', title: 'Cứu được nồi bánh!' });
        break;
      case 'fortuneOpen':
        this.headline({ prio: 2, dur: 3, small: 'CÂY LỘC ĐẦU NĂM ĐÃ MỞ', title: 'Chat LỘC để hái quẻ' });
        break;
      case 'fortune':
        setText($('fortuneTitle'), e.card.t);
        setText($('fortuneText'), e.card.x);
        setText($('fortuneWho'), `Quẻ của ${e.viewer.name}`);
        $('fortuneCard').hidden = false;
        $('fortuneCard').style.animation = 'none';
        void $('fortuneCard').offsetWidth;
        $('fortuneCard').style.animation = '';
        this.after(e.dur, () => { $('fortuneCard').hidden = true; });
        break;
      case 'quiz':
        if (e.phase === 'open') {
          $('fortuneCard').hidden = true;
          this.openQuiz(e.quiz);
        } else if (e.phase === 'reveal') this.revealQuiz(e.quiz);
        else $('quizBox').hidden = true;
        break;
      case 'countdown': {
        const el = $('countdown');
        el.textContent = String(e.n);
        el.hidden = false;
        replay(el, 'pop');
        break;
      }
      case 'victory':
      case 'defeat': {
        $('countdown').hidden = true;
        this.heads = [];
        const win = type === 'victory';
        this.headline({
          prio: 9, dur: win ? 4.4 : 3.2, tone: win ? '' : 'chaos', small: win ? '00:00 • MÙNG MỘT TẾT 2077' : 'NỒI BÁNH VỠ RỒI', title: win ? 'Giao Thừa! Bánh chín rồi!' : 'Bếp tắt, bánh sống nhăn!',
          sub: win ? 'Chúc cả phòng năm mới an khang' : 'Bắc nồi mới, phục thù ngay thôi'
        });
        this.after(win ? 5 : 3.5, () => this.showEnd(e, game));
        break;
      }
      default:
        break;
    }
  }

  onGift(e) {
    const info = ACTION_INFO[e.action];
    const row = this.rows[e.action];
    if (row) replay(row, 'is-fired');
    if (e.action === 'dragon') this.dim(0, 9.7);
    const icon = this.iconUrl(e.action, e.giftName, e.giftIcon);
    const mult = e.mult > 1 ? ` • mạnh ×${e.mult.toLocaleString('vi-VN')}` : '';
    if (!e.vip) {
      this.toast({ key: `${e.viewer.id}:${e.action}`, name: e.viewer.name, avatarUrl: e.viewer.avatarUrl, sub: info.verb + mult, tone: e.side === 'chaos' ? 'chaos' : '', n: e.combo });
      return;
    }
    const big = e.comboCoins >= 500;
    this.headline({
      key: `vip:${e.viewer.id}:${e.action}`, prio: big ? 6 : e.comboCoins >= 99 ? 5 : 3, dur: big ? 5 : e.comboCoins >= 99 ? 3.8 : 2.4, ttl: big ? 40 : 14, tone: e.side === 'chaos' ? 'chaos' : '',
      small: `${e.giftName ? `${e.giftName} • ` : ''}${vi(e.comboCoins)} Xu${mult}`, title: e.viewer.name, sub: info.verb,
      vip: { name: e.viewer.name, avatarUrl: e.viewer.avatarUrl, action: e.action, icon, n: e.combo }
    });
  }
}
