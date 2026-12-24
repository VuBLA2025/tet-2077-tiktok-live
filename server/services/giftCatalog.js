import { buildAvatarProxyPath } from './avatarProxy.js';

const ICON_BASE = 'https://p16-webcast.tiktokcdn.com/img/';

/**
 * Names, prices and icons read from TikTok's Vietnamese gift list in December 2026.
 * Used before a room is connected; the connected room's own list always wins.
 */
const KNOWN_GIFTS = [
  [5655, 'Rose', 1, 'maliva/webcast-va/eba3a9bb85c33e017f3648eaf88d7189~tplv-obj.webp'],
  [5269, 'TikTok', 1, 'maliva/webcast-va/802a21ae29f9fae5abe3693de9f874bd~tplv-obj.webp'],
  [6064, 'GG', 1, 'maliva/webcast-va/3f02fa9594bd1495ff4e8aa5ae265eef~tplv-obj.webp'],
  [5827, 'Ice Cream Cone', 1, 'maliva/webcast-va/968820bc85e274713c795a6aef3f7c67~tplv-obj.webp'],
  [5487, 'Finger Heart', 5, 'maliva/webcast-va/a4c4dc437fd3a6632aba149769491f49.png~tplv-obj.webp'],
  [8913, 'Rosa', 10, 'maliva/webcast-va/eb77ead5c3abb6da6034d3cf6cfeb438~tplv-obj.webp'],
  [9947, 'Friendship Necklace', 10, 'maliva/webcast-va/resource/e033c3f28632e233bebac1668ff66a2f.png~tplv-obj.webp'],
  [5658, 'Perfume', 20, 'maliva/webcast-va/20b8f61246c7b6032777bb81bf4ee055~tplv-obj.webp'],
  [5879, 'Doughnut', 30, 'maliva/webcast-va/4e7ad6bdf0a1d860c538f38026d4e812~tplv-obj.webp'],
  [5659, 'Paper Crane', 99, 'alisg/webcast-sg/0f158a08f7886189cdabf496e8a07c21~tplv-obj.webp'],
  [6427, 'Hat and Mustache', 99, 'maliva/webcast-va/2f1e4f3f5c728ffbfa35705b480fdc92~tplv-obj.webp'],
  [6104, 'Cap', 99, 'maliva/webcast-va/6c2ab2da19249ea570a2ece5e3377f04~tplv-obj.webp'],
  [5660, 'Hand Heart', 100, 'alisg/webcast-sg/resource/374dfe46d5b09ce1db19be06202d34f5.png~tplv-obj.webp'],
  [5585, 'Confetti', 100, 'alisg/webcast-sg/resource/472bf660b0804bb37f616d173edb8a9d.png~tplv-obj.webp'],
  [5509, 'Sunglasses', 199, 'alisg/webcast-sg/08af67ab13a8053269bf539fd27f3873.png~tplv-obj.webp'],
  [6007, 'Boxing Gloves', 299, 'maliva/webcast-va/9f8bd92363c400c284179f6719b6ba9c~tplv-obj.webp'],
  [6267, 'Corgi', 299, 'maliva/webcast-va/148eef0884fdb12058d1c6897d1e02b9~tplv-obj.webp'],
  [7168, 'Money Gun', 500, 'maliva/webcast-va/e0589e95a2b41970f0f30f6202f5fce6~tplv-obj.webp'],
  [5897, 'Swan', 699, 'maliva/webcast-va/97a26919dbf6afe262c97e22a83f4bf1~tplv-obj.webp'],
  [11046, 'Galaxy', 1000, 'maliva/webcast-va/resource/79a02148079526539f7599150da9fd28.png~tplv-obj.webp'],
  [6090, 'Fireworks', 1088, 'maliva/webcast-va/9494c8a0bc5c03521ef65368e59cc2b8~tplv-obj.webp'],
  [6149, 'Interstellar', 10000, 'maliva/webcast-va/8520d47b59c202a4534c1560a355ae06~tplv-obj.webp'],
  [6369, 'Lion', 29999, 'maliva/webcast-va/4fb89af2082a290b37d704e20f4fe729~tplv-obj.webp'],
  [9072, 'TikTok Universe', 44999, 'maliva/webcast-va/8f471afbcebfda3841a6cc515e381f58~tplv-obj.webp']
].map(([id, name, coins, icon]) => ({ id, name, coins, icon: ICON_BASE + icon }));

/** The gift list is raw JSON (`diamond_count`), live messages are protobuf (`diamondCount`): read both. */
export function normalizeGift(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const icon = [raw.icon?.url_list, raw.icon?.urlList, raw.image?.url_list, raw.image?.urlList].map((l) => l?.[0]).find((u) => typeof u === 'string' && u.startsWith('https://'));
  return {
    id: Number(raw.id) || 0,
    name: String(raw.name || '').trim(),
    coins: Math.max(0, Math.round(Number(raw.diamond_count ?? raw.diamondCount) || 0)),
    streakable: Number(raw.type) === 1 || Boolean(raw.combo),
    icon: icon || ''
  };
}

const keyOf = (name) => String(name || '').trim().toLowerCase();

export class GiftCatalog {
  constructor() {
    this.known = new Map(KNOWN_GIFTS.map((g) => [keyOf(g.name), g]));
    this.clear();
  }

  clear() { this.room = new Map(); }

  setRoomGifts(list) {
    this.clear();
    if (!Array.isArray(list)) return;
    for (const raw of list) {
      const gift = normalizeGift(raw);
      if (!gift?.name || gift.coins <= 0) continue;
      const key = keyOf(gift.name);
      if (!this.room.has(key)) this.room.set(key, gift);
    }
  }

  /** The gift to advertise for each action: the first configured one that viewers of this room can really send. */
  legend(config) {
    const items = {};
    for (const [action, rule] of Object.entries(config.gifts)) {
      const names = rule.names.map(keyOf);
      const inRoom = names.map((n) => this.room.get(n)).find(Boolean);
      const known = names.map((n) => this.known.get(n)).find(Boolean);
      const gift = inRoom || known;
      items[action] = gift
        ? { gift: gift.name, coins: gift.coins, icon: buildAvatarProxyPath(gift.icon) || '', inRoom: Boolean(inRoom) }
        : { gift: rule.names[0] || 'Quà bất kỳ', coins: rule.minDiamonds, icon: '', inRoom: false };
    }
    return { source: this.room.size > 0 ? 'room' : 'default', items };
  }
}
