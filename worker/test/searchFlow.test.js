import test from 'node:test';
import assert from 'node:assert/strict';
import { searchCompanies } from '../src/services/companyService.js';
import { shownAmong } from '../src/repos/leadShownRepo.js';
import { NO_SUCH_SPECIALTY } from '../src/lib/searchFilters.js';

// A stand-in for the Supabase client: every table query answers "no rows", and
// every rpc is recorded and answered by the handler for that function.
function fakeDb(handlers, tables = {}) {
  const calls = [];
  const query = (table) => {
    const q = new Proxy(function () {}, {
      get(_, prop) {
        if (prop === 'then') return (resolve) => resolve(tables[table] || { data: [], error: null });
        if (prop === 'maybeSingle') return () => Promise.resolve({ data: null, error: null });
        return () => q;
      },
    });
    return q;
  };
  return {
    calls,
    from: (table) => query(table),
    rpc: async (name, args) => {
      calls.push({ name, args });
      const handler = handlers[name];
      return handler ? handler(args) : { data: [], error: null };
    },
  };
}

const row = (npi, name, over = {}) => ({
  npi, name, enumeration_type: 'NPI-2', status: 'A', is_organization: true,
  address_line1: '1 Main St', address_line2: null, city: 'Miami', state: 'FL', postal_code: '33101', country_code: 'US',
  phone: null, taxonomy_code: '332B00000X', taxonomy_description: null, official_first_name: null, official_last_name: null,
  official_credential: null, official_title: null, official_phone: null, last_updated: '2025-01-01', deactivation_date: null,
  medicare_total_claims: null, medicare_total_services: null, medicare_total_beneficiaries: null, medicare_payment: null, medicare_allowed: null,
  total_count: null, count_capped: false, ...over,
});

// The database's order (here: most Medicare claims first). The Worker must keep it.
const dbOrder = [
  row('1000000001', 'ALPHA', { medicare_total_claims: 900 }),
  row('1000000002', 'BRAVO', { medicare_total_claims: 50 }),
  row('1000000003', 'CHARLIE'),
];
const names = (result) => result.companies.map((c) => c.name);

const dmedesk = { npiSource: () => 'dmedesk' };

test('a sorted search asks the database once, for every state and specialty, and keeps its order', async () => {
  const db = fakeDb({ search_providers_v2: async () => ({ data: dbOrder, error: null }) });
  const result = await searchCompanies(dmedesk, db, {
    states: ['FL', 'TX'], taxonomyDescriptions: ['DME', 'Pharmacy'], taxonomyCodes: ['332B00000X', '333600000X'],
    sortBy: 'medicare', limit: 10, source: 'dmedesk',
  }, { userId: 'user-1' });

  const searches = db.calls.filter((c) => c.name.startsWith('search_providers'));
  assert.equal(searches.length, 1, 'one query, not one per state and specialty');
  assert.equal(searches[0].name, 'search_providers_v2');
  assert.deepEqual(searches[0].args.p_criteria.states, ['FL', 'TX']);
  assert.deepEqual(searches[0].args.p_criteria.taxonomyCodes, ['332B00000X', '333600000X']);
  assert.equal(searches[0].args.p_criteria.sortBy, 'medicare');
  assert.equal(searches[0].args.p_criteria.includeCount, false);

  assert.deepEqual(names(result), ['ALPHA', 'BRAVO', 'CHARLIE']);
  assert.deepEqual(Object.keys(result.variantSkips), ['*|medicare']);
  assert.equal(result.companies.every((c) => !('score' in c) || c.score == null), true, 'leads are no longer scored');
});

test('quality filters reach the database, and there is no score filter any more', async () => {
  const db = fakeDb({ search_providers_v2: async () => ({ data: [], error: null }) });
  await searchCompanies(dmedesk, db, {
    states: ['FL'], hasPhone: true, hasDecisionMaker: true, activeMedicare: true, zip: '331', sortBy: 'medicare', minMedicareClaims: 10, limit: 5,
    source: 'dmedesk',
  }, { userId: 'user-1' });
  const payload = db.calls.find((c) => c.name === 'search_providers_v2').args.p_criteria;
  assert.deepEqual(
    [payload.hasPhone, payload.hasDecisionMaker, payload.activeMedicare, payload.zip, payload.minMedicareClaims],
    [true, true, true, '331', 10]
  );
  assert.equal('minScore' in payload, false);
  assert.equal('scoreWeights' in payload, false);
});

test('a plain search on DME Desk uses the same function, one state and specialty at a time, in the database order', async () => {
  const db = fakeDb({ search_providers_v2: async () => ({ data: dbOrder, error: null }) });
  const result = await searchCompanies(dmedesk, db, {
    states: ['FL'], taxonomyDescriptions: ['DME'], taxonomyCodes: ['332B00000X'], limit: 10, source: 'dmedesk',
  }, { userId: 'user-1' });
  const searches = db.calls.filter((c) => c.name.startsWith('search_providers'));
  assert.equal(searches[0].name, 'search_providers_v2'); // never the older per-row-lookup function
  assert.equal(searches[0].args.p_criteria.state, 'FL');
  assert.equal(searches[0].args.p_criteria.taxonomyCode, '332B00000X');
  assert.equal('states' in searches[0].args.p_criteria, false);
  assert.equal('sortBy' in searches[0].args.p_criteria, false);
  assert.deepEqual(names(result), ['ALPHA', 'BRAVO', 'CHARLIE']); // no re-sorting
});

test('a specialty we cannot find a code for matches nothing', async () => {
  const db = fakeDb({ search_providers_v2: async () => ({ data: [], error: null }) });
  await searchCompanies(dmedesk, db, { states: ['FL'], taxonomyDescriptions: ['Made Up'], taxonomyCodes: [undefined], limit: 10, source: 'dmedesk' }, { userId: 'user-1' });
  const payload = db.calls.find((c) => c.name === 'search_providers_v2').args.p_criteria;
  assert.equal(payload.taxonomyCode, NO_SUCH_SPECIALTY);
});

test('a phone or name lookup is one query, and is not remembered as search progress', async () => {
  const db = fakeDb({ search_providers_v2: async () => ({ data: [dbOrder[0]], error: null }) });
  const result = await searchCompanies(dmedesk, db, { lookupPhone: '3055550101', states: ['TX'], limit: 10, source: 'dmedesk' }, { userId: 'user-1' });
  const searches = db.calls.filter((c) => c.name.startsWith('search_providers'));
  assert.equal(searches.length, 1);
  assert.equal(searches[0].args.p_criteria.phone, '3055550101');
  assert.equal(result.companies.length, 1);
});

test('asking the database for a function that is not installed is a clear 503', async () => {
  const db = fakeDb({ search_providers_v2: async () => ({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.search_providers_v2' } }) });
  const result = await searchCompanies(dmedesk, db, { states: ['FL'], sortBy: 'medicare', limit: 5, source: 'dmedesk' }, { userId: 'user-1' });
  // A failed variant is reported, not thrown, exactly as before.
  assert.equal(result.companies.length, 0);
  assert.match(result.rejectedVariants[0].message, /sql\/021_search_insights\.sql/);
});

// ---- paging: "Search more" must not lose rows --------------------------------

// A table of 450 providers served in the database's order, honouring p_limit / p_skip
// the way search_providers_v2 does.
const table = Array.from({ length: 450 }, (_, i) => row(String(1000000000 + i), `CO ${i}`));
const pagedDb = () => fakeDb({
  search_providers_v2: async ({ p_limit, p_skip }) => ({ data: table.slice(p_skip, p_skip + p_limit), error: null }),
});

test('paging with Search more reaches every provider exactly once', async () => {
  const db = pagedDb();
  const seen = [];
  let variantSkips = {};
  let exhausted = false;
  for (let click = 0; click < 40 && !exhausted; click++) {
    const result = await searchCompanies(dmedesk, db, {
      states: ['FL'], taxonomyDescriptions: ['DME'], taxonomyCodes: ['332B00000X'], limit: 20, source: 'dmedesk',
      variantSkips, excludeNpis: seen,
    }, { userId: 'user-1', clientProvidedVariantSkips: click > 0 });
    result.companies.forEach((c) => seen.push(String(c.npi)));
    variantSkips = result.variantSkips;
    exhausted = result.exhaustedRegistry;
  }
  assert.equal(new Set(seen).size, seen.length, 'no provider is shown twice');
  assert.equal(seen.length, 450, 'every provider in the table was reachable');
});

test('a page that is only partly used is not marked as done', async () => {
  const db = pagedDb();
  const result = await searchCompanies(dmedesk, db, {
    states: ['FL'], taxonomyDescriptions: ['DME'], taxonomyCodes: ['332B00000X'], limit: 20, source: 'dmedesk',
  }, { userId: 'user-1' });
  assert.equal(result.companies.length, 20);
  assert.equal(result.exhaustedRegistry, false);
  assert.equal(Object.values(result.variantSkips)[0], 20, 'the bookmark moves by what was shown, not by the page size');
});

test('the first look at a search reads a small page, not 200 rows to show 20 leads', async () => {
  const limits = [];
  const db = fakeDb({
    search_providers_v2: async ({ p_limit, p_skip }) => { limits.push(p_limit); return { data: table.slice(p_skip, p_skip + p_limit), error: null }; },
  });
  const result = await searchCompanies(dmedesk, db, {
    states: ['FL'], taxonomyDescriptions: ['DME'], taxonomyCodes: ['332B00000X'], limit: 20, source: 'dmedesk',
  }, { userId: 'user-1' });
  assert.equal(result.companies.length, 20);
  assert.deepEqual(limits, [80], 'one query of 4x what is shown');
});

test('a lead that said no on a call is left out and counted, unless it is asked for or looked up', async () => {
  const notes = { data: [{ npi: '1000000002', body: 'Not interested', user_id: 'user-2', created_at: new Date(Date.now() - 86_400_000).toISOString() }], error: null };
  const db = (comments = notes) => fakeDb({ search_providers_v2: async () => ({ data: dbOrder, error: null }) }, { lead_comments: comments });
  const base = { states: ['FL'], taxonomyDescriptions: ['DME'], taxonomyCodes: ['332B00000X'], limit: 50, source: 'dmedesk' };
  const ask = (over, comments) => searchCompanies(dmedesk, db(comments), { ...base, ...over }, { userId: 'user-1' });

  const plain = await ask({});
  assert.deepEqual([names(plain).includes('BRAVO'), plain.companies.length, plain.excludedAsSaidNo], [false, 2, 1]);
  const shown = await ask({ showSaidNo: true });
  assert.deepEqual([names(shown).includes('BRAVO'), shown.excludedAsSaidNo], [true, 0]);
  assert.equal(shown.companies.find((c) => c.name === 'BRAVO').lastCall.result, 'Not interested');
  assert.ok(names(await ask({ lookupText: 'bravo' })).includes('BRAVO'), 'a lookup finds it');
  assert.equal(plain.held, undefined, 'an ordinary search does not list claimed leads');
  assert.equal((await ask({}, { data: null, error: { message: 'timeout', code: '57014' } })).companies.length, 3, 'the search still works when the notes cannot be read');
});

test('a lookup of a claimed business says who has it instead of finding nothing', async () => {
  const db = fakeDb({ search_providers_v2: async () => ({ data: [dbOrder[0]], error: null }) },
    { leads: { data: [{ npi: '1000000001', claimed_by: 'user-2', status: 'voicemail', status_updated_at: '2026-12-01', is_disconnected: false }], error: null }, app_users: { data: [{ id: 'user-2', display_name: 'Ana' }], error: null } });
  const result = await searchCompanies(dmedesk, db, { lookupText: 'alpha', limit: 20, source: 'dmedesk' }, { userId: 'user-1' });
  assert.equal(result.companies.length, 0);
  assert.deepEqual(result.held, [{ npi: '1000000001', name: 'ALPHA', city: 'Miami', state: 'FL', by: 'Ana', mine: false, status: 'voicemail', at: '2026-12-01', disconnected: false }]);
});

test('a search over more pairs than it can read at once still brings back the number asked for', async () => {
  // 50 states x 2 specialties = 100 queries; only 24 are read per search (a request may make 50 in all). Taking one lead from each gave too few.
  const states = Array.from({ length: 50 }, (_, i) => `S${String(i).padStart(2, '0')}`);
  const codes = ['332B00000X', '335E00000X'];
  const db = fakeDb({
    search_providers_v2: async ({ p_criteria, p_limit, p_skip }) => {
      const base = 1000000000 + (states.indexOf(p_criteria.state) * 2 + codes.indexOf(p_criteria.taxonomyCode)) * 1000;
      const all = Array.from({ length: 300 }, (_, i) => row(String(base + i), `CO ${base + i}`, { state: p_criteria.state }));
      return { data: all.slice(p_skip, p_skip + p_limit), error: null };
    },
  });
  const seen = [];
  let variantSkips = {};
  for (let click = 0; click < 4; click++) {
    const result = await searchCompanies(dmedesk, db, {
      states, taxonomyDescriptions: ['DME', 'Prosthetics'], taxonomyCodes: codes, limit: 50, source: 'dmedesk', variantSkips, excludeNpis: seen,
    }, { userId: 'user-1', clientProvidedVariantSkips: click > 0 });
    assert.equal(result.companies.length, 50);
    assert.equal(new Set(result.companies.map((c) => c.address.state)).size, 12, 'still a mix of every state that was read');
    result.companies.forEach((c) => seen.push(String(c.npi)));
    variantSkips = result.variantSkips;
  }
  assert.equal(new Set(seen).size, 200, 'no lead is shown twice');
  assert.equal(variantSkips['S00|DME'] > 0 && variantSkips['S00|DME'] < 60, true, 'the bookmark moves only past what was looked at');
});

// ---- saved bookmarks from before the paging fix --------------------------------

import { readPositions, fingerprint } from '../src/repos/searchProgressRepo.js';

test('an old bookmark loses its position but is otherwise left alone; a new one keeps it', () => {
  assert.deepEqual(readPositions({ '*|': 400 }), {}, 'no marker: the position may be past unseen rows');
  assert.deepEqual(readPositions({ 'FL|DME': -1 }), {}, '"done" from the old code cannot be trusted either');
  assert.deepEqual(readPositions({ '*|': 40, _v: 2 }), { '*|': 40 }, 'stamped bookmarks keep their position, without the marker');
  assert.deepEqual(readPositions(null), {});
});

// ---- a failed page is not "no more leads"; Rescan finds what was never shown ----------

const baseCriteria = { states: ['FL'], taxonomyDescriptions: ['DME'], taxonomyCodes: ['332B00000X'], source: 'dmedesk' };

test('a page that fails is reported and retried, never mistaken for the end of the results', async () => {
  const failing = fakeDb({ search_providers_v2: async () => ({ data: null, error: { message: 'canceling statement due to statement timeout' } }) });
  const none = await searchCompanies(dmedesk, failing, { ...baseCriteria, limit: 20 }, { userId: 'user-1' });
  assert.equal(none.companies.length, 0);
  assert.equal(none.exhaustedRegistry, false, 'a timeout is not the end of the list');
  assert.equal(none.searchErrors.length, 1);
  assert.match(none.searchErrors[0].message, /timeout/);

  // The first page works, the second one times out: keep what was found, stay where we were.
  const flaky = fakeDb({
    search_providers_v2: async ({ p_skip, p_limit }) => (p_skip >= 200
      ? { data: null, error: { message: 'canceling statement due to statement timeout' } }
      : { data: table.slice(p_skip, p_skip + p_limit), error: null }),
  });
  const partial = await searchCompanies(dmedesk, flaky, { ...baseCriteria, limit: 250 }, { userId: 'user-1' });
  assert.equal(partial.companies.length, 200);
  assert.equal(partial.exhaustedRegistry, false);
  assert.equal(Object.values(partial.variantSkips)[0], 200, 'the position stops at the last page that was read');
  assert.equal(partial.searchErrors.length, 1);
});

test('Rescan starts from the top again and skips what was already seen, even when the saved position says "done"', async () => {
  const seen = table.slice(0, 100).map((r) => r.npi);
  const db = {
    calls: [],
    from(name) {
      const q = new Proxy(function () {}, {
        get(_, prop) {
          if (prop === 'then') return (resolve) => resolve({ data: [], error: null });
          if (prop === 'maybeSingle') return () => Promise.resolve({ data: name === 'search_progress' ? { variant_skips: { 'FL|DME': -1, _v: 2 }, seen_npis: seen } : null, error: null });
          return () => q;
        },
      });
      return q;
    },
    rpc: async (fn, args) => ({ data: table.slice(args.p_skip, args.p_skip + args.p_limit), error: null }),
  };
  const result = await searchCompanies(dmedesk, db, { ...baseCriteria, limit: 20 }, { userId: 'user-1', rescan: true });
  assert.equal(result.companies.length, 20);
  assert.equal(result.companies[0].npi, table[100].npi, 'the first 100 were seen already, so the rescan starts at the 101st');
  assert.equal(result.exhaustedRegistry, false);
});

// ---- leads shown by another search over the same states and specialties ----------

const MISSING = { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } };

// shown: null = sql/059 not installed; otherwise the NPIs lead_shown already holds for the rep.
// related: null = sql/064 not installed; otherwise the NPIs it says to skip (shown, or the same business).
function bookmarksDb(bookmarks, shown = null, related = null) {
  const saved = [];
  const recorded = [];
  const db = {
    saved,
    recorded,
    from(name) {
      const q = new Proxy(function () {}, {
        get(_, prop) {
          if (prop === 'then') return (resolve) => resolve({ data: name === 'search_progress' ? bookmarks : [], error: null });
          if (prop === 'maybeSingle') return () => Promise.resolve({ data: null, error: null });
          if (prop === 'upsert') return (row) => { saved.push(row); return q; };
          return () => q;
        },
      });
      return q;
    },
    rpc: async (fn, args) => {
      if (fn === 'lead_shown_or_related') return related ? { data: args.p_npis.filter((n) => related.includes(n)), error: null } : MISSING;
      if (fn === 'lead_shown_among') return shown ? { data: args.p_npis.filter((n) => shown.includes(n)), error: null } : MISSING;
      if (fn === 'record_leads_shown') {
        if (!shown) return MISSING;
        recorded.push(...args.p_npis);
        return { data: args.p_npis.length, error: null };
      }
      return { data: table.slice(args.p_skip, args.p_skip + args.p_limit), error: null };
    },
  };
  return db;
}

test('a lead shown by any earlier search (lead_shown) is skipped, and what is shown now is recorded', async () => {
  const shown = table.slice(0, 30).map((r) => r.npi);
  const db = bookmarksDb([], shown);
  const result = await searchCompanies(dmedesk, db, { ...baseCriteria, states: ['GA'], limit: 20 }, { userId: 'user-1' });
  assert.equal(result.companies[0].npi, table[30].npi, 'another state, but these were shown already');
  assert.deepEqual(db.recorded, table.slice(30, 50).map((r) => r.npi));
  assert.ok(!db.saved.find(Boolean).seen_npis.includes(table[0].npi), 'not copied into this bookmark');

  const reset = await searchCompanies(dmedesk, bookmarksDb([], shown), { ...baseCriteria, limit: 20 }, { userId: 'user-1', resetProgress: true });
  assert.equal(reset.companies[0].npi, table[0].npi, 'reset still shows everything again');
});

test('another location of a business already shown is skipped too (sql/064)', async () => {
  const shown = [table[0].npi];
  const related = [table[0].npi, table[2].npi];
  const result = await searchCompanies(dmedesk, bookmarksDb([], shown, related), { ...baseCriteria, limit: 3 }, { userId: 'user-1' });
  assert.deepEqual(result.companies.map((c) => c.npi), [table[1].npi, table[3].npi, table[4].npi]);

  const reset = await searchCompanies(dmedesk, bookmarksDb([], shown, related), { ...baseCriteria, limit: 3 }, { userId: 'user-1', resetProgress: true });
  assert.deepEqual(reset.companies.map((c) => c.npi), table.slice(0, 3).map((r) => r.npi), 'Start over still shows everything');
});

test('more than 1,000 already-shown leads are all recognised, with or without sql/064', async () => {
  const npis = Array.from({ length: 2500 }, (_, i) => String(1000000000 + i));
  const sizes = [];
  const before064 = { rpc: async (fn, args) => {
    if (fn !== 'lead_shown_among') return MISSING;
    sizes.push(args.p_npis.length);
    return { data: args.p_npis.slice(0, 1000), error: null }; // the API's row limit
  } };
  assert.equal((await shownAmong(before064, 'user-1', npis)).size, 2500);
  assert.deepEqual(sizes, [1000, 1000, 500]);
  const after064 = { rpc: async (fn, args) => { assert.equal(fn, 'lead_shown_or_related'); return { data: args.p_npis, error: null }; } };
  assert.equal((await shownAmong(after064, 'user-1', npis)).size, 2500);
});

test('a different year or keyword list does not show the leads another search already showed', async () => {
  const other = { ...baseCriteria, lastUpdatedYears: ['2024'], excludeKeywords: ['pharmacy'] };
  const otherSeen = table.slice(0, 30).map((r) => r.npi);
  const db = bookmarksDb([{ filter_fingerprint: fingerprint(other), seen_npis: otherSeen }]);
  const result = await searchCompanies(dmedesk, db, { ...baseCriteria, limit: 20 }, { userId: 'user-1' });
  assert.equal(result.companies[0].npi, table[30].npi, 'the 30 shown by the other search are skipped');
  const savedSeen = db.saved.find(Boolean).seen_npis;
  assert.ok(!savedSeen.includes(table[0].npi), "the other search's leads are not copied into this bookmark");
  assert.ok(savedSeen.includes(table[30].npi));

  const reset = await searchCompanies(dmedesk, bookmarksDb([{ filter_fingerprint: fingerprint(other), seen_npis: otherSeen }]),
    { ...baseCriteria, limit: 20 }, { userId: 'user-1', resetProgress: true });
  assert.equal(reset.companies[0].npi, table[0].npi, 'reset still shows everything again');
});

test('another state or specialty keeps its own seen list', async () => {
  const otherState = { ...baseCriteria, states: ['GA'] };
  const db = bookmarksDb([{ filter_fingerprint: fingerprint(otherState), seen_npis: table.slice(0, 30).map((r) => r.npi) }]);
  const result = await searchCompanies(dmedesk, db, { ...baseCriteria, limit: 20 }, { userId: 'user-1' });
  assert.equal(result.companies[0].npi, table[0].npi);
});
