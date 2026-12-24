import { pickAvatarColor, resolveSafeAvatarSrc } from './avatarCache.js?v=30';

const socket = typeof window.io === 'function' ? window.io() : null;

const ACTION_LABELS = {
  like: 'Thả Tim',
  follow: 'Follow',
  share: 'Chia sẻ live',
  firecracker: 'Tràng Pháo Đỏ',
  lion: 'Múa Lân Sư Rồng',
  carp: 'Ông Táo Cá Chép',
  fireworks: 'Pháo Hoa Tên Bạn',
  dragon: 'Rồng Vàng 2077',
  traffic_rush: 'Bão Kẹt Xe',
  auntie: 'Cô Hàng Xóm',
  boss_kpi: 'Sếp Giao KPI',
  mecha_nian: 'Quái Niên Thép',
  blackout: 'Cúp Điện'
};
const TIER_LABELS = { high: 'cao', medium: 'vừa', low: 'nhẹ' };

const LAYOUT_GROUPS = [
  { key: 'hud', title: '🔥 Thanh độ bền & độ chín nồi' },
  { key: 'leaderboard', title: '🏆 Bảng xếp hạng Top 5 Đại Gia' },
  { key: 'guardLegend', title: '🛡️ Bảng quà Bên Thủ (Trái)' },
  { key: 'attackLegend', title: '⚔️ Bảng quà Bên Tấn Công (Phải)' },
  { key: 'caption', title: '🎙️ Phụ đề AI MC' },
  { key: 'toast', title: '🎉 Thông báo quà tặng' },
  { key: 'chat', title: '💬 Khung bình luận nổi' }
];

let stageSettings = null;
let giftConfig = null;
let giftLegend = null;
let shownCue = null;
let telemetryAt = 0;
let layoutDebounce = null;

const el = {
  toastRegion: document.getElementById('toastRegion'),
  liveStatusPill: document.getElementById('liveStatusPill'),
  tiktokMetaLine: document.getElementById('tiktokMetaLine'),
  connectForm: document.getElementById('connectForm'),
  usernameInput: document.getElementById('tiktokUsernameInput'),
  sessionInput: document.getElementById('tiktokSessionInput'),
  btnConnect: document.getElementById('btnConnectTiktok'),
  btnDisconnect: document.getElementById('btnDisconnectTiktok'),
  statViewers: document.getElementById('statViewers'),
  statRoomId: document.getElementById('statRoomId'),
  statLikes: document.getElementById('statLikes'),
  syncHp: document.getElementById('syncHp'),
  syncTimer: document.getElementById('syncTimer'),
  totalCoins: document.getElementById('totalCoinsDisplay'),
  syncMvp: document.getElementById('syncMvp'),
  syncWinLoss: document.getElementById('syncWinLoss'),
  btnRestartRound: document.getElementById('btnRestartRound'),
  btnResetStats: document.getElementById('btnResetStats'),
  btnQuizNow: document.getElementById('btnQuizNow'),
  btnNewSession: document.getElementById('btnNewSession'),
  syncAct: document.getElementById('syncAct'),
  syncGoal: document.getElementById('syncGoal'),
  syncFps: document.getElementById('syncFps'),
  cueList: document.getElementById('cueList'),

  btnAutoLive: document.getElementById('btnAutoLive'),
  botSpeedSelect: document.getElementById('botSpeedSelect'),
  playerNameInput: document.getElementById('playerNameInput'),
  playerAvatarInput: document.getElementById('playerAvatarInput'),
  giftCountSelect: document.getElementById('giftCountSelect'),

  btnAiVoice: document.getElementById('btnAiVoice'),
  voiceSelect: document.getElementById('voiceSelect'),
  customSpeechInput: document.getElementById('customSpeechInput'),
  btnSpeakCustom: document.getElementById('btnSpeakCustom'),
  aiStatusText: document.getElementById('aiStatusText'),

  btnResetStage: document.getElementById('btnResetStage'),
  transparentBgSelect: document.getElementById('transparentBgSelect'),
  petalLevelSelect: document.getElementById('petalLevelSelect'),
  roundDurationSelect: document.getElementById('roundDurationSelect'),
  potMaxHpInput: document.getElementById('potMaxHpInput'),
  maxDefendersSelect: document.getElementById('maxDefendersSelect'),
  renderQualitySelect: document.getElementById('renderQualitySelect'),
  likeGoalInput: document.getElementById('likeGoalInput'),
  chkQuiz: document.getElementById('chkQuiz'),
  chkFortune: document.getElementById('chkFortune'),
  chkSfxEnabled: document.getElementById('chkSfxEnabled'),
  chkBgmEnabled: document.getElementById('chkBgmEnabled'),
  chkAutoRestart: document.getElementById('chkAutoRestart'),
  chkChatCommands: document.getElementById('chkChatCommands'),
  sfxVolumeRange: document.getElementById('sfxVolumeRange'),
  sfxVolumeVal: document.getElementById('sfxVolumeVal'),
  bgmVolumeRange: document.getElementById('bgmVolumeRange'),
  bgmVolumeVal: document.getElementById('bgmVolumeVal'),
  bgmTrackSelect: document.getElementById('bgmTrackSelect'),
  bgmCustomUrlInput: document.getElementById('bgmCustomUrlInput'),
  voiceVolumeRange: document.getElementById('voiceVolumeRange'),
  voiceVolumeVal: document.getElementById('voiceVolumeVal'),
  chkShowComments: document.getElementById('chkShowComments'),
  chkShowGiftToasts: document.getElementById('chkShowGiftToasts'),
  chkShowAiCaption: document.getElementById('chkShowAiCaption'),
  chkShowSpotlight: document.getElementById('chkShowSpotlight'),
  chkShowLeaderboard: document.getElementById('chkShowLeaderboard'),
  chkShowGiftLegend: document.getElementById('chkShowGiftLegend'),

  layoutControlsContainer: document.getElementById('layoutControlsContainer'),
  btnResetAllLayout: document.getElementById('btnResetAllLayout'),

  legendSource: document.getElementById('legendSource'),
  giftRulesContainer: document.getElementById('giftRulesContainer'),
  btnResetGiftMap: document.getElementById('btnResetGiftMap'),
  btnSaveGiftMap: document.getElementById('btnSaveGiftMap'),
  quickGiftName: document.getElementById('quickGiftName'),
  quickGiftAction: document.getElementById('quickGiftAction'),
  btnQuickAssignGift: document.getElementById('btnQuickAssignGift'),

  log: document.getElementById('log'),
  btnClearLog: document.getElementById('btnClearLog'),
  visits: document.getElementById('visits'),
  btnRefreshVisits: document.getElementById('btnRefreshVisits')
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(message, tone = 'info') {
  const div = document.createElement('div');
  div.className = `toast-item ${tone === 'success' ? 'is-success' : tone === 'error' ? 'is-error' : ''}`;
  div.textContent = message;
  el.toastRegion.appendChild(div);
  setTimeout(() => { if (div.parentNode) div.parentNode.removeChild(div); }, 3200);
}

function appendLog({ user = 'Hệ thống', avatarUrl = '', badge = 'EVENT', message }) {
  if (el.log.firstElementChild?.classList.contains('hint')) {
    el.log.innerHTML = '';
  }
  const row = document.createElement('div');
  row.className = 'log-item';

  const safeSrc = resolveSafeAvatarSrc(avatarUrl);
  const initial = escapeHtml((String(user || '?').trim()[0] || '?').toUpperCase());
  const bg = pickAvatarColor(user);
  const avatarHtml = safeSrc
    ? `<img src="${escapeHtml(safeSrc)}" alt="" class="log-avatar">`
    : `<span class="log-avatar-fallback" style="background:${bg}">${initial}</span>`;

  const timeStr = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  row.innerHTML = `
    ${avatarHtml}
    <div style="min-width:0; flex:1;">
      <strong>${escapeHtml(user)}</strong>
      <span style="font-size:11px; color:#8a6d45; margin-left:4px;">[${escapeHtml(badge)}]</span>
      <span style="margin-left:4px;">${escapeHtml(message)}</span>
    </div>
    <span class="log-time">${timeStr}</span>
  `;
  el.log.prepend(row);
  while (el.log.children.length > 60) {
    el.log.removeChild(el.log.lastElementChild);
  }
}

function updateTikTokStatusUI(status) {
  if (!status) return;
  el.statViewers.textContent = (status.viewerCount || 0).toLocaleString('vi-VN');
  el.statRoomId.textContent = status.roomId || '—';
  el.statLikes.textContent = (status.totalLikes || 0).toLocaleString('vi-VN');

  if (status.username && !el.usernameInput.value) {
    el.usernameInput.value = status.username;
  }

  if (status.state === 'CONNECTED') {
    el.liveStatusPill.className = 'status-pill is-live';
    el.liveStatusPill.textContent = `Đang live @${status.username}`;
    el.tiktokMetaLine.textContent = `Đã kết nối phòng @${status.username} (Room ${status.roomId || '—'}).`;
    el.btnDisconnect.disabled = false;
  } else if (status.state === 'CONNECTING') {
    el.liveStatusPill.className = 'status-pill is-connecting';
    el.liveStatusPill.textContent = 'Đang kết nối...';
    el.tiktokMetaLine.textContent = `Đang bắt tay tới phòng Live @${status.username}...`;
    el.btnDisconnect.disabled = true;
  } else if (status.state === 'ERROR') {
    el.liveStatusPill.className = 'status-pill is-error';
    el.liveStatusPill.textContent = 'Lỗi kết nối';
    el.tiktokMetaLine.textContent = status.lastError || 'Không thể kết nối phòng Live TikTok.';
    el.btnDisconnect.disabled = true;
  } else {
    el.liveStatusPill.className = 'status-pill';
    el.liveStatusPill.textContent = 'Chưa kết nối';
    el.tiktokMetaLine.textContent = 'Chưa kết nối — bấm "Mở màn hình phát dọc 9:16" để đưa vào OBS (1080×1920).';
    el.btnDisconnect.disabled = true;
  }
}

function buildLayoutControls() {
  el.layoutControlsContainer.innerHTML = '';
  for (const g of LAYOUT_GROUPS) {
    const group = document.createElement('div');
    group.className = 'dashed-group';
    group.innerHTML = `
      <div class="group-head">
        <div class="group-title">${escapeHtml(g.title)}</div>
        <button type="button" data-reset-layout="${escapeHtml(g.key)}" class="btn-sand btn-sm">Về mặc định</button>
      </div>
      <div class="grid3">
        <div class="range-field">
          <div class="range-top">
            <span>Ngang</span>
            <span class="range-val" data-layout-val="${escapeHtml(g.key)}.x">0%</span>
          </div>
          <input type="range" min="-20" max="20" value="0" data-layout-input="${escapeHtml(g.key)}.x">
        </div>
        <div class="range-field">
          <div class="range-top">
            <span>Dọc</span>
            <span class="range-val" data-layout-val="${escapeHtml(g.key)}.y">0%</span>
          </div>
          <input type="range" min="-20" max="20" value="0" data-layout-input="${escapeHtml(g.key)}.y">
        </div>
        <div class="range-field">
          <div class="range-top">
            <span>Cỡ</span>
            <span class="range-val" data-layout-val="${escapeHtml(g.key)}.scale">100%</span>
          </div>
          <input type="range" min="50" max="150" value="100" data-layout-input="${escapeHtml(g.key)}.scale">
        </div>
      </div>
    `;
    el.layoutControlsContainer.appendChild(group);
  }
}

function syncSettingsUI(s) {
  if (!s) return;
  stageSettings = s;

  // Bot card
  el.btnAutoLive.className = s.autoLive ? 'btn-mint' : 'btn-sand';
  el.btnAutoLive.textContent = s.autoLive ? 'Đang bật bot' : 'Tắt bot';
  el.botSpeedSelect.value = s.botSpeed || 'medium';

  // AI Voice card
  el.btnAiVoice.className = s.aiVoiceEnabled ? 'btn-mint' : 'btn-sand';
  el.btnAiVoice.textContent = s.aiVoiceEnabled ? 'Đang bật' : 'Đang tắt';
  el.voiceSelect.value = s.voiceName || 'hoaimy';

  // Stage card
  el.transparentBgSelect.value = s.transparentBg ? 'true' : 'false';
  el.petalLevelSelect.value = s.petalLevel || 'low';
  el.roundDurationSelect.value = String(s.roundDuration || 180);
  el.renderQualitySelect.value = s.renderQuality || 'auto';
  if (document.activeElement !== el.likeGoalInput) el.likeGoalInput.value = String(s.likeGoal || 150);
  el.chkQuiz.checked = s.quizEnabled !== false;
  el.chkFortune.checked = s.fortuneEnabled !== false;
  if (el.potMaxHpInput) el.potMaxHpInput.value = String(s.potMaxHp || 10000);
  el.maxDefendersSelect.value = String(s.maxDefenders || 50);
  el.chkSfxEnabled.checked = Boolean(s.sfxEnabled);
  if (el.chkBgmEnabled) el.chkBgmEnabled.checked = s.bgmEnabled !== false;
  el.chkAutoRestart.checked = s.autoRestart !== false;

  el.sfxVolumeRange.value = String(s.sfxVolume ?? 80);
  el.sfxVolumeVal.textContent = `${s.sfxVolume ?? 80}%`;
  if (el.bgmVolumeRange && el.bgmVolumeVal) {
    el.bgmVolumeRange.value = String(s.bgmVolume ?? 45);
    el.bgmVolumeVal.textContent = `${s.bgmVolume ?? 45}%`;
  }
  if (el.bgmTrackSelect) {
    el.bgmTrackSelect.value = s.bgmTrack || 'tet_remix';
  }
  if (el.bgmCustomUrlInput) {
    el.bgmCustomUrlInput.value = s.bgmCustomUrl || '';
  }
  el.voiceVolumeRange.value = String(s.voiceVolume ?? 95);
  el.voiceVolumeVal.textContent = `${s.voiceVolume ?? 95}%`;

  el.chkShowComments.checked = Boolean(s.showComments);
  el.chkShowGiftToasts.checked = s.showGiftToasts !== false;
  el.chkShowAiCaption.checked = s.showAiCaption !== false;
  el.chkShowSpotlight.checked = s.showSpotlight !== false;
  if (el.chkShowLeaderboard) el.chkShowLeaderboard.checked = s.showLeaderboard !== false;
  if (el.chkShowGiftLegend) el.chkShowGiftLegend.checked = s.showGiftLegend !== false;

  // Layout sliders
  for (const g of LAYOUT_GROUPS) {
    const box = s.layout?.[g.key] || { x: 0, y: 0, scale: 100 };
    for (const axis of ['x', 'y', 'scale']) {
      const input = el.layoutControlsContainer.querySelector(`[data-layout-input="${g.key}.${axis}"]`);
      const label = el.layoutControlsContainer.querySelector(`[data-layout-val="${g.key}.${axis}"]`);
      const val = Number(box[axis] ?? (axis === 'scale' ? 100 : 0));
      if (input) input.value = String(val);
      if (label) label.textContent = `${axis !== 'scale' && val > 0 ? '+' : ''}${val}%`;
    }
  }
}

function pushSettingsPatch(patch) {
  if (stageSettings) {
    stageSettings = {
      ...stageSettings,
      ...patch,
      layout: patch.layout ? { ...stageSettings.layout, ...patch.layout } : stageSettings.layout
    };
  }
  socket?.emit('director:settings', patch);
}

function renderGiftRules(cfg) {
  if (!cfg) return;
  giftConfig = cfg;
  el.chkChatCommands.checked = Boolean(cfg.chatCommandsEnabled);
  el.giftRulesContainer.innerHTML = '';

  for (const [action, rule] of Object.entries(cfg.gifts || {})) {
    const row = document.createElement('div');
    row.className = 'gift-row';
    const sideHtml =
      rule.side === 'chaos'
        ? '<span class="side-badge side-chaos">PHE PHÁ</span>'
        : '<span class="side-badge side-guard">PHE GIỮ</span>';

    row.innerHTML = `
      <div class="gift-tag">
        <span>${escapeHtml(ACTION_LABELS[action] || action)}</span>
        ${sideHtml}
      </div>
      <input type="number" min="0" data-gift-min="${escapeHtml(action)}" value="${Number(rule.minDiamonds || 0)}" title="Quà lạ từ mức giá này (Xu/món) cũng gọi hiệu ứng này" aria-label="Giá tối thiểu của ${escapeHtml(ACTION_LABELS[action] || action)}">
      <input type="text" data-gift-names="${escapeHtml(action)}" value="${escapeHtml((rule.names || []).join(', '))}" placeholder="rose, tiktok, ...">
    `;
    el.giftRulesContainer.appendChild(row);
  }
  renderLegend(giftLegend);
}

/** Real gift, price and icon that the stage advertises for each effect. */
function renderLegend(legend) {
  if (!legend?.items) return;
  giftLegend = legend;
  for (const btn of document.querySelectorAll('[data-action]')) {
    const item = legend.items[btn.getAttribute('data-action')];
    if (!item) continue;
    btn.dataset.label ||= btn.textContent.trim();
    btn.textContent = `${btn.dataset.label} (${item.coins.toLocaleString('vi-VN')} Xu)`;
    btn.title = `Quà đang giới thiệu: ${item.gift}`;
  }
  const missing = [];
  for (const [action, item] of Object.entries(legend.items)) {
    const tag = el.giftRulesContainer.querySelector(`[data-gift-names="${action}"]`)?.closest('.gift-row')?.querySelector('.gift-tag');
    if (!tag) continue;
    tag.querySelector('.gift-now')?.remove();
    const now = document.createElement('div');
    now.className = 'gift-now';
    if (item.icon) {
      const img = document.createElement('img');
      img.src = item.icon;
      img.alt = '';
      img.loading = 'lazy';
      now.appendChild(img);
    }
    now.append(`${item.gift} • ${item.coins.toLocaleString('vi-VN')} Xu`);
    tag.appendChild(now);
    if (legend.source === 'room' && !item.inRoom) missing.push(ACTION_LABELS[action] || action);
  }
  el.legendSource.textContent = legend.source !== 'room'
    ? 'Tên đầu tiên của mỗi dòng là quà được giới thiệu trên sân. Giá và hình lấy từ danh sách quà Việt Nam; khi kết nối phòng live sẽ dùng đúng danh sách của phòng.'
    : missing.length === 0
      ? 'Mọi quà đang giới thiệu đều có trong phòng live của bạn.'
      : `Phòng live của bạn không thấy quà của: ${missing.join(', ')}. Hãy gán một món khác có trong phòng cho các hiệu ứng này.`;
}

function renderCues({ cues, quiz }) {
  const newest = `${cues?.[0]?.id}:${quiz?.q || ''}`;
  if (!cues?.length || newest === shownCue) return;
  shownCue = newest;
  const answer = quiz ? `<div class="cue cue-gift"><strong>Đáp án câu đố:</strong> ${escapeHtml(quiz.answer)}</div>` : '';
  el.cueList.innerHTML = answer + cues.slice(0, 4)
    .map((c, i) => `<div class="cue cue-${escapeHtml(c.tone || 'info')}${i === 0 ? ' is-now' : ''}">${escapeHtml(c.text)}</div>`)
    .join('');
}

async function saveGiftConfigFromInputs(successMsg = 'Đã lưu cấu hình quà TikTok') {
  const nextCfg = structuredClone(giftConfig || { gifts: {} });
  nextCfg.chatCommandsEnabled = el.chkChatCommands.checked;

  for (const action of Object.keys(nextCfg.gifts || {})) {
    const namesEl = el.giftRulesContainer.querySelector(`[data-gift-names="${action}"]`);
    const minEl = el.giftRulesContainer.querySelector(`[data-gift-min="${action}"]`);
    if (namesEl) {
      nextCfg.gifts[action].names = namesEl.value
        .split(',')
        .map((v) => v.trim().toLowerCase())
        .filter(Boolean);
    }
    if (minEl) {
      nextCfg.gifts[action].minDiamonds = Math.max(0, Number(minEl.value || 0));
    }
  }

  try {
    const res = await fetch('/api/gift-map', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextCfg)
    });
    if (!res.ok) throw new Error('Save failed');
    const data = await res.json();
    renderGiftRules(data.config);
    showToast(successMsg, 'success');
  } catch {
    showToast('Không thể lưu cấu hình quà', 'error');
  }
}

async function loadVisits() {
  try {
    const res = await fetch('/api/visits');
    if (!res.ok) return;
    const data = await res.json();
    const list = data.visits || [];
    if (list.length === 0) {
      el.visits.innerHTML = '<div class="hint" style="margin:0;">Chưa có lượt truy cập nào.</div>';
      return;
    }
    el.visits.innerHTML = list
      .map((v) => {
        const t = new Date(v.time).toLocaleTimeString('vi-VN', { hour12: false });
        return `
          <div class="log-item">
            <strong style="min-width:110px;">${escapeHtml(v.ip)}</strong>
            <span style="color:#177245; font-weight:600;">${escapeHtml(v.path)}</span>
            <span style="color:#6d5136; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1;">${escapeHtml(v.ua)}</span>
            <span class="log-time">${t}</span>
          </div>
        `;
      })
      .join('');
  } catch {
    el.visits.innerHTML = '<div class="hint" style="margin:0;">Không tải được nhật ký truy cập.</div>';
  }
}

async function loadInitialState() {
  try {
    const [healthRes, settingsRes, giftRes] = await Promise.all([
      fetch('/api/health'),
      fetch('/api/settings'),
      fetch('/api/gift-map')
    ]);
    if (healthRes.ok) {
      const h = await healthRes.json();
      updateTikTokStatusUI(h.tiktok);
      el.aiStatusText.textContent = h.tts?.geminiConfigured
        ? `Sẵn sàng giọng Nữ HoaiMy / NamMinh (miễn phí), dự phòng Google Tiếng Việt & Gemini TTS (${h.tts.model}).`
        : 'Sẵn sàng giọng Nữ HoaiMy / NamMinh & dự phòng tự động Google Tiếng Việt (miễn phí, không cần API Key).';
    }
    if (settingsRes.ok) {
      const sData = await settingsRes.json();
      syncSettingsUI(sData.settings);
    }
    if (giftRes.ok) {
      const gData = await giftRes.json();
      giftLegend = gData.legend;
      renderGiftRules(gData.config);
    }
  } catch {
    el.aiStatusText.textContent = 'Không kết nối được API máy chủ.';
  }
  loadVisits();
}

// 1. Connect / Disconnect TikTok
el.connectForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const username = el.usernameInput.value.trim().replace(/^@+/, '');
  const sessionId = el.sessionInput.value.trim();
  if (!username) {
    showToast('Vui lòng nhập Username TikTok', 'error');
    el.usernameInput.focus();
    return;
  }
  el.btnConnect.disabled = true;
  el.btnConnect.textContent = 'Đang nối...';

  socket?.emit('tiktok:connect', { username, sessionId }, (resp) => {
    el.btnConnect.disabled = false;
    el.btnConnect.textContent = 'Kết nối LIVE';
    if (resp?.ok) {
      showToast(`Đã kết nối tới phòng Live @${username}`, 'success');
      appendLog({ user: 'TikTok LIVE', badge: 'CONNECTED', message: `Đã kết nối phòng @${username}` });
    } else {
      showToast(resp?.error || 'Không thể kết nối phòng Live', 'error');
      appendLog({ user: 'TikTok LIVE', badge: 'ERROR', message: resp?.error || 'Kết nối thất bại' });
    }
  });
});

el.btnDisconnect.addEventListener('click', () => {
  socket?.emit('tiktok:disconnect', () => {
    showToast('Đã ngắt kết nối TikTok LIVE');
  });
});

// Copy OBS links
document.querySelectorAll('[data-copy-path]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const url = `${window.location.origin}${btn.getAttribute('data-copy-path')}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Đã copy: ${url}`, 'success');
    } catch {
      showToast(url);
    }
  });
});

el.btnRestartRound.addEventListener('click', () => {
  socket?.emit('director:control', { type: 'restart' });
  showToast('Đã phát lệnh Nấu mẻ bánh mới', 'success');
});

el.btnResetStats?.addEventListener('click', () => {
  socket?.emit('director:control', { type: 'resetStats' });
  if (el.syncWinLoss) el.syncWinLoss.textContent = '0 Chín / 0 Thua';
  showToast('Đã đặt lại số lần Chín / Thua', 'success');
});

el.btnQuizNow.addEventListener('click', () => {
  socket?.emit('director:control', { type: 'quiz' });
  showToast('Đã gửi lệnh ra câu đố', 'success');
});

el.btnNewSession.addEventListener('click', () => {
  if (!window.confirm('Bắt đầu buổi live mới? Tổng Xu, cấp độ người xem, bảng Top và sân đã trang trí sẽ về 0.')) return;
  socket?.emit('director:control', { type: 'resetSession' });
  showToast('Đã bắt đầu buổi live mới', 'success');
});

// 2. Bot & Quick triggers
el.btnAutoLive.addEventListener('click', () => {
  const next = !(stageSettings?.autoLive);
  pushSettingsPatch({ autoLive: next });
});

el.botSpeedSelect.addEventListener('change', (e) => {
  pushSettingsPatch({ botSpeed: e.target.value });
});

document.querySelectorAll('[data-action]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const action = btn.getAttribute('data-action');
    const user = el.playerNameInput.value.trim() || 'Minh Quân 2077';
    const avatarUrl = el.playerAvatarInput.value.trim();
    const count = Number(btn.dataset.count || el.giftCountSelect.value) || 1;
    socket?.emit('director:action', { action, user, avatarUrl, count });
  });
});

document.querySelectorAll('[data-chat]').forEach((btn) => {
  btn.addEventListener('click', () => {
    socket?.emit('director:chat', {
      user: el.playerNameInput.value.trim() || 'Minh Quân 2077',
      avatarUrl: el.playerAvatarInput.value.trim(),
      text: btn.getAttribute('data-chat')
    });
  });
});

// 3. AI Voice controls
el.btnAiVoice.addEventListener('click', () => {
  const next = !(stageSettings?.aiVoiceEnabled);
  pushSettingsPatch({ aiVoiceEnabled: next });
  if (next) {
    socket?.emit('director:control', { type: 'aiVoice', payload: { enabled: true, announce: true } });
  }
});

el.voiceSelect.addEventListener('change', (e) => {
  pushSettingsPatch({ voiceName: e.target.value });
});

function triggerSpeak(text, mood = 'sarcastic') {
  if (!text) return;
  if (!stageSettings?.aiVoiceEnabled) {
    pushSettingsPatch({ aiVoiceEnabled: true });
  }
  socket?.emit('director:control', { type: 'speak', payload: { text, mood } });
}

el.btnSpeakCustom.addEventListener('click', () => {
  const txt = el.customSpeechInput.value.trim();
  if (!txt) return;
  triggerSpeak(txt, 'sarcastic');
  el.customSpeechInput.value = '';
});

el.customSpeechInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    const txt = el.customSpeechInput.value.trim();
    if (!txt) return;
    triggerSpeak(txt, 'sarcastic');
    el.customSpeechInput.value = '';
  }
});

document.querySelectorAll('[data-preset-speech]').forEach((btn) => {
  btn.addEventListener('click', () => {
    triggerSpeak(btn.getAttribute('data-preset-speech'), 'excited');
  });
});

// 4. Stage settings
el.transparentBgSelect.addEventListener('change', (e) => {
  pushSettingsPatch({ transparentBg: e.target.value === 'true' });
});
el.petalLevelSelect.addEventListener('change', (e) => {
  pushSettingsPatch({ petalLevel: e.target.value });
});
el.roundDurationSelect.addEventListener('change', (e) => {
  pushSettingsPatch({ roundDuration: Number(e.target.value) });
});
el.renderQualitySelect.addEventListener('change', (e) => {
  pushSettingsPatch({ renderQuality: e.target.value });
});
el.likeGoalInput.addEventListener('change', (e) => {
  const val = Math.max(20, Math.min(5000, Math.round(Number(e.target.value) || 150)));
  e.target.value = String(val);
  pushSettingsPatch({ likeGoal: val });
});
el.chkQuiz.addEventListener('change', (e) => {
  pushSettingsPatch({ quizEnabled: e.target.checked });
});
el.chkFortune.addEventListener('change', (e) => {
  pushSettingsPatch({ fortuneEnabled: e.target.checked });
});
el.potMaxHpInput?.addEventListener('change', (e) => {
  const val = Math.max(500, Math.min(100000, Math.round(Number(e.target.value || 10000))));
  e.target.value = String(val);
  pushSettingsPatch({ potMaxHp: val });
  showToast(`Đã chỉnh máu nồi tối đa thành ${val.toLocaleString('vi-VN')} HP`, 'success');
});
document.querySelectorAll('[data-pot-hp]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const val = Number(btn.getAttribute('data-pot-hp') || 10000);
    if (el.potMaxHpInput) el.potMaxHpInput.value = String(val);
    pushSettingsPatch({ potMaxHp: val });
    showToast(`Đã chỉnh máu nồi tối đa thành ${val.toLocaleString('vi-VN')} HP`, 'success');
  });
});
el.maxDefendersSelect.addEventListener('change', (e) => {
  pushSettingsPatch({ maxDefenders: Number(e.target.value) });
});
el.chkSfxEnabled.addEventListener('change', (e) => {
  pushSettingsPatch({ sfxEnabled: e.target.checked });
});
el.chkBgmEnabled?.addEventListener('change', (e) => {
  pushSettingsPatch({ bgmEnabled: e.target.checked });
});
el.chkAutoRestart.addEventListener('change', (e) => {
  pushSettingsPatch({ autoRestart: e.target.checked });
});
el.chkChatCommands.addEventListener('change', () => {
  saveGiftConfigFromInputs('Đã cập nhật chế độ lệnh chat');
});
el.sfxVolumeRange.addEventListener('input', (e) => {
  const val = Number(e.target.value);
  el.sfxVolumeVal.textContent = `${val}%`;
  pushSettingsPatch({ sfxVolume: val });
});
el.bgmVolumeRange?.addEventListener('input', (e) => {
  const val = Number(e.target.value);
  if (el.bgmVolumeVal) el.bgmVolumeVal.textContent = `${val}%`;
  pushSettingsPatch({ bgmVolume: val });
});
el.bgmTrackSelect?.addEventListener('change', (e) => {
  pushSettingsPatch({ bgmTrack: e.target.value });
});
el.bgmCustomUrlInput?.addEventListener('change', (e) => {
  const url = e.target.value.trim();
  if (url && !/^https?:\/\//i.test(url) && !url.startsWith('/audio/')) {
    showToast('Link MP3 phải bắt đầu bằng https:// hoặc http://', 'error');
    return;
  }
  const patch = { bgmCustomUrl: url };
  if (url) {
    patch.bgmTrack = 'custom';
    if (el.bgmTrackSelect) el.bgmTrackSelect.value = 'custom';
  }
  pushSettingsPatch(patch);
  showToast(url ? 'Đã cập nhật link nhạc nền MP3' : 'Đã xóa link nhạc nền tùy chọn', 'success');
});
el.voiceVolumeRange.addEventListener('input', (e) => {
  const val = Number(e.target.value);
  el.voiceVolumeVal.textContent = `${val}%`;
  pushSettingsPatch({ voiceVolume: val });
});

el.chkShowComments.addEventListener('change', (e) => {
  pushSettingsPatch({ showComments: e.target.checked });
});
el.chkShowGiftToasts.addEventListener('change', (e) => {
  pushSettingsPatch({ showGiftToasts: e.target.checked });
});
el.chkShowAiCaption.addEventListener('change', (e) => {
  pushSettingsPatch({ showAiCaption: e.target.checked });
});
el.chkShowSpotlight.addEventListener('change', (e) => {
  pushSettingsPatch({ showSpotlight: e.target.checked });
});
el.chkShowLeaderboard?.addEventListener('change', (e) => {
  pushSettingsPatch({ showLeaderboard: e.target.checked });
});
el.chkShowGiftLegend?.addEventListener('change', (e) => {
  pushSettingsPatch({ showGiftLegend: e.target.checked });
});

el.btnResetStage.addEventListener('click', async () => {
  const res = await fetch('/api/settings/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope: 'all' })
  });
  if (res.ok) {
    const data = await res.json();
    syncSettingsUI(data.settings);
    showToast('Đã khôi phục cài đặt sân khấu mặc định', 'success');
  }
});

// 5. Layout controls (realtime)
buildLayoutControls();

el.layoutControlsContainer.addEventListener('input', (e) => {
  const target = e.target;
  const spec = target?.getAttribute?.('data-layout-input');
  if (!spec) return;
  const [groupKey, axis] = spec.split('.');
  const val = Number(target.value);
  const label = el.layoutControlsContainer.querySelector(`[data-layout-val="${spec}"]`);
  if (label) label.textContent = `${axis !== 'scale' && val > 0 ? '+' : ''}${val}%`;

  const currentBox = stageSettings?.layout?.[groupKey] || { x: 0, y: 0, scale: 100 };
  const nextLayout = {
    ...(stageSettings?.layout || {}),
    [groupKey]: { ...currentBox, [axis]: val }
  };
  clearTimeout(layoutDebounce);
  layoutDebounce = setTimeout(() => {
    pushSettingsPatch({ layout: nextLayout });
  }, 16);
});

el.layoutControlsContainer.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-reset-layout]');
  if (!btn) return;
  const key = btn.getAttribute('data-reset-layout');
  const res = await fetch('/api/settings/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope: 'layout', key })
  });
  if (res.ok) {
    const data = await res.json();
    syncSettingsUI(data.settings);
  }
});

el.btnResetAllLayout.addEventListener('click', async () => {
  const res = await fetch('/api/settings/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope: 'layout' })
  });
  if (res.ok) {
    const data = await res.json();
    syncSettingsUI(data.settings);
    showToast('Đã đưa vị trí & cỡ các bảng về mặc định', 'success');
  }
});

// 6. Gift map controls
el.btnSaveGiftMap.addEventListener('click', () => saveGiftConfigFromInputs());

el.btnResetGiftMap.addEventListener('click', async () => {
  const res = await fetch('/api/gift-map', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  if (res.ok) {
    const data = await res.json();
    renderGiftRules(data.config);
    showToast('Đã khôi phục bảng quà mặc định', 'success');
  }
});

el.btnQuickAssignGift.addEventListener('click', () => {
  const name = el.quickGiftName.value.trim().toLowerCase();
  const action = el.quickGiftAction.value;
  if (!name) {
    showToast('Nhập tên món quà cần gán', 'error');
    el.quickGiftName.focus();
    return;
  }
  // One gift calls one effect, and the newest assignment becomes the one advertised on stage.
  for (const input of el.giftRulesContainer.querySelectorAll('[data-gift-names]')) {
    const names = input.value
      .split(',')
      .map((v) => v.trim().toLowerCase())
      .filter((v) => v && v !== name);
    if (input.dataset.giftNames === action) names.unshift(name);
    input.value = names.join(', ');
  }
  el.quickGiftName.value = '';
  saveGiftConfigFromInputs(`Đã gán "${name}" → ${ACTION_LABELS[action] || action}`);
});

// 7 & 8. Logs & Visits
el.btnClearLog.addEventListener('click', () => {
  el.log.innerHTML = '<div class="hint" style="margin:0;">Đã xóa nhật ký. Đang chờ sự kiện mới...</div>';
});

el.btnRefreshVisits.addEventListener('click', loadVisits);

// Socket events
if (socket) {
  socket.on('tiktok:status', updateTikTokStatusUI);
  socket.on('stage:settings', syncSettingsUI);
  socket.on('gift:config', renderGiftRules);
  socket.on('gift:legend', renderLegend);

  socket.on('game:state_sync', (t) => {
    if (!t) return;
    el.syncTimer.textContent = `${Math.floor(t.cookProgress)}%`;
    el.syncHp.textContent = `${Math.ceil(t.potHp).toLocaleString('vi-VN')} / ${Math.ceil(t.potMaxHp || 10000).toLocaleString('vi-VN')} HP`;
    el.syncMvp.textContent = t.topDonor || 'Chưa có';
    if (el.syncWinLoss) {
      el.syncWinLoss.textContent = `${t.roundsWon ?? 0} Chín / ${t.roundsLost ?? 0} Thua`;
    }
    el.totalCoins.textContent = `${(t.totalCoins || 0).toLocaleString('vi-VN')} Xu`;
    el.syncAct.textContent = t.actName ? `${t.act}. ${t.actName}` : '—';
    if (t.likeGoal) el.syncGoal.textContent = `${t.likeGoal.value.toLocaleString('vi-VN')} / ${t.likeGoal.target.toLocaleString('vi-VN')} tim`;
    telemetryAt = Date.now();
    el.syncFps.textContent = t.fps ? `${t.fps} FPS • hình ${TIER_LABELS[t.renderTier] || t.renderTier}` : '—';
    renderCues(t);
  });
  setInterval(() => {
    if (telemetryAt && Date.now() - telemetryAt > 5000) el.syncFps.textContent = 'Sân khấu đang đóng';
  }, 2000);

  socket.on('game:action', (evt) => {
    if (!evt) return;
    appendLog({
      user: evt.user,
      avatarUrl: evt.avatarUrl,
      badge: evt.source === 'tiktok' ? 'TIKTOK' : 'STUDIO',
      message: [
        ACTION_LABELS[evt.action] || evt.action,
        evt.giftName && `${evt.giftName}${evt.count > 1 ? ` x${evt.count}` : ''}`,
        evt.coins > 0 && `${evt.coins.toLocaleString('vi-VN')} Xu`,
        evt.action === 'like' && `${evt.likeCount || 1} tim`
      ].filter(Boolean).join(' • ')
    });
  });

  socket.on('game:chat', (evt) => {
    if (!evt) return;
    appendLog({
      user: evt.user,
      avatarUrl: evt.avatarUrl,
      badge: 'CHAT',
      message: evt.text
    });
  });
}

loadInitialState();
