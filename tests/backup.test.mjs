import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBackup, readBackup} from '../ride/backup.js';

const ride = start => ({start, seconds: 1800, km: 15, ascent: 100});

test('round trip merges without duplicates', () => {
  const out = readBackup(makeBackup([ride(1), ride(2)], {ftp: '270'}), [ride(2), ride(3)]);
  assert.deepEqual(out.rides.map(r => r.start), [1, 2, 3]);
  assert.equal(out.settings.ftp, '270');
});
test('rejects other files', () => {
  for (const bad of ['nope', '{}', '{"app":"atom-ride","rides":[{"km":1}]}']) assert.throws(() => readBackup(bad, []));
});
