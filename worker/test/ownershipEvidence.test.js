import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOwnershipEvidence } from '../src/lib/ownershipEvidence.js';
import { getOwnershipConflicts } from '../src/repos/adminRepo.js';

const NOW = Date.parse('2026-12-22T12:00:00Z');
const owners = [{ userId: 'a', displayName: 'Ana' }, { userId: 'b', displayName: 'Ben' }];
const lead = (id, by, extra = {}) => ({ id, npi: `100000000${id}`, claimed_by: by, claimed_at: '2026-12-01T10:00:00Z', status: 'new', notes: '', ...extra });
const decide = (leads, extra = {}) => buildOwnershipEvidence({ leads, owners, now: NOW, ...extra });

test('the person who got furthest is suggested, whoever claimed first', () => {
  const { suggestion, owners: known } = decide([lead(1, 'a', { claimed_at: '2026-11-01T10:00:00Z' }), lead(2, 'b'), lead(3, 'b', { status: 'meeting booked' })]);
  assert.equal(suggestion.userId, 'b');
  assert.equal(suggestion.text, "Ben has a meeting booked. Ana hasn't started yet.");
  assert.equal(known.get('b').status, 'meeting booked');
  assert.equal(known.get('a').status, 'new');
});

test('equally far: the later call decides, counting calls each person made themselves', () => {
  const { suggestion, owners: known } = decide([
    lead(1, 'a', { status: 'voicemail', notes: '2026-12-18 15:00 — Ana: Left a voicemail\n2026-12-10 15:00 — Ben: No answer' }),
    lead(2, 'b', { status: 'voicemail', notes: '2026-12-12 15:00 — Ben: Left a voicemail' }),
  ]);
  assert.equal(suggestion.userId, 'a');
  assert.equal(suggestion.reason, 'lastCall');
  assert.deepEqual([known.get('a').calls, known.get('b').calls], [1, 2]);
});

test('taps on the phone number count as calls', () => {
  const { suggestion, leads } = decide([lead(1, 'a'), lead(2, 'b')], { taps: [{ user_id: 'b', npi: '1000000002', tapped_at: '2026-12-20T09:00:00Z' }] });
  assert.equal(suggestion.userId, 'b');
  assert.equal(leads.get(2).lastCallBy, 'Ben');
});

test('someone who called has started, even if the lead still says new', () => {
  const { suggestion } = decide([lead(1, 'a'), lead(2, 'b', { status: 'meeting booked' })], { taps: [{ user_id: 'a', npi: '1000000001', tapped_at: '2026-12-20T09:00:00Z' }] });
  assert.equal(suggestion.text, 'Ben has a meeting booked. Ana has worked on it but has no meeting.');
});

test('nothing done yet: who claimed first; claimed on the same day: no suggestion', () => {
  assert.equal(decide([lead(1, 'a'), lead(2, 'b', { claimed_at: '2026-12-09T10:00:00Z' })]).suggestion.text, 'Nobody has started yet. Ana claimed it first.');
  assert.equal(decide([lead(1, 'a'), lead(2, 'b', { claimed_at: '2026-12-01T12:00:00Z' })]).suggestion, null);
});

test('a lead shows its latest written note, not taps or lines copied from a sheet', () => {
  const { leads } = decide([lead(1, 'a', { notes: '2026-12-19 10:00 — Ana: Dialed (305) 555-0101\n2026-12-11 10:00 — Ana: Owner is back in January\n2026-12-20 10:00: Imported from sheet: x' }), lead(2, 'b')]);
  assert.deepEqual(leads.get(1).note, { text: 'Owner is back in January', by: 'Ana', date: '2026-12-11' });
  assert.equal(leads.get(2).note, null);
});

test('only meetings still ahead are shown; an overdue callback is', () => {
  const { owners: known } = decide([lead(1, 'a', { meeting_at: '2026-12-01T10:00:00Z', reminder_at: '2026-12-02T10:00:00Z' }), lead(2, 'b', { meeting_at: '2026-12-28T10:00:00Z' })]);
  assert.equal(known.get('a').meetingAt, '');
  assert.equal(known.get('a').callbackAt, '2026-12-02T10:00:00.000Z');
  assert.equal(known.get('b').meetingAt, '2026-12-28T10:00:00.000Z');
});

// The first read is every claimed lead, so it must stay light; notes are read only for the leads in conflict.
test('conflicts carry the evidence, and still load without call_taps or meeting_at', async () => {
  const rows = [
    { ...lead(1, 'a'), company_name: 'NORTH', group_id: 'g1' }, { ...lead(2, 'b', { status: 'interested' }), company_name: 'NORTH', group_id: 'g1' },
    { ...lead(3, 'a'), company_name: 'ALONE', group_id: 'g2' },
  ];
  const reads = [];
  const db = { from(table) {
    let columns = ''; let ids = null; let page = 0;
    const q = new Proxy(function () {}, { get(_, prop) {
      if (prop === 'then') return (resolve) => {
        if (table === 'leads') reads.push({ columns, ids });
        if (table === 'call_taps') return resolve({ data: null, error: { message: 'relation "call_taps" does not exist' } });
        if (/meeting_at/.test(columns)) return resolve({ data: null, error: { message: 'column leads.meeting_at does not exist' } });
        const data = table === 'leads' ? rows.filter((r) => !ids || ids.includes(r.id)) : table === 'app_users' ? owners.map((o) => ({ id: o.userId, display_name: o.displayName })) : [];
        return resolve({ data: page ? [] : data, error: null });
      };
      if (prop === 'select') return (c) => { columns = c; return q; };
      if (prop === 'in') return (_c, v) => { ids = v; return q; };
      if (prop === 'range') return (start) => { page = start; return q; };
      return () => q;
    } });
    return q;
  } };
  const { conflicts } = await getOwnershipConflicts(db);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].suggestion.userId, 'b');
  assert.equal(conflicts[0].owners.find((o) => o.userId === 'b').status, 'interested');
  assert.equal(conflicts[0].leads.find((l) => l.leadId === 1).status, 'new');
  assert.ok(reads.filter((r) => !r.ids).every((r) => !/notes/.test(r.columns)));
  assert.ok(reads.filter((r) => r.ids).every((r) => !r.ids.includes(3)));
});
