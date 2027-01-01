import test from 'node:test';
import assert from 'node:assert/strict';
import {newClock, tick} from '../ride/clock.js';

test('late ticks do not make the ride clock run slow', () => {
  const clock = newClock(0), times = [];
  for (let i = 1; i <= 480; i++) { // two minutes of 250 ms ticks, each a bit late
    const at = tick(clock, i * 250 + (i * 7) % 20);
    if (at !== null) times.push(at);
  }
  assert.ok(times.length >= 119 && times.length <= 120, String(times.length));
  assert.equal(new Set(times.map(t => Math.floor(t / 1000))).size, times.length);
});
test('a stall records one sample, not a burst', () => {
  const clock = newClock(0);
  assert.equal(tick(clock, 60000), 60000);
  assert.equal(tick(clock, 60250), null);
});
