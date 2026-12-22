import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { MAX_TRIES, REST_PATTERN, lastCall, readResult, restingNpis, stillOpen, tryAgainCandidates } from '../src/lib/callResult.js';
import { summarize } from '../src/lib/annotations.js';
import { restingLeads } from '../src/repos/annotationsRepo.js';
import { listTryAgain } from '../src/repos/tryAgainRepo.js';
import { readAdvancedCriteria } from '../src/lib/searchFilters.js';

const require = createRequire(import.meta.url);
const client = require('../../docs/callresult.js');
const NOW = Date.parse('2026-12-22T17:00:00Z');
const daysAgo = (d) => new Date(NOW - d * 86_400_000).toISOString();
const note = (npi, body, d, user_id = 'me') => ({ npi, body, created_at: daysAgo(d), user_id });

test('a result is read however the team writes it', () => {
  const kinds = { 'Voicemail — left a message': 'missed', vm: 'missed', 'left a v.m': 'missed', 'Hung Up': 'missed', 'No answer': 'missed',
    'NO ORT/CGM': 'unfit', 'No ORT/CGM': 'unfit', 'no ort no cgm': 'unfit', 'no ort or cgm': 'unfit', 'no cgm no ort': 'unfit', 'Not eligible dme': 'unfit', 'NOT DME': 'unfit',
    'Company Closed': 'unfit', 'closed dme': 'unfit', 'DME CLOSED/SOLD': 'unfit', 'DME SHUT DOWN': 'unfit', 'Do not call — dnc': 'never', 'Not interested': 'no', 'Wr number': 'wrong', Interested: 'talked', 'Callback — Monday': 'talked' };
  for (const [text, kind] of Object.entries(kinds)) assert.equal(readResult(text)?.kind, kind, text);
  for (const text of ['no cgm', 'Clinic', 'Closes at 5pm', 'closest branch is Tampa', 'Spoke to the owner, send info', '', 'Adapt Health', 'new']) assert.equal(readResult(text), null, text);
});

test('every button the page offers is read back as the kind it says', () => {
  for (const [value, kind] of [...client.FIRST, ...client.MORE]) assert.equal(readResult(value)?.kind, kind, value);
});

test('the database pattern finds every note that can rest a lead or bring it back', () => {
  const pattern = new RegExp(REST_PATTERN, 'i');
  for (const text of ['NO ORT/CGM', 'no cgm no ort', 'NI', 'not int', 'declined', 'dnc', 'Remove', 'opt-out', 'unsubscribe', 'Do not call', 'NOT DME', 'Company Closed', 'DME SHUT DOWN', 'rejected', 'pass', 'no interest', 'uninterested', 'Interested', 'Follow up', 'Callback', 'Meeting booked', 'Voicemail — instead of Not interested'])
    assert.ok(pattern.test(text), text);
  assert.ok(!pattern.test('Voicemail'));
  assert.ok(!pattern.test('No answer'));
});

test('a no rests for 90 days; do not call and not a fit stay out; the newest word counts', () => {
  const out = restingNpis([
    note('1', 'Not interested', 10), note('2', 'Not interested', 100), note('3', 'Do not call', 300), note('4', 'NO ORT/CGM', 200),
    note('5', 'Not interested', 10), note('5', 'Interested', 2), note('6', 'Interested', 10), note('6', 'Not interested', 2),
    note('7', 'No ORT/CGM', 3), note('7', 'Voicemail — instead of No ORT/CGM', 3), note('8', 'Not interested', 10), note('8', 'Voicemail', 1), note('9', 'Wrong number', 1),
  ], NOW);
  assert.deepEqual([...out].sort(), ['1', '3', '4', '6', '8']);
});

test('the last call is the newest tap or result, and a result is kept with the call it belongs to', () => {
  assert.equal(lastCall([], []), null);
  const tap = (d, user_id = 'ana') => ({ user_id, tapped_at: daysAgo(d), by: 'Ana' });
  assert.deepEqual(lastCall([{ ...note('1', 'Voicemail', 2, 'ana'), by: 'Ana' }], [tap(2.001)], 'me'), { at: daysAgo(2), result: 'Voicemail', kind: 'missed', by: 'Ana', mine: false });
  assert.deepEqual(lastCall([note('1', 'Voicemail', 9)], [tap(1)], 'ana'), { at: daysAgo(1), result: '', kind: '', by: 'Ana', mine: true });
  assert.equal(lastCall([note('1', 'Ask for the owner', 1)], []), null);
});

test('a page of results carries the last call with the name of who made it', () => {
  const sum = summarize([{ ...note('1', 'Voicemail', 1, 'ana'), app_users: { display_name: 'Ana' } }], [], [{ npi: '2', user_id: 'me', tapped_at: daysAgo(3), app_users: { username: 'me.too' } }], 'me');
  assert.equal(sum.get('1').called.by, 'Ana');
  assert.equal(sum.get('1').called.mine, false);
  assert.deepEqual([sum.get('2').called.by, sum.get('2').called.mine, sum.get('2').comments], ['me.too', true, 0]);
});

test('try again: missed, 3 to 120 days ago, not tried too often, fewest tries first', () => {
  const many = Array.from({ length: MAX_TRIES }, (_, i) => note('6', 'Voicemail', 5 + i));
  const list = tryAgainCandidates([note('1', 'Voicemail', 2), note('2', 'Voicemail', 5), note('3', 'No answer', 30), note('4', 'Voicemail', 40), note('4', 'Not interested', 20),
    note('5', 'Hung up', 50), note('5', 'VM', 10), ...many, note('7', 'Voicemail', 130), note('8', 'Great owner', 9)], NOW);
  assert.deepEqual(list.map((r) => [r.npi, r.tries]), [['3', 1], ['2', 1], ['5', 2]]);
  const open = stillOpen(list, { taps: [{ npi: '3', tapped_at: daysAgo(4) }], comments: [note('2', 'Voicemail', 5), note('5', 'Has a new manager', 1)], bad: [], held: [] });
  assert.deepEqual(open.map((r) => r.npi), ['2', '5']);
  assert.deepEqual(stillOpen(list, { held: [{ npi: 2 }], bad: [{ npi: '3' }] }).map((r) => r.npi), ['5']);
});

// A stand-in for the database: each table answers with fixed rows, whatever is asked.
function fake(tables, log = []) {
  return { log, from(table) {
    let range = null;
    const q = new Proxy(function () {}, {
      get: (_, key) => {
        if (key === 'then') { const rows = tables[table]; const data = rows instanceof Error ? null : range ? rows.slice(range[0], range[1] + 1) : rows; log.push(table); return (done) => done({ data, error: rows instanceof Error ? rows : null }); }
        return (...args) => { if (key === 'range') range = args; return q; };
      },
    });
    return q;
  } };
}

test('the Today list comes with a company to call, and stays inside the request limit', async () => {
  const comments = Array.from({ length: 700 }, (_, i) => note(String(1000000000 + i), 'Voicemail', 10 + i / 100));
  const records = comments.map((c) => ({ npi: c.npi, name: 'SAMPLE ' + c.npi, phone: '5555550100', address_state: 'TX' }));
  const db = fake({ lead_comments: comments, call_taps: [], leads: comments.slice(0, 640).map((c) => ({ npi: c.npi })), bad_numbers: [], npi_records: records });
  const got = await listTryAgain(db, { id: 'me', displayName: 'Me' }, NOW);
  assert.equal(got.items.length, 30);
  assert.equal(got.items[0].company.name, 'SAMPLE ' + got.items[0].npi);
  assert.equal(got.items[0].company.lastCall.result, 'Voicemail');
  assert.ok(got.more);
  assert.ok(db.log.length <= 21, `${db.log.length} requests`);
  assert.deepEqual(await listTryAgain(fake({ lead_comments: [] }), { id: 'me' }, NOW), { items: [], more: false });
});

test('the no list is read in pages, and a failure is an error for the search to pass over', async () => {
  const rows = Array.from({ length: 1500 }, (_, i) => note(String(i), 'Not interested', 1));
  assert.equal((await restingLeads(fake({ lead_comments: rows }), NOW)).size, 1500);
  await assert.rejects(restingLeads(fake({ lead_comments: Object.assign(new Error('timeout'), { code: '57014' }) }), NOW), /timeout/);
});

test('the filter to see them again is read from the search', () => {
  assert.equal(readAdvancedCriteria((k) => ({ showSaidNo: 'true' })[k]).showSaidNo, true);
  assert.equal(readAdvancedCriteria(() => undefined).showSaidNo, undefined);
});

test('the line on a lead says when, what and who, and warns when it matters', () => {
  const at = (d) => daysAgo(d);
  const d = client.describe({ at: at(2), result: 'Voicemail', kind: 'missed', by: 'Ana' }, NOW);
  assert.deepEqual([d.text, d.who, d.careful], ['Voicemail, 2 days ago', 'Ana', true]);
  assert.equal(client.describe({ at: at(2), result: 'Voicemail', kind: 'missed', mine: true }, NOW).careful, false);
  assert.equal(client.describe({ at: at(30), result: 'Voicemail', kind: 'missed', by: 'Ana' }, NOW).careful, false);
  assert.equal(client.describe({ at: at(30), result: 'Not interested', kind: 'no', mine: true }, NOW).careful, true);
  assert.equal(client.describe({ at: at(1), result: '', by: 'Ana' }, NOW).text, 'Called, yesterday');
  assert.equal(client.describe(null, NOW), null);
});
