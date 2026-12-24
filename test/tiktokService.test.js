import './setup.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { WebcastEvent } from 'tiktok-live-connector';
import { TikTokService } from '../server/services/tiktokService.js';

/** A service wired to a fake TikTok connection; `sent(type)` lists what the stage received. */
function rig() {
  const log = [];
  const service = new TikTokService({ emit: (type, data) => log.push([type, data]) });
  const conn = new EventEmitter();
  service.connection = conn;
  service.bindConnectionEvents(conn, 'test');
  return { service, conn, sent: (type) => log.filter(([t]) => t === type).map(([, d]) => d) };
}
const user = { displayId: 'lan', nickname: 'Lan', avatarThumb: { urlList: ['https://p16-sign.tiktokcdn.com/a.webp'] } };
const rose = { diamond_count: 1, name: 'Rose', id: 5655, type: 1 };

test('a Rose combo adds one item per tap, not the running total', () => {
  const { conn, sent } = rig();
  for (const [i, repeatCount] of [1, 2, 3, 3].entries()) {
    conn.emit(WebcastEvent.GIFT, { user, common: { msgId: `r${i}` }, giftId: 5655, groupId: '1', repeatCount, repeatEnd: i === 3 ? 1 : 0, extendedGiftInfo: rose });
  }
  const got = sent('game:action');
  assert.deepEqual(got.map((a) => [a.action, a.coins, a.count, a.comboCount]), [['firecracker', 1, 1, 1], ['firecracker', 1, 1, 2], ['firecracker', 1, 1, 3]]);
  assert.equal(got[0].uniqueId, 'lan');
});

test('a big gift is worth its real price even without the end-of-combo flag', () => {
  const { conn, sent } = rig();
  conn.emit(WebcastEvent.GIFT, { user, common: { msgId: 'g' }, giftId: 11046, repeatCount: 1, repeatEnd: 0, extendedGiftInfo: { id: 11046, name: 'Galaxy', diamond_count: 1000, type: 2 } });
  assert.deepEqual(sent('game:action').map((a) => [a.action, a.coins, a.count]), [['dragon', 1000, 1]]);
});

test('the message alone is enough when the gift list is missing', () => {
  const { conn, sent } = rig();
  conn.emit(WebcastEvent.GIFT, { user, common: { msgId: 'g' }, giftId: 6007, repeatCount: 1, gift: { id: 6007, name: 'Boxing Gloves', diamondCount: 299, type: 2 } });
  assert.deepEqual(sent('game:action').map((a) => [a.action, a.coins]), [['mecha_nian', 299]]);
});

test('follow, share, like and chat reach the stage', () => {
  const { conn, sent } = rig();
  conn.emit(WebcastEvent.FOLLOW, { user });
  conn.emit(WebcastEvent.SHARE, { user });
  conn.emit(WebcastEvent.LIKE, { user, count: 12, total: 900 });
  conn.emit(WebcastEvent.CHAT, { user, content: ' 1 ' });
  assert.deepEqual(sent('game:action').map((a) => a.action), ['follow', 'share', 'like']);
  assert.equal(sent('game:action')[2].likeCount, 12);
  assert.equal(sent('game:chat')[0].text, '1');
  assert.equal(sent('tiktok:status').at(-1).totalLikes, 900);
});

test('events of a closed connection are ignored', async () => {
  const { service, conn, sent } = rig();
  await service.disconnect();
  conn.emit(WebcastEvent.FOLLOW, { user });
  assert.equal(sent('game:action').length, 0);
});
