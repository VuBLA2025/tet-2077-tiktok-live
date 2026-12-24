// Node 20+, run with: npm test
import './setup.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { GiftTracker } from '../server/services/giftTracker.js';
import { GiftCatalog, normalizeGift } from '../server/services/giftCatalog.js';
import { ACTION_META, DEFAULT_GIFT_CONFIG, getGiftConfig, resolveChatCommand, resolveGift, updateGiftConfig } from '../server/config/giftMap.js';

const clock = () => {
  const c = { t: 0 };
  c.now = () => c.t;
  return c;
};

test('a combo with a group id is counted item by item, once', () => {
  const g = new GiftTracker();
  const base = { userId: 'u', giftId: 5655, groupId: '77' };
  const deltas = [1, 2, 5, 5, 3, 6].map((repeatCount, i) => g.track({ ...base, msgId: `m${i}`, repeatCount, repeatEnd: i === 3 }).delta);
  assert.deepEqual(deltas, [1, 1, 3, 0, 0, 1]);
});

test('the same message delivered twice counts once', () => {
  const g = new GiftTracker();
  const msg = { msgId: 'x', userId: 'u', giftId: 1, repeatCount: 4 };
  assert.equal(g.track(msg).delta, 4);
  assert.equal(g.track(msg).delta, 0);
});

test('two viewers, two gifts and two groups never share a combo', () => {
  const g = new GiftTracker();
  assert.equal(g.track({ userId: 'a', giftId: 1, groupId: '1', repeatCount: 3 }).delta, 3);
  assert.equal(g.track({ userId: 'b', giftId: 1, groupId: '1', repeatCount: 3 }).delta, 3);
  assert.equal(g.track({ userId: 'a', giftId: 2, groupId: '1', repeatCount: 3 }).delta, 3);
  assert.equal(g.track({ userId: 'a', giftId: 1, groupId: '2', repeatCount: 3 }).delta, 3);
});

test('without a group id the combo is rebuilt from the running total', () => {
  const c = clock();
  const g = new GiftTracker({ now: c.now });
  const send = (repeatCount, repeatEnd, dt) => {
    c.t += dt;
    return g.track({ userId: 'u', giftId: 1, repeatCount, repeatEnd }).delta;
  };
  assert.deepEqual([send(1, false, 0), send(3, false, 400), send(3, true, 400), send(3, true, 300)], [1, 2, 0, 0]);
  assert.equal(send(1, false, 2000), 1, 'a new combo starts from one again');
  assert.equal(send(2, false, 20_000), 2, 'a long pause means another combo');
});

test('a large gift sent twice counts twice', () => {
  const g = new GiftTracker();
  const big = { userId: 'u', giftId: 11046, repeatCount: 1, streakable: false };
  assert.equal(g.track({ ...big, msgId: '1' }).delta, 1);
  assert.equal(g.track({ ...big, msgId: '2' }).delta, 1);
});

test('gift data is read from raw JSON and from protobuf', () => {
  assert.equal(normalizeGift({ id: 1, name: 'A', diamond_count: 99, type: 1 }).coins, 99);
  assert.equal(normalizeGift({ id: 1, name: 'A', diamondCount: 299, type: 2 }).coins, 299);
  assert.equal(normalizeGift({ id: 1, name: 'A', diamond_count: 5, type: 2 }).streakable, false);
  assert.equal(normalizeGift(null), null);
});

test('gifts resolve by id, then name, then unit price', () => {
  assert.deepEqual(resolveGift({ giftName: 'Rose', diamondCount: 1 }), { action: 'firecracker', twin: '' });
  assert.deepEqual(resolveGift({ giftName: 'Hat and Mustache', diamondCount: 99 }), { action: 'boss_kpi', twin: '' });
  assert.deepEqual(resolveGift({ giftName: 'Never Seen', diamondCount: 1 }), { action: 'firecracker', twin: 'traffic_rush' });
  assert.deepEqual(resolveGift({ giftName: 'Never Seen', diamondCount: 1500 }), { action: 'dragon', twin: 'blackout' });
  assert.deepEqual(resolveGift({}), { action: 'firecracker', twin: 'traffic_rush' });
});

test('no gift name is assigned to two effects, and every effect has a price tier', () => {
  const names = Object.values(DEFAULT_GIFT_CONFIG.gifts).flatMap((r) => r.names);
  assert.equal(new Set(names).size, names.length);
  for (const [action, meta] of Object.entries(ACTION_META)) {
    if (action === 'like') continue;
    assert.equal(DEFAULT_GIFT_CONFIG.gifts[action].side, meta.side, action);
  }
});

test('the default legend shows a real gift, price and icon for every effect', () => {
  const { source, items } = new GiftCatalog().legend(DEFAULT_GIFT_CONFIG);
  assert.equal(source, 'default');
  for (const [action, item] of Object.entries(items)) {
    assert.equal(item.coins, ACTION_META[action].defaultCoins, action);
    assert.match(item.icon, /^\/api\/avatar\?/, action);
    // The advertised price must trigger the advertised effect, on the right side.
    const got = resolveGift({ giftName: item.gift, diamondCount: item.coins });
    assert.equal(got.action, action);
  }
});

test('the connected room decides which gift is advertised', () => {
  const c = new GiftCatalog();
  c.setRoomGifts([{ id: 9, name: 'TikTok', diamond_count: 1, type: 1 }, { id: 8, name: 'Free Thing', diamond_count: 0 }]);
  const { source, items } = c.legend(DEFAULT_GIFT_CONFIG);
  assert.equal(source, 'room');
  assert.equal(items.firecracker.gift, 'TikTok');
  assert.equal(items.firecracker.inRoom, true);
  assert.equal(items.dragon.inRoom, false);
});

test('a saved gift table keeps new effects and unknown keys out', () => {
  const cfg = updateGiftConfig({ gifts: { lion: { names: ['Galaxy'], minDiamonds: 5 }, hack: { names: ['x'] } }, chatCommandsEnabled: true });
  assert.deepEqual(cfg.gifts.lion.names, ['galaxy']);
  assert.ok(cfg.gifts.dragon.names.length > 0);
  assert.equal(cfg.gifts.hack, undefined);
  assert.equal(resolveChatCommand('!rong đi nào'), 'dragon');
  updateGiftConfig({});
  assert.equal(resolveChatCommand('!rong'), null);
  assert.deepEqual(getGiftConfig(), DEFAULT_GIFT_CONFIG);
});

test('a table saved before the dragon existed keeps its own gifts', () => {
  const cfg = updateGiftConfig({ gifts: { fireworks: { names: ['galaxy'], minDiamonds: 500 } } });
  assert.ok(!cfg.gifts.dragon.names.includes('galaxy'));
  assert.equal(resolveGift({ giftName: 'Galaxy', diamondCount: 1000 }).action, 'fireworks');
  updateGiftConfig({});
});
