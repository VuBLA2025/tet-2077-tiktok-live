import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';
import { resolveGiftAction, resolveChatCommand } from '../config/giftMap.js';
import { buildAvatarProxyPath } from './avatarProxy.js';

function pickAvatarUrl(userObj, rawData) {
  const candidates = [
    userObj?.avatarThumb?.urlList?.[0],
    userObj?.avatarMedium?.urlList?.[0],
    userObj?.avatarLarge?.urlList?.[0],
    userObj?.profilePicture?.url?.[0],
    userObj?.profilePictureUrl,
    rawData?.profilePictureUrl
  ];
  for (const raw of candidates) {
    if (typeof raw === 'string' && raw.startsWith('https://')) {
      return buildAvatarProxyPath(raw) || '';
    }
  }
  return '';
}

function extractUser(data) {
  const u = data?.user || {};
  const uniqueId = String(u.displayId || u.uniqueId || data?.uniqueId || '').trim();
  const nickname = String(u.nickname || data?.nickname || uniqueId || 'Khách TikTok').trim();
  const avatarUrl = pickAvatarUrl(u, data);
  return {
    uniqueId: uniqueId || nickname,
    nickname,
    avatarUrl
  };
}

export class TikTokService {
  constructor(io) {
    this.io = io;
    this.connection = null;
    this.recentGiftKeys = new Map();
    this.status = {
      state: 'DISCONNECTED', // DISCONNECTED | CONNECTING | CONNECTED | ERROR
      username: '',
      roomId: '',
      viewerCount: 0,
      totalLikes: 0,
      lastError: ''
    };
  }

  getStatus() {
    return { ...this.status };
  }

  emitStatus() {
    this.io.emit('tiktok:status', this.getStatus());
  }

  isDuplicateGift(key) {
    const now = Date.now();
    for (const [k, ts] of this.recentGiftKeys.entries()) {
      if (now - ts > 1500) this.recentGiftKeys.delete(k);
    }
    const prev = this.recentGiftKeys.get(key);
    if (prev && now - prev < 600) return true;
    this.recentGiftKeys.set(key, now);
    return false;
  }

  async connect(rawUsername, { sessionId: customSessionId = '' } = {}) {
    const cleanUsername = String(rawUsername || '').trim().replace(/^@+/, '');
    if (!cleanUsername) {
      throw new Error('Vui lòng nhập TikTok @username hợp lệ.');
    }

    await this.disconnect();

    this.status = {
      state: 'CONNECTING',
      username: cleanUsername,
      roomId: '',
      viewerCount: 0,
      totalLikes: 0,
      lastError: ''
    };
    this.emitStatus();

    const sessionId = String(customSessionId || process.env.TIKTOK_SESSION_ID || '').trim();
    const options = {
      processInitialData: false,
      enableExtendedGiftInfo: true,
      fetchRoomInfoOnConnect: true,
      ...(sessionId ? { sessionId } : {})
    };

    const conn = new TikTokLiveConnection(cleanUsername, options);
    this.connection = conn;
    this.bindConnectionEvents(conn, cleanUsername);

    try {
      const stateInfo = await conn.connect();
      this.status.state = 'CONNECTED';
      this.status.roomId = String(stateInfo?.roomId || '');
      const userCount = Number(stateInfo?.roomInfo?.data?.user_count ?? stateInfo?.roomInfo?.user_count ?? 0);
      if (Number.isFinite(userCount) && userCount > 0) {
        this.status.viewerCount = userCount;
      }
      this.status.lastError = '';
      this.emitStatus();
      return this.getStatus();
    } catch (err) {
      this.status.state = 'ERROR';
      this.status.lastError = err?.message || 'Không thể kết nối phòng Live TikTok';
      this.emitStatus();
      this.connection = null;
      throw err;
    }
  }

  bindConnectionEvents(conn, username) {
    conn.on(ControlEvent.DISCONNECTED, (info) => {
      if (this.connection !== conn) return;
      this.status.state = 'DISCONNECTED';
      this.status.lastError = info?.reason || '';
      this.emitStatus();
    });

    conn.on(WebcastEvent.STREAM_END, () => {
      if (this.connection !== conn) return;
      this.status.state = 'DISCONNECTED';
      this.status.lastError = 'Phiên Live đã kết thúc';
      this.emitStatus();
    });

    conn.on(ControlEvent.ERROR, (err) => {
      if (this.connection !== conn) return;
      const msg = err?.exception?.message || err?.message || 'TikTok connector error';
      console.warn(`[tiktok:${username}]`, msg);
      this.status.lastError = msg;
      this.emitStatus();
    });

    conn.on(WebcastEvent.ROOM_USER, (data) => {
      if (this.connection !== conn) return;
      const viewers = Number(data?.total || data?.totalUser || data?.viewerCount || 0);
      if (Number.isFinite(viewers) && viewers >= 0) {
        this.status.viewerCount = viewers;
        this.emitStatus();
      }
    });

    if (WebcastEvent.MEMBER) {
      conn.on(WebcastEvent.MEMBER, (data) => {
        if (this.connection !== conn) return;
        const user = extractUser(data);
        this.io.emit('game:viewer_join', {
          user: user.nickname,
          uniqueId: user.uniqueId,
          avatarUrl: user.avatarUrl,
          source: 'tiktok'
        });
      });
    }

    conn.on(WebcastEvent.LIKE, (data) => {
      if (this.connection !== conn) return;
      const user = extractUser(data);
      const likeCount = Math.max(1, Number(data?.count || data?.likeCount || 1));
      const total = Number(data?.total || data?.totalLikeCount || 0);
      if (Number.isFinite(total) && total > this.status.totalLikes) {
        this.status.totalLikes = total;
        this.emitStatus();
      }
      this.io.emit('game:action', {
        action: 'like',
        user: user.nickname,
        uniqueId: user.uniqueId,
        avatarUrl: user.avatarUrl,
        likeCount,
        coins: 0,
        source: 'tiktok'
      });
    });

    conn.on(WebcastEvent.CHAT, (data) => {
      if (this.connection !== conn) return;
      const user = extractUser(data);
      const text = String(data?.content || data?.comment || '').trim();
      if (!text) return;

      this.io.emit('game:chat', {
        user: user.nickname,
        uniqueId: user.uniqueId,
        avatarUrl: user.avatarUrl,
        text,
        isHost: false,
        source: 'tiktok'
      });

      const cmdAction = resolveChatCommand(text);
      if (cmdAction) {
        this.io.emit('game:action', {
          action: cmdAction,
          user: user.nickname,
          uniqueId: user.uniqueId,
          avatarUrl: user.avatarUrl,
          coins: 0,
          giftName: `Lệnh ${text.split(/\s+/)[0]}`,
          source: 'tiktok-chat'
        });
      }
    });

    conn.on(WebcastEvent.GIFT, (data) => {
      if (this.connection !== conn) return;
      const user = extractUser(data);
      const giftDetails = data?.extendedGiftInfo || data?.gift || {};
      const giftId = Number(data?.giftId || giftDetails?.id || 0);
      const giftName = String(giftDetails?.name || data?.giftName || `Gift #${giftId || '?'}`);
      const unitDiamonds = Math.max(1, Number(giftDetails?.diamondCount || data?.diamondCount || 1));
      const repeatCount = Math.max(1, Number(data?.repeatCount || 1));
      const giftType = Number(giftDetails?.type ?? data?.giftType ?? 0);
      const isStreakable = giftType === 1 || Boolean(giftDetails?.combo);
      const isRepeatEnd = data?.repeatEnd === 1 || data?.repeatEnd === true;

      if (isStreakable && !isRepeatEnd) {
        this.io.emit('tiktok:streak', {
          user: user.nickname,
          avatarUrl: user.avatarUrl,
          giftName,
          repeatCount
        });
        return;
      }

      const dedupKey = `${user.uniqueId}:${giftId}:${data?.groupId || ''}:${repeatCount}`;
      if (this.isDuplicateGift(dedupKey)) return;

      const totalCoins = unitDiamonds * repeatCount;
      const action = resolveGiftAction({
        giftName,
        giftId,
        diamondCount: unitDiamonds,
        repeatCount
      });

      this.io.emit('game:action', {
        action,
        user: user.nickname,
        uniqueId: user.uniqueId,
        avatarUrl: user.avatarUrl,
        coins: totalCoins,
        giftName: repeatCount > 1 ? `${giftName} x${repeatCount}` : giftName,
        giftId,
        diamondCount: unitDiamonds,
        repeatCount,
        source: 'tiktok'
      });
    });
  }

  async disconnect() {
    const conn = this.connection;
    this.connection = null;
    if (conn) {
      try {
        await conn.disconnect();
      } catch {
        // Ignore disconnect errors on stale sockets
      }
    }
    this.status.state = 'DISCONNECTED';
    this.status.roomId = '';
    this.status.lastError = '';
    this.emitStatus();
    return this.getStatus();
  }
}
