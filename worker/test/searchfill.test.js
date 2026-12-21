import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// docs/ is served as plain scripts, so it is loaded the way a browser without modules would see it.
function loadFill() {
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(new URL('../../docs/searchfill.js', import.meta.url), 'utf8'), { module, Date });
  return module.exports;
}
const fill = loadFill();
const plain = (value) => JSON.parse(JSON.stringify(value));

let nextNpi = 1000000000;
const leads = (n) => Array.from({ length: n }, () => { const npi = String(nextNpi++); return { npi, locations: [{ npi }] }; });
const answer = (n, over = {}) => ({ companies: leads(n), excludedAsClaimed: 1, excludedAsRevoked: 0, variantSkips: { 'FL|DME': 10 }, exhaustedRegistry: false, searchErrors: [], rejectedVariants: [], ...over });
// Answers in turn; a function is called (to throw).
function server(...answers) {
  const asked = [];
  return { asked, ask: async (params) => { asked.push(params); const a = answers[asked.length - 1]; return typeof a === 'function' ? a() : a; } };
}
const first = { states: 'FL', limit: '50' };

test('a short answer is carried on from where it stopped until the limit is reached', async () => {
  const s = server(answer(0, { variantSkips: { 'FL|DME': 60 } }), answer(37, { variantSkips: { 'FL|DME': 120 } }), answer(13, { variantSkips: { 'FL|DME': 150 } }));
  const progress = [];
  const got = await fill.collect({ ask: s.ask, first, onProgress: (n, of) => progress.push([n, of]) });
  assert.equal(got.companies.length, 50);
  assert.deepEqual(progress, [[0, 50], [37, 50]]);
  assert.deepEqual(s.asked.map((p) => p.limit), ['50', '50', '13'], 'only what is still missing is asked for');
  assert.equal(s.asked[0].variantSkips, undefined, 'the first request is the same as before');
  assert.deepEqual(JSON.parse(s.asked[2].variantSkips), { 'FL|DME': 120 });
  assert.equal(new Set(s.asked[2].excludeNpis.split(',')).size, 37);
  assert.deepEqual(plain(got.variantSkips), { 'FL|DME': 150 }, 'Search more goes on from the last position');
  assert.equal(got.excludedAsClaimed, 3);
  assert.equal(got.stopped, null);
});

test('enough leads, the end of the list, or a database error: no further request', async () => {
  for (const only of [answer(50), answer(3, { exhaustedRegistry: true }), answer(3, { searchErrors: [{ message: 'timeout' }] }), answer(1, { variantSkips: {} })]) {
    const s = server(only);
    const got = await fill.collect({ ask: s.ask, first });
    assert.equal(s.asked.length, 1);
    assert.equal(got.companies.length, only.companies.length);
  }
});

test('it gives up after a set number of requests or a set time, and says the list has not ended', async () => {
  const many = server(...Array.from({ length: 20 }, () => answer(1)));
  const got = await fill.collect({ ask: many.ask, first });
  assert.equal(many.asked.length, fill.MAX_STEPS);
  assert.equal(got.exhaustedRegistry, false);

  let clock = 0;
  const slow = server(...Array.from({ length: 20 }, () => () => { clock += 25000; return answer(1); }));
  await fill.collect({ ask: slow.ask, first, now: () => clock });
  assert.equal(slow.asked.length, 3, 'nothing new is started after a minute');
});

test('a request that fails part way keeps the leads already found; a failed first one is an error as before', async () => {
  const s = server(answer(14), () => { throw new Error('no connection'); });
  const got = await fill.collect({ ask: s.ask, first });
  assert.equal(got.companies.length, 14);
  assert.equal(got.stopped.message, 'no connection');
  await assert.rejects(fill.collect({ ask: async () => { throw new Error('down'); }, first }), /down/);
});

test('Search more and Rescan: what was on screen stays left out, and only the first request rescans', async () => {
  const s = server(answer(1), answer(49));
  await fill.collect({ ask: s.ask, first: { ...first, rescan: 'true', excludeNpis: '1', variantSkips: '{}' }, seen: ['1999999999'] });
  assert.equal(s.asked[0].rescan, 'true');
  assert.equal(s.asked[1].rescan, undefined);
  assert.match(s.asked[1].excludeNpis, /^1999999999,/);
});

// ---- the page itself: the real executeSearch from docs/app.js ----

async function runPage(answers, { signedIn = () => true } = {}) {
  const app = fs.readFileSync(new URL('../../docs/app.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const cut = (from, to) => { const a = app.indexOf(from); const b = app.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return app.slice(a, b); };
  const s = server(...answers);
  const toasts = [];
  const context = {
    console, setTimeout: () => 0, clearTimeout() {}, module: undefined, Date,
    state: { resultPages: [], searchMoreVariantSkips: {}, searchMoreSeenNpis: [], insightsLeft: 0 },
    els: { searchMoreBtn: { hidden: true, disabled: false, dataset: {} }, searchMoreLabel: {}, resultsBody: {}, resultsTable: {} },
    setSearchFormDisabled() {}, setStatus() {}, skeletonRows: () => '', searchStatusMsgEl: () => null, updateSortIndicators() {}, persistProspectResults() {},
    showToast: (text) => toasts.push(text), getSession: () => (signedIn() ? { username: 'a' } : null), emptyRowHtml: (...a) => a.slice(2, 4).join(': '),
    apiGet: (path, params) => s.ask(params),
    APP_BUILD: 7, // a top-level const in app.js, outside the part cut out below
  };
  context.window = context;
  context.goToPage = (i) => { context.state.currentPage = i; };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(new URL('../../docs/searchfill.js', import.meta.url), 'utf8'), context);
  vm.runInContext(cut('function collectNpisFromCompanies', '// Locks every filter/control') + cut('async function executeSearch', 'async function searchMore()'), context);
  return { s, toasts, state: context.state, btn: context.els.searchMoreBtn, label: context.els.searchMoreLabel, search: (opts) => context.executeSearch({ ...first }, opts) };
}

test('nothing new yet is not "no matches": Search more stays, and its leads take the place of the empty page', async () => {
  const page = await runPage([...Array.from({ length: fill.MAX_STEPS }, () => answer(0)), answer(50)]);
  await page.search();
  assert.equal(page.btn.hidden, false);
  assert.equal(page.btn.disabled, false);
  assert.equal(page.label.textContent, 'Search more');
  assert.equal(page.state.resultPages[0].unfinished, true);
  await page.search({ isMore: true });
  assert.equal(page.state.resultPages.length, 1);
  assert.equal(page.state.resultPages[0].companies.length, 50);
});

test('a search that read everything and found nothing still hides Search more', async () => {
  const page = await runPage([answer(0, { exhaustedRegistry: true })]);
  await page.search();
  assert.equal(page.btn.hidden, true);
  assert.equal(page.state.resultPages[0].unfinished, undefined);
});

test('leads found before a lost connection are shown, and Search more can carry on', async () => {
  const page = await runPage([answer(14), () => { throw new Error('no connection'); }]);
  await page.search();
  assert.equal(page.state.resultPages[0].companies.length, 14);
  assert.equal(page.btn.disabled, false);
  assert.match(page.toasts[0], /stopped early/);

  let signedIn = true;
  const out = await runPage([answer(14), () => { signedIn = false; throw new Error('Session expired'); }], { signedIn: () => signedIn });
  await out.search();
  assert.equal(out.state.resultPages.length, 0, 'signed out meanwhile: nothing is left on screen for the next person');
});

test('every search request says which version of the page sent it', async () => {
  const page = await runPage([answer(10), answer(40, { exhaustedRegistry: true })]);
  await page.search();
  assert.equal(page.s.asked.length, 2);
  assert.ok(page.s.asked.every((p) => p.appBuild === 7), 'the first request and the one that carries on both send it');
  assert.equal(page.state.resultPages[0].companies.length, 50);
});
