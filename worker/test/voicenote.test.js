import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { addSpoken } = createRequire(import.meta.url)('../../docs/voicenote.js');

test('spoken words are added after what was typed, and never past the limit', () => {
  assert.equal(addSpoken('', ' spoke to  Maria '), 'Spoke to Maria');
  assert.equal(addSpoken('Owner is out', 'call in January'), 'Owner is out call in January');
  assert.equal(addSpoken('Owner is out.', 'call in January'), 'Owner is out. Call in January');
  assert.equal(addSpoken('Kept ', ''), 'Kept ');
  assert.equal(addSpoken('abc', 'defgh', 6), 'abc de');
  assert.equal(addSpoken('abc', 'defgh', -1), 'abc defgh');
});
