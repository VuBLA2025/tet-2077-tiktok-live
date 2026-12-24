// TikTok reports a gift combo as a running total ("x1", "x2", "x3"…) and may repeat or skip messages.
// The tracker turns that into "how many items does this message add", so effects fire while the
// viewer is still tapping and every coin is counted exactly once.

const STREAK_GAP_MS = 10_000;
const ECHO_MS = 1_500;
const FORGET_MS = 5 * 60_000;
const MAX_MESSAGE_IDS = 3000;

export class GiftTracker {
  constructor({ now = () => Date.now() } = {}) {
    this.now = now;
    this.reset();
  }

  reset() {
    this.messageIds = new Set();
    /** @type {Map<string, { count: number, at: number, ended: boolean }>} */
    this.streaks = new Map();
  }

  /**
   * @returns {{ delta: number, combo: number }} `delta` new items (0 = nothing new), `combo` running total.
   */
  track({ msgId = '', userId = '', giftId = 0, groupId = '', repeatCount = 1, repeatEnd = false, streakable = true } = {}) {
    const now = this.now();
    const count = Math.max(1, Math.floor(Number(repeatCount) || 1));

    if (msgId && msgId !== '0') {
      if (this.messageIds.has(msgId)) return { delta: 0, combo: count };
      this.messageIds.add(msgId);
      if (this.messageIds.size > MAX_MESSAGE_IDS) this.messageIds.delete(this.messageIds.values().next().value);
    }
    if (this.streaks.size > 500) {
      for (const [key, s] of this.streaks) if (now - s.at > FORGET_MS) this.streaks.delete(key);
    }

    // A group id names one combo for good, so late or repeated messages can never be counted twice.
    if (groupId && groupId !== '0') {
      const key = `${userId}:${giftId}:${groupId}`;
      const last = this.streaks.get(key)?.count || 0;
      this.streaks.set(key, { count: Math.max(last, count), at: now, ended: repeatEnd });
      return { delta: Math.max(0, count - last), combo: Math.max(last, count) };
    }

    if (!streakable) return { delta: count, combo: count };

    // Without a group id the combo is guessed from timing and from the total going back down.
    const key = `${userId}:${giftId}`;
    const s = this.streaks.get(key);
    if (s?.ended && repeatEnd && s.count === count && now - s.at < ECHO_MS) return { delta: 0, combo: count };
    const running = s && !s.ended && now - s.at < STREAK_GAP_MS && count >= s.count;
    this.streaks.set(key, { count, at: now, ended: repeatEnd });
    return { delta: running ? count - s.count : count, combo: count };
  }
}
