import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { HOT_CAP, MAX_BRANCHES, describeBusiness, openBusinesses, waitingBusinesses } from '../src/lib/hotLeads.js';
import { getHotLeads, takeHotLead } from '../src/repos/hotLeadsRepo.js';

const { reasons, place, money } = createRequire(import.meta.url)('../../docs/hotleads.js');
const docs = (name) => readFileSync(new URL(`../../docs/${name}`, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-23T15:00:00Z');
const DAY = 86_400_000;
const at = (days) => new Date(NOW + days * DAY).toISOString();
const lead = (npi, extra = {}) => ({ id: `id${npi}`, npi, company_name: `CO ${npi}`, city: 'Tampa', state: 'FL', phone: '8135550100', specialty: 'DME', group_id: `g${npi}`, claimed_by: 'gone', claimed_at: at(-90), status: 'new', status_updated_at: null, notes: null, reminder_at: null, meeting_at: null, is_disconnected: false, ...extra });

// A small in-memory stand-in for Supabase: real filters, so the conditional update is really tested.
function fakeDb({ leads, paid = {}, products = [], revoked = [], events = [], taps = {}, fail = {} }) {
  const tables = {
    app_users: [{ id: 'gone', display_name: 'Rick', disabled_at: at(-8) }, { id: 'me', display_name: 'Kaity' }, { id: 'other', display_name: 'Nora' }],
    leads, lead_ownership_events: events, supplier_products: products,
    npi_cms_enrichment: Object.entries(paid).map(([npi, medicare_payment]) => ({ npi, medicare_payment })), medicare_revocations: revoked.map((npi) => ({ npi })),
  };
  const db = { tables, writes: [], calls: 0, beforeUpdate: null,
    rpc: async (name) => { db.calls += 1; assert.equal(name, 'claimed_lead_last_taps'); return { data: taps, error: null }; },
    from(name) {
      const tests = []; let patch = null, insert = null, range = null, noteGuard = false;
      const run = () => {
        db.calls += 1;
        if (fail[name] && (!fail[name].on || fail[name].on === (insert ? 'insert' : 'select'))) return { data: null, error: { message: 'simulated' } };
        if (insert) { insert.forEach((r) => tables[name].push({ created_at: new Date(NOW).toISOString(), ...r })); return { data: null, error: null }; }
        if (patch) { db.beforeUpdate?.(); db.beforeUpdate = null; }
        const hit = tables[name].filter((r) => tests.every((t) => t(r)) && (!noteGuard || !r.notes));
        if (patch) { hit.forEach((r) => Object.assign(r, patch)); db.writes.push({ patch, n: hit.length }); }
        const rows = hit.map((r) => ({ ...r }));
        return { data: range ? rows.slice(range[0], range[1] + 1) : rows, error: null, count: rows.length };
      };
      const q = {
        select: () => q, order: () => q, or: () => { noteGuard = true; return q; },
        eq: (c, v) => { tests.push((r) => (r[c] ?? false) === v); return q; },
        in: (c, v) => { tests.push((r) => v.includes(r[c])); return q; },
        not: (c, op, v) => { tests.push(op === 'is' ? (r) => r[c] != null : (r) => !v.slice(1, -1).split(',').includes(r[c])); return q; },
        range: (a, b) => { range = [a, b]; return q; }, update: (p) => { patch = p; return q; }, insert: (rows) => { insert = rows; return q; },
        then: (ok, bad) => Promise.resolve().then(run).then(ok, bad),
      };
      return q;
    } };
  return db;
}
const me = { id: 'me', displayName: 'Kaity' };
const cgm = (npi) => ({ npi, product: 'cgm', payment: '500', share: '1', data_year: 2024 });

test('lists only hot businesses of people who left, best first, and never what must stay', async () => {
  const leads = [
    lead('1'), lead('2', { group_id: 'chain' }), lead('3', { group_id: 'chain', state: 'GA', phone: '' }), lead('4'),
    lead('5'), // hot, but another person holds a branch
    lead('6', { group_id: 'g5', claimed_by: 'other' }),
    lead('7', { status: 'meeting booked' }), lead('8', { status: 'do not call' }), lead('9', { status: 'not interested' }), lead('10', { reminder_at: at(2) }),
    lead('11'), lead('12', { is_disconnected: true }), lead('13', { phone: null }), lead('14', { claimed_by: 'other' }), lead('15'),
    lead('16', { group_id: null, notes: '2026-10-01 14:00 — Rick: Voicemail' }),
  ];
  const all = Object.fromEntries(leads.map((l) => [l.npi, 50_000]));
  const r = await getHotLeads(fakeDb({ leads, paid: { ...all, 2: 900_000, 3: 20_000, 4: 0, 15: 9_999, 16: 10_000 }, products: [cgm('4')], revoked: ['11'] }), me, NOW);
  assert.deepEqual(r.items.map((i) => i.npi), ['2', '1', '16', '4']);
  assert.deepEqual(r.items[0], { npi: '2', name: 'CO 2', city: 'Tampa', states: ['FL', 'GA'], specialty: 'DME', leads: 2, payment: 900_000, products: [], tried: false, from: 'Rick' });
  assert.deepEqual(r.items.map((i) => i.tried), [false, false, true, false]);
  assert.deepEqual(r.items[3].products, ['cgm']);
  assert.equal(JSON.stringify(r).includes('8135550100'), false); // no phone before it is taken
  assert.deepEqual([r.cap, r.waiting], [HOT_CAP, []]);
});

test('nobody has left: an empty list, not an error', async () => {
  const db = fakeDb({ leads: [lead('1', { claimed_by: 'other' })] });
  db.tables.app_users[0].disabled_at = null;
  assert.deepEqual((await getHotLeads(db, me, NOW)).items, []);
});

test('taking one moves the whole business, keeps its history and records it', async () => {
  const leads = [lead('1', { group_id: 'c', notes: '2026-10-01 14:00 — Rick: Voicemail', status: 'voicemail' }), lead('2', { group_id: 'c' }), lead('3'), lead('4', { group_id: 'c', is_disconnected: true })];
  const db = fakeDb({ leads, paid: { 1: 50_000, 3: 50_000 } });
  assert.deepEqual(await takeHotLead(db, me, { npi: '1' }, NOW), { name: 'CO 1', leads: 2, from: 'Rick' });
  assert.deepEqual(leads.map((l) => l.claimed_by), ['me', 'me', 'gone', 'gone']);
  assert.equal(leads[0].notes, '2026-12-23 15:00 — Kaity: Reassigned by Kaity from Rick, who left the team (Hot leads).\n2026-10-01 14:00 — Rick: Voicemail');
  assert.equal(leads[0].status, 'voicemail');
  assert.equal(leads[0].claimed_at, at(-90));
  assert.deepEqual(db.tables.lead_ownership_events.map((e) => [e.npi, e.event_type, e.from_user_id, e.to_user_id, e.source]), [['1', 'reassigned', 'gone', 'me', 'hot_leads'], ['2', 'reassigned', 'gone', 'me', 'hot_leads']]);
  const after = await getHotLeads(db, me, NOW + 60_000);
  assert.deepEqual(after.items.map((i) => i.npi), ['3']);
  assert.deepEqual(after.waiting.map((w) => [w.name, w.leads]), [['CO 1', 2]]);
  await assert.rejects(takeHotLead(db, { id: 'other', displayName: 'Nora' }, { npi: '1' }, NOW), { status: 409 });
  assert.ok(db.calls < 200);
});

test('two people press Take it together: one gets all of it, the other nothing', async () => {
  const leads = [lead('1', { group_id: 'c' }), lead('2', { group_id: 'c' })];
  const db = fakeDb({ leads, paid: { 1: 50_000 } });
  db.beforeUpdate = () => leads.forEach((l) => { l.claimed_by = 'other'; });
  await assert.rejects(takeHotLead(db, me, { npi: '1' }, NOW), { status: 409, message: /just took/ });
  assert.deepEqual(leads.map((l) => l.claimed_by), ['other', 'other']);
  assert.equal(db.tables.lead_ownership_events.length, 0);
});

test('without its record the move is undone', async () => {
  const leads = [lead('1')];
  await assert.rejects(takeHotLead(fakeDb({ leads, paid: { 1: 50_000 }, fail: { lead_ownership_events: { on: 'insert' } } }), me, { npi: '1' }, NOW), { status: 500 });
  assert.equal(leads[0].claimed_by, 'gone');
});

test('only what is on the list can be taken', async () => {
  const leads = [lead('1', { status: 'do not call' }), lead('2', { claimed_by: 'other' }), lead('3')];
  const db = fakeDb({ leads, paid: { 1: 50_000, 2: 50_000 } });
  for (const npi of ['1', '2', '3', '999', undefined]) await assert.rejects(takeHotLead(db, me, { npi }, NOW), { status: 409 });
  assert.equal(db.writes.length, 0);
});

test(`${HOT_CAP} not contacted yet is the most; contacting one frees a place`, async () => {
  const taken = Array.from({ length: HOT_CAP }, (_, i) => lead(`5${i}`, { claimed_by: 'me' }));
  const leads = [lead('1'), ...taken];
  const events = taken.map((l) => ({ npi: l.npi, group_id: l.group_id, source: 'hot_leads', to_user_id: 'me', created_at: at(-1) }));
  const db = fakeDb({ leads, paid: { 1: 50_000 }, events });
  await assert.rejects(takeHotLead(db, me, { npi: '1' }, NOW), { status: 409, message: /haven't contacted/ });
  taken[0].notes = '2026-12-23 14:00 — Kaity: Voicemail';
  assert.equal((await takeHotLead(db, me, { npi: '1' }, NOW)).leads, 1);
});

test('contacted: a tap, a call logged or a status change after taking it; not the take-over line, not older history', () => {
  const taken = at(-1);
  const ev = [{ npi: '1', created_at: taken }];
  const waits = (extra, taps) => waitingBusinesses(ev, [lead('1', { claimed_by: 'me', ...extra })], new Map(taps)).length;
  assert.equal(waits({}), 1);
  assert.equal(waits({ notes: `${taken.slice(0, 16).replace('T', ' ')} — Kaity: Reassigned by Kaity from Rick, who left the team (Hot leads).\n2026-10-01 14:00 — Rick: Voicemail` }), 1);
  assert.equal(waits({ status_updated_at: at(-5) }), 1);
  assert.equal(waits({}, [['1', at(-3)]]), 1);
  assert.equal(waits({}, [['1', at(-0.5)]]), 0);
  assert.equal(waits({ status_updated_at: at(-0.5) }), 0);
  assert.equal(waitingBusinesses(ev, [lead('2', { claimed_by: 'me' })]).length, 0);
});

test('a failed lookup is an error, never a list with revoked suppliers on it', async () => {
  for (const table of ['medicare_revocations', 'npi_cms_enrichment']) await assert.rejects(getHotLeads(fakeDb({ leads: [lead('1')], paid: { 1: 50_000 }, fail: { [table]: {} } }), me, NOW), { status: 500 });
  const r = await getHotLeads(fakeDb({ leads: [lead('1')], paid: { 1: 50_000 }, fail: { supplier_products: {} } }), me, NOW); // before sql/070
  assert.equal(r.items.length, 1);
});

test('a business too big for one request is left for an admin', () => {
  const rows = Array.from({ length: MAX_BRANCHES + 1 }, (_, i) => lead(String(i), { group_id: 'big' }));
  assert.equal(openBusinesses(rows, new Set(['gone']), new Map(), NOW).length, 0);
  assert.equal(openBusinesses(rows.slice(1), new Set(['gone']), new Map(), NOW).length, 1);
  assert.equal(describeBusiness({ rows: rows.slice(1) }, { payments: new Map(), products: new Map(), revoked: new Set() }), null);
});

test('the page says why, and is wired in', () => {
  assert.deepEqual(reasons({ payment: 240_000, products: ['cgm', 'ort'], tried: false }), ['About $240k a year from Medicare', 'Bills for CGM, orthotics & prosthetics', 'Never called']);
  assert.deepEqual(reasons({ payment: 0, products: ['new_thing'], tried: true }), ['Called before, no luck']);
  assert.deepEqual([place({ city: 'Tampa', states: ['FL'] }), place({ states: ['FL', 'GA'] }), money(1_250_000)], ['Tampa, FL', '2 states: FL, GA', '$1.3M']);
  const html = docs('index.html');
  for (const part of ['data-view="hot"', 'id="viewHot"', 'id="hotPanel"', 'hotleads.js?v=']) assert.ok(html.includes(part), part);
  assert.ok(html.indexOf('today.js') < html.indexOf('hotleads.js'));
  assert.match(docs('app.js'), /viewHot\.hidden = view !== "hot"/);
});
