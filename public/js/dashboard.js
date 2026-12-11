import { pickAvatarColor, resolveSafeAvatarSrc } from './avatarCache.js';

const socket = typeof window.io === 'function' ? window.io() : null;

const ACTION_LABELS = {
  like: 'Thả Tim • Tiếp Củi',
  firecracker: 'Tràng Pháo Đỏ (1 Xu)',
  lion: 'Múa Lân Sư Rồng (10 Xu)',
  carp: 'Cá Chép Phản Lực (99 Xu)',
  fireworks: 'Pháo Hoa Giao Thừa (500 Xu)',
  auntie: 'Cô Hàng Xóm (15 Xu)',
  boss_kpi: 'Sếp Giao KPI (30 Xu)',
  mecha_nian: 'Quái Niên Thép (99 Xu)'
};

let autoLiveEnabled = false;
let sfxEnabled = false;
let transparentEnabled = false;
let aiVoiceEnabled = false;
let currentGiftConfig = null;

const el = {
  liveBadge: document.getElementById('liveBadge'),
  liveDot: document.getElementById('liveDot'),
  liveBadgeText: document.getElementById('liveBadgeText'),
  tiktokMetaLine: document.getElementById('tiktokMetaLine'),
  connectForm: document.getElementById('connectForm'),
  usernameInput: document.getElementById('tiktokUsernameInput'),
  btnConnect: document.getElementById('btnConnectTiktok'),
  btnDisconnect: document.getElementById('btnDisconnectTiktok'),
  statViewers: document.getElementById('statViewers'),
  statLikes: document.getElementById('statLikes'),
  syncTimer: document.getElementById('syncTimer'),
  syncHp: document.getElementById('syncHp'),
  syncMvp: document.getElementById('syncMvp'),
  totalCoins: document.getElementById('totalCoinsDisplay'),
  btnAutoLive: document.getElementById('btnAutoLive'),
  autoDot: document.getElementById('autoDot'),
  autoLabel: document.getElementById('autoLabel'),
  btnSfx: document.getElementById('btnSfx'),
  sfxDot: document.getElementById('sfxDot'),
  sfxLabel: document.getElementById('sfxLabel'),
  btnTransparent: document.getElementById('btnTransparent'),
  bgDot: document.getElementById('bgDot'),
  bgLabel: document.getElementById('bgLabel'),
  btnRestart: document.getElementById('btnRestartRound'),
  btnAiVoice: document.getElementById('btnAiVoice'),
  aiStatusText: document.getElementById('aiStatusText'),
  voiceSelect: document.getElementById('voiceSelect'),
  btnTestVoice: document.getElementById('btnTestVoice'),
  customSpeechInput: document.getElementById('customSpeechInput'),
  btnSpeakCustom: document.getElementById('btnSpeakCustom'),
  playerNameInput: document.getElementById('playerNameInput'),
  playerAvatarInput: document.getElementById('playerAvatarInput'),
  activityLog: document.getElementById('activityLog'),
  btnClearLog: document.getElementById('btnClearLog'),
  toastRegion: document.getElementById('toastRegion'),
  giftMapDialog: document.getElementById('giftMapDialog'),
  btnOpenGiftMap: document.getElementById('btnOpenGiftMap'),
  btnCloseGiftMap: document.getElementById('btnCloseGiftMap'),
  btnCancelGiftMap: document.getElementById('btnCancelGiftMap'),
  giftMapForm: document.getElementById('giftMapForm'),
  chkChatCommands: document.getElementById('chkChatCommands'),
  giftRulesContainer: document.getElementById('giftRulesContainer')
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
  const border =
    tone === 'error'
      ? 'border-rose-500/60 bg-rose-950/90 text-rose-100'
      : tone === 'success'
        ? 'border-emerald-500/60 bg-emerald-950/90 text-emerald-100'
        : 'border-amber-400/50 bg-[#181a22]/95 text-amber-100';
  div.className = `pointer-events-auto border ${border} backdrop-blur-md px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xl max-w-xs`;
  div.textContent = message;
  el.toastRegion.appendChild(div);
  setTimeout(() => { if (div.parentNode) div.parentNode.removeChild(div); }, 3200);
}

function appendLog({ user = 'Hệ thống', avatarUrl = '', badge = 'EVENT', badgeColor = 'text-amber-300', message }) {
  if (el.activityLog.firstElementChild?.classList.contains('italic')) {
    el.activityLog.innerHTML = '';
  }

  const row = document.createElement('div');
  row.className = 'flex items-center gap-2 bg-[#0d0f14] border border-white/5 rounded-xl px-2.5 py-1.5';
  const safeSrc = resolveSafeAvatarSrc(avatarUrl);
  const initial = escapeHtml((String(user || '?').trim()[0] || '?').toUpperCase());
  const bg = pickAvatarColor(user);
  const avatarHtml = safeSrc
    ? `<img src="${escapeHtml(safeSrc)}" alt="" class="w-6 h-6 rounded-full object-cover flex-shrink-0 border border-white/20">`
    : `<span class="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0" style="background:${bg}">${initial}</span>`;

  const timeStr = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  row.innerHTML = `
    ${avatarHtml}
    <div class="min-w-0 flex-1 leading-snug">
      <div class="flex items-center gap-1.5">
        <span class="font-bold text-white truncate">${escapeHtml(user)}</span>
        <span class="text-[9.5px] font-mono ${badgeColor} uppercase">${escapeHtml(badge)}</span>
        <span class="text-[9.5px] text-zinc-500 ml-auto font-mono">${timeStr}</span>
      </div>
      <div class="text-[11px] text-zinc-300 truncate">${escapeHtml(message)}</div>
    </div>
  `;
  el.activityLog.prepend(row);
  while (el.activityLog.children.length > 60) {
    el.activityLog.removeChild(el.activityLog.lastElementChild);
  }
}

function updateTikTokStatusUI(status) {
  if (!status) return;
  el.statViewers.textContent = (status.viewerCount || 0).toLocaleString('vi-VN');
  el.statLikes.textContent = (status.totalLikes || 0).toLocaleString('vi-VN');

  if (status.username && !el.usernameInput.value) {
    el.usernameInput.value = status.username;
  }

  if (status.state === 'CONNECTED') {
    el.liveBadge.className = 'flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#fe2c55] text-white text-[11px] font-bold tracking-wide shadow-sm';
    el.liveDot.className = 'w-1.5 h-1.5 rounded-full bg-white animate-pulse';
    el.liveBadgeText.textContent = `LIVE • @${status.username}`;
    el.tiktokMetaLine.textContent = `Đã kết nối Room ID: ${status.roomId || '—'} • Đang nhận sự kiện thật từ TikTok`;
    el.btnConnect.classList.add('hidden');
    el.btnDisconnect.classList.remove('hidden');
  } else if (status.state === 'CONNECTING') {
    el.liveBadge.className = 'flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-600 text-white text-[11px] font-bold tracking-wide';
    el.liveDot.className = 'w-1.5 h-1.5 rounded-full bg-white animate-ping';
    el.liveBadgeText.textContent = 'ĐANG KẾT NỐI...';
    el.tiktokMetaLine.textContent = `Đang bắt tay tới phòng Live @${status.username}...`;
  } else {
    el.liveBadge.className = 'flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-zinc-700 text-white text-[11px] font-bold tracking-wide';
    el.liveDot.className = 'w-1.5 h-1.5 rounded-full bg-zinc-300';
    el.liveBadgeText.textContent = status.state === 'ERROR' ? 'LỖI KẾT NỐI' : 'CHƯA KẾT NỐI';
    el.tiktokMetaLine.textContent = status.lastError
      ? `Lỗi: ${status.lastError}`
      : 'Nhập @username đang livestream để nhận quà, thả tim & avatar thật từ TikTok';
    el.btnConnect.classList.remove('hidden');
    el.btnDisconnect.classList.add('hidden');
  }
}

function updateToggleButtons() {
  el.btnAutoLive.className = autoLiveEnabled
    ? 'studio-btn px-3 py-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-xs font-semibold text-emerald-300 flex items-center justify-center gap-1.5'
    : 'studio-btn px-3 py-1.5 rounded-xl bg-[#181a21] border border-white/10 text-xs font-semibold text-zinc-300 flex items-center justify-center gap-1.5';
  el.autoDot.className = autoLiveEnabled ? 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse' : 'w-2 h-2 rounded-full bg-zinc-500';
  el.autoLabel.textContent = autoLiveEnabled ? 'Auto Demo: BẬT' : 'Auto Demo: TẮT';

  el.btnSfx.className = sfxEnabled
    ? 'studio-btn px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs font-semibold text-amber-200 flex items-center justify-center gap-1.5'
    : 'studio-btn px-3 py-1.5 rounded-xl bg-[#181a21] border border-white/10 text-xs font-semibold text-zinc-300 flex items-center justify-center gap-1.5';
  el.sfxDot.className = sfxEnabled ? 'w-2 h-2 rounded-full bg-amber-400' : 'w-2 h-2 rounded-full bg-zinc-500';
  el.sfxLabel.textContent = sfxEnabled ? 'Âm thanh OBS: BẬT' : 'Âm thanh OBS: TẮT';

  el.btnTransparent.className = transparentEnabled
    ? 'studio-btn px-3 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/40 text-xs font-semibold text-sky-200 flex items-center justify-center gap-1.5'
    : 'studio-btn px-3 py-1.5 rounded-xl bg-[#181a21] border border-white/10 text-xs font-semibold text-zinc-300 flex items-center justify-center gap-1.5';
  el.bgDot.className = transparentEnabled ? 'w-2 h-2 rounded-full bg-sky-400' : 'w-2 h-2 rounded-full bg-zinc-500';
  el.bgLabel.textContent = transparentEnabled ? 'Nền Sân: TRONG SUỐT' : 'Nền Sân: ĐẦY ĐỦ';

  el.btnAiVoice.textContent = aiVoiceEnabled ? 'Đang Bật AI (OBS)' : 'Bật Giọng AI (OBS)';
  el.btnAiVoice.className = aiVoiceEnabled
    ? 'studio-btn px-3.5 py-1.5 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-xs shadow-sm'
    : 'studio-btn px-3.5 py-1.5 rounded-xl bg-amber-500 text-zinc-950 font-bold text-xs shadow-sm';
}

function renderGiftMapDialog(cfg) {
  if (!cfg) return;
  currentGiftConfig = cfg;
  el.chkChatCommands.checked = Boolean(cfg.chatCommandsEnabled);
  el.giftRulesContainer.innerHTML = '';

  for (const [action, rule] of Object.entries(cfg.gifts || {})) {
    const card = document.createElement('div');
    card.className = 'bg-[#0d0f14] border border-white/10 rounded-xl p-3 flex flex-col gap-1.5';
    const sideBadge =
      rule.side === 'chaos'
        ? '<span class="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9.5px] font-bold">PHE PHÁ</span>'
        : '<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9.5px] font-bold">PHE GIỮ</span>';

    card.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold text-white">${escapeHtml(ACTION_LABELS[action] || action)}</span>
          ${sideBadge}
        </div>
        <label class="flex items-center gap-1 text-[10.5px] text-zinc-400">
          Min Xu:
          <input type="number" min="0" data-gift-min="${escapeHtml(action)}" value="${Number(rule.minDiamonds || 0)}" class="w-16 bg-[#14161c] border border-white/15 rounded-lg px-2 py-0.5 text-xs font-mono text-amber-200">
        </label>
      </div>
      <input type="text" data-gift-names="${escapeHtml(action)}" value="${escapeHtml((rule.names || []).join(', '))}" class="w-full bg-[#14161c] border border-white/10 rounded-lg px-2.5 py-1 text-[11px] text-zinc-200 font-mono outline-none focus:border-amber-400/60">
    `;
    el.giftRulesContainer.appendChild(card);
  }
}

async function loadHealthAndGiftConfig() {
  try {
    const [healthRes, giftRes] = await Promise.all([fetch('/api/health'), fetch('/api/gift-map')]);
    if (healthRes.ok) {
      const health = await healthRes.json();
      updateTikTokStatusUI(health.tiktok);
      el.aiStatusText.textContent = health.tts?.configured
        ? `Gemini Server Ready (${health.tts.model}) • API Key được bảo mật`
        : 'Chưa có GEMINI_API_KEY trong .env • Dùng giọng đọc trình duyệt dự phòng';
    }
    if (giftRes.ok) {
      const giftData = await giftRes.json();
      renderGiftMapDialog(giftData.config);
    }
  } catch {
    el.aiStatusText.textContent = 'Không kết nối được API máy chủ.';
  }
}

// Form connect / disconnect TikTok
el.connectForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const username = el.usernameInput.value.trim().replace(/^@+/, '');
  if (!username) {
    showToast('Vui lòng nhập TikTok @username', 'error');
    el.usernameInput.focus();
    return;
  }
  el.btnConnect.disabled = true;
  el.btnConnect.textContent = 'Đang nối...';

  socket?.emit('tiktok:connect', { username }, (resp) => {
    el.btnConnect.disabled = false;
    el.btnConnect.textContent = 'Kết Nối Live';
    if (resp?.ok) {
      showToast(`Đã kết nối tới phòng Live @${username}`, 'success');
      appendLog({ user: 'TikTok Bridge', badge: 'CONNECTED', badgeColor: 'text-emerald-400', message: `Đã kết nối phòng @${username}` });
    } else {
      showToast(resp?.error || 'Không thể kết nối phòng Live', 'error');
      appendLog({ user: 'TikTok Bridge', badge: 'ERROR', badgeColor: 'text-rose-400', message: resp?.error || 'Kết nối thất bại' });
    }
  });
});

el.btnDisconnect.addEventListener('click', () => {
  socket?.emit('tiktok:disconnect', () => {
    showToast('Đã ngắt kết nối phòng Live TikTok');
  });
});

// Copy OBS URLs
document.querySelectorAll('[data-copy-path]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const fullUrl = `${window.location.origin}${btn.getAttribute('data-copy-path')}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      showToast(`Đã copy: ${fullUrl}`, 'success');
    } catch {
      showToast(fullUrl);
    }
  });
});

// Manual trigger buttons
document.querySelectorAll('[data-action]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const action = btn.getAttribute('data-action');
    const user = el.playerNameInput.value.trim() || 'Minh Quân 2077';
    const avatarUrl = el.playerAvatarInput.value.trim();
    socket?.emit('director:action', { action, user, avatarUrl });
  });
});

// Global scene toggles -> broadcast to OBS Overlay
el.btnAutoLive.addEventListener('click', () => {
  autoLiveEnabled = !autoLiveEnabled;
  updateToggleButtons();
  socket?.emit('director:control', { type: 'autoLive', payload: { enabled: autoLiveEnabled } });
});

el.btnSfx.addEventListener('click', () => {
  sfxEnabled = !sfxEnabled;
  updateToggleButtons();
  socket?.emit('director:control', { type: 'sfx', payload: { enabled: sfxEnabled } });
});

el.btnTransparent.addEventListener('click', () => {
  transparentEnabled = !transparentEnabled;
  updateToggleButtons();
  socket?.emit('director:control', { type: 'transparentBg', payload: { enabled: transparentEnabled } });
});

el.btnRestart.addEventListener('click', () => {
  socket?.emit('director:control', { type: 'restart' });
  showToast('Đã phát lệnh Nấu Mẻ Bánh Mới tới OBS Overlay', 'success');
});

// AI Voice controls -> broadcast to OBS Overlay
el.btnAiVoice.addEventListener('click', () => {
  aiVoiceEnabled = !aiVoiceEnabled;
  updateToggleButtons();
  socket?.emit('director:control', {
    type: 'aiVoice',
    payload: { enabled: aiVoiceEnabled, announce: aiVoiceEnabled }
  });
});

el.voiceSelect.addEventListener('change', (e) => {
  socket?.emit('director:control', {
    type: 'voiceChange',
    payload: { voiceName: e.target.value }
  });
});

el.btnTestVoice.addEventListener('click', () => {
  if (!aiVoiceEnabled) {
    aiVoiceEnabled = true;
    updateToggleButtons();
    socket?.emit('director:control', { type: 'aiVoice', payload: { enabled: true, announce: false } });
  }
  socket?.emit('director:control', {
    type: 'speak',
    payload: {
      text: 'Chào mừng anh em ghé bếp bánh chưng đêm ba mươi! Bấm thả tim tiếp lửa hoặc đốt pháo đuổi cô hàng xóm ngay nào!',
      mood: 'excited'
    }
  });
});

function sendCustomSpeech() {
  const text = el.customSpeechInput.value.trim();
  if (!text) return;
  if (!aiVoiceEnabled) {
    aiVoiceEnabled = true;
    updateToggleButtons();
    socket?.emit('director:control', { type: 'aiVoice', payload: { enabled: true, announce: false } });
  }
  socket?.emit('director:control', {
    type: 'speak',
    payload: { text, mood: 'sarcastic' }
  });
  el.customSpeechInput.value = '';
}

el.btnSpeakCustom.addEventListener('click', sendCustomSpeech);
el.customSpeechInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    sendCustomSpeech();
  }
});

el.btnClearLog.addEventListener('click', () => {
  el.activityLog.innerHTML = '<div class="text-[11px] text-zinc-500 italic">Đã xóa nhật ký. Đang chờ sự kiện mới...</div>';
});

// Gift map modal fallback (for browsers without Invoker Commands)
if (!('commandForElement' in HTMLButtonElement.prototype)) {
  el.btnOpenGiftMap.addEventListener('click', () => el.giftMapDialog.showModal());
}
el.btnCloseGiftMap.addEventListener('click', () => el.giftMapDialog.close());
el.btnCancelGiftMap.addEventListener('click', () => el.giftMapDialog.close());

el.giftMapForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const nextCfg = structuredClone(currentGiftConfig || { gifts: {} });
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
    renderGiftMapDialog(data.config);
    el.giftMapDialog.close();
    showToast('Đã lưu cấu hình ánh xạ quà TikTok', 'success');
  } catch {
    showToast('Không thể lưu cấu hình quà', 'error');
  }
});

// Socket listeners
if (socket) {
  socket.on('tiktok:status', updateTikTokStatusUI);
  socket.on('gift:config', renderGiftMapDialog);

  socket.on('game:state_sync', (t) => {
    if (!t) return;
    const m = Math.floor(t.timeLeft / 60);
    const s = Math.floor(t.timeLeft % 60);
    el.syncTimer.textContent = `0${m}:${s < 10 ? '0' : ''}${s} • ${Math.floor(t.cookProgress)}% chín`;
    el.syncHp.textContent = `${Math.ceil(t.potHp)} HP`;
    el.syncMvp.textContent = t.topDonor || 'Chưa có';
    el.totalCoins.textContent = (t.totalCoins || 0).toLocaleString('vi-VN');
  });

  socket.on('game:action', (evt) => {
    if (!evt) return;
    const isChaos = ['auntie', 'boss_kpi', 'mecha_nian'].includes(evt.action);
    appendLog({
      user: evt.user,
      avatarUrl: evt.avatarUrl,
      badge: evt.source === 'tiktok' ? 'TIKTOK' : 'STUDIO',
      badgeColor: isChaos ? 'text-rose-400' : 'text-emerald-400',
      message: `${ACTION_LABELS[evt.action] || evt.action}${evt.giftName ? ` • ${evt.giftName}` : ''}`
    });
  });

  socket.on('game:chat', (evt) => {
    if (!evt) return;
    appendLog({
      user: evt.user,
      avatarUrl: evt.avatarUrl,
      badge: 'CHAT',
      badgeColor: 'text-sky-400',
      message: evt.text
    });
  });
}

updateToggleButtons();
loadHealthAndGiftConfig();
