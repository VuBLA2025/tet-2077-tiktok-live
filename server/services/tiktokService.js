import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';
import { getGiftConfig, resolveChatCommand, resolveGift } from '../config/giftMap.js';
import { buildAvatarProxyPath } from './avatarProxy.js';
import { GiftCatalog, normalizeGift } from './giftCatalog.js';
import { GiftTracker } from './giftTracker.js';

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
    this.catalog = new GiftCatalog();
    this.gifts = new GiftTracker();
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

  /** Name, price and icon to show for each action, from the connected room when there is one. */
  getLegend() {
    return this.catalog.legend(getGiftConfig());
  }

  emitLegend() {
    this.io.emit('gift:legend', this.getLegend());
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
      this.catalog.setRoomGifts(conn.availableGifts);
      this.emitLegend();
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

    for (const [event, action] of [[WebcastEvent.FOLLOW, 'follow'], [WebcastEvent.SHARE, 'share']]) {
      conn.on(event, (data) => {
        if (this.connection !== conn) return;
        const user = extractUser(data);
        this.io.emit('game:action', {
          action,
          user: user.nickname,
          uniqueId: user.uniqueId,
          avatarUrl: user.avatarUrl,
          coins: 0,
          source: 'tiktok'
        });
      });
    }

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
      // The room's gift list (raw JSON) and the message itself (protobuf) each describe the gift; either may be missing.
      const listed = normalizeGift(data?.extendedGiftInfo);
      const sent = normalizeGift(data?.gift);
      const giftId = Number(data?.giftId || listed?.id || sent?.id || 0);
      const giftName = listed?.name || sent?.name || `Gift #${giftId || '?'}`;
      const unitCoins = Math.max(1, listed?.coins || sent?.coins || 1);

      const { delta, combo } = this.gifts.track({
        msgId: String(data?.common?.msgId || ''),
        userId: user.uniqueId,
        giftId,
        groupId: String(data?.groupId || ''),
        repeatCount: data?.repeatCount,
        repeatEnd: data?.repeatEnd === 1 || data?.repeatEnd === true,
        streakable: Boolean((listed || sent)?.streakable)
      });
      if (delta === 0) return;

      this.io.emit('game:action', {
        ...resolveGift({ giftName, giftId, diamondCount: unitCoins }),
        user: user.nickname,
        uniqueId: user.uniqueId,
        avatarUrl: user.avatarUrl,
        coins: unitCoins * delta,
        count: delta,
        comboCount: combo,
        giftName,
        giftIcon: buildAvatarProxyPath(listed?.icon || sent?.icon) || '',
        giftId,
        source: 'tiktok'
      });
    });
  }

  async disconnect() {
    const conn = this.connection;
    this.connection = null;
    this.gifts.reset();
    if (this.catalog.room.size > 0) {
      this.catalog.clear();
      this.emitLegend();
    }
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
