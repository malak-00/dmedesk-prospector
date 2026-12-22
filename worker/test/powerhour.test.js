import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { justFinished, running, tally } from '../src/lib/powerHour.js';
import { changePowerHour, getPowerHour } from '../src/repos/powerHourRepo.js';
const { clock, cheer, names } = createRequire(import.meta.url)('../../docs/powerhour.js');

const NOW = Date.parse('2026-12-22T15:00:00Z');
const at = (min) => new Date(NOW + min * 60000).toISOString();
const hour = { id: 'h', started_by: 'a', started_at: at(-20), ends_at: at(25) };

test('two started together count as one, and only your own finished one is cheered', () => {
  const later = { ...hour, id: 'i', started_at: at(-19) };
  assert.equal(running([later, hour], NOW).id, 'h');
  assert.equal(running([{ ...hour, ends_at: at(-1) }], NOW), null);
  const over = { ...hour, ends_at: at(-2) };
  const member = (user_id, left_at = null) => ({ hour_id: 'h', user_id, left_at });
  assert.equal(justFinished([over], [member('a')], 'a', NOW).id, 'h');
  assert.equal(justFinished([over], [member('a')], 'b', NOW), null);
  assert.equal(justFinished([over], [member('a', at(-9))], 'a', NOW), null);
  assert.equal(justFinished([{ ...over, ends_at: at(-20) }], [member('a')], 'a', NOW), null);
});

test('only calls and results made while someone was in it count, one result a lead', () => {
  const members = [{ hour_id: 'h', user_id: 'a', joined_at: at(-20), left_at: null }, { hour_id: 'h', user_id: 'b', joined_at: at(-10), left_at: at(-5) }];
  const t = tally(hour, members, {
    taps: [{ user_id: 'a', tapped_at: at(-19) }, { user_id: 'b', tapped_at: at(-15) }, { user_id: 'b', tapped_at: at(-7) }, { user_id: 'b', tapped_at: at(-1) }, { user_id: 'c', tapped_at: at(-7) }],
    comments: [{ user_id: 'a', npi: '1', body: 'Voicemail', created_at: at(-18) }, { user_id: 'a', npi: '2', body: 'owner likes golf', created_at: at(-17) }],
    statuses: [{ status_updated_by: 'a', npi: '1', status: 'voicemail', status_updated_at: at(-18) }, { status_updated_by: 'a', npi: '3', status: 'interested', status_updated_at: at(-3) }],
  });
  assert.deepEqual(t, { calls: 2, results: 2 });
});

// A small stand-in for the database that applies the filters it is given.
function db(tables) {
  let n = 0;
  return { from(name) {
    const rows = tables[name] || (tables[name] = []); const tests = []; let patch = null; let add = null;
    const q = { select: () => q, order: () => q, limit: () => q,
      insert: (r) => { add = r; return q; }, update: (p) => { patch = p; return q; },
      eq: (k, v) => { tests.push((r) => r[k] === v); return q; }, is: (k, v) => { tests.push((r) => (r[k] ?? null) === v); return q; },
      in: (k, v) => { tests.push((r) => v.includes(r[k])); return q; }, gt: (k, v) => { tests.push((r) => r[k] > v); return q; },
      gte: (k, v) => { tests.push((r) => r[k] >= v); return q; }, lte: (k, v) => { tests.push((r) => r[k] <= v); return q; },
      then: (done) => { if (add) { rows.push({ id: `x${n += 1}`, left_at: null, ...add }); done({ data: null, error: null }); return; } const hit = rows.filter((r) => tests.every((f) => f(r))); if (patch) hit.forEach((r) => Object.assign(r, patch)); done({ data: hit.map((r) => ({ ...r })), error: null }); } };
    return q;
  } };
}

test('start, a teammate joins, everyone leaves and it ends', async () => {
  const tables = {}; const s = db(tables); const a = { id: 'a' }; const b = { id: 'b' };
  assert.equal((await getPowerHour(s, a, NOW)).active, null);
  assert.equal((await changePowerHour(s, a, 'start', NOW)).active.secondsLeft, 2700);
  assert.equal((await getPowerHour(s, b, NOW)).active.joined, false);
  assert.equal((await changePowerHour(s, b, 'start', NOW + 1000)).active.people.length, 2); // joins, no second one
  assert.equal(tables.power_hours.length, 1);
  tables.call_taps.push({ user_id: 'b', tapped_at: at(5) });
  assert.equal((await changePowerHour(s, b, 'leave', NOW + 6 * 60000)).active.calls, 1); // what they did stays in the total
  assert.equal((await changePowerHour(s, a, 'leave', NOW + 7 * 60000)).active, null);
  await assert.rejects(changePowerHour(s, b, 'join', NOW + 8 * 60000), (e) => e.status === 409);
  await assert.rejects(changePowerHour(s, b, 'drop', NOW), (e) => e.status === 400);
});

test('without sql/071 the app is told, and nothing breaks', async () => {
  const s = { from: () => { const q = { select: () => q, gt: () => q, order: () => q, limit: () => q, then: (d) => d({ data: null, error: { code: 'PGRST205', message: 'Could not find the table' } }) }; return q; } };
  assert.equal((await getPowerHour(s, { id: 'a' }, NOW)).installed, false);
  await assert.rejects(changePowerHour(s, { id: 'a' }, 'start', NOW), (e) => e.status === 503);
});

test('the words on the card', () => {
  assert.equal(clock(65.4), '1:05'); assert.equal(clock(-3), '0:00');
  assert.equal(names(['Ana', 'Jo']), 'Ana and Jo'); assert.equal(names(['A', 'B', 'C', 'D', 'E']), 'A, B and 3 more');
  assert.match(cheer({ calls: 41, results: 1, people: ['a', 'b'] }), /41 calls and 1 result in one round, by 2 of you/);
});
