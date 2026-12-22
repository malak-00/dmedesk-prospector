import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTodayView } from '../src/lib/leadView.js';
import { isPromising } from '../src/lib/statuses.js';
import { buildStaleList, leaverPlan, pickHandBack, staysWithRep } from '../src/lib/staleLeads.js';
import { getLeaverLeads, moveLeaverLeads, resolveProviderChanges } from '../src/repos/adminRepo.js';
import { setLeadReminders } from '../src/repos/leadsRepo.js';
import { countByState } from '../src/services/searchInsights.js';

const NOW = Date.parse('2026-12-22T12:00:00Z');
const DAY = 86_400_000;
const ago = (n) => new Date(NOW - n * DAY).toISOString();
const ahead = (n) => new Date(NOW + n * DAY).toISOString();

/* ---------- Today: a next step for every promising lead ---------- */

const lead = (npi, status, extra = {}) => ({ npi, name: `Lead ${npi}`, status, notes: '', claimedAt: ago(40), lastUpdated: ago(20), ...extra });
const today = (leads, extra = {}) => buildTodayView(leads, { nowMs: NOW, endOfDayMs: NOW + DAY / 2, startOfDayMs: NOW - DAY / 2, startOfWeekMs: NOW - DAY, ...extra });

test('a promising lead with nothing scheduled needs a next step, the closest to signing first', () => {
  const v = today([lead('1', 'interested'), lead('2', 'Contract Sent'), lead('3', 'follow up', { reminderAt: ahead(3) }), lead('4', 'meeting booked', { meetingAt: ahead(3) }), lead('5', 'voicemail'), lead('6', 'onboarded')]);
  assert.deepEqual(v.next.items.map((l) => l.npi), ['2', '1']);
  assert.equal(v.next.total, 2);
  assert.equal(v.next.items[0].quietDays, 20);
});

test('each lead is in one list only', () => {
  const v = today([lead('1', 'interested'), lead('2', 'new'), lead('3', 'voicemail'), lead('4', 'follow up', { reminderAt: ago(1) })]);
  const all = [...v.next.items, ...v.firstCalls.items, ...v.stale.items, ...v.callbacks, ...v.retry.items].map((l) => l.npi);
  assert.deepEqual([...all].sort(), ['1', '2', '3', '4']);
  assert.deepEqual([v.next.total, v.firstCalls.total, v.stale.total, v.callbacksTotal], [1, 1, 1, 1]);
});

test('a lead whose number was tapped is not waiting for a first call; the longest waiting comes first', () => {
  const v = today([lead('1', 'new', { claimedAt: ago(5) }), lead('2', 'new', { claimedAt: ago(50) }), lead('3', 'new')], { taps: [{ npi: '3', tapped_at: ago(2) }] });
  assert.deepEqual(v.firstCalls.items.map((l) => l.npi), ['2', '1']);
});

test('warm statuses brought over from the sheet need a next step too, but still go by isPromising elsewhere', () => {
  const v = today([lead('1', 'No - Show / Callback'), lead('2', 'Trial Sent'), lead('3', 'NOT READY'), lead('4', 'Meeting Attended'), lead('5', 'wr number'), lead('6', 'not interested')]);
  assert.deepEqual(v.next.items.map((l) => l.npi), ['4', '1', '2', '3']);
  assert.ok(!isPromising('No - Show / Callback'));
});

test('first calls are one row per business, without the businesses already being worked', () => {
  const at = (n, extra) => ({ claimedAt: ago(n), ...extra });
  const v = today([
    lead('1', 'new', at(50, { groupId: 'a', companyPhone: '(555) 555-0101' })), lead('2', 'new', at(40, { groupId: 'a', contactPhone: '(555) 555-0102' })),
    lead('3', 'new', at(60, { groupId: 'b' })), lead('4', 'voicemail', { groupId: 'b' }),
    lead('5', 'new', at(10, { medicareClaims: 900, companyPhone: '555-555-0199' })), lead('6', 'new', at(5, { companyPhone: '(555) 555-0199' })), lead('7', 'new', at(70)),
  ]);
  assert.deepEqual(v.firstCalls.items.map((l) => [l.npi, l.places]), [['5', 2], ['7', 1], ['2', 2]]);
  assert.deepEqual([v.firstCalls.total, v.firstCalls.leads, v.firstCalls.others], [3, 6, 1]);
  assert.ok(!v.stale.items.some((l) => ['1', '3', '6'].includes(l.npi)), 'the other locations do not turn up as going cold');
});

/* ---------- planning a day for many leads at once ---------- */

function reminderDb(rows) {
  return { rows, from: () => {
    const tests = []; let patch;
    const q = {
      update: (p) => { patch = p; return q; }, eq: (k, v) => { tests.push((r) => r[k] === v); return q; }, is: (k) => { tests.push((r) => r[k] == null); return q; }, in: (k, l) => { tests.push((r) => l.includes(r[k])); return q; },
      select: async () => { const hit = rows.filter((r) => tests.every((ok) => ok(r))); hit.forEach((r) => Object.assign(r, patch)); return { data: hit.map((r) => ({ npi: r.npi })), error: null }; },
    };
    return q;
  } };
}

test('planning gives a day only to your own leads that have none, and undo takes back just those', async () => {
  const day = ahead(2); const other = ahead(9);
  const db = reminderDb([{ npi: '1000000001', claimed_by: 'u1', reminder_at: null }, { npi: '1000000002', claimed_by: 'u1', reminder_at: other }, { npi: '1000000003', claimed_by: 'u2', reminder_at: null }]);
  const items = db.rows.map((r) => ({ npi: r.npi, reminderAt: day }));
  const { done } = await setLeadReminders(db, items, { id: 'u1' });
  assert.deepEqual(done, [{ npi: '1000000001', reminderAt: day }]);
  assert.deepEqual(db.rows.map((r) => r.reminder_at), [day, other, null]);
  await setLeadReminders(db, items, { id: 'u1' }, { undo: true });
  assert.deepEqual(db.rows.map((r) => r.reminder_at), [null, other, null]);
  for (const bad of [[], null, [{ npi: '1', reminderAt: day }], [{ npi: '1000000001', reminderAt: 'soon' }], Array.from({ length: 101 }, () => items[0])]) await assert.rejects(setLeadReminders(db, bad, { id: 'u1' }), (e) => e.status === 400);
});

/* ---------- promising leads stay with their rep ---------- */

const row = (npi, status, extra = {}) => ({ id: `id${npi}`, npi, company_name: `Lead ${npi}`, claimed_by: 'u1', claimed_at: ago(60), status, status_updated_at: ago(45), notes: '', reminder_at: null, meeting_at: null, is_disconnected: false, group_id: `g${npi}`, ...extra });

test('follow up, meeting and contract leads stay with their rep, and so does the rest of that business', () => {
  assert.ok(['follow up', 'Meeting Held', 'contract sent', 'interested', 'cbk'].every(isPromising));
  assert.ok(!['voicemail', 'new', 'onboarded', 'not interested'].some(isPromising));
  const rows = [row('1', 'contract sent'), row('2', 'new', { group_id: 'g1' }), row('3', 'new'), row('4', 'voicemail')];
  assert.deepEqual([...staysWithRep(rows, new Map(), NOW)].sort(), ['1', '2']);
  assert.deepEqual(buildStaleList(rows, new Map(), NOW, 30).items.filter((i) => i.stays).map((i) => i.npi).sort(), ['1', '2']);
  const { byOwner, kept } = pickHandBack(rows, ['1', '2', '3', '4'], new Map(), NOW, 30);
  assert.deepEqual([...byOwner.values()].flat().sort(), ['3', '4']);
  assert.equal(kept, 2);
});

test('a lead stays because of another lead of its business that was worked yesterday', () => {
  const rows = [row('1', 'new'), row('2', 'meeting booked', { group_id: 'g1', status_updated_at: ago(1) })];
  assert.equal(pickHandBack(rows, ['1'], new Map(), NOW, 30).byOwner.size, 0);
});

test('someone leaves: only never called and no luck can go, never a client, a no, or a shared business', () => {
  const rows = [
    row('1', 'new'), row('2', 'voicemail'), row('3', 'follow up'), row('4', 'meeting held'), row('5', 'contract sent'), row('6', 'onboarded'), row('7', 'not interested'), row('8', 'do not call'),
    row('9', 'new', { group_id: 'g3' }), // same business as the follow up
    row('10', 'new', { group_id: 'shared' }), row('11', 'new', { group_id: 'shared', claimed_by: 'u2' }),
    row('12', 'voicemail', { reminder_at: ahead(2) }), row('13', 'new', { group_id: null }), row('14', 'new', { claimed_by: 'u2' }),
  ];
  const p = leaverPlan(rows, 'u1', new Map(), NOW);
  assert.deepEqual(p.move.map((r) => r.npi).sort(), ['1', '13', '2']);
  assert.deepEqual([p.total, p.stay, p.never, p.tried], [12, 9, 2, 1]);
});

/* ---------- moving a leaver's leads ---------- */

function fakeDb(rows, { off = [] } = {}) {
  const log = { rpc: [], updates: [], inserts: [] };
  const people = [{ id: 'u1', display_name: 'Ana', disabled_at: ago(0) }, { id: 'u2', display_name: 'Ben', disabled_at: null }, { id: 'u3', display_name: 'Cy', disabled_at: off.includes('u3') ? ago(1) : null }];
  return {
    log,
    from(name) {
      const q = {
        select: () => q, not: () => q, order: () => q, eq: () => q, in: () => q, or: () => q,
        range: async (from) => ({ data: from === 0 ? rows.filter((r) => r.claimed_by) : [], error: null }),
        update(patch) { log.updates.push(patch); return q; },
        insert(list) { log.inserts.push(...list); return q; },
        then: (res, rej) => Promise.resolve({ data: name === 'app_users' ? people : [], error: null }).then(res, rej),
      };
      return q;
    },
    rpc: async (fn, args) => {
      if (fn === 'claimed_lead_last_taps') return { data: {}, error: null };
      log.rpc.push([fn, args]);
      if (fn === 'release_claimed_leads') { rows.forEach((r) => { if (args.p_npis.includes(r.npi)) r.claimed_by = null; }); return { data: { not_found: [] }, error: null }; }
      const moved = rows.filter((r) => r.group_id === args.p_group_id);
      moved.forEach((r) => { r.claimed_by = args.p_to_user_id; });
      return { data: { moved: moved.map((r) => ({ npi: r.npi })), skipped: [] }, error: null };
    },
  };
}
const boss = { id: 'admin1', displayName: 'Boss' };

test("a leaver's leads go back in lots, each with a record, and the follow up stays", async () => {
  const rows = [...Array.from({ length: 250 }, (_, i) => row(String(1000 + i), 'new')), row('1', 'follow up')];
  const db = fakeDb(rows);
  assert.deepEqual(await getLeaverLeads(db, 'u1', NOW), { total: 251, stay: 1, never: 250, tried: 0, canGive: 250 });
  assert.deepEqual(await moveLeaverLeads(db, boss, { id: 'u1', action: 'return' }, NOW), { moved: 200, left: 50 });
  assert.deepEqual(await moveLeaverLeads(db, boss, { id: 'u1', action: 'return' }, NOW), { moved: 50, left: 0 });
  assert.equal(db.log.inserts.length, 250);
  assert.match(db.log.inserts[0].reason, /Ana left the team/);
  assert.equal(rows.find((r) => r.npi === '1').claimed_by, 'u1');
});

test("giving a leaver's leads stays inside the request limit and finishes over several calls", async () => {
  const rows = [...Array.from({ length: 60 }, (_, i) => row(String(1000 + i), 'voicemail', { notes: i % 2 ? '2026-10-01 10:00 — Ana: Voicemail' : '' })), row('1', 'contract sent')];
  const db = fakeDb(rows);
  let moved = 0; let left = 1; let calls = 0;
  while (left && calls < 20) { const before = db.log.rpc.length + db.log.updates.length; const out = await moveLeaverLeads(db, boss, { id: 'u1', action: 'give', toUserId: 'u2' }, NOW); assert.ok(db.log.rpc.length + db.log.updates.length - before <= 36); moved += out.moved; left = out.left; calls += 1; }
  assert.equal(moved, 60);
  assert.equal(rows.find((r) => r.npi === '1').claimed_by, 'u1');
  assert.ok(db.log.updates.every((u) => /from Ana, who left the team/.test(u.notes)));
});

test("a leaver's leads can't go to nobody, to themselves, or to an account that is off", async () => {
  const db = fakeDb([row('1', 'new')], { off: ['u3'] });
  for (const toUserId of ['', 'u1', 'u3', 'nobody']) await assert.rejects(moveLeaverLeads(db, boss, { id: 'u1', action: 'give', toUserId }, NOW), (e) => e.status === 400);
  await assert.rejects(moveLeaverLeads(db, boss, { id: 'u1', action: 'burn' }, NOW), (e) => e.status === 400);
  assert.equal(db.log.rpc.length, 0);
});

/* ---------- clearing small updates together ---------- */

test('clearing several alerts records each one, and counts the ones already cleared', async () => {
  const seen = [];
  const db = { rpc: async (_fn, a) => { seen.push([a.p_event_id, a.p_decision, a.p_reviewer_id]); return { data: { alreadyDecided: a.p_event_id === 'b' }, error: null }; } };
  assert.deepEqual(await resolveProviderChanges(db, { eventIds: ['a', 'b', 'c', 'a'], reviewerId: 'admin1' }), { cleared: 2, already: 1 });
  assert.deepEqual(seen.map((s) => s[0]), ['a', 'b', 'c']);
  await assert.rejects(resolveProviderChanges(db, { eventIds: [] }), (e) => e.status === 400);
  await assert.rejects(resolveProviderChanges(db, { eventIds: Array.from({ length: 41 }, (_, i) => `e${i}`) }), (e) => e.status === 400);
});

/* ---------- counting a search state by state ---------- */

const counter = (answers) => {
  const calls = [];
  return { calls, rpc: async (_fn, { p_criteria }) => {
    const key = (p_criteria.states || []).join(',');
    calls.push(key);
    const a = answers(key, calls.filter((c) => c === key).length);
    return a ? { data: { cap: 5000, ...a }, error: null } : { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } };
  } };
};

test('several states are counted one by one and added up', async () => {
  const db = counter((k) => ({ matched: k === 'FL' ? 10 : 5, unclaimed: 4, left: 3 }));
  const r = await countByState(db, { states: ['FL', 'GA', 'CT'] }, [], 'u1');
  assert.deepEqual([r.matched, r.unclaimed, r.left, r.capped.matched], [20, 12, 9, false]);
  assert.deepEqual(db.calls, ['FL', 'GA', 'CT']);
});

test('a state that times out is tried once more, and a missing one makes the total "at least"', async () => {
  const slowOnce = counter((k, n) => (k === 'GA' && n === 1 ? null : { matched: 5, unclaimed: 4, left: 3 }));
  assert.equal((await countByState(slowOnce, { states: ['FL', 'GA'] }, [], 'u1')).matched, 10);
  const slow = counter((k) => (k === 'GA' ? null : { matched: 5, unclaimed: 4, left: 3 }));
  const r = await countByState(slow, { states: ['FL', 'GA'] }, [], 'u1');
  assert.deepEqual([r.matched, r.capped.left, r.missedStates], [5, true, 1]);
  await assert.rejects(countByState(counter(() => null), { states: ['FL', 'GA'] }, [], 'u1'), (e) => e.status === 503);
});

test('counting stops at the cap, and every state in the country stays inside the request limit', async () => {
  const big = counter(() => ({ matched: 3000, unclaimed: 2000, left: 1000 }));
  const r = await countByState(big, { states: ['CA', 'TX', 'FL', 'NY'] }, [], 'u1');
  assert.deepEqual([r.matched, r.capped.matched, big.calls.length], [5000, true, 2]);
  const usa = Array.from({ length: 51 }, (_, i) => String.fromCharCode(65 + (i % 26), 65 + Math.floor(i / 26)));
  const all = counter(() => null);
  await assert.rejects(countByState(all, { states: usa }, [], 'u1'));
  assert.ok(all.calls.length <= 24, String(all.calls.length));
});
