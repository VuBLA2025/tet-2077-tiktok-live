import test from 'node:test';
import assert from 'node:assert/strict';
import { TetBanhChungGame, levelOf, plain, xpForLevel } from '../public/js/gameEngine.js';
import { seeded } from './seeded.js';

function rig(settings = {}, extra = {}) {
  const log = [];
  const game = new TetBanhChungGame({ rng: seeded(7), now: () => 0, onEvent: (type, e) => log.push([type, e]), settings, ...extra });
  const run = (seconds, each = () => {}) => {
    for (let i = 0; i < seconds * 20; i++) {
      each(i);
      game.update(1 / 20);
    }
  };
  return { game, run, seen: (type) => log.filter(([t]) => t === type).map(([, e]) => e) };
}
const who = (n) => ({ id: n, name: n });

test('chat is understood with or without accents', () => {
  assert.equal(plain('  THỦ!! '), 'thu');
  assert.equal(plain('Đáp án B.'), 'dap an b');
});

test('levels need more and more points', () => {
  assert.equal(levelOf(0), 1);
  for (const n of [2, 5, 10]) assert.equal(levelOf(xpForLevel(n)), n);
});

test('1/thủ and 2/phá choose a side', () => {
  const { game } = rig();
  game.handleChat(who('a'), 'Phá');
  assert.equal(game.viewers.get('a').team, 'chaos');
  game.handleChat(who('a'), '1');
  assert.equal(game.viewers.get('a').team, 'guard');
});

test('likes stoke the fire and fill the shared goal, which bursts', () => {
  const { game, seen } = rig({ likeGoal: 30 });
  const before = game.fire;
  game.handleLike(who('a'), 10);
  assert.ok(game.fire > before);
  game.handleLike(who('b'), 20);
  assert.equal(seen('burst').length, 1);
  assert.equal(game.goal.value, 0);
  assert.ok(game.goal.target > 30);
});

test('coins are added up exactly, whatever the combo total says', () => {
  const { game } = rig();
  for (let i = 1; i <= 5; i++) game.handleGift(who('a'), { action: 'firecracker', coins: 1, count: 1, comboCount: i });
  game.handleGift(who('b'), { action: 'dragon', coins: 1000, count: 1 });
  assert.equal(game.totalCoins, 1005);
  assert.equal(game.viewers.get('a').coins, 5);
  assert.equal(game.thrones.guard.name, 'b');
});

test('an unassigned gift helps the side its sender plays for', () => {
  const { game, seen } = rig();
  game.handleGift(who('a'), { action: 'firecracker', twin: 'traffic_rush', coins: 1 });
  game.handleChat(who('b'), '2');
  game.handleGift(who('b'), { action: 'firecracker', twin: 'traffic_rush', coins: 1 });
  assert.deepEqual(seen('gift').map((e) => e.action), ['firecracker', 'traffic_rush']);
});

test('every paid gift changes the game', () => {
  const state = (g) => JSON.stringify([g.hp, g.cook, g.fire, g.shots.length, g.enemies.length, g.summons.length, g.shieldT, g.blackoutT, g.enemies.map((e) => e.hp)]);
  for (const action of ['firecracker', 'lion', 'carp', 'fireworks', 'dragon', 'traffic_rush', 'auntie', 'boss_kpi', 'mecha_nian', 'blackout']) {
    const { game, run } = rig();
    run(25);
    const before = state(game);
    game.handleGift(who('a'), { action, coins: 10, count: 1 });
    assert.notEqual(state(game), before, action);
  }
});

test('a huge combo stays within the limits of the stage', () => {
  const { game, run } = rig();
  for (const action of ['firecracker', 'traffic_rush', 'lion', 'dragon', 'mecha_nian']) game.handleGift(who('a'), { action, coins: 9999, count: 999 });
  run(20, () => {
    assert.ok(game.enemies.length <= 45);
    assert.ok(game.shots.length <= 95);
    assert.ok(game.hp >= 0 && game.hp <= game.maxHp && game.cook >= 0 && game.cook <= 100);
  });
});

test('SOS opens when the pot is nearly broken and likes can close it', () => {
  const { game, run, seen } = rig();
  game.hp = game.maxHp * 0.31;
  game.hitPot(game.maxHp * 0.03, 0, 'bubble');
  assert.deepEqual(seen('sos').map((e) => e.state), ['on']);
  run(12, (i) => { if (i % 10 === 0) game.handleLike(who(`v${i % 4}`), 8); });
  assert.deepEqual(seen('sos').map((e) => e.state), ['on', 'saved']);
});

test('the quiz takes one answer per viewer and crowns the fastest right one', () => {
  const { game, run, seen } = rig();
  assert.equal(game.openQuiz(true), true);
  const right = game.quiz.options.find((o) => o.right).k;
  const wrong = 'ABC'.split('').find((k) => k !== right);
  game.handleChat(who('slow'), wrong);
  game.handleChat(who('slow'), right);
  game.handleChat(who('fast'), right.toLowerCase());
  run(26);
  const end = seen('quiz').find((e) => e.phase === 'reveal').quiz;
  assert.equal(end.ok, 1);
  assert.equal(end.fastest.name, 'fast');
  assert.ok(game.viewers.get('fast').xp > game.viewers.get('slow').xp);
});

test('a fortune is drawn once per cooldown, a follow is rewarded once', () => {
  const { game, seen, run } = rig();
  game.handleChat(who('a'), 'cho em xin lộc');
  game.handleChat(who('a'), 'lộc');
  run(6);
  assert.equal(seen('fortune').length, 1);
  game.handleFollow(who('a'));
  game.handleFollow(who('a'));
  assert.equal(seen('follow').length, 1);
});

test('a full round ends, names its Top 3 and starts the next night', () => {
  const { game, run, seen } = rig({ roundDuration: 60 });
  for (const [n, coins] of [['a', 30], ['b', 99], ['c', 5], ['d', 1]]) game.handleGift(who(n), { action: 'lion', coins });
  for (let i = 0; i < 40 && game.phase === 'cooking'; i++) run(10);
  assert.notEqual(game.phase, 'cooking');
  if (game.result.win) assert.deepEqual(game.result.top3.map((v) => v.name), ['b', 'a', 'c']);
  run(17);
  assert.equal(game.phase, 'cooking');
  assert.equal(seen('round').length, 2);
  assert.equal(game.viewers.get('b').coins, 99);
  assert.equal(game.viewers.get('b').roundCoins, 0);
});

test('the yard holds 50 villagers and never seats anybody twice', () => {
  const { game } = rig();
  for (let i = 0; i < 120; i++) game.handleLike(who(`v${i}`), 1);
  const seated = game.slots.filter(Boolean);
  assert.equal(seated.length, 50);
  assert.equal(new Set(seated).size, 50);
});

test('coins and levels survive a reload, a new session forgets them', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const { game } = rig({}, { storage });
  game.handleGift(who('a'), { action: 'carp', coins: 99 });
  game.saveSession();
  const again = rig({}, { storage }).game;
  assert.equal(again.totalCoins, 99);
  assert.equal(again.viewers.get('a').level, game.viewers.get('a').level);
  again.resetSession();
  assert.equal(rig({}, { storage }).game.totalCoins, 0);
});

test('turning the bot off leaves no fake people behind', () => {
  const { game, run } = rig({ autoLive: true, botSpeed: 'fast' });
  run(30);
  assert.ok([...game.viewers.values()].some((v) => v.bot));
  game.applySettings({ autoLive: false });
  assert.ok(![...game.viewers.values()].some((v) => v.bot));
  assert.ok(game.slots.every((s) => !s));
});
