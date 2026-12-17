import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readAdvancedCriteria, relaxedVariants, toFilterPayload, usesAdvancedSearch } from '../src/lib/searchFilters.js';
import { fingerprint } from '../src/repos/searchProgressRepo.js';
import { hasMaListings, maListingsAmong } from '../src/repos/maListingsRepo.js';
import { searchCompanies } from '../src/services/companyService.js';
import { getCapabilities } from '../src/services/searchInsights.js';
import { listClaimedPage } from '../src/repos/leadsRepo.js';
import { parseListParams } from '../src/lib/leadView.js';

const require = createRequire(import.meta.url);
const { advantageItem, buildWhyCall } = require('../../docs/whycall.js');
const { buildCallBrief } = require('../../docs/callbrief.js');

// `tables` answers a select by table name; everything else is empty.
function fakeDb({ tables = {}, rpcs = {} } = {}) {
  const asked = [];
  return {
    asked,
    from(table) {
      const filters = {};
      const q = new Proxy(function () {}, {
        get(_, prop) {
          if (prop === 'then') return (resolve) => { asked.push(table); resolve(tables[table] ? tables[table](filters) : { data: [], error: null, count: 0 }); };
          if (prop === 'maybeSingle') return () => Promise.resolve({ data: null, error: null });
          if (prop === 'upsert') return () => Promise.resolve({ error: null });
          if (prop === 'in') return (column, values) => { filters[column] = values; return q; };
          return () => q;
        },
      });
      return q;
    },
    rpc: async (name, args) => (rpcs[name] ? rpcs[name](args) : { data: [], error: null }),
  };
}

const rows = [
  { npi: '1000000001', insurer: 'UnitedHealthcare', plan_year: 2026, plans_in_state: 12 },
  { npi: '1000000001', insurer: 'Great Plains Medicare Advantage', plan_year: 2027, plans_in_state: 1 },
];
const listed = { ma_network_listings: ({ npi }) => ({ data: rows.filter((r) => !npi || npi.includes(r.npi)), error: null }) };
const missing = { ma_network_listings: () => ({ data: null, error: { message: 'no such table' } }) };
const provider = (npi, name) => ({ npi, name, enumeration_type: 'NPI-2', status: 'A', is_organization: true, city: 'Miami', state: 'FL', taxonomy_code: '332B00000X' });
const providers = [provider('1000000001', 'ALPHA'), provider('1000000002', 'BRAVO')];
const search_providers_v2 = async ({ p_limit, p_skip }) => ({ data: providers.slice(p_skip, p_skip + p_limit), error: null });
const dmedesk = { npiSource: () => 'dmedesk' };
const criteria = { states: ['FL'], taxonomyDescriptions: ['DME'], taxonomyCodes: ['332B00000X'], limit: 10, source: 'dmedesk' };

test('the filter is read, sent to the database, bookmarked apart and can be dropped again', () => {
  const c = readAdvancedCriteria((k) => ({ medicareAdvantage: 'on' }[k]));
  assert.deepEqual(c, { medicareAdvantage: true });
  assert.equal(usesAdvancedSearch(c), true);
  assert.equal(toFilterPayload({ states: ['FL'], ...c }, {}).medicareAdvantage, true);
  assert.equal('medicareAdvantage' in toFilterPayload({ states: ['FL'] }), false);
  assert.equal(relaxedVariants({ ...criteria, ...c }).find((v) => v.key === 'medicareAdvantage').criteria.medicareAdvantage, undefined);
  assert.equal(fingerprint(criteria), fingerprint({ ...criteria, medicareAdvantage: undefined }));
  assert.notEqual(fingerprint(criteria), fingerprint({ ...criteria, medicareAdvantage: true }));
});

test('a search labels the suppliers that are listed, with one request', async () => {
  const db = fakeDb({ tables: listed, rpcs: { search_providers_v2 } });
  const r = await searchCompanies(dmedesk, db, criteria, { userId: 'u1' });
  assert.deepEqual(r.companies.map((c) => c.name), ['ALPHA', 'BRAVO']);
  assert.deepEqual(r.companies[0].medicareAdvantage, [
    { insurer: 'Great Plains Medicare Advantage', planYear: 2027, plans: 1 }, { insurer: 'UnitedHealthcare', planYear: 2026, plans: 12 }]);
  assert.equal('medicareAdvantage' in r.companies[1], false);
  assert.equal(db.asked.filter((t) => t === 'ma_network_listings').length, 1);
});

test('before sql/066 is run, searches work and nobody is labeled', async () => {
  const r = await searchCompanies(dmedesk, fakeDb({ tables: missing, rpcs: { search_providers_v2 } }), criteria, { userId: 'u1' });
  assert.equal(r.companies.length, 2);
  assert.equal(r.companies.some((c) => c.medicareAdvantage), false);
  assert.equal((await maListingsAmong(fakeDb({ tables: missing }), ['1'])).size, 0);
  assert.equal(await hasMaListings(fakeDb({ tables: missing })), false);
  assert.equal(await hasMaListings(fakeDb()), false); // installed, nothing loaded yet
  assert.equal(await hasMaListings(fakeDb({ tables: listed })), true);
});

test('claimed leads carry the label', async () => {
  const leads = { leads: () => ({ data: [{ npi: '1000000001', company_name: 'ALPHA', status: 'new' }, { npi: '1000000002', company_name: 'BRAVO', status: 'new' }], error: null, count: 2 }) };
  const page = await listClaimedPage(fakeDb({ tables: { ...listed, ...leads } }), { id: 'u1', displayName: 'Rep' }, parseListParams(() => undefined));
  const byNpi = Object.fromEntries(page.leads.map((l) => [l.npi, l]));
  assert.equal(byNpi['1000000001'].medicareAdvantage.length, 2);
  assert.equal('medicareAdvantage' in byNpi['1000000002'], false);
});

test('the checkbox is offered once the filter exists and an insurer is loaded', async () => {
  // Cached per process, so only the ready case goes through getCapabilities.
  const db = fakeDb({ tables: listed, rpcs: {
    search_features: async () => ({ data: { version: 1 }, error: null }),
    provider_filter_sql: async () => ({ data: '(x) and exists (select 1 from public.ma_network_listings ma where ma.npi = r.npi)', error: null }),
  } });
  assert.equal((await getCapabilities(dmedesk, db)).medicareAdvantage, true);
});

test('the card and call brief name the insurers, and never say "not in network"', () => {
  const listings = [{ insurer: 'UnitedHealthcare', planYear: 2026, plans: 12 }];
  const item = buildWhyCall({ medicareAdvantage: listings }).items.find((i) => i.key === 'advantage');
  assert.equal(`${item.label}: ${item.text}`, 'Medicare Advantage: UnitedHealthcare');
  assert.match(item.title, /12 plans in their state, 2026/);
  for (const none of [null, undefined, []]) assert.equal(advantageItem(none), null);
  const brief = JSON.stringify(buildCallBrief({ company: { name: 'X', medicareAdvantage: listings } }));
  assert.match(brief, /Listed with UnitedHealthcare/);
  assert.doesNotMatch(JSON.stringify(buildCallBrief({ company: { name: 'X' } })), /Listed with/);
});
