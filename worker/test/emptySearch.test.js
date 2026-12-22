import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { getClaimedNpisAmong, getHoldersAmong } from '../src/repos/leadsRepo.js';

const { why } = createRequire(import.meta.url)('../../docs/emptysearch.js');
const counted = (over = {}) => ({ matched: 120, unclaimed: 80, left: 0, seenCount: 78, capped: {}, suggestions: [], ...over });

test('having seen every lead is said as such, with the numbers and a way to see them again', () => {
  const w = why({ page: { excludedAsSaidNo: 2 }, insights: counted({ suggestions: [{ key: 'lastUpdatedYears', label: 'x', left: 5 }] }) });
  assert.match(w.title, /been through this whole search/);
  assert.equal(w.body, "120 match: 78 already shown to you, 40 claimed, 2 said no or aren't a fit.");
  assert.equal(w.again, true);
  assert.equal(w.suggestions.length, 1);
});

test('nothing matching, nothing left, still counting and a failed count each say something else', () => {
  assert.match(why({ insights: counted({ matched: 0, unclaimed: 0, seenCount: 0 }) }).title, /Nothing matches/);
  const taken = why({ insights: counted({ unclaimed: 0, seenCount: 0 }) });
  assert.match(taken.title, /No leads left/);
  assert.equal(taken.again, false);
  assert.match(why({ insights: null }).body, /Checking why/);
  assert.match(why({ insights: false }).body, /wider area/);
  assert.match(why({ page: { unfinished: true }, insights: counted() }).title, /Nothing new yet/);
});

test('a lookup says the business is taken, or that there is none', () => {
  assert.match(why({ lookup: true, page: { held: [{}] }, insights: { lookup: true } }).title, /This one is already taken/);
  assert.match(why({ lookup: true, page: {}, insights: { lookup: true } }).title, /No business found/);
});

const db = (answer, asked = []) => ({ from: (table) => {
  const q = { table, select: () => q, or: () => q, in: (_, list) => { asked.push([table, list.length]); q.list = list; return q; }, then: (done) => done(answer(table, q.list)) };
  return q;
} });

test('claimed leads are checked in lots that fit in one address', async () => {
  const asked = [];
  const npis = Array.from({ length: 1700 }, (_, i) => String(1000000000 + i));
  const got = await getClaimedNpisAmong(db((t, list) => ({ data: [{ npi: list[0] }], error: null }), asked), npis);
  assert.deepEqual(asked.map((a) => a[1]), [800, 800, 100]);
  assert.equal(got.size, 3);
});

test('the holder of a looked-up lead comes with a name; a free lead has none', async () => {
  const got = await getHoldersAmong(db((t) => ({ error: null, data: t === 'leads'
    ? [{ npi: '1', claimed_by: 'u1', status: 'voicemail', status_updated_at: 't', is_disconnected: false }, { npi: '2', claimed_by: null, is_disconnected: false }]
    : [{ id: 'u1', display_name: 'Ana' }] })), ['1', '2']);
  assert.deepEqual([...got], [['1', { userId: 'u1', by: 'Ana', status: 'voicemail', at: 't', disconnected: false }]]);
});
