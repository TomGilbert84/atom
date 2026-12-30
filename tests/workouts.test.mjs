import test from 'node:test';
import assert from 'node:assert/strict';
import {WORKOUTS, duration, stepAt, watts} from '../ride/workouts.js';

test('ids are unique and every step is sane', () => {
  assert.equal(new Set(WORKOUTS.map(w => w.id)).size, WORKOUTS.length);
  for (const w of WORKOUTS) for (const [sec, pct] of w.steps) assert.ok(sec > 0 && pct >= 0 && pct <= 150, w.id);
});
test('steps change on the boundary', () => {
  const w = {steps: [[60, 50], [30, 0]]};
  assert.equal(stepAt(w, 59).pct, 50); assert.equal(stepAt(w, 60).pct, 0); assert.equal(stepAt(w, 90).done, true);
  assert.equal(duration(w), 90);
});
test('targets scale with FTP and intensity', () => { assert.equal(watts(90, 200), 180); assert.equal(watts(90, 200, 105), 189); });
test('every type has a 30 minute choice', () => {
  for (const type of new Set(WORKOUTS.map(w => w.type))) assert.ok(WORKOUTS.some(w => w.type === type && duration(w) <= 1900), type);
});
test('the short sessions are exactly 30 minutes', () => { for (const w of WORKOUTS.filter(w => /30[abc]$/.test(w.id))) assert.equal(duration(w), 1800, w.id); });
