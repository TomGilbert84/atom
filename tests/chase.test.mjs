import test from 'node:test';
import assert from 'node:assert/strict';
import {newChase, stepChase, yetiWatts, START_GAP, MAX_GAP} from '../ride/chase.js';
import {stepSpeed} from '../ride/physics.js';

function ride(power, watts, seconds, chase = newChase()) {
  let v = 8, catches = 0;
  for (let t = 0; t < seconds; t++) {
    v = stepSpeed(v, power, 0, 88, 1);
    if (stepChase(chase, {riderSpeed: v, power, watts, grade: 0, mass: 88, dt: 1})) catches++;
  }
  return {chase, catches};
}

test('pull away when stronger, caught when weaker', () => {
  assert.equal(ride(250, 170, 600).chase.gap, MAX_GAP);
  assert.ok(ride(140, 170, 600).catches >= 1);
});
test('head start protects the first 30 seconds', () => assert.equal(ride(50, 200, 30).chase.gap, START_GAP));
test('stopping only counts one catch', () => assert.equal(ride(0, 170, 900).catches, 1));
test('follows workout target, falls back to FTP', () => {
  assert.equal(yetiWatts('steady', 265, 200), 184);
  assert.equal(yetiWatts('steady', 200, 0), 130);
});
