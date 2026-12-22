import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStaleList, pickHandBack, cleanDays, lastTaps, LIST_CAP, MIN_DAYS, MAX_DAYS, DEFAULT_DAYS } from '../src/lib/staleLeads.js';
import { buildInsights } from '../src/lib/insights.js';
import { getStaleLeads, handBackStaleLeads } from '../src/repos/adminRepo.js';

const NOW = Date.parse('2026-10-21T12:00:00Z');
const names = new Map([['u1', 'Ana'], ['u2', 'Ben']]);
const day = (n) => new Date(NOW - n * 86_400_000).toISOString();
const note = (n, text) => `${day(n).slice(0, 10)} 10:00 — Ana: ${text}`;
const row = (npi, extra = {}) => ({ id: 'id' + npi, npi, company_name: 'Lead ' + npi, state: 'FL', specialty: 'DME', claimed_by: 'u1', claimed_at: day(60), status: 'voicemail', status_updated_at: day(45), notes: note(45, 'Voicemail'), reminder_at: null, meeting_at: null, is_disconnected: false, ...extra });

test('days are clamped to a sensible range', () => {
  assert.equal(cleanDays('30'), 30);
  assert.equal(cleanDays(3), MIN_DAYS);
  assert.equal(cleanDays(9999), MAX_DAYS);
  assert.equal(cleanDays('abc'), DEFAULT_DAYS);
});

test('a stale lead is quiet for the period, with nothing coming up and not finished', () => {
  const rows = [
    row('1'), // 45 days quiet
    row('2', { status_updated_at: day(5), notes: note(5, 'Voicemail') }), // worked recently
    row('3', { reminder_at: new Date(NOW + 86_400_000).toISOString() }), // a callback is coming
    row('4', { meeting_at: new Date(NOW + 3 * 86_400_000).toISOString() }), // a meeting is coming
    row('5', { status: 'not interested' }), // refused
    row('6', { claimed_by: 'u2', status_updated_at: day(90), notes: note(90, 'No answer') }),
    row('7', { is_disconnected: true }),
    row('8', { claimed_by: null }),
  ];
  const out = buildStaleList(rows, names, NOW, 30);
  assert.deepEqual(out.items.map((i) => i.npi), ['6', '1']); // longest quiet first
  assert.equal(out.items[1].quietDays, 45);
  assert.equal(out.items[0].rep, 'Ben');
  assert.equal(out.total, 2);
  assert.deepEqual(out.reps.map((r) => [r.rep, r.count]), [['Ana', 1], ['Ben', 1]]);
  assert.equal(buildStaleList(rows, names, NOW, 60).items.length, 1); // only the 90-day one
});

test('a call-log line newer than the status stamp counts as activity', () => {
  const out = buildStaleList([row('1', { notes: note(3, 'Callback') })], names, NOW, 30);
  assert.equal(out.total, 0);
});

test('hand-back only takes leads that are still stale, grouped by owner', () => {
  const rows = [row('1'), row('2', { claimed_by: 'u2', status_updated_at: day(80), notes: note(80, 'No answer') }), row('3', { status_updated_at: day(1), notes: note(1, 'Interested') })];
  const { byOwner, kept } = pickHandBack(rows, ['1', '2', '3', '999'], names, NOW, 30);
  assert.deepEqual([...byOwner.entries()], [['u2', ['2']], ['u1', ['1']]]);
  assert.equal(kept, 2); // one worked since the list loaded, one that is not claimed any more
});

// ---- the repo, against a small fake ----

function fakeDb(rows, { rpcError = null } = {}) {
  const log = { rpc: [], events: [] };
  return {
    log,
    from(name) {
      let filter = null;
      const q = {
        select() { return q; }, not() { return q; }, eq() { return q; }, order() { return q; },
        in(_c, vals) { filter = vals; return q; },
        range: async (from) => ({ data: from === 0 ? (filter ? rows.filter((r) => filter.includes(r.npi)) : rows) : [], error: null }),
        insert: async (list) => { log.events.push(...list); return { error: null }; },
        then(res, rej) { return Promise.resolve({ data: name === 'app_users' ? [{ id: 'u1', display_name: 'Ana' }, { id: 'u2', display_name: 'Ben' }] : [], error: null }).then(res, rej); },
      };
      return q;
    },
    rpc: async (fn, args) => { log.rpc.push([fn, args]); return rpcError ? { data: null, error: rpcError } : { data: { released_count: args.p_npis.length, not_found: [] }, error: null }; },
  };
}

test('listing reads claimed leads and names the owners', async () => {
  const out = await getStaleLeads(fakeDb([row('1'), row('2', { status_updated_at: day(2), notes: note(2, 'x') })]), { days: '30', now: NOW });
  assert.equal(out.total, 1);
  assert.equal(out.items[0].rep, 'Ana');
});

test('handing back releases through the sanctioned function per owner and writes an admin event', async () => {
  const rows = [row('1'), row('2', { claimed_by: 'u2', status_updated_at: day(80), notes: note(80, 'No answer') }), row('3', { status_updated_at: day(1), notes: note(1, 'Interested') })];
  const db = fakeDb(rows);
  const out = await handBackStaleLeads(db, { id: 'admin1', displayName: 'Boss' }, { npis: ['1', '2', '3'], days: 30 }, NOW);
  assert.deepEqual(out, { returned: 2, leftAlone: 1 });
  assert.deepEqual(db.log.rpc.map(([fn, a]) => [fn, a.p_user_id, a.p_npis]), [['release_claimed_leads', 'u2', ['2']], ['release_claimed_leads', 'u1', ['1']]]);
  assert.equal(db.log.events.length, 2);
  assert.equal(db.log.events[0].source, 'admin_stale_handback');
  assert.equal(db.log.events[0].approved_by, 'admin1');
  assert.match(db.log.events[0].reason, /Handed back by an admin: no activity for 30\+ days/);
  await assert.rejects(() => handBackStaleLeads(db, { id: 'a' }, { npis: [] }, NOW), (e) => e.status === 400);
  await assert.rejects(() => handBackStaleLeads(db, { id: 'a' }, { npis: Array.from({ length: 201 }, (_, i) => String(1000 + i)) }, NOW), (e) => e.status === 400);
});

test('if the release function is missing, the admin is told which file to run', async () => {
  const db = fakeDb([row('1')], { rpcError: { code: 'PGRST202', message: 'Could not find the function public.release_claimed_leads' } });
  await assert.rejects(() => handBackStaleLeads(db, { id: 'a' }, { npis: ['1'] }, NOW), (e) => e.status === 503 && /sql\/013/.test(e.message));
});

// ---- the four groups, phone taps and matching numbers ----

test('every old lead is in exactly one group, by how far it got', () => {
  const pile = (extra, opts) => buildStaleList([row('1', extra)], names, NOW, 30, opts).items[0].pile;
  const untouched = { status: 'new', status_updated_at: null, notes: '' };
  assert.equal(pile(untouched), 'never');
  assert.equal(pile({ ...untouched, status: null }), 'never');
  assert.equal(pile({ ...untouched, notes: note(45, 'Voicemail') }), 'tried'); // called, status never changed
  assert.equal(pile(untouched, { taps: new Map([['1', day(40)]]) }), 'tried');
  for (const status of ['Follow Up', 'No - Show / Callback', 'NOT READY', 'meeting booked', 'Contract Sent', 'interested', 'Meeting Attended', 'Trial Sent']) assert.equal(pile({ status }), 'warm', status);
  for (const status of ['wr number', 'WR Number', 'not eligible dme', 'Inactive License', 'not active']) assert.equal(pile({ status }), 'dead', status);
  for (const status of ['voicemail', 'na', 'gatekeeper', 'called', '46252.0', 'ppo']) assert.equal(pile({ status }), 'tried', status);
  assert.equal(pile({ reminder_at: day(5) }), 'warm'); // a callback was promised and missed
  assert.equal(pile({ notes: note(45, 'Meeting booked for Oct 1') }), 'warm');
});

test('a recent tap on the number means the lead is being worked', () => {
  const taps = lastTaps([{ npi: '1', tapped_at: day(50) }, { npi: '1', tapped_at: day(3) }, { npi: '2', tapped_at: day(50) }]);
  const out = buildStaleList([row('1'), row('2')], names, NOW, 30, { taps });
  assert.deepEqual(out.items.map((i) => i.npi), ['2']);
  assert.deepEqual([...pickHandBack([row('1'), row('2')], ['1', '2'], names, NOW, 30, taps).byOwner], [['u1', ['2']]]);
});

test('the list says what was done last, and which leads share a business', () => {
  const rows = [row('1', { group_id: 'g', notes: note(45, 'Asked us to call in spring') + '\n' + note(41, 'Reassigned by Boss from Ben. Quiet.') }), row('2', { group_id: 'g', status: 'new', status_updated_at: null, notes: '' }), row('3', { group_id: 'g', status_updated_at: day(1) })];
  const { items } = buildStaleList(rows, names, NOW, 30);
  const [one, two] = ['1', '2'].map((n) => items.find((i) => i.npi === n));
  assert.deepEqual([one.last.text, one.last.by, one.last.calls], ['Asked us to call in spring', 'Ana', 1]);
  assert.equal(two.last, null);
  assert.equal(one.biz, two.biz);
  assert.equal(one.bizSize, 3); // the one that is not old counts too: it moves with the business
});

test('the new page gets every lead, an old open page still gets the short list', async () => {
  const rows = Array.from({ length: LIST_CAP + 50 }, (_, i) => row(String(1000 + i)));
  const all = await getStaleLeads(fakeDb(rows), { days: 14, all: true, now: NOW });
  assert.equal(all.items.length, all.total);
  assert.equal(all.total, LIST_CAP + 50);
  assert.equal(all.reps.reduce((n, r) => n + r.count, 0), all.total);
  assert.equal((await getStaleLeads(fakeDb(rows), { days: 14, now: NOW })).items.length, LIST_CAP);
});

test('Insights and Old leads give the same number of never-called leads', () => {
  const leads = [
    row('1', { status: 'new', status_updated_at: null, notes: '' }),
    row('2', { status: 'new', status_updated_at: null, notes: '', claimed_at: day(5) }), // too recent
    row('3', { status: 'new', status_updated_at: null, notes: note(2, 'Reassigned by Boss from Ben. Quiet.') }), // just given to somebody
    row('4', { status: 'new', status_updated_at: null, notes: '', reminder_at: new Date(NOW + 86_400_000).toISOString() }), // a callback is coming
    row('5', { status: 'new', status_updated_at: null, notes: '' }), // tapped
    row('6'),
  ];
  const taps = [{ user_id: 'u1', npi: '5', tapped_at: day(20) }];
  const old = buildStaleList(leads, names, NOW, 14, { taps: lastTaps(taps) }).items.filter((i) => i.pile === 'never');
  const insights = buildInsights({ now: new Date(NOW), users: [{ id: 'u1', display_name: 'Ana' }, { id: 'u2', display_name: 'Ben' }], leads, taps });
  assert.deepEqual(old.map((i) => i.npi), ['1']);
  assert.equal(insights.pipeline.neverContacted, 1);

  // The tap was before the period Insights reads: it is still a call.
  const month = { now: new Date(NOW), users: [{ id: 'u1', display_name: 'Ana' }], leads: [row('5', { status: 'new', status_updated_at: null, notes: '' })], taps: [] };
  assert.equal(buildInsights(month).pipeline.neverContacted, 1);
  assert.equal(buildInsights({ ...month, lastTapOf: new Map([['5', day(50)]]) }).pipeline.neverContacted, 0);
});
