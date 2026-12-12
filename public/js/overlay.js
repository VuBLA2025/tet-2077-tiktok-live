import { pickAvatarColor, resolveSafeAvatarSrc } from './avatarCache.js?v=19';
import { SoundFXController } from './soundFx.js?v=19';
import { AIVoiceController } from './aiVoice.js?v=19';
import { TetBanhChungGame } from './gameEngine.js?v=19';

const params = new URLSearchParams(window.location.search);
const isPreview = params.get('preview') === '1';
const isMuted = params.get('muted') === '1';
const hasTransparentParam = params.has('transparent');
const isTransparentQuery = params.get('transparent') === '1';
const hasChatParam = params.has('chat');
const showChatQuery = params.get('chat') === '1';
const hasAutoParam = params.has('auto');
const startAutoQuery = params.get('auto') === '1';
const hasSafeTopParam = params.has('safeTop');
const safeTopPct = Math.max(0, Math.min(35, Number(params.get('safeTop') || 0)));

if (isTransparentQuery) {
  document.body.classList.add('is-transparent');
}

const stageContainer = document.getElementById('stageContainer');
const uiScaleLayer = document.getElementById('uiScaleLayer');
const canvas = document.getElementById('gameCanvas');
const vignetteLayer = document.getElementById('vignetteLayer');
const hudTopBar = document.getElementById('hudTopBar');
const leaderboardBox = document.getElementById('leaderboardBox');
const leaderboardList = document.getElementById('leaderboardList');
const leaderboardTotalCoins = document.getElementById('leaderboardTotalCoins');
const giftGuardBox = document.getElementById('giftGuardBox');
const giftGuardList = document.getElementById('giftGuardList');
const giftAttackBox = document.getElementById('giftAttackBox');
const giftAttackList = document.getElementById('giftAttackList');
const aiCaptionBox = document.getElementById('aiCaptionBox');
const aiCaptionText = document.getElementById('aiCaptionText');
const aiEngineTag = document.getElementById('aiEngineTag');
const giftToastContainer = document.getElementById('giftToastContainer');
const liveChatFeed = document.getElementById('liveChatFeed');
const endModal = document.getElementById('endModal');
const autoRestartNote = document.getElementById('autoRestartNote');

let autoRestartTimer = null;
let autoRestartCountdown = null;
let lastLeaderboardKey = '';

// Live stage settings synced from backend
let currentSettings = {
  transparentBg: isTransparentQuery,
  showComments: showChatQuery,
  showGiftToasts: true,
  showAiCaption: true,
  showLeaderboard: true,
  showGiftLegend: true,
  autoRestart: true,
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

function syncUiScale() {
  const rect = stageContainer?.getBoundingClientRect();
  if (!rect || rect.width < 10 || rect.height < 10) return;
  const scale = Math.min(rect.width / 384, rect.height / 682);
  if (uiScaleLayer) {
    uiScaleLayer.style.transform = `scale(${scale})`;
  }
  document.documentElement.style.setProperty('--ui-scale', String(scale));
}

const baseTopPx = hasSafeTopParam ? Math.round((safeTopPct / 100) * 682) : 86;

function relayoutSafeZones() {
  let cursorY = baseTopPx;
  if (hudTopBar) {
    hudTopBar.style.top = `${cursorY}px`;
    cursorY += (hudTopBar.offsetHeight || 72) + 5;
  }
  if (leaderboardBox && !leaderboardBox.classList.contains('hidden')) {
    leaderboardBox.style.top = `${cursorY}px`;
    cursorY += (leaderboardBox.offsetHeight || 58) + 6;
  }
  const legendVisible =
    (giftGuardBox && !giftGuardBox.classList.contains('hidden')) ||
    (giftAttackBox && !giftAttackBox.classList.contains('hidden'));
  if (legendVisible) {
    if (giftGuardBox) giftGuardBox.style.top = `${cursorY}px`;
    if (giftAttackBox) giftAttackBox.style.top = `${cursorY}px`;
    const legendH = Math.max(giftGuardBox?.offsetHeight || 0, giftAttackBox?.offsetHeight || 0) || 126;
    cursorY += legendH + 8;
  }
  if (giftToastContainer) giftToastContainer.style.top = `${cursorY}px`;
  if (aiCaptionBox) aiCaptionBox.style.top = `${cursorY}px`;
}

relayoutSafeZones();
syncUiScale();
window.addEventListener('resize', () => {
  syncUiScale();
  relayoutSafeZones();
});
if (typeof ResizeObserver !== 'undefined' && stageContainer) {
  new ResizeObserver(() => {
    syncUiScale();
    relayoutSafeZones();
  }).observe(stageContainer);
}
document.fonts?.ready?.then(() => relayoutSafeZones()).catch(() => {});

const GUARD_LEGEND_ITEMS = [
  { action: 'firecracker', effect: 'Pháo Đỏ', icon: '🧨', defaultGift: 'Rose', defaultCoins: 1 },
  { action: 'lion', effect: 'Múa Lân', img: '/assets/summon-lion.webp?v=5', defaultGift: 'Doughnut', defaultCoins: 10 },
  { action: 'carp', effect: 'Cá Chép', img: '/assets/summon-carp.webp?v=5', defaultGift: 'Money Gun', defaultCoins: 99 },
  { action: 'fireworks', effect: 'Giao Thừa', icon: '🎆', defaultGift: 'Galaxy', defaultCoins: 500 }
];

const ATTACK_LEGEND_ITEMS = [
  { action: 'traffic_rush', effect: 'Bão Kẹt Xe', img: '/assets/enemy-traffic.webp?v=5', defaultGift: 'Finger Heart', defaultCoins: 1 },
  { action: 'auntie', effect: 'Cô Hàng Xóm', img: '/assets/boss-auntie.webp?v=5', defaultGift: 'Rosa', defaultCoins: 15 },
  { action: 'boss_kpi', effect: 'Sếp KPI', img: '/assets/boss-kpi.webp?v=5', defaultGift: 'Sunglasses', defaultCoins: 30 },
  { action: 'mecha_nian', effect: 'Quái Niên', img: '/assets/boss-mecha-nian.webp?v=5', defaultGift: 'Mishka Bear', defaultCoins: 99 }
];

function formatGiftTrigger(str) {
  return String(str || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function buildGiftRowHtml(item, rules, isAttack) {
  const rule = rules[item.action];
  const coins = Number.isFinite(Number(rule?.minDiamonds)) ? Number(rule.minDiamonds) : item.defaultCoins;
  const rawGiftName = Array.isArray(rule?.names) && rule.names.length > 0 ? rule.names[0] : item.defaultGift;
  const giftName = formatGiftTrigger(rawGiftName);
  const coinLabel = `${coins} Xu`;
  const rowCls = isAttack ? 'gift-row-attack' : 'gift-row-guard';
  const pillStyle = isAttack
    ? 'bg-rose-500/20 text-rose-200 border border-rose-400/35'
    : 'bg-amber-400/20 text-amber-200 border border-amber-300/35';
  const mediaHtml = item.img
    ? `<img src="${item.img}" alt="${escapeHtml(item.effect)}" class="w-[21px] h-[21px] object-contain flex-shrink-0">`
    : `<span class="w-[21px] h-[21px] flex items-center justify-center text-[15px] leading-none flex-shrink-0">${item.icon}</span>`;

  return `
    <div class="gift-row ${rowCls}">
      ${mediaHtml}
      <div class="min-w-0 flex-1 leading-[1.15]">
        <div class="text-[10.2px] font-extrabold text-white truncate">${escapeHtml(item.effect)}</div>
        <div class="text-[8.6px] text-zinc-200/95 truncate">${escapeHtml(giftName)}</div>
      </div>
      <span class="gift-xu-pill ${pillStyle}">${escapeHtml(coinLabel)}</span>
    </div>
  `;
}

function renderGiftLegend(config = null) {
  const rules = config?.gifts || {};
  if (giftGuardList) {
    giftGuardList.innerHTML = GUARD_LEGEND_ITEMS.map((item) => buildGiftRowHtml(item, rules, false)).join('');
  }
  if (giftAttackList) {
    giftAttackList.innerHTML = ATTACK_LEGEND_ITEMS.map((item) => buildGiftRowHtml(item, rules, true)).join('');
  }
  relayoutSafeZones();
}

function renderLeaderboard(topDonors = [], totalCoins = 0) {
  if (!leaderboardList || !leaderboardTotalCoins) return;
  const key = `${totalCoins}|${topDonors.map((d) => `${d.name}:${d.coins}:${d.avatarUrl || ''}`).join(',')}`;
  if (key === lastLeaderboardKey) return;
  lastLeaderboardKey = key;

  leaderboardTotalCoins.textContent = `${Number(totalCoins || 0).toLocaleString('vi-VN')} Xu`;

  const rows = [];
  for (let i = 0; i < 5; i++) {
    const d = topDonors[i];
    const rankNum = i + 1;
    const rankCls = rankNum <= 3 ? `lb-rank-${rankNum}` : '';
    const spanCls = rankNum <= 2 ? 'col-span-3' : 'col-span-2';
    if (d) {
      rows.push(`
        <li class="lb-row ${spanCls}">
          <span class="lb-rank ${rankCls}">${rankNum}</span>
          ${renderAvatarBadge(d.name, d.avatarUrl, 'w-4 h-4', 'text-[7.5px]')}
          <span class="text-white font-bold truncate flex-1 min-w-0">${escapeHtml(d.name)}</span>
          <span class="font-mono font-bold text-amber-300 text-[9.5px] flex-shrink-0">${Number(d.coins).toLocaleString('vi-VN')}</span>
        </li>
      `);
    } else {
      rows.push(`
        <li class="lb-row ${spanCls} is-empty">
          <span class="lb-rank ${rankCls}">${rankNum}</span>
          <span class="text-zinc-300 truncate flex-1 min-w-0">Chưa có</span>
          <span class="font-mono text-zinc-400 text-[9px] flex-shrink-0">—</span>
        </li>
      `);
    }
  }
  leaderboardList.innerHTML = rows.join('');
  relayoutSafeZones();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderAvatarBadge(user, avatarUrl, sizeClass = 'w-7 h-7', textClass = 'text-[11px]') {
  const safeSrc = resolveSafeAvatarSrc(avatarUrl);
  const initial = escapeHtml((String(user || '?').trim()[0] || '?').toUpperCase());
  const bg = pickAvatarColor(user);
  if (safeSrc) {
    return `
      <div class="${sizeClass} rounded-full overflow-hidden border border-white/30 flex-shrink-0 flex items-center justify-center" style="background:${bg}">
        <img src="${escapeHtml(safeSrc)}" alt="${escapeHtml(user)}" class="w-full h-full object-cover" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
        <span class="hidden w-full h-full items-center justify-center ${textClass} font-bold text-white">${initial}</span>
      </div>
    `;
  }
  return `
    <div class="${sizeClass} rounded-full border border-white/25 flex items-center justify-center ${textClass} font-bold text-white flex-shrink-0" style="background:${bg}">
      ${initial}
    </div>
  `;
}

function applyBoxTransform(el, box, origin) {
  if (!el || !box) return;
  const x = Number(box.x || 0);
  const y = Number(box.y || 0);
  const s = Math.max(0.5, Math.min(1.5, Number(box.scale || 100) / 100));
  el.style.transformOrigin = origin;
  el.style.transform = `translate(${x}%, ${y}%) scale(${s})`;
}

function applyStageSettings(raw) {
  if (!raw || typeof raw !== 'object') return;
  currentSettings = { ...currentSettings, ...raw };

  const effectiveTransparent = hasTransparentParam ? isTransparentQuery : Boolean(currentSettings.transparentBg);
  const effectiveShowComments = hasChatParam ? showChatQuery : Boolean(currentSettings.showComments);
  const effectiveAuto = hasAutoParam ? startAutoQuery : Boolean(currentSettings.autoLive);

  game.applySettings({
    ...currentSettings,
    transparentBg: effectiveTransparent,
    autoLive: effectiveAuto
  });

  document.body.classList.toggle('is-transparent', effectiveTransparent);
  vignetteLayer.classList.toggle('hidden', effectiveTransparent);
  liveChatFeed.classList.toggle('hidden', !effectiveShowComments);
  if (!effectiveShowComments) {
    liveChatFeed.innerHTML = '';
  }

  const showLegend = currentSettings.showGiftLegend !== false;
  if (leaderboardBox) {
    leaderboardBox.classList.toggle('hidden', currentSettings.showLeaderboard === false);
  }
  if (giftGuardBox) {
    giftGuardBox.classList.toggle('hidden', !showLegend);
  }
  if (giftAttackBox) {
    giftAttackBox.classList.toggle('hidden', !showLegend);
  }

  giftToastContainer.classList.toggle('hidden', currentSettings.showGiftToasts === false);

  if (currentSettings.showAiCaption === false) {
    aiCaptionBox.classList.add('hidden');
  }
  relayoutSafeZones();

  if (typeof raw.sfxEnabled === 'boolean') soundFx.setEnabled(raw.sfxEnabled);
  if (raw.sfxVolume !== undefined) soundFx.setVolume(raw.sfxVolume);
  if (raw.bgmTrack !== undefined || raw.bgmCustomUrl !== undefined) {
    soundFx.setBgmTrack(
      raw.bgmTrack || currentSettings.bgmTrack || 'tet_remix',
      raw.bgmCustomUrl !== undefined ? raw.bgmCustomUrl : currentSettings.bgmCustomUrl
    );
  }
  if (typeof raw.bgmEnabled === 'boolean') soundFx.setBgmEnabled(raw.bgmEnabled);
  if (raw.bgmVolume !== undefined) soundFx.setBgmVolume(raw.bgmVolume);

  if (typeof raw.aiVoiceEnabled === 'boolean') aiVoice.setEnabled(raw.aiVoiceEnabled, false);
  if (raw.voiceName) aiVoice.setVoice(raw.voiceName);
  if (raw.voiceVolume !== undefined) aiVoice.setVolume(raw.voiceVolume);

  const layout = currentSettings.layout || {};
  applyBoxTransform(hudTopBar, layout.hud, 'top center');
  applyBoxTransform(leaderboardBox, layout.leaderboard, 'top center');
  applyBoxTransform(aiCaptionBox, layout.caption, 'top right');
  applyBoxTransform(giftToastContainer, layout.toast, 'top left');
  applyBoxTransform(liveChatFeed, layout.chat, 'bottom left');
  applyBoxTransform(giftGuardBox, layout.guardLegend, 'top left');
  applyBoxTransform(giftAttackBox, layout.attackLegend, 'top right');
}

function addLiveChat({ user, avatarUrl = '', text, isHost = false }) {
  const effectiveShowComments = hasChatParam ? showChatQuery : Boolean(currentSettings.showComments);
  if (!effectiveShowComments) return;

  const div = document.createElement('div');
  const lv = 8 + (String(user).length * 7) % 35;
  div.className = 'chat-line bg-black/45 backdrop-blur-sm px-2.5 py-1 rounded-2xl text-[11px] leading-snug max-w-full break-words inline-flex items-center gap-1.5 self-start transition-opacity duration-300';
  const avatarHtml = renderAvatarBadge(user, avatarUrl, 'w-5 h-5', 'text-[9px]');
  const badgeHtml = isHost
    ? '<span class="inline-block px-1.5 py-0.2 rounded bg-[#fe2c55] text-[9px] font-bold text-white flex-shrink-0">CHỦ PHÒNG</span>'
    : `<span class="inline-block px-1 py-0.2 rounded bg-amber-500/30 border border-amber-400/40 text-[8.5px] font-bold text-amber-200 flex-shrink-0">Lv.${lv}</span>`;
  div.innerHTML = `${avatarHtml}${badgeHtml}<span class="font-semibold text-amber-200/95">${escapeHtml(user)}</span><span class="text-white/95">${escapeHtml(text)}</span>`;
  liveChatFeed.appendChild(div);

  // Keep comments minimal (max 2 visible lines) and auto-fade after 4.5s
  while (liveChatFeed.children.length > 2) liveChatFeed.removeChild(liveChatFeed.firstChild);
  setTimeout(() => {
    div.style.opacity = '0';
    setTimeout(() => {
      if (div.parentNode) div.parentNode.removeChild(div);
    }, 320);
  }, 4500);
}

function showGiftToast({ user, avatarUrl = '', giftName, subText, accent = 'amber' }) {
  if (currentSettings.showGiftToasts === false) return;
  const el = document.createElement('div');
  let ring = 'border-amber-400/50 from-amber-950/85 to-black/75';
  let badgeText = 'text-amber-300';
  if (accent === 'rose') {
    ring = 'border-rose-500/60 from-rose-950/90 to-black/75';
    badgeText = 'text-rose-300';
  } else if (accent === 'sky') {
    ring = 'border-sky-400/60 from-sky-950/90 to-black/75';
    badgeText = 'text-sky-300';
  }

  el.className = `gift-toast bg-gradient-to-r ${ring} backdrop-blur-md border rounded-full pl-1.5 pr-3.5 py-1 flex items-center gap-2 shadow-xl max-w-full`;
  el.innerHTML = `
    ${renderAvatarBadge(user, avatarUrl, 'w-8 h-8', 'text-xs')}
    <div class="leading-tight min-w-0">
      <div class="text-[11px] font-bold text-white truncate">${escapeHtml(user)}</div>
      <div class="text-[10px] ${badgeText} font-semibold truncate">tặng ${escapeHtml(giftName)} • ${escapeHtml(subText)}</div>
    </div>
  `;
  giftToastContainer.appendChild(el);
  while (giftToastContainer.children.length > 2) giftToastContainer.removeChild(giftToastContainer.firstChild);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 3900);
}

function updateHUD(t) {
  const hpPct = Math.max(0, (t.potHp / t.potMaxHp) * 100);
  const hpBar = document.getElementById('potHpBar');
  hpBar.style.width = `${hpPct}%`;
  if (hpPct < 30) hpBar.className = 'h-full bg-gradient-to-r from-red-600 to-rose-400 transition-all duration-300 rounded-full';
  else if (hpPct < 60) hpBar.className = 'h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-300 rounded-full';
  else hpBar.className = 'h-full bg-gradient-to-r from-emerald-500 to-amber-300 transition-all duration-300 rounded-full';

  document.getElementById('potHpText').textContent = `${Math.ceil(t.potHp).toLocaleString('vi-VN')} / ${Math.ceil(t.potMaxHp || 10000).toLocaleString('vi-VN')} HP`;
  document.getElementById('cookProgressBar').style.width = `${t.cookProgress.toFixed(1)}%`;
  const cookPctEl = document.getElementById('cookPercentText');
  cookPctEl.textContent = `${Math.floor(t.cookProgress)}%`;
  cookPctEl.className = t.cookDropFlash > 0
    ? 'font-mono font-bold text-sky-300'
    : 'font-mono font-semibold text-amber-200';

  const winsEl = document.getElementById('statWinsCount');
  const lossesEl = document.getElementById('statLossesCount');
  if (winsEl) winsEl.textContent = String(t.roundsWon ?? 0);
  if (lossesEl) lossesEl.textContent = String(t.roundsLost ?? 0);
  renderLeaderboard(t.topDonors || [], t.totalCoins || 0);
  document.getElementById('potShieldBadge').classList.toggle('hidden', t.potShieldTimer <= 0);
  document.getElementById('freezeAlert').classList.toggle('hidden', t.freezeTimer <= 0);
}

function clearAutoRestartTimers() {
  if (autoRestartTimer) { clearTimeout(autoRestartTimer); autoRestartTimer = null; }
  if (autoRestartCountdown) { clearInterval(autoRestartCountdown); autoRestartCountdown = null; }
  autoRestartNote.textContent = '';
}

function renderWinnerPodium(winningSide = 'guard', winningTop3 = []) {
  const boxEl = document.getElementById('winnerPodiumBox');
  const headerEl = document.getElementById('winnerPodiumHeader');
  const gridEl = document.getElementById('winnerPodiumGrid');
  if (!boxEl || !headerEl || !gridEl) return;

  const isGuard = winningSide !== 'attack';
  boxEl.className = isGuard
    ? 'rounded-2xl p-2.5 mb-3 border border-emerald-400/40 bg-emerald-950/55 text-center'
    : 'rounded-2xl p-2.5 mb-3 border border-rose-400/45 bg-rose-950/60 text-center';
  headerEl.className = isGuard
    ? 'text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 mb-2'
    : 'text-[10px] font-extrabold uppercase tracking-wider text-rose-300 mb-2';
  headerEl.textContent = isGuard
    ? '🛡️ VINH DANH TOP 3 BÊN THỦ THẮNG CUỘC'
    : '⚔️ VINH DANH TOP 3 BÊN TẤN CÔNG THẮNG CUỘC';

  if (!Array.isArray(winningTop3) || winningTop3.length === 0) {
    gridEl.className = '';
    gridEl.innerHTML = '<div class="text-[11px] text-zinc-400 py-1">Chưa có người xem đóng góp cho phe này trong ván vừa rồi.</div>';
    return;
  }

  gridEl.className = 'podium-grid';
  const order = [
    { rank: 2, data: winningTop3[1] || null },
    { rank: 1, data: winningTop3[0] || null },
    { rank: 3, data: winningTop3[2] || null }
  ];

  gridEl.innerHTML = order
    .map(({ rank, data }) => {
      const rankCls = `podium-rank-${rank}`;
      if (!data) {
        return `
          <div class="podium-slot ${rankCls} is-empty">
            <div class="w-8 h-8 rounded-full border border-white/15 bg-white/5 flex items-center justify-center text-[10px] font-bold text-zinc-500">—</div>
            <div class="podium-pedestal">
              <span class="podium-rank-pill">TOP ${rank}</span>
              <div class="text-[9.5px] text-zinc-400 truncate w-full px-1">Trống</div>
            </div>
          </div>
        `;
      }

      const avatarSize = rank === 1 ? 'w-11 h-11 border-2 border-amber-300 shadow-lg' : 'w-9 h-9';
      const avatarText = rank === 1 ? 'text-sm' : 'text-xs';
      const scoreText = data.coins > 0
        ? `${Number(data.coins).toLocaleString('vi-VN')} Xu`
        : `${Number(data.likes || 0).toLocaleString('vi-VN')} ❤️`;
      const scoreCls = rank === 1 ? 'text-amber-300' : (isGuard ? 'text-emerald-200' : 'text-rose-200');

      return `
        <div class="podium-slot ${rankCls}">
          ${rank === 1 ? '<div class="podium-crown" aria-hidden="true">👑</div>' : ''}
          ${renderAvatarBadge(data.name, data.avatarUrl, avatarSize, avatarText)}
          <div class="podium-pedestal">
            <span class="podium-rank-pill">TOP ${rank}</span>
            <div class="text-[10.5px] font-bold text-white truncate w-full px-0.5">${escapeHtml(data.name)}</div>
            <div class="font-mono text-[9.5px] font-bold ${scoreCls}">${escapeHtml(scoreText)}</div>
          </div>
        </div>
      `;
    })
    .join('');
}

function showEndModal({ victory, winningSide, winningTop3, fortune, kills, totalCoins }) {
  clearAutoRestartTimers();
  document.getElementById('fortuneTitle').textContent = fortune.title;
  document.getElementById('fortuneText').textContent = fortune.text;
  document.getElementById('statKillsEnd').textContent = String(kills);
  document.getElementById('statCoinsEnd').textContent = `${totalCoins.toLocaleString('vi-VN')} Xu`;

  const badgeEl = document.getElementById('endBadge');
  const titleEl = document.getElementById('endTitle');
  const subEl = document.getElementById('endSubtitle');

  if (victory) {
    if (badgeEl) {
      badgeEl.textContent = '🛡️ PHE THỦ ĐẠI THẮNG';
      badgeEl.className = 'inline-block px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold uppercase tracking-widest text-emerald-300 mb-1.5';
    }
    titleEl.textContent = 'Bánh Chưng Đã Chín Tới!';
    titleEl.className = 'text-lg font-extrabold text-amber-200 tracking-tight mb-1';
    subEl.textContent = 'Cả phòng Live đã giữ lửa thành công qua đêm Giao Thừa ấm áp và trọn vẹn!';
  } else {
    if (badgeEl) {
      badgeEl.textContent = '⚔️ PHE TẤN CÔNG THẮNG CUỘC';
      badgeEl.className = 'inline-block px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/45 text-[10px] font-bold uppercase tracking-widest text-rose-300 mb-1.5';
    }
    titleEl.textContent = 'Bếp Lửa Đã Tắt!';
    titleEl.className = 'text-lg font-extrabold text-rose-400 tracking-tight mb-1';
    subEl.textContent = 'Cô Hàng Xóm và đám Deadline áp đảo quá mạnh. Bắc lại nồi mới phục thù ngay thôi!';
  }

  renderWinnerPodium(winningSide || (victory ? 'guard' : 'attack'), winningTop3 || []);

  if (!endModal.open) endModal.showModal();

  if (currentSettings.autoRestart !== false) {
    let secLeft = 8;
    autoRestartNote.textContent = `Tự động nấu mẻ mới sau ${secLeft}s...`;
    autoRestartCountdown = setInterval(() => {
      secLeft -= 1;
      if (secLeft > 0) {
        autoRestartNote.textContent = `Tự động nấu mẻ mới sau ${secLeft}s...`;
      }
    }, 1000);

    autoRestartTimer = setTimeout(() => {
      handleRestart();
    }, 8000);
  }
}

const soundFx = new SoundFXController();
soundFx.setMuted(isMuted);

const aiVoice = new AIVoiceController({
  muted: isMuted,
  onCaptionShow(text, tag) {
    if (currentSettings.showAiCaption === false) return;
    aiCaptionText.textContent = text;
    aiEngineTag.textContent = tag;
    aiCaptionBox.classList.remove('hidden');
  },
  onCaptionHide() {
    aiCaptionBox.classList.add('hidden');
  },
  onSpeakingChange(speaking) {
    soundFx.setBgmDucking(speaking);
  }
});

const game = new TetBanhChungGame({
  canvas,
  stageContainer,
  soundFx,
  aiVoice,
  autoLive: startAutoQuery,
  transparentBg: isTransparentQuery,
  onHudUpdate: updateHUD,
  onGiftToast: showGiftToast,
  onLiveChat: addLiveChat,
  onRoundEnd: showEndModal
});

function handleRestart() {
  clearAutoRestartTimers();
  if (endModal.open) endModal.close();
  game.resetGame();
}

document.getElementById('btnRestart').addEventListener('click', handleRestart);
canvas.addEventListener('pointerdown', () => {
  if (!isMuted) soundFx.unlockIfNeeded();
  if (game.state.running) game.triggerAction('like', { user: 'Chủ Phòng', source: 'manual' });
});
if (!isMuted) {
  const unlockAudio = () => soundFx.unlockIfNeeded();
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });
}

renderGiftLegend();
renderLeaderboard([], 0);
game.start();
applyStageSettings(currentSettings);

fetch('/api/settings')
  .then((r) => (r.ok ? r.json() : null))
  .then((data) => {
    if (data?.settings) applyStageSettings(data.settings);
  })
  .catch(() => {});

fetch('/api/gift-map')
  .then((r) => (r.ok ? r.json() : null))
  .then((data) => {
    if (data?.config) renderGiftLegend(data.config);
  })
  .catch(() => {});

// Socket.IO connection to Node backend
const socket = typeof window.io === 'function' ? window.io() : null;

if (socket) {
  socket.on('stage:settings', applyStageSettings);
  socket.on('gift:config', renderGiftLegend);

  socket.on('game:action', (evt) => {
    if (!evt?.action) return;
    game.triggerAction(evt.action, {
      user: evt.user || 'Người Xem',
      avatarUrl: evt.avatarUrl || '',
      coins: evt.coins,
      giftName: evt.giftName || '',
      likeCount: evt.likeCount || 0,
      source: evt.source || 'tiktok'
    });
  });

  socket.on('game:chat', (evt) => {
    if (!evt?.text) return;
    if (!evt.isHost && evt.user) {
      game.addDefender(evt.user, null, evt.avatarUrl || '', true);
    }
    addLiveChat({
      user: evt.user || 'Người Xem',
      avatarUrl: evt.avatarUrl || '',
      text: evt.text,
      isHost: Boolean(evt.isHost)
    });
    if (Math.random() < 0.4) game.spawnTikTokHeart();
  });

  socket.on('game:viewer_join', (evt) => {
    if (!evt?.user) return;
    game.addDefender(evt.user, null, evt.avatarUrl || '', true);
  });

  socket.on('tiktok:status', (status) => {
    if (!status) return;
    game.setStreamMetrics({
      viewerCount: status.viewerCount,
      totalLikes: status.totalLikes
    });
  });

  socket.on('game:control', (cmd) => {
    if (!cmd?.type) return;
    switch (cmd.type) {
      case 'restart':
        handleRestart();
        break;
      case 'resetStats':
        game.resetRoundStats();
        break;
      case 'autoLive':
        game.setAutoLive(Boolean(cmd.payload?.enabled));
        break;
      case 'sfx':
        soundFx.setEnabled(Boolean(cmd.payload?.enabled));
        break;
      case 'bgm':
        soundFx.setBgmEnabled(Boolean(cmd.payload?.enabled));
        break;
      case 'aiVoice':
        aiVoice.setEnabled(Boolean(cmd.payload?.enabled), Boolean(cmd.payload?.announce) && !isPreview);
        break;
      case 'voiceChange':
        aiVoice.setVoice(cmd.payload?.voiceName);
        break;
      case 'speak':
        if (cmd.payload?.text) {
          if (!aiVoice.enabled) aiVoice.setEnabled(true, false);
          aiVoice.enqueue(cmd.payload.text, cmd.payload.mood || 'sarcastic', true);
          addLiveChat({ user: 'MC AI', text: cmd.payload.text, isHost: true });
        }
        break;
      case 'transparentBg':
        game.setTransparentBg(Boolean(cmd.payload?.enabled));
        vignetteLayer.classList.toggle('hidden', Boolean(cmd.payload?.enabled));
        break;
    }
  });

  if (!isPreview) {
    setInterval(() => {
      socket.emit('overlay:telemetry', game.getTelemetry());
    }, 500);
  }
}
