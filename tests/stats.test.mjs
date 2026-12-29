import test from 'node:test';
import assert from 'node:assert/strict';
import {streak, totals, weekKey} from '../ride/stats.js';

const ride = (date, km = 20) => ({start: new Date(date + 'T18:00:00').getTime(), km, seconds: 3600, ascent: 100, kj: 600});
const at = date => new Date(date + 'T12:00:00').getTime();

test('weeks run Monday to Sunday', () => { assert.equal(weekKey(at('2027-01-03')), '2026-12-28'); assert.equal(weekKey(at('2027-01-04')), '2027-01-04'); });
test('starts at 134 and this week is still open', () => assert.equal(streak([], at('2026-12-29')), 134));
test('a ride adds one week, only once', () => assert.equal(streak([ride('2026-12-29'), ride('2026-12-31')], at('2027-01-01')), 135));
test('under 2 km does not count', () => assert.equal(streak([ride('2026-12-29', 1.9)], at('2026-12-30')), 134));
test('a missed week resets', () => assert.equal(streak([], at('2027-01-04')), 0));
test('totals carry on from Zwift', () => { const t = totals([ride('2026-12-29')], at('2026-12-30')); assert.equal(t.km, 13424); assert.equal(t.hours, 461); assert.equal(t.elevation, 95087); assert.equal(t.slices, 838); assert.equal(t.weekKm, 20); });
