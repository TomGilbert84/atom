import test from 'node:test';
import assert from 'node:assert/strict';
import {pointAt} from '../ride/track.js';
import {LENGTH} from '../ride/route.js';

test('the road is a closed loop of the route length', () => {
  let length = 0;
  for (let d = 0; d < LENGTH; d += 1) {
    const a = pointAt(d), b = pointAt(d + 1);
    length += Math.hypot(b.x - a.x, b.z - a.z);
  }
  assert.ok(Math.abs(length - LENGTH) < 10, String(length));
  assert.deepEqual(pointAt(LENGTH), pointAt(0));
  assert.deepEqual(pointAt(-10), pointAt(LENGTH - 10));
});
