import test from 'node:test';
import assert from 'node:assert/strict';
import {stepSpeed} from '../ride/physics.js';
import {gradeAt, heightAt, LENGTH} from '../ride/route.js';

const settle = (power, grade) => { let v = 0; for (let i = 0; i < 300; i++) v = stepSpeed(v, power, grade, 88, 1); return v * 3.6; };

test('same power is slower uphill', () => assert.ok(settle(180, 6) < settle(180, 0)));
test('flat speed at 180 W is plausible', () => assert.ok(settle(180, 0) > 28 && settle(180, 0) < 36));
test('no power on the flat stays still', () => assert.equal(stepSpeed(0, 0, 0, 88, 1), 0));
test('route loops back to its start height', () => assert.ok(Math.abs(heightAt(LENGTH - 0.001)) < 0.01));
test('gradient follows distance', () => { assert.equal(gradeAt(600), 3); assert.equal(gradeAt(LENGTH + 600), 3); });
