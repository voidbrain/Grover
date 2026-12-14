import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openDb } from '../src/db.ts';
import { Store } from '../src/store.ts';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
// Invented: a fixed "now" and one probe read at a steady cadence.
const NOW = Date.UTC(2026, 5, 1, 12);

function filled(everyMs: number, days: number): Store {
  const store = new Store(openDb(':memory:'));
  for (let at = NOW - days * DAY; at <= NOW; at += everyMs)
    store.addReading({ probeId: 'ph-1', at, value: at / MINUTE });
  return store;
}

for (const [cadence, everyMs] of [
  ['5-minute', 5 * MINUTE],
  ['1-minute', MINUTE],
] as const) {
  test(`a 30-day request at ${cadence} cadence spans the whole range, newest reading included`, () => {
    const store = filled(everyMs, 30);
    const rs = store.readings('ph-1', NOW - 30 * DAY);
    assert.ok(rs.length <= 5000, `at most 5000 readings, got ${rs.length}`);
    assert.equal(rs.at(-1)?.at, NOW, 'the newest reading is the newest stored');
    assert.ok(rs[0]!.at < NOW - 29 * DAY, 'the oldest reading is from the start of the range');
    for (let i = 1; i < rs.length; i++) assert.ok(rs[i]!.at > rs[i - 1]!.at, 'oldest first');
    // Evenly spread: no gap wider than a few buckets anywhere in the range.
    const maxGap = Math.max(...rs.slice(1).map((r, i) => r.at - rs[i]!.at));
    assert.ok(maxGap <= (2 * 30 * DAY) / 5000 + everyMs, `largest gap ${maxGap} ms`);
    // Each reading keeps its own value.
    for (const r of rs) assert.equal(r.value, r.at / MINUTE);
  });
}

test('a range within the limit returns every reading', () => {
  const store = filled(5 * MINUTE, 7);
  const rs = store.readings('ph-1', NOW - 7 * DAY);
  assert.equal(rs.length, 7 * 288 + 1);
  assert.equal(rs.at(-1)?.at, NOW);
});
