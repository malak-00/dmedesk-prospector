import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { PRODUCT_FILTERS, readAdvancedCriteria, relaxedVariants, toFilterPayload, usesAdvancedSearch } from '../src/lib/searchFilters.js';
import { VERTICALS, verticalOf } from '../src/lib/productMix.js';
import { parseListParams } from '../src/lib/leadView.js';
import { listClaimedPage } from '../src/repos/leadsRepo.js';
import { fingerprint } from '../src/repos/searchProgressRepo.js';
import { hasSupplierProducts, supplierProductsAmong } from '../src/repos/supplierProductsRepo.js';
import { searchCompanies } from '../src/services/companyService.js';
import { getCapabilities } from '../src/services/searchInsights.js';

const { productsTag } = createRequire(import.meta.url)('../../docs/whycall.js');
const docs = (name) => readFileSync(new URL(`../../docs/${name}`, import.meta.url), 'utf8');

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
  { npi: '1000000001', product: 'ort', payment: '400.00', share: '0.0800', data_year: 2024 },
  { npi: '1000000001', product: 'cgm', payment: '2600.00', share: '0.5200', data_year: 2024 },
];
const loaded = { supplier_products: ({ npi }) => ({ data: rows.filter((r) => !npi || npi.includes(r.npi)), error: null }) };
const missing = { supplier_products: () => ({ data: null, error: { message: 'no such table' } }) };
const expected = [{ product: 'cgm', payment: 2600, share: 0.52, year: 2024 }, { product: 'ort', payment: 400, share: 0.08, year: 2024 }];
const provider = (npi, name) => ({ npi, name, enumeration_type: 'NPI-2', status: 'A', is_organization: true, city: 'Miami', state: 'FL', taxonomy_code: '332B00000X' });
const providers = [provider('1000000001', 'ALPHA'), provider('1000000002', 'BRAVO')];
const dmedesk = { npiSource: () => 'dmedesk' };
const criteria = { states: ['FL'], taxonomyDescriptions: ['DME'], taxonomyCodes: ['332B00000X'], limit: 10, source: 'dmedesk' };

test('the code list shared with the loader matches the lead card', () => {
  const codes = JSON.parse(readFileSync(new URL('../../scripts/tests/product_codes.json', import.meta.url), 'utf8'));
  for (const [product, members] of Object.entries(codes)) for (const code of members) assert.equal(verticalOf(code), product === 'none' ? null : product, code);
  assert.deepEqual(Object.keys(PRODUCT_FILTERS).sort(), VERTICALS.map((v) => v.key).sort());
});

test('the filter is read, sent, bookmarked apart and can be dropped again', () => {
  const read = (products) => readAdvancedCriteria((k) => ({ products }[k]));
  const c = read('ort,cgm');
  assert.deepEqual(c, { products: ['cgm', 'ort'] });
  assert.deepEqual(read('cgm, ORT,nonsense'), c);
  assert.deepEqual(read("x');--"), {});
  assert.deepEqual(read(undefined), {});
  assert.equal(usesAdvancedSearch(c), true);
  assert.equal(usesAdvancedSearch({ products: [] }), false);
  assert.deepEqual(toFilterPayload({ states: ['FL'], ...c }).products, ['cgm', 'ort']);
  assert.equal('products' in toFilterPayload({ states: ['FL'] }), false);
  const loosened = relaxedVariants({ ...criteria, ...c }).find((v) => v.key === 'products');
  assert.equal(loosened.criteria.products, undefined);
  assert.match(loosened.label, /CGM or orthotics & prosthetics/);
  assert.equal(fingerprint(criteria), fingerprint({ ...criteria, products: undefined }));
  assert.equal(fingerprint({ ...criteria, products: ['ort', 'cgm'] }), fingerprint({ ...criteria, ...c }));
  assert.notEqual(fingerprint(criteria), fingerprint({ ...criteria, products: ['cgm'] }));
});

test('a search sends the filter and tags what each supplier bills for, with one request', async () => {
  let sent;
  const search_providers_v2 = async ({ p_criteria, p_limit, p_skip }) => { sent = p_criteria; return { data: providers.slice(p_skip, p_skip + p_limit), error: null }; };
  const db = fakeDb({ tables: loaded, rpcs: { search_providers_v2 } });
  const r = await searchCompanies(dmedesk, db, { ...criteria, products: ['cgm'] }, { userId: 'u1' });
  assert.deepEqual(sent.products, ['cgm']);
  assert.deepEqual(r.companies[0].products, expected);
  assert.equal('products' in r.companies[1], false);
  assert.equal(db.asked.filter((t) => t === 'supplier_products').length, 1);
  const before = await searchCompanies(dmedesk, fakeDb({ tables: missing, rpcs: { search_providers_v2 } }), criteria, { userId: 'u1' });
  assert.deepEqual(before.companies.map((c) => [c.name, c.products]), [['ALPHA', undefined], ['BRAVO', undefined]]);
});

test('claimed leads carry the tag; nothing breaks before sql/070', async () => {
  const leads = { leads: () => ({ data: [{ npi: '1000000001', company_name: 'ALPHA', status: 'new' }, { npi: '1000000002', company_name: 'BRAVO', status: 'new' }], error: null, count: 2 }) };
  const page = await listClaimedPage(fakeDb({ tables: { ...loaded, ...leads } }), { id: 'u1', displayName: 'Rep' }, parseListParams(() => undefined));
  assert.deepEqual(page.leads.map((l) => l.products), [expected, undefined]);
  assert.equal((await supplierProductsAmong(fakeDb({ tables: missing }), ['1'])).size, 0);
  assert.deepEqual(await Promise.all([missing, {}, loaded].map((tables) => hasSupplierProducts(fakeDb({ tables })))), [false, false, true]);
});

test('the filter is offered once it is installed and loaded', async () => {
  // Cached per process, so only the ready case goes through getCapabilities.
  const db = fakeDb({ tables: loaded, rpcs: {
    search_features: async () => ({ data: { version: 1 }, error: null }),
    provider_filter_sql: async ({ p_criteria }) => ({ data: p_criteria.products ? '(x) and exists (select 1 from public.supplier_products sp)' : '', error: null }),
  } });
  const caps = await getCapabilities(dmedesk, db);
  assert.deepEqual([caps.products, caps.medicareAdvantage], [true, false]);
});

test('the tag names the products and how much, and is empty without any', () => {
  assert.deepEqual(productsTag(expected), { text: 'CGM · O&P', title: 'Billed Medicare in 2024 for CGM: about $3k, 52% of what Medicare paid them; orthotics & prosthetics: about $400, 8% of what Medicare paid them' });
  assert.match(productsTag([{ product: 'lymph', payment: 20, share: 0.001, year: 2024 }]).title, /under 1%/);
  for (const none of [null, undefined, [], [{ product: 'bid_back', payment: 1, share: 1, year: 2024 }]]) assert.equal(productsTag(none), null);
});

test('the page has a box for every product, wired into every list of filters', () => {
  const values = [...docs('index.html').matchAll(/name="products" value="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(values.sort(), Object.keys(PRODUCT_FILTERS).sort());
  const app = docs('app.js');
  for (const list of ['MULTI_VALUE_FIELDS', 'LOOKUP_IGNORED_PARAMS', 'ADVANCED_PARAMS']) assert.match(app, new RegExp(`const ${list} = \\[[^\\]]*"products"`), list);
});
