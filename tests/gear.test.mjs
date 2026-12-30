import test from 'node:test';
import assert from 'node:assert/strict';
import {parseGear} from '../ride/gear.js';
import {gradeAt, LENGTH} from '../ride/route.js';

const dv = (...b) => new DataView(Uint8Array.from(b).buffer);
test('reads a gear message', () => assert.equal(parseGear(dv(0x10, 7, 0xb6, 12)), 12));
test('ignores button, short and zero messages', () => { assert.equal(parseGear(dv(0x10, 7, 0xc9, 2, 1)), null); assert.equal(parseGear(dv(1, 2)), null); assert.equal(parseGear(dv(0x10, 7, 0xb6, 0)), null); });
test('route peaks at 16%', () => assert.equal(Math.max(...Array.from({length: LENGTH}, (_, i) => gradeAt(i))), 16));
