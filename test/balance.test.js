// Plays whole evenings in a few kinds of rooms: catches a rule change that makes the show unwinnable, trivial or endless.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TetBanhChungGame } from '../public/js/gameEngine.js';
import { seeded } from './seeded.js';

const SESSIONS = 6;
const ROUNDS = 6;

/** gifts: [action, coins, chance per second]; likes, chats: events per second for the whole room. */
function play({ people, likes = 0, chats = 0, chaos = 0, gifts = [] }) {
  const out = { rounds: 0, wins: 0, lengths: [], sos: 0, saved: 0 };
  for (let s = 0; s < SESSIONS; s++) {
    const rng = seeded(s * 977 + 5);
    let t = 0;
    let start = 0;
    let done = 0;
    const game = new TetBanhChungGame({
      rng, now: () => 0,
      onEvent: (type, e) => {
        if (type === 'round') start = t;
        if (type === 'sos') out[{ on: 'sos', saved: 'saved' }[e.state] || 'over'] += 1;
        if (type !== 'victory' && type !== 'defeat') return;
        done++;
        out.rounds++;
        out.wins += type === 'victory' ? 1 : 0;
        out.lengths.push(t - start);
      }
    });
    const who = (i) => ({ id: `u${i}`, name: `U${i}` });
    for (let i = 0; i < people; i++) {
      game.handleJoin(who(i));
      if (rng() < chaos) game.handleChat(who(i), '2');
    }
    const dt = 1 / 20;
    while (done < ROUNDS && t < 4000) {
      t += dt;
      game.update(dt);
      if (people === 0) continue;
      const any = () => who(Math.floor(rng() * people));
      const hurry = game.sosT > 0 ? 2 : 1;
      if (rng() < likes * hurry * dt) game.handleLike(any(), Math.ceil(rng() * 15));
      if (rng() < chats * dt) game.handleChat(any(), ['1', 'A', 'B', 'C', 'loc'][Math.floor(rng() * 5)]);
      for (const [action, coins, chance] of gifts) if (rng() < chance * hurry * dt) game.handleGift(any(), { action, coins });
    }
    assert.equal(done, ROUNDS, 'every round must come to an end');
  }
  out.lengths.sort((a, b) => a - b);
  out.rate = out.wins / out.rounds;
  out.median = out.lengths[Math.floor(out.lengths.length / 2)];
  return out;
}
const between = (v, lo, hi, what) => assert.ok(v >= lo && v <= hi, `${what}: ${v.toFixed(2)} is outside ${lo}..${hi}`);

test('an empty room still plays out its story', () => {
  const r = play({ people: 0 });
  between(r.rate, 0.45, 0.95, 'win rate');
  between(r.median, 200, 400, 'round length');
});

test('a small room that only taps likes wins often and sooner', () => {
  const r = play({ people: 6, likes: 0.5, chats: 0.05, chaos: 0.15 });
  between(r.rate, 0.6, 1, 'win rate');
  between(r.median, 120, 260, 'round length');
});

test('a medium room with gifts on both sides stays open', () => {
  const r = play({
    people: 25, likes: 1.6, chats: 0.3, chaos: 0.25,
    gifts: [['firecracker', 1, 0.06], ['traffic_rush', 1, 0.05], ['lion', 30, 0.006], ['auntie', 10, 0.006], ['carp', 99, 0.002], ['boss_kpi', 99, 0.002]]
  });
  between(r.rate, 0.55, 0.97, 'win rate');
  between(r.median, 100, 230, 'round length');
});

test('paying for chaos really does break the pot', () => {
  const r = play({
    people: 25, likes: 1.2, chats: 0.2, chaos: 0.5,
    gifts: [['traffic_rush', 1, 0.15], ['auntie', 10, 0.02], ['boss_kpi', 99, 0.01], ['mecha_nian', 299, 0.004], ['firecracker', 1, 0.05]]
  });
  between(r.rate, 0.15, 0.65, 'win rate');
});
