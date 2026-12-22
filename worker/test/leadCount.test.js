import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { getInsights, getRoughCount } from '../src/services/searchInsights.js';

// ---- the Worker ----

const TIMEOUT = { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } };
const counted = (left) => ({ data: { matched: 100, unclaimed: 80, left, cap: 5000 }, error: null });

function fakeDb(answer) {
  const calls = [];
  const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null, error: null }) };
  return { calls, from: () => q, rpc: async (name, args) => { calls.push(args.p_criteria); return answer(calls.length, args.p_criteria); } };
}

test('the quick ceiling adds up the chosen states, and says nothing when a specialty has no total yet', async () => {
  const rows = [['FL', 10], ['GA', 5], ['TX', 99]].map(([state, total]) => ({ state, taxonomy_code: 'A1', total }));
  let asked = 0;
  const db = { from: (name) => { assert.equal(name, 'territory_totals'); asked += 1; const q = { select: () => q, in: () => q, limit: async () => ({ data: rows, error: null }) }; return q; } };
  assert.deepEqual(await getRoughCount(db, { states: ['fl', 'GA'], taxonomyCodes: ['A1'] }), { total: 15 });
  assert.deepEqual(await getRoughCount(db, { taxonomyCodes: ['A1'] }), { total: 114 });
  assert.equal(asked, 1, 'the totals are kept for a few minutes');
  assert.deepEqual(await getRoughCount(db, { states: ['FL'], taxonomyCodes: ['A1', 'B2'] }), { total: null });
  assert.deepEqual(await getRoughCount(db, { states: ['FL'] }), { total: null });
});

test('a count that runs out of time says so at once: asking again is up to the page', async () => {
  const slow = fakeDb(() => TIMEOUT);
  await assert.rejects(getInsights(slow, 'retry-2', { states: ['FL'] }), (err) => err.status === 503 && /too long/.test(err.message));
  assert.equal(slow.calls.length, 1);

  const broken = fakeDb(() => ({ data: null, error: { code: 'XX000', message: 'boom' } }));
  await assert.rejects(getInsights(broken, 'retry-3', { states: ['FL'] }), (err) => err.status === 502);
  assert.equal(broken.calls.length, 1);
});

test('suggestions stop at the first one that times out, keeping those already found', async () => {
  const db = fakeDb((n) => (n === 1 ? counted(0) : n === 2 ? counted(9) : TIMEOUT));
  const result = await getInsights(db, 'retry-4', { states: ['FL'], hasPhone: true, hasDecisionMaker: true, activeMedicare: true, zip: '331' });
  assert.equal(result.suggestions.length, 1);
  assert.equal(db.calls.length, 3);
});

// ---- the page: the real runInsights from docs/app.js ----

function page() {
  const app = fs.readFileSync(new URL('../../docs/app.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const a = app.indexOf('async function runInsights()');
  const b = app.indexOf('// Quick picks are counted on top', a);
  assert.ok(a > 0 && b > a);
  const pending = [];
  const shown = [];
  const picksFor = [];
  const box = { hidden: false, classList: { remove() {} } };
  const ctx = {
    console: { log() {} }, filters: 'A', picksFor, timers: [], rough: [], setTimeout: (fn) => ctx.timers.push(fn), clearTimeout() {},
    renderRoughCount: (most, counting) => ctx.rough.push([most.total, counting]),
    state: { insightsSeq: 0, insightsRunning: false, insightsWaiting: false },
    els: { form: { classList: { contains: () => false } } }, document: { getElementById: () => box },
    apiGet: (path, params) => new Promise((resolve, reject) => pending.push({ params, resolve, reject })),
    loadQuickPicks: async (params) => { picksFor.push(params); return []; },
    renderEmptyResults: () => {}, renderAvailability: (ins) => shown.push(ins.left), renderSearchProgress() {}, renderQuickPicks() {}, syncSearchMoreButton() {}, scheduleInsights() {},
  };
  ctx.insightParams = () => ctx.filters;
  vm.createContext(ctx);
  vm.runInContext(app.slice(a, b), ctx);
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  return { ctx, pending, shown, picksFor, box, settle };
}

test('changing filters while a count runs does not start another; the latest is counted next', async () => {
  const p = page();
  p.ctx.runInsights();
  for (const f of ['B', 'C', 'D']) { p.ctx.filters = f; p.ctx.runInsights(); }
  assert.deepEqual(p.pending.map((x) => x.params), ['A'], 'one at a time');
  p.pending[0].resolve({ left: 1 });
  await p.settle();
  assert.deepEqual(p.pending.map((x) => x.params), ['A', 'D'], 'B and C are never counted');
  assert.deepEqual(p.shown, [], 'the answer for the old filters is not shown');
  p.pending[1].resolve({ left: 4 });
  await p.settle();
  assert.deepEqual(p.shown, [4]);
  assert.deepEqual(p.picksFor, ['D'], 'quick picks come after the count, for the latest filters only');
  p.ctx.runInsights();
  assert.equal(p.pending.length, 3, 'free to count again');
});

test('a count that fails does not block the next one', async () => {
  const p = page();
  p.ctx.runInsights();
  p.ctx.filters = 'B';
  p.ctx.runInsights();
  p.pending[0].reject(new Error('too long'));
  await p.settle();
  assert.deepEqual(p.pending.map((x) => x.params), ['A', 'B']);
  p.pending[1].reject(new Error('too long'));
  await p.settle();
  assert.deepEqual(p.pending.map((x) => x.params), ['A', 'B', 'B'], 'asked once more, for the current filters only');
  p.pending[2].reject(new Error('too long'));
  await p.settle();
  assert.equal(p.box.hidden, true);
  assert.equal(p.pending.length, 3);
  assert.equal(p.ctx.state.insightsRunning, false);
});

test('a slow count shows the most there can be, and keeps it when the count never arrives', async () => {
  const p = page();
  p.ctx.runInsights();
  p.ctx.timers[0]();
  p.pending[1].resolve({ total: 900 });
  await p.settle();
  assert.deepEqual(p.ctx.rough, [[900, true]]);
  p.pending[0].reject(new Error('too long'));
  await p.settle();
  p.pending[2].reject(new Error('too long'));
  await p.settle();
  assert.deepEqual(p.ctx.rough, [[900, true], [900, false]]);
  assert.equal(p.box.hidden, false);
});

test('the real count is never replaced by the ceiling', async () => {
  const p = page();
  p.ctx.runInsights();
  p.ctx.timers[0]();
  p.pending[0].resolve({ left: 7 });
  await p.settle();
  p.pending[1].resolve({ total: 900 });
  await p.settle();
  assert.deepEqual([p.shown, p.ctx.rough], [[7], []]);
});
