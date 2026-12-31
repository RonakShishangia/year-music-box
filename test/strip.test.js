import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DAY, holesBetween, indexAt, layoutStrip, longestRest, noteForRow, PUNCH } from '../site/js/strip.js';

const punch = (date, time, kind = 'commit') => ({ date, time, kind, repo: 'r', title: 't', url: 'u' });
const small = layoutStrip({ year: 2026, punches: [punch('2026-01-02', '00:10'), punch('2026-01-02', '23:59'), punch('2026-01-05', '09:00')] });
const real = layoutStrip(JSON.parse(readFileSync(new URL('../site/data/year.json', import.meta.url))));

test('every day gets paper, and leap years get one more', () => {
  assert.equal(small.days.length, 365);
  assert.equal(small.length, 365 * DAY + 3 * PUNCH);
  assert.equal(layoutStrip({ year: 2028, punches: [] }).days.length, 366);
});

test('the hour picks the row, and later hours sound higher', () => {
  assert.deepEqual(small.holes.map((h) => h.row), [0, 23, 9]);
  for (let row = 1; row < 24; row++) assert.ok(noteForRow(row) > noteForRow(row - 1));
});

test('playing in any size of step sounds each hole exactly once', () => {
  for (const step of [1, 7.3, 240]) {
    let heard = 0;
    for (let x = 0; x < real.length; x += step) heard += holesBetween(real.holes, x, Math.min(x + step, real.length)).length;
    assert.equal(heard, real.holes.length);
  }
});

test('cranking backwards plays the holes in reverse', () => {
  const forwards = holesBetween(small.holes, 0, 400);
  assert.deepEqual(holesBetween(small.holes, 400, 0), forwards.toReversed());
});

test('indexAt finds the day under the comb, including both ends', () => {
  assert.equal(indexAt(small.days, -50), 0);
  assert.equal(indexAt(small.days, DAY), 1);
  assert.equal(indexAt(small.days, small.length), 364);
});

test('real data: holes stay inside their day, in order, and never overlap', () => {
  const byDate = new Map(real.days.map((d) => [d.date, d]));
  real.holes.forEach((hole, i) => {
    const day = byDate.get(hole.date);
    assert.ok(hole.x > day.x && hole.x < day.x + day.width);
    if (i) assert.ok(hole.x - real.holes[i - 1].x >= PUNCH);
  });
});

test('real data: the written copy matches the strip', () => {
  const rest = longestRest(real.days);
  assert.equal(rest.from.date, '2026-03-24');
  assert.equal(rest.to.date, '2026-10-05');
  assert.equal(rest.days, 196);
  assert.equal(real.holes.filter((h) => h.kind === 'fork' && h.date < '2026-04').length, 9);
  assert.ok(real.holes.filter((h) => h.date >= '2026-10-06').every((h) => h.kind !== 'fork'));
});

test('real data: the last three holes of the year are this project', () => {
  assert.deepEqual(real.holes.slice(-3).map((h) => h.repo), Array(3).fill('year-music-box'));
  assert.equal(real.holes.filter((h) => h.repo === 'year-music-box').length, 3);
});
