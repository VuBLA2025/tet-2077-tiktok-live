import { drawCircularAvatar, loadAvatar } from './avatarCache.js?v=17';
import { preloadSprites, getSprite, drawCenteredSprite } from './spriteAtlas.js?v=17';

function drawGoldenCrown(c, cx, cy, width = 14, height = 9) {
  const hw = width * 0.5;
  c.save();
  c.beginPath();
  c.moveTo(cx - hw * 0.85, cy + height * 0.45);
  c.lineTo(cx - hw, cy - height * 0.3);
  c.lineTo(cx - hw * 0.42, cy + height * 0.08);
  c.lineTo(cx, cy - height * 0.55);
  c.lineTo(cx + hw * 0.42, cy + height * 0.08);
  c.lineTo(cx + hw, cy - height * 0.3);
  c.lineTo(cx + hw * 0.85, cy + height * 0.45);
  c.closePath();

  const grad = c.createLinearGradient(cx, cy - height * 0.55, cx, cy + height * 0.45);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.5, '#facc15');
  grad.addColorStop(1, '#d97706');
  c.fillStyle = grad;
  c.fill();
  c.strokeStyle = '#92400e';
  c.lineWidth = Math.max(0.9, width * 0.075);
  c.stroke();

  c.fillStyle = '#ef4444';
  c.beginPath();
  c.arc(cx, cy + height * 0.14, Math.max(1.1, width * 0.09), 0, Math.PI * 2);
  c.fill();
  c.restore();
}

const ROUND_STATS_STORAGE_KEY = 'tet2077_round_stats_v1';

function loadRoundStats() {
  try {
    const raw = localStorage.getItem(ROUND_STATS_STORAGE_KEY);
    if (!raw) return { won: 0, lost: 0 };
    const parsed = JSON.parse(raw);
    return {
      won: Math.max(0, Math.floor(Number(parsed?.won) || 0)),
      lost: Math.max(0, Math.floor(Number(parsed?.lost) || 0))
    };
  } catch {
    return { won: 0, lost: 0 };
  }
}

function saveRoundStats(won, lost) {
  try {
    localStorage.setItem(ROUND_STATS_STORAGE_KEY, JSON.stringify({ won, lost }));
  } catch {
    // Ignore storage quota / sandbox restriction
  }
}

function buildDefenderSlots() {
  const slots = [
    { ox: 0,    oy: -76, scale: 1.0 },
    { ox: -82,  oy: -58, scale: 1.0 },
    { ox: 82,   oy: -58, scale: 1.0 },
    { ox: -108, oy: -16, scale: 1.0 },
    { ox: 108,  oy: -16, scale: 1.0 },
    { ox: -100, oy: 28,  scale: 1.0 },
    { ox: 100,  oy: 28,  scale: 1.0 },
    { ox: -54,  oy: 64,  scale: 1.0 },
    { ox: 54,   oy: 64,  scale: 1.0 },
    { ox: 0,    oy: 72,  scale: 0.96 }
  ];

  const rings = [
    { rx: 134, ry: 98,  scale: 0.92, minAng: -Math.PI * 0.95, maxAng: Math.PI * 0.95, steps: 22 },
    { rx: 158, ry: 122, scale: 0.86, minAng: -Math.PI * 0.96, maxAng: Math.PI * 0.96, steps: 26 },
    { rx: 168, ry: 148, scale: 0.82, minAng: -Math.PI * 0.98, maxAng: -Math.PI * 0.02, steps: 24 }
  ];

  const tryPush = (ox, oy, scale, minDist = 27) => {
    if (slots.length >= 50) return;
    if (ox < -164 || ox > 164 || oy < -176 || oy > 72) return;
    const potNorm = (ox * ox) / (72 * 72) + ((oy + 2) * (oy + 2)) / (58 * 58);
    if (potNorm < 1.0) return;
    for (const s of slots) {
      if (Math.hypot(ox - s.ox, oy - s.oy) < minDist) return;
    }
    slots.push({ ox: Math.round(ox), oy: Math.round(oy), scale });
  };

  for (const r of rings) {
    for (let i = 0; i <= r.steps && slots.length < 50; i++) {
      const t = i / r.steps;
      const sideIdx = i % 2 === 0 ? Math.floor(i / 2) : r.steps - Math.floor(i / 2);
      const ang = r.minAng + (sideIdx / r.steps) * (r.maxAng - r.minAng);
      tryPush(Math.sin(ang) * r.rx, -Math.cos(ang) * r.ry, r.scale, 27);
    }
  }

  for (let row = 0; row < 3 && slots.length < 50; row++) {
    const oy = -140 - row * 17;
    const cols = [-156, -128, -100, -72, -44, -14, 14, 44, 72, 100, 128, 156];
    for (const ox of cols) {
      tryPush(ox, oy, 0.80, 23);
    }
  }

  for (let minDist = 22; minDist >= 16 && slots.length < 50; minDist -= 2) {
    for (let oy = -172; oy <= 68 && slots.length < 50; oy += 18) {
      for (let ox = -160; ox <= 160 && slots.length < 50; ox += 22) {
        tryPush(ox, oy, 0.82, minDist);
      }
    }
  }
  return slots;
}

const DEFENDER_SLOTS = buildDefenderSlots();

export const LOGICAL_W = 384;
export const LOGICAL_H = 682;
const GAME_DURATION = 90;

const MOCK_USERS = [
  'hoang_nam.hn', 'thao_linh_sg', 'duc_anh_99', 'my_duyen_43',
  'tuan_kiet_2k3', 'ngoc_tram_tet', 'khanh_vy_official', 'hai_dang_tech',
  'phuong_anh.vn', 'quoc_bao_dev', 'be_bap_2027', 'minh_thu_bep',
  'anh_tuan_98', 'linh_chi_cuti', 'nam_khanh_live', 'huyen_trang_88',
  'bao_ngoc_baby', 'gia_minh_pro', 'kim_ngan_07', 'thien_an_95',
  'quynh_nhu_sg', 'minh_tri_02', 'thanh_dat_hn', 'ngoc_han_2027',
  'van_hau_fan', 'diem_my_99', 'tien_dat_cook', 'hong_nhung_tet',
  'nhat_minh_86', 'bao_chau_hp', 'thanh_tuyen_dn', 'trung_kien_kr',
  'yen_nhi_kute', 'hoai_nam_04', 'huong_giang_live', 'minh_nhat_ct',
  'lan_phuong_96', 'duy_khanh_01', 'thu_thao_hn', 'tuan_vu_93',
  'ha_vy_2k5', 'quang_huy_79', 'thuy_tien_89', 'thanh_son_05',
  'nha_phuong_68', 'dinh_bac_10', 'thanh_van_22', 'viet_anh_00',
  'mai_phuong_55', 'phuoc_thinh_36'
];

const AUNTIE_MESSAGES = [
  'Lương tháng mấy chục củ rồi cháu?',
  'Bao giờ dẫn người yêu về ra mắt?',
  'Sao năm nay trông tròn trịa thế?',
  'Con cô mới mua xe hơi đấy!',
  'Thưởng Tết năm nay mấy tháng lương?'
];

const LIVE_COMMENTS = [
  'Nhìn nồi bánh chưng bốc khói ấm áp quá trời luôn!',
  'Cô hàng xóm lại hỏi lương kìa, đốt pháo đuổi cổ đi!',
  'Giọng MC AI nghe cuốn thật sự haha',
  'Tiếp củi phụ anh em ơi nồi sắp sôi mạnh rồi!',
  'Trời ơi ai thả sếp giao KPI đêm 30 ác dữ vậy!',
  'Đoàn múa lân chạy ra nhìn đã mắt quá!',
  'Xin vía Cá Chép năm mới thuận buồm xuôi gió nhé'
];

const FORTUNES = [
  { title: 'QUẺ THƯỢNG THƯỢNG — ĐẠI CÁT', text: '"Năm mới sự nghiệp thăng hoa, tài lộc gõ cửa, sếp tự động duyệt nghỉ phép dài ngày."' },
  { title: 'QUẺ KHAI XUÂN PHÁT TÀI', text: '"Tiền vào như nước sông Đà, đầu tư đâu thắng đó, cả năm bình an vô sự."' },
  { title: 'QUẺ NHÂN DUYÊN VIÊN MÃN', text: '"Hết cảnh cô hàng xóm hỏi thăm, năm nay gặp đúng người thương chân thành."' },
  { title: 'QUẺ BÁNH CHƯNG TRÒN ĐẦY', text: '"Gia đạo sum vầy, sức khỏe dồi dào, mọi dự định đều chín muồi rực rỡ."' }
];

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}

function drawHeartShape(c, x, y, size) {
  c.beginPath();
  c.moveTo(x, y);
  c.bezierCurveTo(x - size, y - size * 0.8, x - size * 1.4, y + size * 0.4, x, y + size * 1.2);
  c.bezierCurveTo(x + size * 1.4, y + size * 0.4, x + size, y - size * 0.8, x, y);
  c.fill();
}

function drawCornerPlant(c, x, y, dir) {
  c.save();
  c.fillStyle = '#3f2317';
  c.beginPath();
  c.moveTo(x - 14, y - 16);
  c.lineTo(x + 14, y - 16);
  c.lineTo(x + 10, y + 4);
  c.lineTo(x - 10, y + 4);
  c.closePath();
  c.fill();

  c.fillStyle = '#14331b';
  c.beginPath();
  c.arc(x, y - 28, 18, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#ea580c';
  const fruits = [[-7, -30], [5, -34], [8, -22], [-4, -20], [0, -39]];
  for (const [fx, fy] of fruits) {
    c.beginPath();
    c.arc(x + fx * dir, y + fy, 2.6, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawBlossomBranch(c, startX, startY, dir, petalColor, coreColor) {
  c.save();
  c.strokeStyle = '#36211a';
  c.lineCap = 'round';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(startX, startY);
  c.quadraticCurveTo(startX + 45 * dir, startY + 12, startX + 95 * dir, startY - 8);
  c.stroke();

  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(startX + 35 * dir, startY + 5);
  c.quadraticCurveTo(startX + 58 * dir, startY + 26, startX + 82 * dir, startY + 22);
  c.stroke();

  const blossoms = [
    [26, 2, 5.5], [48, 8, 6.5], [70, 2, 6], [92, -7, 5],
    [56, 20, 5.5], [78, 22, 6], [36, -6, 4.5]
  ];
  for (const [bx, by, br] of blossoms) {
    const px = startX + bx * dir;
    const py = startY + by;
    c.fillStyle = petalColor;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      c.beginPath();
      c.arc(px + Math.cos(a) * br * 0.6, py + Math.sin(a) * br * 0.6, br * 0.55, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = coreColor;
    c.beginPath();
    c.arc(px, py, br * 0.3, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawMiniBanhChung(c, x, y, size, rot) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  const g = c.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  g.addColorStop(0, '#22c55e');
  g.addColorStop(0.5, '#15803d');
  g.addColorStop(1, '#14532d');
  c.fillStyle = g;
  c.strokeStyle = '#052e16';
  c.lineWidth = 1;
  roundRect(c, -size / 2, -size / 2, size, size * 0.78, 3);
  c.fill();
  c.stroke();

  c.strokeStyle = '#fef08a';
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(-size / 2, -size * 0.11);
  c.lineTo(size / 2, -size * 0.11);
  c.moveTo(0, -size / 2);
  c.lineTo(0, size * 0.28);
  c.stroke();
  c.restore();
}

export class TetBanhChungGame {
  constructor({
    canvas,
    stageContainer,
    soundFx,
    aiVoice,
    autoLive = false,
    transparentBg = false,
    onHudUpdate = null,
    onGiftToast = null,
    onLiveChat = null,
    onRoundEnd = null
  }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stageContainer = stageContainer;
    this.soundFx = soundFx;
    this.aiVoice = aiVoice;

    this.onHudUpdate = onHudUpdate;
    this.onGiftToast = onGiftToast;
    this.onLiveChat = onLiveChat;
    this.onRoundEnd = onRoundEnd;

    this.bgCache = document.createElement('canvas');
    this.bgCtx = this.bgCache.getContext('2d');

    this.pixelW = LOGICAL_W;
    this.pixelH = LOGICAL_H;
    this.lastTime = 0;
    this.rafId = 0;
    this.resizeObserver = null;

    const initialRoundStats = loadRoundStats();

    this.state = {
      running: true,
      autoLive: Boolean(autoLive),
      transparentBg: Boolean(transparentBg),
      roundDuration: GAME_DURATION,
      maxDefenders: 50,
      petalLevel: 'low',
      botSpeed: 'medium',
      showSpotlight: true,
      roundsWon: initialRoundStats.won,
      roundsLost: initialRoundStats.lost,
      timeLeft: GAME_DURATION,
      cookProgress: 0,
      cookDropFlash: 0,
      potMaxHp: 10000,
      potHp: 10000,
      potShieldTimer: 0,
      fireBoostTimer: 0,
      freezeTimer: 0,
      screenShake: 0,
      skyFlash: 0,
      midnightOverlay: 0,
      vipName: '',
      vipAvatarUrl: '',
      vipTimer: 0,
      camZoom: 1,
      camX: LOGICAL_W * 0.5,
      camY: LOGICAL_H * 0.5,
      vipSpotlight: null,
      vipQueue: [],

      likes: 18420,
      viewers: 2640,
      totalCoins: 0,
      kills: 0,
      donors: {},
      roundSideDonors: { guard: {}, attack: {} },

      defenders: [],
      enemies: [],
      projectiles: [],
      chatBubbles: [],
      particles: [],
      steamClouds: [],
      embers: [],
      paperScraps: [],
      petals: [],
      lions: [],
      carps: [],
      envelopes: [],
      fireworkRockets: [],
      floatingHearts: [],
      floatingLabels: [],

      enemySpawnTimer: 1.0,
      autoEventTimer: 2.0,
      bossSpawnedAt30: false
    };
  }

  start() {
    preloadSprites('5');
    this.resizeCanvas();
    this.initAtmosphere();
    this.initDefenders();
    this.bindResize();
    this.emitHud();
    this.lastTime = performance.now();

    const loop = (ts) => {
      const dt = Math.min(Math.max((ts - this.lastTime) / 1000, 0), 0.05);
      this.lastTime = ts;
      this.update(dt);
      this.draw();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    window.removeEventListener('resize', this._onResize);
  }

  bindResize() {
    this._onResize = () => this.resizeCanvas();
    window.addEventListener('resize', this._onResize);
    if (typeof ResizeObserver !== 'undefined' && this.stageContainer) {
      this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
      this.resizeObserver.observe(this.stageContainer);
    }
  }

  getPotPos() {
    return {
      x: LOGICAL_W * 0.5,
      y: LOGICAL_H * 0.665,
      r: Math.max(24, Math.min(LOGICAL_W * 0.145, 56))
    };
  }

  resizeCanvas() {
    const rect = this.stageContainer?.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Number.isFinite(rect?.width) && rect.width >= 10 ? rect.width : LOGICAL_W;
    const cssH = Number.isFinite(rect?.height) && rect.height >= 10 ? rect.height : LOGICAL_H;

    this.pixelW = Math.max(1, Math.round(cssW * dpr));
    this.pixelH = Math.max(1, Math.round(cssH * dpr));
    this.canvas.width = this.pixelW;
    this.canvas.height = this.pixelH;

    // Scale logical 384x682 scene cleanly into native pixel canvas (e.g. 1080x1920 OBS)
    this.ctx.setTransform(this.pixelW / LOGICAL_W, 0, 0, this.pixelH / LOGICAL_H, 0, 0);
    this.buildRealisticBackground();
  }

  buildRealisticBackground() {
    const scaleX = this.pixelW / LOGICAL_W;
    const scaleY = this.pixelH / LOGICAL_H;
    this.bgCache.width = this.pixelW;
    this.bgCache.height = this.pixelH;
    this.bgCtx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

    const safeW = LOGICAL_W;
    const safeH = LOGICAL_H;
    const horizonY = safeH * 0.30;

    // 1. Sky
    const skyGrad = this.bgCtx.createLinearGradient(0, 0, 0, horizonY + 30);
    skyGrad.addColorStop(0, '#070912');
    skyGrad.addColorStop(0.55, '#111424');
    skyGrad.addColorStop(1, '#261a24');
    this.bgCtx.fillStyle = skyGrad;
    this.bgCtx.fillRect(0, 0, safeW, horizonY + 30);

    // Distant skyline
    this.bgCtx.fillStyle = 'rgba(20, 24, 38, 0.7)';
    const towers = [
      [0.06, 0.14, 24], [0.16, 0.10, 18], [0.28, 0.16, 28],
      [0.68, 0.12, 22], [0.79, 0.08, 26], [0.90, 0.15, 22]
    ];
    for (const [tx, ty, tw] of towers) {
      const bx = safeW * tx;
      const by = safeH * ty;
      this.bgCtx.fillRect(bx, by, tw, horizonY - by);
      this.bgCtx.fillStyle = 'rgba(255, 210, 140, 0.18)';
      for (let wy = by + 6; wy < horizonY - 12; wy += 8) {
        for (let wx = bx + 4; wx < bx + tw - 5; wx += 6) {
          if ((wx * wy) % 3 !== 0) this.bgCtx.fillRect(wx, wy, 2.5, 3);
        }
      }
      this.bgCtx.fillStyle = 'rgba(20, 24, 38, 0.7)';
    }

    // Bokeh lights
    const bokehColors = ['rgba(255,180,90,0.12)', 'rgba(255,95,85,0.10)', 'rgba(130,200,255,0.08)'];
    for (let i = 0; i < 16; i++) {
      const bx = (i * 73) % safeW;
      const by = horizonY - 8 - ((i * 37) % 58);
      const br = 6 + (i % 4) * 5;
      const g = this.bgCtx.createRadialGradient(bx, by, 0, bx, by, br);
      g.addColorStop(0, bokehColors[i % bokehColors.length]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      this.bgCtx.fillStyle = g;
      this.bgCtx.beginPath();
      this.bgCtx.arc(bx, by, br, 0, Math.PI * 2);
      this.bgCtx.fill();
    }

    // 2. Wall & traditional tile roof
    const wallTop = horizonY - 12;
    const wallBottom = horizonY + 34;
    const wallGrad = this.bgCtx.createLinearGradient(0, wallTop, 0, wallBottom);
    wallGrad.addColorStop(0, '#2a1d19');
    wallGrad.addColorStop(1, '#1a1210');
    this.bgCtx.fillStyle = wallGrad;
    this.bgCtx.fillRect(0, wallTop, safeW, wallBottom - wallTop);

    const doorW = safeW * 0.28;
    const doorX = (safeW - doorW) / 2;
    const doorGlow = this.bgCtx.createLinearGradient(doorX, wallTop, doorX, wallBottom);
    doorGlow.addColorStop(0, '#7c2d12');
    doorGlow.addColorStop(1, '#3b150b');
    this.bgCtx.fillStyle = doorGlow;
    this.bgCtx.fillRect(doorX, wallTop + 4, doorW, wallBottom - wallTop - 4);

    this.bgCtx.strokeStyle = 'rgba(20, 10, 6, 0.7)';
    this.bgCtx.lineWidth = 1.5;
    for (let dx = doorX + 8; dx < doorX + doorW; dx += 10) {
      this.bgCtx.beginPath();
      this.bgCtx.moveTo(dx, wallTop + 4);
      this.bgCtx.lineTo(dx, wallBottom);
      this.bgCtx.stroke();
    }

    this.bgCtx.fillStyle = '#991b1b';
    this.bgCtx.fillRect(doorX - 10, wallTop + 6, 7, 30);
    this.bgCtx.fillRect(doorX + doorW + 3, wallTop + 6, 7, 30);
    this.bgCtx.fillStyle = 'rgba(253, 224, 71, 0.7)';
    this.bgCtx.fillRect(doorX - 8, wallTop + 10, 3, 22);
    this.bgCtx.fillRect(doorX + doorW + 5, wallTop + 10, 3, 22);

    this.bgCtx.fillStyle = '#181113';
    this.bgCtx.fillRect(0, wallTop - 7, safeW, 11);
    this.bgCtx.strokeStyle = 'rgba(255, 200, 150, 0.14)';
    this.bgCtx.lineWidth = 1;
    for (let rx = 0; rx < safeW; rx += 14) {
      this.bgCtx.beginPath();
      this.bgCtx.arc(rx + 7, wallTop + 4, 7, Math.PI, 0);
      this.bgCtx.stroke();
    }

    // 3. Courtyard terracotta tiles
    const floorGrad = this.bgCtx.createLinearGradient(0, wallBottom, 0, safeH);
    floorGrad.addColorStop(0, '#181110');
    floorGrad.addColorStop(0.45, '#241715');
    floorGrad.addColorStop(0.82, '#2d1a16');
    floorGrad.addColorStop(1, '#140c0b');
    this.bgCtx.fillStyle = floorGrad;
    this.bgCtx.fillRect(0, wallBottom, safeW, Math.max(1, safeH - wallBottom));

    this.bgCtx.strokeStyle = 'rgba(8, 5, 4, 0.52)';
    this.bgCtx.lineWidth = 1;
    const floorSpan = Math.max(1, safeH - wallBottom);
    let y = wallBottom;
    let row = 0;
    while (y < safeH) {
      const progress = (y - wallBottom) / floorSpan;
      const rowH = 11 + progress * 26;
      this.bgCtx.beginPath();
      this.bgCtx.moveTo(0, y);
      this.bgCtx.lineTo(safeW, y);
      this.bgCtx.stroke();

      const cols = 7;
      const brickW = safeW / cols;
      const offset = (row % 2) * (brickW * 0.5);
      for (let c = -1; c <= cols + 1; c++) {
        const topX = c * brickW + offset;
        const skew = (topX - safeW / 2) * (0.04 + progress * 0.08);
        if ((c + row * 3) % 4 === 0) {
          this.bgCtx.fillStyle = 'rgba(255, 160, 110, 0.025)';
          this.bgCtx.fillRect(topX + skew, y, brickW, rowH);
        }
        this.bgCtx.beginPath();
        this.bgCtx.moveTo(topX + skew, y);
        this.bgCtx.lineTo(topX + skew * 1.15, y + rowH);
        this.bgCtx.stroke();
      }
      y += rowH;
      row++;
    }

    drawCornerPlant(this.bgCtx, 26, wallBottom + 6, 1);
    drawCornerPlant(this.bgCtx, safeW - 26, wallBottom + 6, -1);
    drawBlossomBranch(this.bgCtx, 0, safeH * 0.14, 1, '#f472b6', '#fbcfe8');
    drawBlossomBranch(this.bgCtx, safeW, safeH * 0.16, -1, '#facc15', '#fef08a');
  }

  initAtmosphere() {
    const counts = { off: 0, low: 8, medium: 16, high: 28 };
    const targetCount = counts[this.state.petalLevel] ?? 8;
    this.state.petals = [];
    for (let i = 0; i < targetCount; i++) {
      this.state.petals.push({
        x: Math.random() * LOGICAL_W,
        y: Math.random() * LOGICAL_H,
        size: 2.5 + Math.random() * 2.5,
        speedY: 14 + Math.random() * 20,
        sway: Math.random() * Math.PI * 2,
        color: Math.random() > 0.45 ? 'rgba(244, 114, 182, 0.75)' : 'rgba(250, 204, 21, 0.75)'
      });
    }
    this.state.steamClouds = [];
    this.state.embers = [];
  }

  setPetalLevel(level) {
    const counts = { off: 0, low: 8, medium: 16, high: 28 };
    if (!Object.hasOwn(counts, level)) return;
    this.state.petalLevel = level;
    const targetCount = counts[level];
    while (this.state.petals.length > targetCount) this.state.petals.pop();
    while (this.state.petals.length < targetCount) {
      this.state.petals.push({
        x: Math.random() * LOGICAL_W,
        y: Math.random() * LOGICAL_H,
        size: 2.5 + Math.random() * 2.5,
        speedY: 14 + Math.random() * 20,
        sway: Math.random() * Math.PI * 2,
        color: Math.random() > 0.45 ? 'rgba(244, 114, 182, 0.75)' : 'rgba(250, 204, 21, 0.75)'
      });
    }
  }

  applySettings(settings = {}) {
    if (!settings || typeof settings !== 'object') return;
    if (typeof settings.transparentBg === 'boolean') this.setTransparentBg(settings.transparentBg);
    if (typeof settings.autoLive === 'boolean') this.setAutoLive(settings.autoLive);
    if (typeof settings.showSpotlight === 'boolean') this.state.showSpotlight = settings.showSpotlight;
    if (settings.petalLevel) this.setPetalLevel(settings.petalLevel);
    if (settings.botSpeed) this.state.botSpeed = settings.botSpeed;
    if (Number.isFinite(Number(settings.roundDuration))) {
      const dur = Math.max(30, Math.min(300, Math.round(Number(settings.roundDuration))));
      this.state.roundDuration = dur;
    }
    if (Number.isFinite(Number(settings.potMaxHp))) {
      const nextMax = Math.max(500, Math.min(100000, Math.round(Number(settings.potMaxHp))));
      if (nextMax !== this.state.potMaxHp) {
        const ratio = this.state.potMaxHp > 0 ? this.state.potHp / this.state.potMaxHp : 1;
        this.state.potMaxHp = nextMax;
        this.state.potHp = this.state.running
          ? Math.min(nextMax, Math.max(1, Math.round(ratio * nextMax)))
          : nextMax;
        this.emitHud();
      }
    }
    if (Number.isFinite(Number(settings.maxDefenders))) {
      const cap = Math.max(4, Math.min(50, Math.round(Number(settings.maxDefenders))));
      this.state.maxDefenders = cap;
      if (this.state.defenders.length > cap) {
        this.state.defenders.length = cap;
      }
    }
  }

  initDefenders() {
    this.state.defenders = [];
    if (!this.state.autoLive) return;
    const maxCap = this.state.maxDefenders || 50;
    const initialCount = Math.min(maxCap, 12);
    for (let i = 0; i < initialCount; i++) {
      const name = MOCK_USERS[i % MOCK_USERS.length];
      this.addDefender(name, i, '', false);
    }
  }

  addDefender(name, idxOverride = null, avatarUrl = '', isReal = false) {
    if (avatarUrl) loadAvatar(avatarUrl);
    const now = performance.now();
    const realFlag = Boolean(isReal || avatarUrl);
    const existing = this.state.defenders.find((d) => d.name === name);
    if (existing) {
      if (avatarUrl) existing.avatarUrl = avatarUrl;
      if (realFlag) existing.isReal = true;
      existing.boostTimer = 6;
      existing.lastActiveAt = now;
      return existing;
    }

    const maxCap = this.state.maxDefenders || 50;
    if (this.state.defenders.length >= maxCap) {
      const pool = this.state.defenders.filter((d) => !d.isReal);
      const candidates = pool.length > 0 ? pool : this.state.defenders;
      let pick = candidates[0];
      for (const c of candidates) {
        if ((c.lastActiveAt || 0) < (pick.lastActiveAt || 0)) pick = c;
      }
      pick.name = name;
      pick.avatarUrl = avatarUrl || '';
      pick.isReal = realFlag;
      pick.boostTimer = 6;
      pick.lastActiveAt = now;
      return pick;
    }

    const idx = idxOverride !== null ? idxOverride : this.state.defenders.length;
    const angle = Math.PI + 0.3 + (idx / Math.max(1, maxCap - 1)) * (Math.PI - 0.6);
    const outfits = ['#b91c1c', '#d97706', '#047857', '#be123c', '#0369a1', '#9333ea'];
    const created = {
      name,
      avatarUrl: avatarUrl || '',
      isReal: realFlag,
      slotIndex: idx % DEFENDER_SLOTS.length,
      angle,
      phase: Math.random() * Math.PI * 2,
      outfit: outfits[idx % outfits.length],
      cooldown: Math.random() * 0.5,
      boostTimer: 4,
      vipCrownTimer: 0,
      recoil: 0,
      lastActiveAt: now
    };
    this.state.defenders.push(created);
    return created;
  }

  buildVipThankYouLine({ user, giftName, coins, side }) {
    const cleanGift = giftName || 'siêu quà Tết';
    if (side === 'chaos') {
      if (coins >= 99) {
        return `Trời đất ơi đại gia VIP ${user} vừa ném hẳn ${cleanGift} ${coins} Xu chấn động cả xóm! Quá chất luôn anh em ơi, phòng Thủ mau đỡ gấp!`;
      }
      if (coins >= 30) {
        return `Cảm ơn siêu VIP ${user} đã khuấy đảo không khí đêm giao thừa bằng ${cleanGift} ${coins} Xu! Dân làng ơi giữ chặt tay chèo kẻo bay nồi!`;
      }
      return `Wow cảm ơn VIP ${user} vừa gửi ${cleanGift} ${coins} Xu tạo kịch tính cực gắt cho phòng live! Bà con thả tim tiếp củi chống đỡ ngay nào!`;
    }
    if (coins >= 99) {
      return `Vinh danh đại gia hoàng kim ${user}! Xin cảm ơn tấm lòng cực khủng với ${cleanGift} ${coins} Xu! Chúc ${user} năm mới đại phát tài, tiền vào như nước!`;
    }
    if (coins >= 30) {
      return `Quá đẳng cấp luôn! Cảm ơn siêu VIP ${user} vừa tặng ${cleanGift} ${coins} Xu cứu nguy cho bếp bánh chưng! Cả phòng thả tim tri ân ${user} đi ạ!`;
    }
    return `Xin nhiệt liệt cảm ơn VIP ${user} vừa gửi tặng ${cleanGift} ${coins} Xu! Chúc ${user} đêm ba mươi thật nhiều may mắn và lộc xuân rực rỡ!`;
  }

  triggerVipSpotlight({ user, avatarUrl = '', giftName = '', coins = 5, side = 'guard', defender = null, isMidnight = false }) {
    const coinNum = Number(coins) || 0;
    if (coinNum < 5 || !this.state.showSpotlight) return;

    const targetDef = defender || this.addDefender(user, null, avatarUrl, true);
    if (targetDef) {
      targetDef.vipCrownTimer = Math.max(targetDef.vipCrownTimer || 0, coinNum >= 99 ? 24 : 15);
      targetDef.boostTimer = Math.max(targetDef.boostTimer || 0, 10);
      targetDef.recoil = 0.65;
      targetDef.lastActiveAt = performance.now();
    }

    let tier = 'VIP TRI ÂN';
    let duration = 3.2;
    let targetZoom = 1.78;
    let accent = side === 'chaos' ? '#fb7185' : '#34d399';
    if (coinNum >= 99) {
      tier = 'ĐẠI GIA HOÀNG KIM';
      duration = 4.3;
      targetZoom = 2.12;
      accent = '#fde047';
    } else if (coinNum >= 30) {
      tier = 'SIÊU VIP TỎA SÁNG';
      duration = 3.6;
      targetZoom = 1.94;
      accent = side === 'chaos' ? '#fb7185' : '#38bdf8';
    }

    const entry = {
      name: user,
      avatarUrl: avatarUrl || targetDef?.avatarUrl || '',
      giftName: giftName || (coinNum >= 99 ? 'Siêu Quà VIP' : 'Quà VIP Tết'),
      coins: coinNum,
      side,
      tier,
      duration,
      timer: duration,
      targetZoom,
      accent,
      defenderRef: targetDef,
      isMidnight
    };

    const s = this.state;
    if (!s.vipSpotlight) {
      this.activateVipSpotlight(entry);
    } else if (entry.coins > s.vipSpotlight.coins) {
      s.vipQueue.unshift(s.vipSpotlight);
      if (s.vipQueue.length > 3) s.vipQueue.length = 3;
      this.activateVipSpotlight(entry);
    } else if (s.vipQueue.length < 3) {
      s.vipQueue.push(entry);
    }
  }

  activateVipSpotlight(entry) {
    this.state.vipSpotlight = entry;
    this.soundFx?.playChime();
    const pot = this.getPotPos();
    const pos = entry.defenderRef ? this.getDefenderPos(pot, entry.defenderRef, 0) : { x: pot.x, y: pot.y - 30 };
    this.spawnFireBurst(pos.x, pos.y - 8, entry.coins >= 30 ? 20 : 12);
    if (entry.coins >= 30) {
      this.launchRealisticFirework(LOGICAL_W * (0.25 + Math.random() * 0.5), LOGICAL_H * 0.22);
    }
  }

  getDefenderPos(pot, defender, idx = 0) {
    const slot = DEFENDER_SLOTS[(defender.slotIndex ?? idx) % DEFENDER_SLOTS.length];
    return {
      x: Math.max(24, Math.min(LOGICAL_W - 24, pot.x + slot.ox)),
      y: pot.y + slot.oy + Math.sin(defender.phase) * 1.3,
      scale: slot.scale || 1
    };
  }

  resetRoundStats() {
    this.state.roundsWon = 0;
    this.state.roundsLost = 0;
    saveRoundStats(0, 0);
    this.emitHud();
  }

  setAutoLive(enabled) {
    const next = Boolean(enabled);
    this.state.autoLive = next;
    if (!next) {
      this.state.defenders = this.state.defenders.filter((d) => d.isReal);
      this.emitHud();
    } else if (this.state.defenders.length === 0) {
      const maxCap = this.state.maxDefenders || 50;
      const initialCount = Math.min(maxCap, 12);
      for (let i = 0; i < initialCount; i++) {
        const name = MOCK_USERS[i % MOCK_USERS.length];
        this.addDefender(name, i, '', false);
      }
      this.emitHud();
    }
  }

  setTransparentBg(enabled) {
    this.state.transparentBg = Boolean(enabled);
  }

  setStreamMetrics({ viewerCount, totalLikes } = {}) {
    if (Number.isFinite(viewerCount) && viewerCount >= 0) {
      this.state.viewers = viewerCount;
    }
    if (Number.isFinite(totalLikes) && totalLikes >= 0) {
      this.state.likes = Math.max(this.state.likes, totalLikes);
    }
    this.emitHud();
  }

  resetGame() {
    const s = this.state;
    s.running = true;
    s.timeLeft = s.roundDuration || GAME_DURATION;
    s.cookProgress = 0;
    s.cookDropFlash = 0;
    s.potHp = s.potMaxHp;
    s.potShieldTimer = 0;
    s.fireBoostTimer = 0;
    s.freezeTimer = 0;
    s.screenShake = 0;
    s.skyFlash = 0;
    s.midnightOverlay = 0;
    s.vipName = '';
    s.vipAvatarUrl = '';
    s.vipTimer = 0;
    s.camZoom = 1;
    s.camX = LOGICAL_W * 0.5;
    s.camY = LOGICAL_H * 0.5;
    s.vipSpotlight = null;
    s.vipQueue = [];
    s.kills = 0;
    s.bossSpawnedAt30 = false;
    s.roundSideDonors = { guard: {}, attack: {} };

    s.enemies = [];
    s.projectiles = [];
    s.chatBubbles = [];
    s.particles = [];
    s.paperScraps = [];
    s.lions = [];
    s.carps = [];
    s.envelopes = [];
    s.fireworkRockets = [];
    s.floatingLabels = [];

    this.initDefenders();
    this.aiVoice?.enqueue(
      'Mẻ bánh chưng mới vừa bắc lên bếp củi rồi bà con ơi! Mọi người thả tim giữ lửa cùng nhau đón Giao Thừa nào!',
      'excited',
      true
    );
    this.emitHud();
  }

  recordDonor(name, coins, avatarUrl = '', side = 'guard') {
    if (coins <= 0) return;
    this.state.totalCoins += coins;
    const prev = this.state.donors[name] || { coins: 0, avatarUrl: '' };
    this.state.donors[name] = {
      coins: prev.coins + coins,
      avatarUrl: avatarUrl || prev.avatarUrl
    };
    if (side === 'guard' || side === 'attack') {
      const bucket = this.state.roundSideDonors[side];
      const prevSide = bucket[name] || { coins: 0, likes: 0, avatarUrl: '' };
      bucket[name] = {
        coins: prevSide.coins + coins,
        likes: prevSide.likes,
        avatarUrl: avatarUrl || prevSide.avatarUrl
      };
    }
  }

  recordLikeContribution(name, likeCount = 1, avatarUrl = '') {
    const add = Math.max(1, Number(likeCount) || 1);
    const bucket = this.state.roundSideDonors.guard;
    const prevSide = bucket[name] || { coins: 0, likes: 0, avatarUrl: '' };
    bucket[name] = {
      coins: prevSide.coins,
      likes: prevSide.likes + add,
      avatarUrl: avatarUrl || prevSide.avatarUrl
    };
  }

  getTopSideDonors(side, limit = 3) {
    const bucket = this.state.roundSideDonors?.[side] || {};
    return Object.entries(bucket)
      .map(([name, v]) => ({
        name,
        coins: Number(v?.coins || 0),
        likes: Number(v?.likes || 0),
        avatarUrl: v?.avatarUrl || ''
      }))
      .filter((d) => d.coins > 0 || d.likes > 0)
      .sort((a, b) => b.coins - a.coins || b.likes - a.likes || a.name.localeCompare(b.name))
      .slice(0, limit);
  }

  getTopDonorText() {
    const top = this.getTopDonors(1)[0];
    return top ? `${top.name} (${top.coins} Xu)` : 'Chưa có';
  }

  getTopDonors(limit = 5) {
    return Object.entries(this.state.donors)
      .map(([name, v]) => ({
        name,
        coins: Number(v?.coins || 0),
        avatarUrl: v?.avatarUrl || ''
      }))
      .filter((d) => d.coins > 0)
      .sort((a, b) => b.coins - a.coins || a.name.localeCompare(b.name))
      .slice(0, limit);
  }

  getTelemetry() {
    const s = this.state;
    const topDonors = this.getTopDonors(5);
    return {
      running: s.running,
      autoLive: s.autoLive,
      transparentBg: s.transparentBg,
      timeLeft: s.timeLeft,
      cookProgress: s.cookProgress,
      cookDropFlash: s.cookDropFlash,
      potHp: s.potHp,
      potMaxHp: s.potMaxHp,
      potShieldTimer: s.potShieldTimer,
      freezeTimer: s.freezeTimer,
      likes: s.likes,
      viewers: s.viewers,
      totalCoins: s.totalCoins,
      kills: s.kills,
      roundsWon: s.roundsWon,
      roundsLost: s.roundsLost,
      defendersCount: s.defenders.length,
      topDonor: topDonors[0] ? `${topDonors[0].name} (${topDonors[0].coins} Xu)` : 'Chưa có',
      topDonors
    };
  }

  emitHud() {
    this.onHudUpdate?.(this.getTelemetry());
  }

  triggerAction(action, { user = 'Minh Quân 2077', avatarUrl = '', coins = null, giftName = '', likeCount = 0, source = 'manual' } = {}) {
    const s = this.state;
    if (!s.running) return;
    if (avatarUrl) loadAvatar(avatarUrl);

    const pot = this.getPotPos();
    const isSilentAuto = source === 'auto';

    const isRealViewer = source === 'tiktok' || source === 'tiktok-chat' || source === 'director';

    switch (action) {
      case 'like': {
        const addLikes = likeCount > 0 ? likeCount : Math.floor(6 + Math.random() * 14);
        s.likes += addLikes;
        this.recordLikeContribution(user, addLikes, avatarUrl);
        s.fireBoostTimer = Math.min(s.fireBoostTimer + 2.5, 8);
        s.cookProgress = Math.min(100, s.cookProgress + 0.8);
        this.addDefender(user, null, avatarUrl, isRealViewer);
        this.spawnTikTokHeart();
        this.spawnEmbers(pot.x, pot.y + 34, 8);
        this.spawnFloatingLabel(pot.x + (Math.random() - 0.5) * 45, pot.y - 42, '+Tiếp Củi Hồng', '#fde68a', 11);
        this.fireDefensiveSparks(3);
        this.soundFx?.playSpark();
        break;
      }

      case 'firecracker': {
        const coinVal = Number.isFinite(Number(coins)) && Number(coins) > 0 ? Number(coins) : 1;
        this.recordDonor(user, coinVal, avatarUrl, 'guard');
        const shooter = this.addDefender(user, null, avatarUrl, isRealViewer);
        const shooterPos = shooter ? this.getDefenderPos(pot, shooter, 0) : { x: pot.x, y: pot.y - 16 };
        if (shooter) shooter.recoil = 0.45;
        s.screenShake = Math.max(s.screenShake, 3.5);
        for (let i = 0; i < 9; i++) {
          setTimeout(() => {
            if (!s.running) return;
            const origin = shooter ? this.getDefenderPos(pot, shooter, 0) : shooterPos;
            const sx = origin.x + (Math.random() - 0.5) * 14;
            const sy = origin.y - 8;
            const target = s.enemies[Math.floor(Math.random() * s.enemies.length)];
            const tx = target ? target.x : LOGICAL_W * 0.2 + Math.random() * LOGICAL_W * 0.6;
            const ty = target ? target.y : LOGICAL_H * 0.34 + Math.random() * LOGICAL_H * 0.22;
            const ang = Math.atan2(ty - sy, tx - sx);
            s.projectiles.push({
              x: sx,
              y: sy,
              vx: Math.cos(ang) * 430,
              vy: Math.sin(ang) * 430,
              type: 'firecracker',
              dmg: 38,
              radius: 5
            });
            this.soundFx?.playFirecracker();
          }, i * 55);
        }
        const label = giftName || 'Tràng Pháo Đỏ';
        this.onGiftToast?.({ user, avatarUrl, giftName: label, subText: 'Nổ liên hoàn', accent: 'rose' });
        if (coinVal >= 5) {
          this.triggerVipSpotlight({ user, avatarUrl, giftName: label, coins: coinVal, side: 'guard', defender: shooter });
          this.aiVoice?.enqueue(this.buildVipThankYouLine({ user, giftName: label, coins: coinVal, side: 'guard' }), 'celebrate', true);
        } else if (!isSilentAuto) {
          this.aiVoice?.enqueue(`Cảm ơn ${user} vừa đốt tràng pháo đỏ cực giòn giã! Đẩy lùi hết đám deadline đi nào!`, 'excited', false);
        }
        break;
      }

      case 'lion': {
        const coinVal = Number.isFinite(Number(coins)) && Number(coins) > 0 ? Number(coins) : 10;
        this.recordDonor(user, coinVal, avatarUrl, 'guard');
        const lionDef = this.addDefender(user, null, avatarUrl, isRealViewer);
        s.screenShake = Math.max(s.screenShake, 8);
        this.soundFx?.playLionDrum();
        s.lions.push({
          x: Math.random() > 0.5 ? -35 : LOGICAL_W + 35,
          y: LOGICAL_H * 0.58,
          life: 5.0,
          angle: 0,
          owner: user,
          avatarUrl,
          trail: []
        });
        const label = giftName || 'Múa Lân Sư Rồng';
        this.onGiftToast?.({ user, avatarUrl, giftName: label, subText: 'Quét sạch sân', accent: 'amber' });
        this.triggerVipSpotlight({ user, avatarUrl, giftName: label, coins: coinVal, side: 'guard', defender: lionDef });
        this.aiVoice?.enqueue(
          `${this.buildVipThankYouLine({ user, giftName: label, coins: coinVal, side: 'guard' })} Đoàn Múa Lân Sư Rồng đã xung trận quét sạch đám phá bếp!`,
          'celebrate',
          true
        );
        break;
      }

      case 'carp': {
        const coinVal = Number.isFinite(Number(coins)) && Number(coins) > 0 ? Number(coins) : 99;
        this.recordDonor(user, coinVal, avatarUrl, 'guard');
        const carpDef = this.addDefender(user, null, avatarUrl, isRealViewer);
        s.screenShake = Math.max(s.screenShake, 10);
        this.soundFx?.playChime();
        s.carps.push({
          x: -60,
          y: LOGICAL_H * 0.44,
          vx: 235,
          vy: -42,
          owner: user,
          avatarUrl,
          dropTimer: 0.14,
          wave: 0
        });
        s.potShieldTimer = Math.max(s.potShieldTimer, 9);
        const label = giftName || 'Cá Chép Phản Lực';
        this.onGiftToast?.({ user, avatarUrl, giftName: label, subText: 'Hồi máu & Khiên', accent: 'sky' });
        this.triggerVipSpotlight({ user, avatarUrl, giftName: label, coins: coinVal, side: 'guard', defender: carpDef });
        this.aiVoice?.enqueue(
          `${this.buildVipThankYouLine({ user, giftName: label, coins: coinVal, side: 'guard' })} Cá Chép Vượt Vũ Môn đang thả mưa lì xì hồi máu cho nồi bánh chưng!`,
          'celebrate',
          true
        );
        break;
      }

      case 'fireworks': {
        const coinVal = Number.isFinite(Number(coins)) && Number(coins) > 0 ? Number(coins) : 500;
        this.recordDonor(user, coinVal, avatarUrl, 'guard');
        const fwDef = this.addDefender(user, null, avatarUrl, isRealViewer);
        s.screenShake = 14;
        s.midnightOverlay = 0.72;
        s.vipName = user;
        s.vipAvatarUrl = avatarUrl;
        s.vipTimer = 4.2;
        s.potHp = Math.min(s.potMaxHp, s.potHp + Math.round(s.potMaxHp * 0.35));
        s.cookProgress = Math.min(100, s.cookProgress + 12);
        s.freezeTimer = 0;

        for (let i = 0; i < 9; i++) {
          setTimeout(() => {
            this.launchRealisticFirework(LOGICAL_W * (0.16 + Math.random() * 0.68), LOGICAL_H * (0.15 + Math.random() * 0.32));
          }, i * 260);
        }

        s.enemies.forEach((e) => {
          this.spawnFireBurst(e.x, e.y, 16);
          s.kills++;
        });
        s.enemies = [];
        s.chatBubbles = [];

        const label = giftName || 'Pháo Hoa Giao Thừa';
        this.onGiftToast?.({ user, avatarUrl, giftName: label, subText: `VIP ${coinVal} Xu`, accent: 'amber' });
        this.triggerVipSpotlight({ user, avatarUrl, giftName: label, coins: coinVal, side: 'guard', defender: fwDef, isMidnight: true });
        this.aiVoice?.enqueue(
          `Chúc mừng năm mới! ${this.buildVipThankYouLine({ user, giftName: label, coins: coinVal, side: 'guard' })} Đại Pháo Hoa Giao Thừa đã quét sạch toàn bộ quái phá Tết!`,
          'celebrate',
          true
        );
        break;
      }

      case 'auntie': {
        const coinVal = Number.isFinite(Number(coins)) && Number(coins) > 0 ? Number(coins) : 15;
        this.recordDonor(user, coinVal, avatarUrl, 'attack');
        const auntieDef = this.addDefender(user, null, avatarUrl, isRealViewer);
        this.soundFx?.playBossAlert();
        s.screenShake = Math.max(s.screenShake, 6);
        this.spawnBoss('auntie', user, avatarUrl);
        const label = giftName || 'Cô Hàng Xóm';
        this.onGiftToast?.({ user, avatarUrl, giftName: label, subText: 'Hỏi chuyện lương & cưới', accent: 'rose' });
        this.triggerVipSpotlight({ user, avatarUrl, giftName: label, coins: coinVal, side: 'chaos', defender: auntieDef });
        this.aiVoice?.enqueue(
          `${this.buildVipThankYouLine({ user, giftName: label, coins: coinVal, side: 'chaos' })} Cô Hàng Xóm đã sang hỏi chuyện lương thưởng rồi, đốt pháo cản ngay!`,
          'sarcastic',
          true
        );
        break;
      }

      case 'boss_kpi': {
        const coinVal = Number.isFinite(Number(coins)) && Number(coins) > 0 ? Number(coins) : 30;
        this.recordDonor(user, coinVal, avatarUrl, 'attack');
        const kpiDef = this.addDefender(user, null, avatarUrl, isRealViewer);
        this.soundFx?.playBossAlert();
        s.screenShake = Math.max(s.screenShake, 9);
        s.freezeTimer = 5.5;
        this.spawnBoss('kpi', user, avatarUrl);
        const label = giftName || 'Sếp Giao KPI';
        this.onGiftToast?.({ user, avatarUrl, giftName: label, subText: 'Đóng băng 5.5 giây', accent: 'sky' });
        this.triggerVipSpotlight({ user, avatarUrl, giftName: label, coins: coinVal, side: 'chaos', defender: kpiDef });
        this.aiVoice?.enqueue(
          `${this.buildVipThankYouLine({ user, giftName: label, coins: coinVal, side: 'chaos' })} Đêm ba mươi còn gọi Sếp Tổng đóng băng hết dân làng giữ bếp rồi!`,
          'dramatic',
          true
        );
        break;
      }

      case 'mecha_nian': {
        const coinVal = Number.isFinite(Number(coins)) ? Number(coins) : 99;
        this.recordDonor(user, coinVal, avatarUrl, 'attack');
        const nianDef = coinVal > 0 ? this.addDefender(user, null, avatarUrl, isRealViewer) : null;
        this.soundFx?.playBossAlert();
        s.screenShake = 12;
        this.spawnBoss('mecha_nian', user, avatarUrl);
        const escorts = [
          { kind: 'traffic', name: 'Hộ Tống Kẹt Xe', hp: 78, speed: 62, dmg: 36, radius: 17, dx: -95 },
          { kind: 'bill', name: 'Hộ Tống Hóa Đơn', hp: 88, speed: 54, dmg: 44, radius: 17, dx: 95 }
        ];
        for (const esc of escorts) {
          this.state.enemies.push({
            kind: esc.kind,
            name: esc.name,
            summonerName: user,
            avatarUrl: '',
            x: Math.max(36, Math.min(LOGICAL_W - 36, LOGICAL_W * 0.5 + esc.dx)),
            y: LOGICAL_H * 0.36,
            hp: esc.hp,
            maxHp: esc.hp,
            speed: esc.speed,
            dmg: esc.dmg,
            radius: esc.radius,
            shootTimer: 99,
            hitFlash: 0,
            wobble: Math.random() * Math.PI * 2
          });
        }
        const label = giftName || 'Quái Niên Thép';
        this.onGiftToast?.({ user, avatarUrl, giftName: label, subText: 'Siêu Boss + Hộ Tống', accent: 'rose' });
        if (coinVal >= 5) {
          this.triggerVipSpotlight({ user, avatarUrl, giftName: label, coins: coinVal, side: 'chaos', defender: nianDef });
          this.aiVoice?.enqueue(
            `${this.buildVipThankYouLine({ user, giftName: label, coins: coinVal, side: 'chaos' })} Quái Thú Niên Cơ Khí đang lao thẳng vào nồi bánh chưng!`,
            'dramatic',
            true
          );
        } else {
          this.aiVoice?.enqueue(`Cảnh báo khẩn cấp! Quái Thú Niên Cơ Khí của ${user} đang lao thẳng vào nồi bánh chưng! Cần Múa Lân hoặc Pháo Hoa giải cứu gấp!`, 'dramatic', true);
        }
        break;
      }

      case 'traffic_rush': {
        const coinVal = Number.isFinite(Number(coins)) && Number(coins) > 0 ? Number(coins) : 1;
        this.recordDonor(user, coinVal, avatarUrl, 'attack');
        const rushDef = this.addDefender(user, null, avatarUrl, isRealViewer);
        this.soundFx?.playBossAlert();
        s.screenShake = Math.max(s.screenShake, 4.5);
        const rushTypes = [
          { kind: 'traffic', name: 'Kẹt Xe 29 Tết', hp: 78, speed: 68, dmg: 38, radius: 17, dx: -104 },
          { kind: 'deadline', name: 'Hồ Sơ Deadline', hp: 62, speed: 82, dmg: 32, radius: 16, dx: -36 },
          { kind: 'bill', name: 'Hóa Đơn Cuối Năm', hp: 88, speed: 62, dmg: 46, radius: 17, dx: 36 },
          { kind: 'traffic', name: 'Kẹt Xe 29 Tết', hp: 78, speed: 70, dmg: 38, radius: 17, dx: 104 }
        ];
        for (const rt of rushTypes) {
          this.state.enemies.push({
            kind: rt.kind,
            name: rt.name,
            summonerName: user,
            avatarUrl: rt.dx === -104 ? avatarUrl : '',
            x: Math.max(32, Math.min(LOGICAL_W - 32, LOGICAL_W * 0.5 + rt.dx + (Math.random() - 0.5) * 16)),
            y: LOGICAL_H * 0.34,
            hp: rt.hp,
            maxHp: rt.hp,
            speed: rt.speed,
            dmg: rt.dmg,
            radius: rt.radius,
            shootTimer: 99,
            hitFlash: 0,
            wobble: Math.random() * Math.PI * 2
          });
        }
        const label = giftName || 'Bão Kẹt Xe';
        this.onGiftToast?.({ user, avatarUrl, giftName: label, subText: 'Gọi 4 quái tốc chiến', accent: 'rose' });
        if (coinVal >= 5) {
          this.triggerVipSpotlight({ user, avatarUrl, giftName: label, coins: coinVal, side: 'chaos', defender: rushDef });
          this.aiVoice?.enqueue(this.buildVipThankYouLine({ user, giftName: label, coins: coinVal, side: 'chaos' }), 'celebrate', true);
        } else if (!isSilentAuto) {
          this.aiVoice?.enqueue(`Bớ người ta! ${user} vừa thả Bão Kẹt Xe 29 Tết lao thẳng vào nồi bánh chưng!`, 'sarcastic', true);
        }
        break;
      }
    }

    this.emitHud();
  }

  spawnTikTokHeart() {
    const colors = ['#fe2c55', '#fbbf24', '#fb7185', '#f97316'];
    this.state.floatingHearts.push({
      x: LOGICAL_W - 26 + (Math.random() - 0.5) * 14,
      y: LOGICAL_H - 56,
      vy: -(55 + Math.random() * 45),
      sway: Math.random() * Math.PI * 2,
      size: 7 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1.5,
      maxLife: 1.5
    });
  }

  spawnSmallEnemy() {
    const types = [
      { kind: 'traffic', name: 'Kẹt Xe 29 Tết', hp: 72, speed: 56, dmg: 34, radius: 17 },
      { kind: 'deadline', name: 'Hồ Sơ Deadline', hp: 54, speed: 74, dmg: 28, radius: 16 },
      { kind: 'bill', name: 'Hóa Đơn Cuối Năm', hp: 84, speed: 48, dmg: 42, radius: 17 }
    ];
    const t = types[Math.floor(Math.random() * types.length)];
    this.state.enemies.push({
      ...t,
      x: 34 + Math.random() * (LOGICAL_W - 68),
      y: LOGICAL_H * 0.34,
      maxHp: t.hp,
      shootTimer: 99,
      hitFlash: 0,
      wobble: Math.random() * Math.PI * 2,
      avatarUrl: ''
    });
  }

  spawnBoss(type, summonerName, avatarUrl = '') {
    if (avatarUrl) loadAvatar(avatarUrl);
    const x = LOGICAL_W * (0.28 + Math.random() * 0.44);
    if (type === 'auntie') {
      this.state.enemies.push({
        kind: 'auntie',
        name: `Cô Hàng Xóm (${summonerName})`,
        summonerName,
        avatarUrl,
        x, y: LOGICAL_H * 0.35,
        hp: 520, maxHp: 520,
        speed: 31, dmg: 95, radius: 27,
        shootTimer: 1.2, hitFlash: 0, wobble: 0
      });
    } else if (type === 'kpi') {
      this.state.enemies.push({
        kind: 'kpi',
        name: `Sếp ${summonerName}`,
        summonerName,
        avatarUrl,
        x, y: LOGICAL_H * 0.34,
        hp: 720, maxHp: 720,
        speed: 33, dmg: 135, radius: 28,
        shootTimer: 1.4, hitFlash: 0, wobble: 0
      });
    } else if (type === 'mecha_nian') {
      this.state.enemies.push({
        kind: 'mecha_nian',
        name: `Quái Niên (${summonerName})`,
        summonerName,
        avatarUrl,
        x: LOGICAL_W * 0.5, y: LOGICAL_H * 0.35,
        hp: 1450, maxHp: 1450,
        speed: 25, dmg: 260, radius: 36,
        shootTimer: 1.4, hitFlash: 0, wobble: 0
      });
    }
  }

  fireDefensiveSparks(count) {
    const pot = this.getPotPos();
    for (let i = 0; i < count; i++) {
      const target = this.findNearestEnemy(pot.x, pot.y);
      let ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.0;
      if (target) ang = Math.atan2(target.y - (pot.y - 25), target.x - pot.x) + (Math.random() - 0.5) * 0.14;
      this.state.projectiles.push({
        x: pot.x + (Math.random() - 0.5) * 30,
        y: pot.y - 25,
        vx: Math.cos(ang) * 410,
        vy: Math.sin(ang) * 410,
        type: 'spark',
        dmg: 15,
        radius: 3.5
      });
    }
  }

  findNearestEnemy(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const e of this.state.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  spawnEmbers(x, y, count = 6) {
    for (let i = 0; i < count; i++) {
      this.state.embers.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 26,
        vy: -(40 + Math.random() * 75),
        life: 0.7 + Math.random() * 0.9,
        maxLife: 1.6,
        size: 1.2 + Math.random() * 2.2
      });
    }
  }

  spawnFireBurst(x, y, count = 14) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 35 + Math.random() * 125;
      this.state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        gravity: 70,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        size: 1.8 + Math.random() * 3,
        color: Math.random() > 0.4 ? '#fbbf24' : '#f97316'
      });
    }
  }

  spawnRedPaperScraps(x, y, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 20 + Math.random() * 65;
      this.state.paperScraps.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 8,
        life: 2.2 + Math.random() * 1.5,
        maxLife: 3.7
      });
    }
  }

  spawnFloatingLabel(x, y, text, color = '#fef3c7', size = 11) {
    this.state.floatingLabels.push({ x, y, text, color, size, vy: -32, life: 1.15, maxLife: 1.15 });
  }

  launchRealisticFirework(targetX, targetY) {
    this.state.fireworkRockets.push({
      x: LOGICAL_W * (0.25 + Math.random() * 0.5),
      y: LOGICAL_H * 0.55,
      tx: targetX,
      ty: targetY,
      progress: 0
    });
  }

  explodeRealisticFirework(x, y) {
    this.state.skyFlash = 0.28;
    this.soundFx?.playFirework();
    const palettes = [
      ['#fef08a', '#f59e0b', '#fb923c'],
      ['#fda4af', '#f43f5e', '#fde047'],
      ['#bae6fd', '#38bdf8', '#ffffff']
    ];
    const pal = palettes[Math.floor(Math.random() * palettes.length)];
    for (let i = 0; i < 54; i++) {
      const ang = (i / 54) * Math.PI * 2 + (Math.random() - 0.5) * 0.1;
      const spd = 45 + Math.random() * 135;
      this.state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        gravity: 95,
        life: 0.9 + Math.random() * 0.7,
        maxLife: 1.6,
        size: 1.6 + Math.random() * 2.2,
        color: pal[i % pal.length],
        isSpark: true
      });
    }
  }

  runAutoLiveEvent() {
    const user = MOCK_USERS[Math.floor(Math.random() * MOCK_USERS.length)];
    this.state.viewers = Math.max(1900, this.state.viewers + Math.floor((Math.random() - 0.46) * 40));
    const r = Math.random();
    if (r < 0.26) this.triggerAction('like', { user, source: 'auto' });
    else if (r < 0.42) this.triggerAction('firecracker', { user, source: 'auto' });
    else if (r < 0.56) this.triggerAction('traffic_rush', { user, source: 'auto' });
    else if (r < 0.65) {
      this.onLiveChat?.({ user, avatarUrl: '', text: LIVE_COMMENTS[Math.floor(Math.random() * LIVE_COMMENTS.length)] });
      this.spawnTikTokHeart();
    } else if (r < 0.74) this.triggerAction('lion', { user, source: 'auto' });
    else if (r < 0.84) this.triggerAction('auntie', { user, source: 'auto' });
    else if (r < 0.92) this.triggerAction('boss_kpi', { user, source: 'auto' });
    else if (r < 0.96) this.triggerAction('mecha_nian', { user, source: 'auto' });
    else if (r < 0.988) this.triggerAction('carp', { user, source: 'auto' });
    else this.triggerAction('fireworks', { user, source: 'auto' });
  }

  damageEnemy(enemy, dmg) {
    enemy.hp -= dmg;
    enemy.hitFlash = 0.09;
    if (enemy.hp <= 0) {
      this.state.kills++;
      this.spawnFireBurst(enemy.x, enemy.y, enemy.kind.length > 8 ? 22 : 10);
      const idx = this.state.enemies.indexOf(enemy);
      if (idx !== -1) this.state.enemies.splice(idx, 1);
      if (enemy.kind === 'auntie' || enemy.kind === 'kpi' || enemy.kind === 'mecha_nian') {
        this.spawnFloatingLabel(enemy.x, enemy.y, 'ĐÃ ĐẨY LÙI BOSS!', '#fde047', 13);
        this.soundFx?.playChime();
      }
    }
  }

  damagePot(dmg) {
    const actual = this.state.potShieldTimer > 0 ? Math.floor(dmg * 0.2) : dmg;
    this.state.potHp = Math.max(0, this.state.potHp - actual);
    const prevCook = this.state.cookProgress;
    const hpRatio = actual / Math.max(1000, this.state.potMaxHp || 10000);
    const cookDrop = actual > 0 ? Math.min(8, Math.max(0.35, hpRatio * 140)) : 0;
    this.state.cookProgress = Math.max(0, prevCook - cookDrop);
    const actualCookDrop = prevCook - this.state.cookProgress;
    if (actualCookDrop > 0.05) {
      this.state.cookDropFlash = 0.55;
    }
    this.state.screenShake = Math.max(this.state.screenShake, 6);
    const pot = this.getPotPos();
    this.spawnFloatingLabel(pot.x + (Math.random() - 0.5) * 35, pot.y - 34, `-${actual}`, '#fca5a5', 12);
    if (actualCookDrop >= 0.3) {
      this.spawnFloatingLabel(
        pot.x + (Math.random() - 0.5) * 32,
        pot.y - 52,
        `-${actualCookDrop.toFixed(1)}% chín`,
        '#38bdf8',
        11
      );
    }
    if (this.state.potHp <= 0) this.endGame(false);
  }

  endGame(victory) {
    this.state.running = false;
    if (victory) {
      this.state.roundsWon = (this.state.roundsWon || 0) + 1;
    } else {
      this.state.roundsLost = (this.state.roundsLost || 0) + 1;
    }
    saveRoundStats(this.state.roundsWon, this.state.roundsLost);

    const fortune = FORTUNES[Math.floor(Math.random() * FORTUNES.length)];
    const winningSide = victory ? 'guard' : 'attack';
    const winningTop3 = this.getTopSideDonors(winningSide, 3);
    const topNamesLine = winningTop3.length > 0
      ? ` Vinh danh Top ${winningTop3.map((d, i) => `${i + 1} ${d.name}`).join(', ')} bên phe ${victory ? 'Thủ' : 'Tấn Công'}!`
      : '';

    if (victory) {
      for (let i = 0; i < 6; i++) {
        setTimeout(() => this.launchRealisticFirework(LOGICAL_W * (0.18 + Math.random() * 0.64), LOGICAL_H * (0.16 + Math.random() * 0.25)), i * 280);
      }
      this.aiVoice?.enqueue(
        `Chúc mừng cả phòng Live! Nồi bánh chưng đã chín thơm lừng đúng khoảnh khắc Giao Thừa!${topNamesLine} Chúc bà con năm mới an khang thịnh vượng!`,
        'celebrate',
        true
      );
    } else {
      this.aiVoice?.enqueue(
        `Tiếc quá bà con ơi, nồi bánh chưng bị tắt lửa mất rồi!${topNamesLine} Mọi người chuẩn bị tinh thần nấu mẻ mới phục thù ngay nhé!`,
        'dramatic',
        true
      );
    }
    this.emitHud();
    this.onRoundEnd?.({
      victory,
      winningSide,
      winningTop3,
      fortune,
      kills: this.state.kills,
      totalCoins: this.state.totalCoins,
      roundsWon: this.state.roundsWon,
      roundsLost: this.state.roundsLost
    });
  }

  update(dt) {
    const s = this.state;
    const pot = this.getPotPos();

    for (const p of s.petals) {
      p.y += p.speedY * dt;
      p.sway += dt * 1.8;
      p.x += Math.sin(p.sway) * 14 * dt;
      if (p.y > LOGICAL_H + 8) { p.y = -8; p.x = Math.random() * LOGICAL_W; }
    }

    if (Math.random() < (s.fireBoostTimer > 0 ? 0.55 : 0.3)) {
      s.steamClouds.push({
        x: pot.x + (Math.random() - 0.5) * 32,
        y: pot.y - 24,
        vx: (Math.random() - 0.5) * 12,
        vy: -(24 + Math.random() * 24),
        r: 10 + Math.random() * 10,
        life: 1.6 + Math.random() * 0.8,
        maxLife: 2.4
      });
    }
    for (let i = s.steamClouds.length - 1; i >= 0; i--) {
      const sc = s.steamClouds[i];
      sc.x += sc.vx * dt;
      sc.y += sc.vy * dt;
      sc.r += 14 * dt;
      sc.life -= dt;
      if (sc.life <= 0) s.steamClouds.splice(i, 1);
    }

    if (Math.random() < (s.fireBoostTimer > 0 ? 0.65 : 0.28)) {
      this.spawnEmbers(pot.x, pot.y + 34, 1);
    }
    for (let i = s.embers.length - 1; i >= 0; i--) {
      const e = s.embers[i];
      e.x += e.vx * dt + Math.sin(e.life * 8) * 8 * dt;
      e.y += e.vy * dt;
      e.life -= dt;
      if (e.life <= 0) s.embers.splice(i, 1);
    }

    for (let i = s.floatingHearts.length - 1; i >= 0; i--) {
      const h = s.floatingHearts[i];
      h.sway += dt * 4;
      h.y += h.vy * dt;
      h.x += Math.sin(h.sway) * 14 * dt;
      h.life -= dt;
      if (h.life <= 0) s.floatingHearts.splice(i, 1);
    }

    for (let i = s.fireworkRockets.length - 1; i >= 0; i--) {
      const r = s.fireworkRockets[i];
      r.progress += dt * 2.1;
      const cx = r.x + (r.tx - r.x) * r.progress;
      const cy = r.y + (r.ty - r.y) * r.progress;
      s.particles.push({
        x: cx, y: cy, vx: (Math.random() - 0.5) * 10, vy: 20,
        gravity: 20, life: 0.25, maxLife: 0.25, size: 1.8, color: '#fde68a'
      });
      if (r.progress >= 1) {
        this.explodeRealisticFirework(r.tx, r.ty);
        s.fireworkRockets.splice(i, 1);
      }
    }

    if (s.skyFlash > 0) s.skyFlash = Math.max(0, s.skyFlash - dt * 1.1);

    if (!s.running) {
      this.updateFXParticles(dt);
      return;
    }

    if (s.screenShake > 0) s.screenShake = Math.max(0, s.screenShake - dt * 28);
    if (s.cookDropFlash > 0) s.cookDropFlash = Math.max(0, s.cookDropFlash - dt);
    if (s.midnightOverlay > 0) s.midnightOverlay = Math.max(0, s.midnightOverlay - dt * 0.22);
    if (s.vipTimer > 0) s.vipTimer = Math.max(0, s.vipTimer - dt);
    if (s.potShieldTimer > 0) s.potShieldTimer = Math.max(0, s.potShieldTimer - dt);
    if (s.fireBoostTimer > 0) s.fireBoostTimer = Math.max(0, s.fireBoostTimer - dt);
    if (s.freezeTimer > 0) s.freezeTimer = Math.max(0, s.freezeTimer - dt);

    // VIP Spotlight + Smooth Camera Zoom-In onto the gifting character
    let targetZoom = 1.0;
    let targetCamX = LOGICAL_W * 0.5;
    let targetCamY = LOGICAL_H * 0.5;
    if (s.vipSpotlight && s.showSpotlight) {
      const vip = s.vipSpotlight;
      vip.timer -= dt;
      const vipPos = vip.defenderRef
        ? this.getDefenderPos(pot, vip.defenderRef, 0)
        : { x: pot.x, y: pot.y - 36, scale: 1 };

      if (vip.timer > 0.55) {
        targetZoom = vip.targetZoom;
        const hw = (LOGICAL_W * 0.5) / targetZoom;
        const hh = (LOGICAL_H * 0.5) / targetZoom;
        targetCamX = Math.max(hw, Math.min(LOGICAL_W - hw, vipPos.x));
        targetCamY = Math.max(hh, Math.min(LOGICAL_H - hh, vipPos.y - 32));
        if (Math.random() < 0.35) {
          this.spawnEmbers(vipPos.x, vipPos.y - 4, 1);
        }
      }

      if (vip.timer <= 0) {
        s.vipSpotlight = null;
        if (s.vipQueue.length > 0) {
          this.activateVipSpotlight(s.vipQueue.shift());
        }
      }
    }
    const camLerp = 1 - Math.exp(-7.5 * dt);
    s.camZoom += (targetZoom - s.camZoom) * camLerp;
    s.camX += (targetCamX - s.camX) * camLerp;
    s.camY += (targetCamY - s.camY) * camLerp;

    const dur = s.roundDuration || GAME_DURATION;
    const cookRate = (100 / dur) * (s.fireBoostTimer > 0 ? 1.4 : 1.0);
    s.cookProgress = Math.min(100, s.cookProgress + cookRate * dt);

    if (s.cookProgress >= 68 && !s.bossSpawnedAt30) {
      s.bossSpawnedAt30 = true;
      this.triggerAction('mecha_nian', { user: 'Đêm 30', coins: 0, source: 'system' });
    }

    if (s.cookProgress >= 100) {
      this.endGame(true);
      return;
    }

    s.enemySpawnTimer -= dt;
    if (s.enemySpawnTimer <= 0) {
      this.spawnSmallEnemy();
      const rush = 0.58 + (s.cookProgress / 100) * 0.42;
      s.enemySpawnTimer = Math.max(0.62, 1.45 - rush);
    }

    if (s.autoLive) {
      s.autoEventTimer -= dt;
      if (s.autoEventTimer <= 0) {
        this.runAutoLiveEvent();
        const speedRange =
          s.botSpeed === 'slow' ? [3.2, 1.8] : s.botSpeed === 'fast' ? [0.7, 0.8] : [1.6, 1.8];
        s.autoEventTimer = speedRange[0] + Math.random() * speedRange[1];
      }
    }

    const crowdScale = Math.max(1, s.defenders.length / 10);
    s.defenders.forEach((d, idx) => {
      if (d.boostTimer > 0) d.boostTimer -= dt;
      if (d.vipCrownTimer > 0) d.vipCrownTimer = Math.max(0, d.vipCrownTimer - dt);
      if (d.recoil > 0) d.recoil = Math.max(0, d.recoil - dt);
      d.phase += dt * (s.freezeTimer > 0 ? 0.1 : 2.2);
      if (s.freezeTimer <= 0) {
        d.cooldown -= dt;
        if (d.cooldown <= 0 && s.enemies.length > 0) {
          const { x: dx, y: dy } = this.getDefenderPos(pot, d, idx);
          const target = this.findNearestEnemy(dx, dy);
          if (target) {
            const ang = Math.atan2(target.y - (dy - 4), target.x - dx);
            s.projectiles.push({
              x: dx + 4, y: dy - 6,
              vx: Math.cos(ang) * 390,
              vy: Math.sin(ang) * 390,
              type: 'spark',
              dmg: d.boostTimer > 0 ? 12 : 8,
              radius: 3.2
            });
            d.recoil = 0.2;
            d.cooldown = (d.boostTimer > 0 ? 0.46 : 0.78) * crowdScale * (0.85 + Math.random() * 0.3);
          }
        }
      }
    });

    for (let i = s.projectiles.length - 1; i >= 0; i--) {
      const p = s.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < -30 || p.x > LOGICAL_W + 30 || p.y < -30 || p.y > LOGICAL_H + 30) {
        s.projectiles.splice(i, 1);
        continue;
      }
      let hit = false;
      for (let j = s.enemies.length - 1; j >= 0; j--) {
        const e = s.enemies[j];
        if (Math.hypot(p.x - e.x, p.y - e.y) < e.radius + p.radius + 3) {
          this.damageEnemy(e, p.dmg);
          if (p.type === 'firecracker') {
            this.spawnFireBurst(p.x, p.y, 12);
            this.spawnRedPaperScraps(p.x, p.y, 7);
            e.y -= 14;
            for (let k = s.enemies.length - 1; k >= 0; k--) {
              const other = s.enemies[k];
              if (other && other !== e && Math.hypot(p.x - other.x, p.y - other.y) < 52) {
                this.damageEnemy(other, 16);
              }
            }
          } else {
            this.spawnFireBurst(p.x, p.y, 4);
          }
          hit = true;
          break;
        }
      }
      if (hit) s.projectiles.splice(i, 1);
    }

    for (let i = s.enemies.length - 1; i >= 0; i--) {
      const e = s.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      e.wobble += dt * 5;

      const ang = Math.atan2(pot.y - e.y, pot.x - e.x);
      e.x += Math.cos(ang) * e.speed * dt;
      e.y += Math.sin(ang) * e.speed * dt;

      if (e.kind === 'auntie' || e.kind === 'kpi' || e.kind === 'mecha_nian') {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          const isNian = e.kind === 'mecha_nian';
          const isKpi = e.kind === 'kpi';
          const msg = isNian
            ? (Math.random() > 0.5 ? 'GẦM THÉT HỦY BẾP!' : 'ĐẬP TAN NỒI BÁNH!')
            : (isKpi ? 'Gửi báo cáo KPI trước 0h nhé!' : AUNTIE_MESSAGES[Math.floor(Math.random() * AUNTIE_MESSAGES.length)]);
          const projSpeed = isNian ? 165 : (isKpi ? 155 : 145);
          const projDmg = isNian ? 75 : (isKpi ? 64 : 48);
          const lang = Math.atan2(pot.y - e.y, pot.x - e.x);
          s.chatBubbles.push({
            x: e.x, y: e.y + 18,
            vx: Math.cos(lang) * projSpeed,
            vy: Math.sin(lang) * projSpeed,
            text: msg,
            dmg: projDmg,
            theme: isNian ? 'nian' : e.kind
          });
          e.shootTimer = isNian ? 1.65 : (isKpi ? 1.95 : 1.85);
        }
      }

      if (Math.hypot(e.x - pot.x, e.y - pot.y) < pot.r + e.radius - 6) {
        this.damagePot(e.dmg);
        this.spawnFireBurst(e.x, e.y, 14);
        s.enemies.splice(i, 1);
      }
    }

    for (let i = s.chatBubbles.length - 1; i >= 0; i--) {
      const b = s.chatBubbles[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Math.hypot(b.x - pot.x, b.y - pot.y) < pot.r + 12) {
        this.damagePot(b.dmg);
        this.spawnFloatingLabel(pot.x, pot.y - 44, 'Sát thương tinh thần!', '#fda4af', 11);
        s.chatBubbles.splice(i, 1);
        continue;
      }
      if (b.y > LOGICAL_H + 30) s.chatBubbles.splice(i, 1);
    }

    for (let i = s.lions.length - 1; i >= 0; i--) {
      const l = s.lions[i];
      l.life -= dt;
      l.angle += dt * 8;
      const target = this.findNearestEnemy(l.x, l.y);
      let vx = 0;
      let vy = 0;
      if (target) {
        const ang = Math.atan2(target.y - l.y, target.x - l.x);
        vx = Math.cos(ang) * 265;
        vy = Math.sin(ang) * 265;
      } else {
        vx = Math.cos(l.angle * 0.45) * 185;
        vy = Math.sin(l.angle * 0.6) * 70;
      }
      l.x += vx * dt;
      l.y = Math.max(LOGICAL_H * 0.34, Math.min(LOGICAL_H * 0.72, l.y + vy * dt));
      l.trail.unshift({ x: l.x, y: l.y });
      if (l.trail.length > 10) l.trail.pop();

      for (let j = s.enemies.length - 1; j >= 0; j--) {
        const e = s.enemies[j];
        if (Math.hypot(l.x - e.x, l.y - e.y) < e.radius + 36) {
          this.damageEnemy(e, 520 * dt);
          if (Math.random() < 0.35) this.spawnFireBurst(e.x, e.y, 4);
        }
      }
      if (l.life <= 0) s.lions.splice(i, 1);
    }

    for (let i = s.carps.length - 1; i >= 0; i--) {
      const c = s.carps[i];
      c.wave += dt * 10;
      c.x += c.vx * dt;
      c.y += c.vy * dt + Math.sin(c.wave) * 18 * dt;
      c.dropTimer -= dt;

      s.particles.push({
        x: c.x - 28, y: c.y + 4,
        vx: -40 + (Math.random() - 0.5) * 20,
        vy: (Math.random() - 0.5) * 20,
        gravity: 0, life: 0.35, maxLife: 0.35, size: 2.5,
        color: Math.random() > 0.5 ? '#38bdf8' : '#fde047'
      });

      if (c.dropTimer <= 0 && c.x > 30 && c.x < LOGICAL_W - 30) {
        s.envelopes.push({
          x: c.x, y: c.y + 8, vy: 135, sway: Math.random() * Math.PI
        });
        c.dropTimer = 0.25;
      }
      if (c.x > LOGICAL_W + 90) s.carps.splice(i, 1);
    }

    for (let i = s.envelopes.length - 1; i >= 0; i--) {
      const env = s.envelopes[i];
      env.sway += dt * 4.5;
      env.y += env.vy * dt;
      env.x += Math.sin(env.sway) * 22 * dt;

      for (let j = s.enemies.length - 1; j >= 0; j--) {
        const e = s.enemies[j];
        if (Math.hypot(env.x - e.x, env.y - e.y) < e.radius + 16) {
          this.damageEnemy(e, 80);
          this.spawnFireBurst(env.x, env.y, 8);
        }
      }
      if (env.y >= pot.y - 12) {
        const heal = Math.max(40, Math.round(s.potMaxHp * 0.06));
        s.potHp = Math.min(s.potMaxHp, s.potHp + heal);
        this.spawnFloatingLabel(pot.x + (Math.random() - 0.5) * 44, pot.y - 45, `+${heal} HP Lì Xì`, '#86efac', 12);
        s.envelopes.splice(i, 1);
      }
    }

    this.updateFXParticles(dt);
    this.emitHud();
  }

  updateFXParticles(dt) {
    const s = this.state;
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const p = s.particles[i];
      p.vy += (p.gravity || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.97;
      p.life -= dt;
      if (p.life <= 0) s.particles.splice(i, 1);
    }
    for (let i = s.paperScraps.length - 1; i >= 0; i--) {
      const sc = s.paperScraps[i];
      sc.x += sc.vx * dt;
      sc.y += sc.vy * dt;
      sc.vx *= 0.92;
      sc.vy = sc.vy * 0.92 + 12 * dt;
      sc.rot += sc.vrot * dt;
      sc.life -= dt;
      if (sc.life <= 0) s.paperScraps.splice(i, 1);
    }
    for (let i = s.floatingLabels.length - 1; i >= 0; i--) {
      const f = s.floatingLabels[i];
      f.y += f.vy * dt;
      f.life -= dt;
      if (f.life <= 0) s.floatingLabels.splice(i, 1);
    }
  }

  draw() {
    const now = performance.now() * 0.001;
    const pot = this.getPotPos();
    const c = this.ctx;
    const s = this.state;

    c.save();
    c.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    if (s.screenShake > 0) {
      c.translate((Math.random() - 0.5) * s.screenShake, (Math.random() - 0.5) * s.screenShake);
    }

    // World camera transform (smoothly zooms in on the VIP character)
    c.save();
    if (s.camZoom > 1.002) {
      const hw = (LOGICAL_W * 0.5) / s.camZoom;
      const hh = (LOGICAL_H * 0.5) / s.camZoom;
      const cx = Math.max(hw, Math.min(LOGICAL_W - hw, s.camX));
      const cy = Math.max(hh, Math.min(LOGICAL_H - hh, s.camY));
      c.translate(LOGICAL_W * 0.5, LOGICAL_H * 0.5);
      c.scale(s.camZoom, s.camZoom);
      c.translate(-cx, -cy);
    }

    const bgImg = getSprite('bg-courtyard');
    if (!s.transparentBg) {
      if (bgImg) {
        c.drawImage(bgImg, 0, 0, LOGICAL_W, LOGICAL_H);
        const topWash = c.createLinearGradient(0, 0, 0, 140);
        topWash.addColorStop(0, 'rgba(10, 4, 6, 0.56)');
        topWash.addColorStop(1, 'rgba(10, 4, 6, 0)');
        c.fillStyle = topWash;
        c.fillRect(0, 0, LOGICAL_W, 140);

        const lanternPulse = 0.8 + Math.sin(now * 2.4) * 0.2;
        for (const [lxRatio, lyRatio, isGold] of [[0.14, 0.17, false], [0.34, 0.21, true], [0.66, 0.21, true], [0.86, 0.17, false]]) {
          const lx = LOGICAL_W * lxRatio;
          const ly = LOGICAL_H * lyRatio;
          const lg = c.createRadialGradient(lx, ly, 2, lx, ly, 36);
          lg.addColorStop(0, isGold ? `rgba(253, 224, 71, ${0.22 * lanternPulse})` : `rgba(239, 68, 68, ${0.2 * lanternPulse})`);
          lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          c.fillStyle = lg;
          c.beginPath();
          c.arc(lx, ly, 36, 0, Math.PI * 2);
          c.fill();
        }
      } else if (this.bgCache.width > 0 && this.bgCache.height > 0) {
        c.drawImage(this.bgCache, 0, 0, LOGICAL_W, LOGICAL_H);
        this.drawHangingLanterns(now);
      }
    } else {
      this.drawHangingLanterns(now);
    }

    const fireFlicker = 0.88 + Math.sin(now * 13) * 0.08 + Math.sin(now * 27) * 0.04;
    const glowRadius = (s.fireBoostTimer > 0 ? 195 : 155) * fireFlicker;
    const floorGlow = c.createRadialGradient(pot.x, pot.y + 24, 12, pot.x, pot.y + 24, glowRadius);
    floorGlow.addColorStop(0, `rgba(255, 130, 35, ${0.42 * fireFlicker})`);
    floorGlow.addColorStop(0.45, `rgba(220, 75, 20, ${0.18 * fireFlicker})`);
    floorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = floorGlow;
    c.beginPath();
    c.ellipse(pot.x, pot.y + 24, glowRadius, glowRadius * 0.58, 0, 0, Math.PI * 2);
    c.fill();

    for (const sc of s.paperScraps) {
      c.save();
      c.globalAlpha = Math.min(0.85, sc.life / 1.5);
      c.translate(sc.x, sc.y);
      c.rotate(sc.rot);
      c.fillStyle = '#dc2626';
      c.fillRect(-3.5, -2, 7, 4);
      c.restore();
    }

    this.drawRealisticPotAndHearth(pot, now, fireFlicker);
    this.drawDefenders(pot);

    const sortedEnemies = [...s.enemies].sort((a, b) => a.y - b.y);
    for (const e of sortedEnemies) this.drawRealisticEnemy(e);

    for (const p of s.projectiles) {
      c.save();
      if (p.type === 'firecracker') {
        const ang = Math.atan2(p.vy, p.vx);
        c.translate(p.x, p.y);
        c.rotate(ang);
        c.fillStyle = '#dc2626';
        c.fillRect(-7, -2.5, 14, 5);
        c.fillStyle = '#fef08a';
        c.beginPath();
        c.arc(-8, 0, 2.5, 0, Math.PI * 2);
        c.fill();
      } else {
        c.fillStyle = '#fde68a';
        c.shadowColor = '#f59e0b';
        c.shadowBlur = 8;
        c.beginPath();
        c.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    for (const b of s.chatBubbles) this.drawSpeechAttackBubble(b);
    for (const l of s.lions) this.drawRealisticLion(l);
    for (const cp of s.carps) this.drawRealisticCarp(cp, now);
    for (const env of s.envelopes) this.drawRealisticEnvelope(env);

    for (const sc of s.steamClouds) {
      const alpha = (sc.life / sc.maxLife) * 0.16;
      const sg = c.createRadialGradient(sc.x, sc.y, 1, sc.x, sc.y, sc.r);
      sg.addColorStop(0, `rgba(255, 240, 225, ${alpha})`);
      sg.addColorStop(1, 'rgba(255, 240, 225, 0)');
      c.fillStyle = sg;
      c.beginPath();
      c.arc(sc.x, sc.y, sc.r, 0, Math.PI * 2);
      c.fill();
    }

    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const em of s.embers) {
      c.globalAlpha = Math.max(0, em.life / em.maxLife);
      c.fillStyle = '#fb923c';
      c.beginPath();
      c.arc(em.x, em.y, em.size, 0, Math.PI * 2);
      c.fill();
    }
    for (const p of s.particles) {
      c.globalAlpha = Math.max(0, p.life / p.maxLife);
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    for (const p of s.petals) {
      c.save();
      c.fillStyle = p.color;
      c.beginPath();
      c.ellipse(p.x, p.y, p.size, p.size * 0.55, p.sway, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    if (s.freezeTimer > 0) {
      const fg = c.createRadialGradient(LOGICAL_W / 2, LOGICAL_H / 2, LOGICAL_W * 0.25, LOGICAL_W / 2, LOGICAL_H / 2, LOGICAL_H * 0.65);
      fg.addColorStop(0, 'rgba(186, 230, 253, 0)');
      fg.addColorStop(1, 'rgba(56, 189, 248, 0.32)');
      c.fillStyle = fg;
      c.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }

    if (s.showSpotlight && s.vipSpotlight) {
      this.drawVipSpotlightWorld(pot, now);
    }

    // End world camera zoom transform
    c.restore();

    if (s.showSpotlight && s.vipSpotlight) {
      this.drawVipShowcaseCard(now);
    } else if (s.showSpotlight && (s.midnightOverlay > 0 || s.vipTimer > 0)) {
      c.save();
      c.fillStyle = `rgba(4, 6, 12, ${Math.min(0.45, s.midnightOverlay)})`;
      c.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      c.restore();
    }

    for (const h of s.floatingHearts) {
      c.save();
      c.globalAlpha = Math.max(0, h.life / h.maxLife);
      c.fillStyle = h.color;
      drawHeartShape(c, h.x, h.y, h.size);
      c.restore();
    }

    for (const f of s.floatingLabels) {
      c.save();
      c.globalAlpha = Math.max(0, f.life / f.maxLife);
      c.font = `700 ${f.size}px 'Be Vietnam Pro', sans-serif`;
      c.textAlign = 'center';
      c.strokeStyle = 'rgba(0,0,0,0.75)';
      c.lineWidth = 3;
      c.strokeText(f.text, f.x, f.y);
      c.fillStyle = f.color;
      c.fillText(f.text, f.x, f.y);
      c.restore();
    }

    c.restore();
  }

  drawVipSpotlightWorld(pot, now) {
    const vip = this.state.vipSpotlight;
    if (!vip) return;
    const c = this.ctx;
    const elapsed = vip.duration - vip.timer;
    const fadeIn = Math.min(1, elapsed / 0.25);
    const fadeOut = Math.min(1, vip.timer / 0.55);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    if (alpha <= 0.01) return;

    const pos = vip.defenderRef
      ? this.getDefenderPos(pot, vip.defenderRef, 0)
      : { x: pot.x, y: pot.y - 36, scale: 1 };
    const vx = pos.x;
    const vy = pos.y - 4 * (pos.scale || 1);

    c.save();
    // Dim surroundings subtly outside spotlight beam
    if (!this.state.transparentBg) {
      const dim = c.createRadialGradient(vx, vy, 24, vx, vy, 128);
      dim.addColorStop(0, 'rgba(4, 3, 10, 0)');
      dim.addColorStop(0.55, `rgba(6, 4, 14, ${0.32 * alpha})`);
      dim.addColorStop(1, `rgba(4, 3, 10, ${0.64 * alpha})`);
      c.fillStyle = dim;
      c.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
    }

    // Sweeping stage spotlight beams onto the VIP character
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const dir of [-1, 1]) {
      const sway = Math.sin(now * 2.8 + dir) * 14;
      const topX = vx + dir * 74 + sway;
      const topY = -40;
      const beam = c.createLinearGradient(topX, topY, vx, vy + 18);
      beam.addColorStop(0, 'rgba(253, 224, 71, 0)');
      beam.addColorStop(0.45, vip.side === 'chaos'
        ? `rgba(251, 113, 133, ${0.1 * alpha})`
        : `rgba(253, 224, 71, ${0.12 * alpha})`);
      beam.addColorStop(1, `rgba(254, 249, 195, ${0.16 * alpha})`);
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(topX - 6, topY);
      c.lineTo(topX + 6, topY);
      c.lineTo(vx + 22, vy + 16);
      c.lineTo(vx - 22, vy + 16);
      c.closePath();
      c.fill();
    }

    // Gentle glowing VIP halo behind zoomed character (keeps avatar face crisp)
    const aura = c.createRadialGradient(vx, vy, 8, vx, vy, 32);
    aura.addColorStop(0, `rgba(254, 240, 138, ${0.24 * alpha})`);
    aura.addColorStop(0.55, `rgba(245, 158, 11, ${0.16 * alpha})`);
    aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
    c.fillStyle = aura;
    c.beginPath();
    c.arc(vx, vy, 32, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Re-draw crisp VIP villager avatar head above beams so it never washes out
    const sc = pos.scale || 1;
    if (vip.defenderRef) {
      drawCircularAvatar(c, vip.avatarUrl, vip.name, pos.x, pos.y - 8.2 * sc, 7.8 * sc, vip.accent || '#fde047');
    }

    // Rotating golden VIP pedestal ring beneath villager
    const pulseR = 16 + Math.sin(now * 6) * 1.4;
    c.strokeStyle = `rgba(253, 224, 71, ${0.9 * alpha})`;
    c.lineWidth = 1.6;
    c.setLineDash([6, 4]);
    c.beginPath();
    c.ellipse(vx, pos.y + 11 * sc, pulseR, pulseR * 0.42, 0, now * 2.5, now * 2.5 + Math.PI * 2);
    c.stroke();
    c.setLineDash([]);

    for (let k = 0; k < 4; k++) {
      const a = now * 3 + (k * Math.PI) / 2;
      const ox = vx + Math.cos(a) * (pulseR + 2);
      const oy = pos.y + 11 * sc + Math.sin(a) * ((pulseR + 2) * 0.42);
      c.fillStyle = `rgba(254, 240, 138, ${0.92 * alpha})`;
      c.beginPath();
      c.arc(ox, oy, 1.8, 0, Math.PI * 2);
      c.fill();
    }

    // Large glowing VIP crown + name plate directly highlighting the zoomed character
    drawGoldenCrown(c, vx, pos.y - 20 * sc, 15 * sc, 9.5 * sc);

    c.font = "800 8.5px 'Be Vietnam Pro', sans-serif";
    const vipTag = `★ ${vip.name}`;
    const tw = Math.ceil(c.measureText(vipTag).width) + 12;
    const pillY = pos.y + 15 * sc;
    c.globalAlpha = alpha;
    c.fillStyle = 'rgba(22, 10, 12, 0.92)';
    c.strokeStyle = vip.accent || '#fde047';
    c.lineWidth = 1.2;
    roundRect(c, vx - tw / 2, pillY, tw, 13, 6.5);
    c.fill();
    c.stroke();
    c.fillStyle = '#fef08a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(vipTag, vx, pillY + 7);
    c.restore();
  }

  drawVipShowcaseCard(now) {
    const vip = this.state.vipSpotlight;
    if (!vip) return;
    const c = this.ctx;
    const elapsed = vip.duration - vip.timer;
    const fadeIn = Math.min(1, elapsed / 0.22);
    const fadeOut = Math.min(1, vip.timer / 0.45);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    if (alpha <= 0.01) return;

    const spring = elapsed < 0.28 ? 0.78 + 0.22 * (1 - Math.pow(1 - elapsed / 0.28, 3)) : 1.0;
    const cardW = 258;
    const cardH = 66;
    const cx = LOGICAL_W * 0.5;
    const cy = 236;

    c.save();
    c.globalAlpha = alpha;
    c.translate(cx, cy);
    c.scale(spring, spring);

    // Royal dark lacquer card + animated gold border glow
    c.shadowColor = vip.side === 'chaos' ? 'rgba(244, 63, 94, 0.55)' : 'rgba(250, 204, 21, 0.55)';
    c.shadowBlur = 18;
    const bgGrad = c.createLinearGradient(-cardW / 2, -cardH / 2, cardW / 2, cardH / 2);
    bgGrad.addColorStop(0, vip.side === 'chaos' ? 'rgba(48, 12, 24, 0.92)' : 'rgba(30, 14, 10, 0.92)');
    bgGrad.addColorStop(0.5, 'rgba(18, 14, 24, 0.94)');
    bgGrad.addColorStop(1, vip.side === 'chaos' ? 'rgba(32, 10, 28, 0.92)' : 'rgba(42, 22, 8, 0.92)');
    c.fillStyle = bgGrad;
    roundRect(c, -cardW / 2, -cardH / 2, cardW, cardH, 16);
    c.fill();
    c.shadowBlur = 0;

    c.strokeStyle = vip.accent || '#fde047';
    c.lineWidth = 1.6;
    roundRect(c, -cardW / 2, -cardH / 2, cardW, cardH, 16);
    c.stroke();

    // Sweeping golden highlight shimmer across card
    const sheenX = -cardW * 0.6 + ((now * 140) % (cardW * 1.4));
    c.save();
    roundRect(c, -cardW / 2, -cardH / 2, cardW, cardH, 16);
    c.clip();
    const sheen = c.createLinearGradient(sheenX - 24, -cardH / 2, sheenX + 24, cardH / 2);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(0.5, 'rgba(254, 240, 138, 0.14)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = sheen;
    c.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);
    c.restore();

    // Rotating starburst rays behind VIP avatar
    const avX = -cardW / 2 + 34;
    const avY = 3;
    c.save();
    c.translate(avX, avY);
    c.rotate(now * 1.6);
    c.fillStyle = 'rgba(253, 224, 71, 0.22)';
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-4, -29);
      c.lineTo(4, -29);
      c.closePath();
      c.fill();
    }
    c.restore();

    drawCircularAvatar(c, vip.avatarUrl, vip.name, avX, avY, 20, vip.accent || '#fde047');
    drawGoldenCrown(c, avX, avY - 23, 18, 11);

    // Tier pill + User name + Gift shoutout
    const textX = avX + 30;
    const tierTitle = vip.isMidnight ? `00:00 GIAO THỪA • ${vip.tier}` : vip.tier;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.font = "800 8.5px 'Be Vietnam Pro', sans-serif";
    c.fillStyle = vip.accent || '#fde047';
    c.fillText(`👑 ${tierTitle}`, textX, -17);

    c.font = "800 13.5px 'Be Vietnam Pro', sans-serif";
    c.fillStyle = '#ffffff';
    const maxName = vip.name.length > 18 ? `${vip.name.slice(0, 17)}…` : vip.name;
    c.fillText(maxName, textX, 1);

    c.font = "600 9.5px 'Be Vietnam Pro', sans-serif";
    c.fillStyle = '#fde68a';
    c.fillText(`Tặng ${vip.giftName} • ${vip.coins.toLocaleString('vi-VN')} Xu`, textX, 18);

    c.restore();
  }

  drawHangingLanterns(t) {
    const c = this.ctx;
    const yBase = LOGICAL_H * 0.23;
    c.save();
    c.strokeStyle = 'rgba(20, 12, 10, 0.75)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, yBase - 12);
    c.quadraticCurveTo(LOGICAL_W * 0.5, yBase + 22, LOGICAL_W, yBase - 12);
    c.stroke();

    const pts = [0.16, 0.38, 0.62, 0.84];
    pts.forEach((p, idx) => {
      const lx = LOGICAL_W * p;
      const ly = yBase - 12 + Math.sin(p * Math.PI) * 18;
      const sway = Math.sin(t * 1.6 + idx * 1.2) * 0.08;
      const isGold = idx % 2 === 1;

      c.save();
      c.translate(lx, ly);
      c.rotate(sway);

      const glow = c.createRadialGradient(0, 14, 2, 0, 14, 34);
      glow.addColorStop(0, isGold ? 'rgba(253, 224, 71, 0.38)' : 'rgba(239, 68, 68, 0.36)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(0, 14, 34, 0, Math.PI * 2);
      c.fill();

      const lg = c.createRadialGradient(-2, 11, 1, 0, 14, 12);
      lg.addColorStop(0, '#fef9c3');
      lg.addColorStop(0.45, isGold ? '#f59e0b' : '#dc2626');
      lg.addColorStop(1, isGold ? '#92400e' : '#7f1d1d');
      c.fillStyle = lg;
      c.beginPath();
      c.ellipse(0, 14, 9.5, 11, 0, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = '#29150e';
      c.fillRect(-4.5, 2, 9, 2.5);
      c.fillRect(-4.5, 24, 9, 2.5);
      c.strokeStyle = '#f59e0b';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(0, 26.5);
      c.lineTo(0, 34);
      c.stroke();
      c.restore();
    });
    c.restore();
  }

  drawRealisticPotAndHearth(pot, t, flicker) {
    const c = this.ctx;
    const s = this.state;
    const potImg = getSprite('pot-hearth');
    c.save();

    c.fillStyle = 'rgba(0, 0, 0, 0.58)';
    c.beginPath();
    c.ellipse(pot.x, pot.y + 42, pot.r + 26, 18, 0, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = s.potShieldTimer > 0 ? 'rgba(56, 189, 248, 0.85)' : 'rgba(245, 194, 107, 0.36)';
    c.lineWidth = s.potShieldTimer > 0 ? 2.4 : 1.2;
    c.setLineDash([8, 6]);
    c.beginPath();
    c.ellipse(pot.x, pot.y + 34, pot.r + 34, 22, 0, t * 0.4, t * 0.4 + Math.PI * 2);
    c.stroke();
    c.setLineDash([]);

    if (potImg) {
      const boilOffset = Math.sin(t * 7) * 0.7;
      drawCenteredSprite(c, potImg, pot.x, pot.y + 2 + boilOffset, 144, 144);

      c.save();
      c.globalCompositeOperation = 'lighter';
      const boost = s.fireBoostTimer > 0 ? 1.32 : 1.0;
      const fireIntensity = (s.fireBoostTimer > 0 ? 0.46 : 0.28) * flicker;
      for (let i = -2; i <= 2; i++) {
        const fx = pot.x + i * 11 + Math.sin(t * 13 + i) * 2.5;
        const fh = (18 + (2 - Math.abs(i)) * 5 + Math.sin(t * 16 + i * 2) * 4) * boost;
        const fg = c.createRadialGradient(fx, pot.y + 38, 2, fx, pot.y + 38 - fh * 0.4, fh);
        fg.addColorStop(0, `rgba(255, 245, 195, ${fireIntensity})`);
        fg.addColorStop(0.5, `rgba(251, 146, 60, ${fireIntensity * 0.72})`);
        fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
        c.fillStyle = fg;
        c.beginPath();
        c.ellipse(fx, pot.y + 36 - fh * 0.22, 10 * boost, fh * 0.6, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();

      c.fillStyle = 'rgba(12, 10, 18, 0.8)';
      c.strokeStyle = s.fireBoostTimer > 0 ? 'rgba(251, 146, 60, 0.85)' : 'rgba(245, 194, 107, 0.45)';
      c.lineWidth = 1;
      roundRect(c, pot.x - 24, pot.y + 13, 48, 15, 7);
      c.fill();
      c.stroke();
      c.fillStyle = '#fde68a';
      c.font = "700 8.5px 'Inter', monospace";
      c.textAlign = 'center';
      c.fillText(s.fireBoostTimer > 0 ? '104.2°C' : '99.4°C', pot.x, pot.y + 23.5);
    } else {
      const logs = [[-28, 34, 0.25], [28, 34, -0.25], [-16, 40, -0.1], [16, 40, 0.12]];
      for (const [ox, oy, rot] of logs) {
        c.save();
        c.translate(pot.x + ox, pot.y + oy);
        c.rotate(rot);
        c.fillStyle = '#26140c';
        roundRect(c, -18, -4.5, 36, 9, 3);
        c.fill();
        c.fillStyle = '#ea580c';
        c.beginPath();
        c.arc(ox > 0 ? -13 : 13, 0, 4, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      c.save();
      c.globalCompositeOperation = 'lighter';
      const boost = s.fireBoostTimer > 0 ? 1.3 : 1.0;
      for (let i = -3; i <= 3; i++) {
        const fx = pot.x + i * 11 + Math.sin(t * 12 + i) * 3;
        const fh = (20 + (3 - Math.abs(i)) * 7 + Math.sin(t * 16 + i * 2) * 5) * boost * flicker;
        const fg = c.createRadialGradient(fx, pot.y + 32, 2, fx, pot.y + 32 - fh * 0.4, fh);
        fg.addColorStop(0, 'rgba(255, 250, 210, 0.92)');
        fg.addColorStop(0.35, 'rgba(251, 146, 60, 0.78)');
        fg.addColorStop(0.75, 'rgba(220, 38, 38, 0.45)');
        fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
        c.fillStyle = fg;
        c.beginPath();
        c.ellipse(fx, pot.y + 30 - fh * 0.25, 11 * boost, fh * 0.65, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();

      const pw = pot.r * 1.72;
      const ph = pot.r * 1.18;
      const px = pot.x - pw / 2;
      const py = pot.y - ph / 2 + 2;
      const metalGrad = c.createLinearGradient(px, py, px + pw, py);
      metalGrad.addColorStop(0, '#374151');
      metalGrad.addColorStop(0.38, '#e5e7eb');
      metalGrad.addColorStop(1, '#1f2937');
      c.fillStyle = metalGrad;
      roundRect(c, px, py, pw, ph, 12);
      c.fill();
      c.fillStyle = '#14532d';
      c.beginPath();
      c.ellipse(pot.x, py + 5, pw * 0.46, 9.5, 0, 0, Math.PI * 2);
      c.fill();
      const boil = Math.sin(t * 7) * 1.4;
      drawMiniBanhChung(c, pot.x - 16, py + 1 + boil, 20, -0.12);
      drawMiniBanhChung(c, pot.x + 15, py + 2 - boil, 20, 0.14);
      drawMiniBanhChung(c, pot.x, py - 3 + boil * 0.7, 22, 0.02);
    }

    if (s.potShieldTimer > 0) {
      const sg = c.createRadialGradient(pot.x, pot.y, pot.r * 0.55, pot.x, pot.y, pot.r + 42);
      sg.addColorStop(0, 'rgba(56, 189, 248, 0.02)');
      sg.addColorStop(0.82, 'rgba(56, 189, 248, 0.18)');
      sg.addColorStop(1, 'rgba(186, 230, 253, 0.5)');
      c.fillStyle = sg;
      c.beginPath();
      c.arc(pot.x, pot.y, pot.r + 42, 0, Math.PI * 2);
      c.fill();
    }

    c.restore();
  }

  drawDefenders(pot) {
    const c = this.ctx;
    const s = this.state;

    const positioned = s.defenders.map((d, idx) => {
      const pos = this.getDefenderPos(pot, d, idx);
      return { d, x: pos.x, y: pos.y, sc: pos.scale || 1 };
    });

    positioned.sort((a, b) => a.y - b.y);

    for (const { d, x, y, sc } of positioned) {
      const isBoosted = d.boostTimer > 0 || s.fireBoostTimer > 0;
      const isFrozen = s.freezeTimer > 0;
      const tunicColor = isFrozen ? '#7dd3fc' : (d.outfit || '#b91c1c');
      const ringColor = isFrozen ? '#7dd3fc' : (isBoosted ? '#fde047' : '#f5c26b');

      c.save();

      // Foot ground shadow
      c.fillStyle = 'rgba(0, 0, 0, 0.46)';
      c.beginPath();
      c.ellipse(x, y + 11.2 * sc, 7.2 * sc, 2.8 * sc, 0, 0, Math.PI * 2);
      c.fill();

      // Soft aura when boosted
      if (isBoosted) {
        const aura = c.createRadialGradient(x, y - 3 * sc, 3 * sc, x, y - 3 * sc, 15 * sc);
        aura.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
        aura.addColorStop(1, 'rgba(253, 224, 71, 0)');
        c.fillStyle = aura;
        c.beginPath();
        c.arc(x, y - 3 * sc, 15 * sc, 0, Math.PI * 2);
        c.fill();
      }

      // Legs & traditional dark shoes
      c.fillStyle = '#18181b';
      c.beginPath();
      c.ellipse(x - 2.6 * sc, y + 9.5 * sc, 2.1 * sc, 1.5 * sc, 0, 0, Math.PI * 2);
      c.ellipse(x + 2.6 * sc, y + 9.5 * sc, 2.1 * sc, 1.5 * sc, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#27272a';
      c.fillRect(x - 3.6 * sc, y + 5.6 * sc, 2.2 * sc, 3.6 * sc);
      c.fillRect(x + 1.4 * sc, y + 5.6 * sc, 2.2 * sc, 3.6 * sc);

      // Festive Tet Ao Dai torso
      c.fillStyle = tunicColor;
      c.beginPath();
      c.moveTo(x - 4.8 * sc, y - 2.5 * sc);
      c.lineTo(x + 4.8 * sc, y - 2.5 * sc);
      c.lineTo(x + 6.4 * sc, y + 6.8 * sc);
      c.quadraticCurveTo(x, y + 8.4 * sc, x - 6.4 * sc, y + 6.8 * sc);
      c.closePath();
      c.fill();

      // Golden sash & collar line
      c.strokeStyle = '#fde047';
      c.lineWidth = Math.max(0.9, 1.1 * sc);
      c.beginPath();
      c.moveTo(x - 2.2 * sc, y - 2.4 * sc);
      c.lineTo(x, y + 1 * sc);
      c.lineTo(x + 2.2 * sc, y - 2.4 * sc);
      c.moveTo(x, y + 1 * sc);
      c.lineTo(x, y + 6.5 * sc);
      c.stroke();

      // Left arm (relaxed)
      c.strokeStyle = tunicColor;
      c.lineWidth = 2.5 * sc;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x - 4.4 * sc, y - 1.2 * sc);
      c.lineTo(x - 6.8 * sc, y + 3.2 * sc);
      c.stroke();
      c.fillStyle = '#fed7aa';
      c.beginPath();
      c.arc(x - 7 * sc, y + 3.6 * sc, 1.5 * sc, 0, Math.PI * 2);
      c.fill();

      // Right arm (raises when throwing firecracker / shooting sparks)
      const armRaised = (d.recoil || 0) > 0;
      const handX = x + 6.8 * sc;
      const handY = armRaised ? y - 4.6 * sc : y + 3.2 * sc;
      c.strokeStyle = tunicColor;
      c.lineWidth = 2.5 * sc;
      c.beginPath();
      c.moveTo(x + 4.4 * sc, y - 1.2 * sc);
      c.lineTo(handX, handY);
      c.stroke();
      c.fillStyle = '#fed7aa';
      c.beginPath();
      c.arc(handX, handY, 1.5 * sc, 0, Math.PI * 2);
      c.fill();

      if (armRaised || isBoosted) {
        c.fillStyle = armRaised ? '#ef4444' : '#fde047';
        c.beginPath();
        c.arc(handX + 0.6 * sc, handY - 1.4 * sc, (armRaised ? 2.1 : 1.5) * sc, 0, Math.PI * 2);
        c.fill();
      }

      // Head = Real TikTok circular avatar (or clean initial badge)
      drawCircularAvatar(c, d.avatarUrl, d.name, x, y - 8.2 * sc, 7.4 * sc, ringColor);

      // VIP golden crown hovering over generous viewers (>= 5 Xu), or star for real viewers
      if ((d.vipCrownTimer || 0) > 0 && !(this.state.vipSpotlight?.defenderRef === d)) {
        drawGoldenCrown(c, x, y - 18.2 * sc, 11.5 * sc, 7.5 * sc);
      } else if (d.isReal) {
        c.fillStyle = '#fde047';
        c.beginPath();
        c.arc(x + 5.6 * sc, y - 13.8 * sc, 2.0 * sc, 0, Math.PI * 2);
        c.fill();
      }

      c.restore();
    }

    // Pass 2: Draw clean non-overlapping nameplates (never covering another chibi face)
    const ranked = [...positioned].sort((a, b) => {
      const realDiff = (b.d.isReal ? 1 : 0) - (a.d.isReal ? 1 : 0);
      if (realDiff !== 0) return realDiff;
      const boostDiff = (b.d.boostTimer > 0 ? 1 : 0) - (a.d.boostTimer > 0 ? 1 : 0);
      if (boostDiff !== 0) return boostDiff;
      return (b.d.lastActiveAt || 0) - (a.d.lastActiveAt || 0);
    });

    const maxLabels = positioned.length <= 12 ? positioned.length : 10;
    const placedPills = [];
    c.save();
    c.font = "600 7.4px 'Be Vietnam Pro', sans-serif";
    c.textAlign = 'center';
    c.textBaseline = 'middle';

    for (const item of ranked) {
      if (placedPills.length >= maxLabels) break;
      const { d, x, y, sc } = item;
      if (this.state.vipSpotlight?.defenderRef === d) continue;
      const label = d.name.length > 9 ? `${d.name.slice(0, 8)}…` : d.name;
      const tw = Math.ceil(c.measureText(label).width);
      const pillW = tw + 8;
      const pillH = 11;
      const candidateYs = [y + 12.2 * sc, y - 27 * sc];

      for (const pillY of candidateYs) {
        const pillLeft = x - pillW / 2;
        const pillRight = x + pillW / 2;
        const pillBottom = pillY + pillH;

        const hitsVillager = positioned.some((other) => {
          if (other.d === d) return false;
          const oxLeft = other.x - 8 * other.sc;
          const oxRight = other.x + 8 * other.sc;
          const oyTop = other.y - 16 * other.sc;
          const oyBottom = other.y + 10.5 * other.sc;
          return pillRight > oxLeft && pillLeft < oxRight && pillBottom > oyTop && pillY < oyBottom;
        });
        if (hitsVillager) continue;

        const hitsPill = placedPills.some(
          (p) => pillRight + 3 > p.left && pillLeft - 3 < p.right && pillBottom + 2 > p.top && pillY - 2 < p.bottom
        );
        if (hitsPill) continue;

        placedPills.push({ left: pillLeft, right: pillRight, top: pillY, bottom: pillBottom });
        const isBoosted = d.boostTimer > 0 || s.fireBoostTimer > 0;
        c.fillStyle = 'rgba(10, 10, 16, 0.86)';
        c.strokeStyle = isBoosted ? 'rgba(253, 224, 71, 0.55)' : 'rgba(255, 255, 255, 0.18)';
        c.lineWidth = 0.8;
        roundRect(c, pillLeft, pillY, pillW, pillH, 5.5);
        c.fill();
        c.stroke();

        c.fillStyle = isBoosted ? '#fef08a' : '#f4f4f5';
        c.fillText(label, x, pillY + pillH / 2 + 0.5);
        break;
      }
    }
    c.restore();
  }

  drawRealisticEnemy(e) {
    const c = this.ctx;
    const SPRITE_CFG = {
      traffic: { key: 'enemy-traffic', maxW: 52, maxH: 52, shadowR: 18 },
      deadline: { key: 'enemy-deadline', maxW: 48, maxH: 48, shadowR: 16 },
      bill: { key: 'enemy-bill', maxW: 48, maxH: 48, shadowR: 16 },
      auntie: { key: 'boss-auntie', maxW: 90, maxH: 90, shadowR: 28 },
      kpi: { key: 'boss-kpi', maxW: 90, maxH: 90, shadowR: 28 },
      mecha_nian: { key: 'boss-mecha-nian', maxW: 108, maxH: 108, shadowR: 34 }
    };
    const cfg = SPRITE_CFG[e.kind] || { key: 'enemy-bill', maxW: 48, maxH: 48, shadowR: e.radius };
    const spriteImg = getSprite(cfg.key);

    c.save();
    c.fillStyle = 'rgba(0, 0, 0, 0.52)';
    c.beginPath();
    c.ellipse(e.x, e.y + (spriteImg ? cfg.maxH * 0.42 : e.radius * 0.85), cfg.shadowR, cfg.shadowR * 0.36, 0, 0, Math.PI * 2);
    c.fill();

    c.translate(e.x, e.y);

    if (e.kind === 'traffic') {
      const beam = c.createLinearGradient(0, 10, 0, 44);
      beam.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
      beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(-6, 10); c.lineTo(6, 10); c.lineTo(18, 44); c.lineTo(-18, 44);
      c.closePath(); c.fill();
    } else if (e.kind === 'auntie') {
      const bossAura = c.createRadialGradient(0, 0, 14, 0, 0, 52);
      bossAura.addColorStop(0, 'rgba(244, 114, 182, 0.26)');
      bossAura.addColorStop(1, 'rgba(244, 114, 182, 0)');
      c.fillStyle = bossAura;
      c.beginPath(); c.arc(0, 0, 52, 0, Math.PI * 2); c.fill();

      const flashBeam = c.createLinearGradient(14, 4, 26, 75);
      flashBeam.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
      flashBeam.addColorStop(1, 'rgba(255, 255, 255, 0)');
      c.fillStyle = flashBeam;
      c.beginPath();
      c.moveTo(10, 4); c.lineTo(18, 4); c.lineTo(34, 68); c.lineTo(-8, 68);
      c.closePath(); c.fill();
    } else if (e.kind === 'kpi') {
      const bossAura = c.createRadialGradient(0, 0, 14, 0, 0, 52);
      bossAura.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
      bossAura.addColorStop(1, 'rgba(56, 189, 248, 0)');
      c.fillStyle = bossAura;
      c.beginPath(); c.arc(0, 0, 52, 0, Math.PI * 2); c.fill();
    } else if (e.kind === 'mecha_nian') {
      const bossAura = c.createRadialGradient(0, 0, 16, 0, 0, 62);
      bossAura.addColorStop(0, 'rgba(239, 68, 68, 0.34)');
      bossAura.addColorStop(1, 'rgba(239, 68, 68, 0)');
      c.fillStyle = bossAura;
      c.beginPath(); c.arc(0, 0, 62, 0, Math.PI * 2); c.fill();
    }

    if (spriteImg) {
      c.save();
      const rot = e.kind === 'deadline' ? Math.sin(e.wobble) * 0.14 : Math.sin(e.wobble) * 0.04;
      const bobY = Math.sin(e.wobble * 1.4) * 1.6;
      c.rotate(rot);
      drawCenteredSprite(c, spriteImg, 0, bobY, cfg.maxW, cfg.maxH, e.hitFlash);
      c.restore();
    } else if (e.kind === 'traffic') {
      c.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#991b1b';
      roundRect(c, -9, -12, 18, 22, 6); c.fill();
      c.fillStyle = '#fef08a';
      c.beginPath(); c.arc(0, 9, 3.2, 0, Math.PI * 2); c.fill();
    } else if (e.kind === 'deadline') {
      c.rotate(Math.sin(e.wobble) * 0.12);
      c.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#f8fafc';
      roundRect(c, -12, -14, 24, 28, 3); c.fill();
      c.fillStyle = '#dc2626';
      c.fillRect(-9, -8, 18, 6);
    } else if (e.kind === 'bill') {
      c.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#fef3c7';
      roundRect(c, -14, -10, 28, 20, 3); c.fill();
      c.fillStyle = '#b91c1c';
      c.beginPath(); c.arc(0, 1, 3.5, 0, Math.PI * 2); c.fill();
    } else {
      c.fillStyle = e.hitFlash > 0 ? '#ffffff' : (e.kind === 'kpi' ? '#0f172a' : (e.kind === 'auntie' ? '#3b0764' : '#7f1d1d'));
      c.beginPath(); c.arc(0, 0, e.radius, 0, Math.PI * 2); c.fill();
    }

    const barW = Math.max(e.radius * 2, spriteImg ? cfg.maxW * 0.62 : e.radius * 2);
    const by = spriteImg ? -(cfg.maxH * 0.48) - 8 : -e.radius - 10;
    c.fillStyle = 'rgba(0, 0, 0, 0.78)';
    roundRect(c, -barW / 2, by, barW, 4.5, 2.2); c.fill();
    c.fillStyle = e.kind === 'kpi' ? '#38bdf8' : (e.kind === 'auntie' ? '#f472b6' : '#ef4444');
    roundRect(c, -barW / 2, by, barW * Math.max(0, e.hp / e.maxHp), 4.5, 2.2); c.fill();

    if (e.avatarUrl) {
      drawCircularAvatar(c, e.avatarUrl, e.summonerName || e.name, -barW / 2 - 11, by - 2, 8.5, '#f472b6');
    }

    const fontSize = e.radius > 20 ? 9.5 : 8;
    c.font = `700 ${fontSize}px 'Be Vietnam Pro', sans-serif`;
    const nw = Math.ceil(c.measureText(e.name).width) + 12;
    const nh = fontSize + 5;
    c.fillStyle = 'rgba(10, 10, 16, 0.78)';
    roundRect(c, -nw / 2, by - nh - 2, nw, nh, 6);
    c.fill();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#f8fafc';
    c.fillText(e.name, 0, by - nh / 2 - 1.5);

    c.restore();
  }

  drawSpeechAttackBubble(b) {
    const c = this.ctx;
    c.save();
    c.font = "700 10.5px 'Be Vietnam Pro', sans-serif";
    const tw = c.measureText(b.text).width + 18;
    const isNian = b.theme === 'nian';
    const isKpi = b.theme === 'kpi';
    c.fillStyle = isNian ? 'rgba(127, 29, 29, 0.94)' : (isKpi ? 'rgba(12, 74, 110, 0.92)' : 'rgba(255, 255, 255, 0.94)');
    c.strokeStyle = isNian ? '#fbbf24' : (isKpi ? '#38bdf8' : '#f472b6');
    c.lineWidth = isNian ? 1.8 : 1.4;
    roundRect(c, b.x - tw / 2, b.y - 12, tw, 24, 12);
    c.fill();
    c.stroke();

    c.fillStyle = isNian ? '#fef3c7' : (isKpi ? '#e0f2fe' : '#18181b');
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(b.text, b.x, b.y);
    c.restore();
  }

  drawRealisticLion(l) {
    const c = this.ctx;
    const lionImg = getSprite('summon-lion');
    c.save();
    for (let i = l.trail.length - 1; i >= 1; i--) {
      const pt = l.trail[i];
      const alpha = Math.max(0.15, 0.7 - i * 0.06);
      const r = Math.max(4, 14 - i * 0.9);
      c.fillStyle = i % 2 === 0 ? `rgba(185, 28, 28, ${alpha})` : `rgba(217, 119, 6, ${alpha})`;
      c.beginPath();
      c.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      c.fill();
    }

    c.translate(l.x, l.y);
    const aura = c.createRadialGradient(0, 0, 10, 0, 0, 44);
    aura.addColorStop(0, 'rgba(251, 191, 36, 0.45)');
    aura.addColorStop(1, 'rgba(251, 191, 36, 0)');
    c.fillStyle = aura;
    c.beginPath(); c.arc(0, 0, 44, 0, Math.PI * 2); c.fill();

    if (lionImg) {
      c.save();
      c.rotate(Math.sin(l.angle) * 0.08);
      drawCenteredSprite(c, lionImg, 0, Math.sin(l.angle * 2) * 2, 82, 82);
      c.restore();
    } else {
      c.fillStyle = '#b91c1c';
      c.strokeStyle = '#fde047';
      c.lineWidth = 2.8;
      c.beginPath(); c.arc(0, 0, 23, 0, Math.PI * 2); c.fill(); c.stroke();
    }

    const label = `Lân • ${l.owner}`;
    c.font = "700 9.5px 'Be Vietnam Pro', sans-serif";
    const lw = Math.ceil(c.measureText(label).width) + 12;
    const labelY = -44;
    if (l.avatarUrl) {
      drawCircularAvatar(c, l.avatarUrl, l.owner, -lw / 2 - 11, labelY, 8.5, '#fde047');
    }
    c.fillStyle = 'rgba(18, 10, 12, 0.85)';
    c.strokeStyle = 'rgba(253, 224, 71, 0.65)';
    c.lineWidth = 1;
    roundRect(c, -lw / 2, labelY - 7.5, lw, 15, 7.5);
    c.fill();
    c.stroke();
    c.fillStyle = '#fef08a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, 0, labelY + 0.5);
    c.restore();
  }

  drawRealisticCarp(cp, t) {
    const c = this.ctx;
    const carpImg = getSprite('summon-carp');
    const ang = Math.atan2(cp.vy, cp.vx);
    c.save();
    c.translate(cp.x, cp.y);
    c.rotate(ang);

    const plume = c.createLinearGradient(-22, 0, -68, 0);
    plume.addColorStop(0, 'rgba(186, 230, 253, 0.92)');
    plume.addColorStop(0.5, 'rgba(56, 189, 248, 0.55)');
    plume.addColorStop(1, 'rgba(56, 189, 248, 0)');
    c.fillStyle = plume;
    c.beginPath();
    c.moveTo(-22, -7); c.lineTo(-68 - Math.sin(t * 25) * 8, 0); c.lineTo(-22, 7);
    c.closePath(); c.fill();

    if (carpImg) {
      if (Math.abs(ang) > Math.PI / 2) {
        c.scale(1, -1);
      }
      drawCenteredSprite(c, carpImg, 0, 0, 78, 56);
    } else {
      const bodyG = c.createLinearGradient(0, -12, 0, 12);
      bodyG.addColorStop(0, '#fde047');
      bodyG.addColorStop(1, '#f97316');
      c.fillStyle = bodyG;
      c.beginPath();
      c.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    c.save();
    const label = `Cá Chép • ${cp.owner}`;
    c.font = "700 9.5px 'Be Vietnam Pro', sans-serif";
    const lw = Math.ceil(c.measureText(label).width) + 12;
    const labelY = cp.y - 32;
    if (cp.avatarUrl) {
      drawCircularAvatar(c, cp.avatarUrl, cp.owner, cp.x - lw / 2 - 11, labelY, 8.5, '#38bdf8');
    }
    c.fillStyle = 'rgba(10, 16, 28, 0.85)';
    c.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    c.lineWidth = 1;
    roundRect(c, cp.x - lw / 2, labelY - 7.5, lw, 15, 7.5);
    c.fill();
    c.stroke();
    c.fillStyle = '#bae6fd';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, cp.x, labelY + 0.5);
    c.restore();
  }

  drawRealisticEnvelope(env) {
    const c = this.ctx;
    const envImg = getSprite('item-envelope');
    c.save();
    c.translate(env.x, env.y);
    c.rotate(Math.sin(env.sway) * 0.2);

    const glow = c.createRadialGradient(0, 0, 2, 0, 0, 22);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.35)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    c.fillStyle = glow;
    c.beginPath(); c.arc(0, 0, 22, 0, Math.PI * 2); c.fill();

    if (envImg) {
      drawCenteredSprite(c, envImg, 0, 0, 38, 46);
    } else {
      const g = c.createLinearGradient(-10, -14, 10, 14);
      g.addColorStop(0, '#dc2626');
      g.addColorStop(1, '#991b1b');
      c.fillStyle = g;
      c.strokeStyle = '#fcd34d';
      c.lineWidth = 1.4;
      roundRect(c, -10, -14, 20, 28, 3);
      c.fill(); c.stroke();
      c.fillStyle = '#fde047';
      c.beginPath(); c.arc(0, 4, 5.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#991b1b';
      c.font = "800 7px 'Be Vietnam Pro', sans-serif";
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('LỘC', 0, 4.5);
    }
    c.restore();
  }
}
