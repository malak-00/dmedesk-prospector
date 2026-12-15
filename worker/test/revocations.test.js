import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { searchCompanies } from '../src/services/companyService.js';
import { revocationsAmong } from '../src/repos/revocationsRepo.js';
import { listClaimedPage } from '../src/repos/leadsRepo.js';
import { readAdvancedCriteria, toFilterPayload, usesAdvancedSearch } from '../src/lib/searchFilters.js';
import { fingerprint } from '../src/repos/searchProgressRepo.js';
import { parseListParams } from '../src/lib/leadView.js';

const { buildWhyCall, revokedItem } = createRequire(import.meta.url)('../../docs/whycall.js');

const revokedRow = { npi: '1000000002', revoked_on: '2026-01-05', bar_expires_on: '2028-01-05', reason: '424.535(A)(5) On-Site Review', provider_type: 'DME SUPPLIER - OTHER', state: 'FL' };

// A Supabase stand-in: `tables` answers a select by table name, everything else is empty.
function fakeDb({ tables = {}, rpcs = {} } = {}) {
  const saved = [];
  return {
    saved,
    from(table) {
      const filters = {};
      const answer = () => (tables[table] ? tables[table](filters) : { data: [], error: null });
      const q = new Proxy(function () {}, {
        get(_, prop) {
          if (prop === 'then') return (resolve) => resolve(answer());
          if (prop === 'maybeSingle') return () => Promise.resolve({ data: null, error: null });
          if (prop === 'in') return (column, values) => { filters[column] = values; return q; };
          if (prop === 'upsert') return (row) => { saved.push({ table, row }); return Promise.resolve({ error: null }); };
          return () => q;
        },
      });
      return q;
    },
    rpc: async (name, args) => (rpcs[name] ? rpcs[name](args) : { data: [], error: null }),
  };
}

const provider = (npi, name) => ({ npi, name, enumeration_type: 'NPI-2', status: 'A', is_organization: true, city: 'Miami', state: 'FL', taxonomy_code: '332B00000X' });
const providers = [provider('1000000001', 'ALPHA'), provider('1000000002', 'BRAVO'), provider('1000000003', 'CHARLIE')];
const listed = { medicare_revocations: ({ npi }) => ({ data: [revokedRow].filter((r) => npi.includes(r.npi)), error: null }) };
const searchDb = (tables = listed) => fakeDb({
  tables, rpcs: { search_providers_v2: async ({ p_limit, p_skip }) => ({ data: providers.slice(p_skip, p_skip + p_limit), error: null }) },
});
const dmedesk = { npiSource: () => 'dmedesk' };
const criteria = { states: ['FL'], taxonomyDescriptions: ['DME'], taxonomyCodes: ['332B00000X'], limit: 10, source: 'dmedesk' };
const names = (r) => r.companies.map((c) => c.name);

test('revoked suppliers are left out of a search, counted, and remembered as seen', async () => {
  const db = searchDb();
  const r = await searchCompanies(dmedesk, db, criteria, { userId: 'u1' });
  assert.deepEqual(names(r), ['ALPHA', 'CHARLIE']);
  assert.equal(r.excludedAsRevoked, 1);
  assert.equal(r.excludedAsClaimed, 0);
  const bookmark = db.saved.find((s) => s.table === 'search_progress').row;
  assert.deepEqual([...bookmark.seen_npis].sort(), ['1000000001', '1000000002', '1000000003']);
});

test('asking for them brings them back, flagged', async () => {
  const r = await searchCompanies(dmedesk, searchDb(), { ...criteria, showRevoked: true }, { userId: 'u1' });
  assert.deepEqual(names(r), ['ALPHA', 'BRAVO', 'CHARLIE']);
  assert.equal(r.excludedAsRevoked, 0);
  assert.deepEqual(r.companies[1].medicareRevocation, {
    revokedOn: '2026-01-05', barExpiresOn: '2028-01-05', reason: '424.535(A)(5) On-Site Review', providerType: 'DME SUPPLIER - OTHER', state: 'FL',
  });
  assert.equal('medicareRevocation' in r.companies[0], false);
});

test('looking up one business always shows it, with the flag', async () => {
  const r = await searchCompanies(dmedesk, searchDb(), { npi: '1000000002', limit: 10, source: 'dmedesk' }, { userId: 'u1' });
  assert.equal(r.companies.find((c) => c.name === 'BRAVO').medicareRevocation.revokedOn, '2026-01-05');
});

test('before sql/063 is run, searches work as they did and nobody is flagged', async () => {
  const missing = { medicare_revocations: () => ({ data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.medicare_revocations'" } }) };
  const r = await searchCompanies(dmedesk, searchDb(missing), criteria, { userId: 'u1' });
  assert.deepEqual(names(r), ['ALPHA', 'BRAVO', 'CHARLIE']);
  assert.equal(r.companies.some((c) => c.medicareRevocation), false);
  assert.equal((await revocationsAmong(fakeDb({ tables: missing }), ['1000000002'])).size, 0);
});

test('the option never changes how a search is run or an existing bookmark', () => {
  const q = (values) => (key) => values[key];
  assert.deepEqual(readAdvancedCriteria(q({ showRevoked: 'on' })), { showRevoked: true });
  assert.deepEqual(readAdvancedCriteria(q({})), {});
  assert.equal(usesAdvancedSearch({ showRevoked: true }), false);
  assert.equal('showRevoked' in toFilterPayload({ ...criteria, showRevoked: true }), false);
  assert.equal(fingerprint(criteria), fingerprint({ ...criteria, showRevoked: undefined }));
  assert.notEqual(fingerprint(criteria), fingerprint({ ...criteria, showRevoked: true }));
});

test('claimed leads carry the flag, and two open alerts on one lead are both listed', async () => {
  const db = fakeDb({
    tables: {
      ...listed,
      leads: () => ({ data: [{ id: 'l1', npi: '1000000002', company_name: 'BRAVO', status: 'new' }], error: null, count: 1 }),
      provider_change_queue: () => ({ data: [
        { npi: '1000000002', changes: [{ field: 'medicare_revoked' }], group_review: false, created_at: '2026-12-02' },
        { npi: '1000000002', changes: [{ field: 'phone' }], group_review: true, created_at: '2026-12-01' },
      ], error: null }),
    },
  });
  const { leads } = await listClaimedPage(db, { id: 'u1', displayName: 'Ana' }, parseListParams({}, Date.parse('2026-12-15')));
  assert.equal(leads[0].medicareRevocation.barExpiresOn, '2028-01-05');
  assert.deepEqual(leads[0].providerChange, { changedAt: '2026-12-02', groupReview: true, fields: ['medicare_revoked', 'phone'] });
});

test('the card puts the revocation first, in plain words', () => {
  const now = Date.parse('2026-12-15');
  const medicareRevocation = { revokedOn: '2026-01-05', barExpiresOn: '2028-01-05', reason: '424.535(A)(5) On-Site Review;424.535(A)(9) Failure To Report', providerType: 'DME SUPPLIER - OTHER', state: 'FL' };
  const first = buildWhyCall({ medicareRevocation }, { now }).items[0];
  assert.equal(first.key, 'revoked');
  assert.equal(first.tone, 'alert');
  assert.equal(first.text, 'Revoked Jan 5, 2026 · can re-enroll Jan 5, 2028');
  assert.match(first.title, /Reason: failed an on-site review; didn't report a change to Medicare\. Enrollment: DME SUPPLIER - OTHER, FL$/);
  assert.equal(buildWhyCall({}, { now }).items.some((i) => i.key === 'revoked'), false);
});

test('odd revocation records still read sensibly', () => {
  const now = Date.parse('2026-12-15');
  assert.equal(revokedItem({ revokedOn: null, barExpiresOn: null, reason: '' }, now).text, 'Revoked');
  assert.equal(revokedItem({ revokedOn: '2023-01-05', barExpiresOn: '2026-01-05' }, now).text, 'Revoked Jan 5, 2023 · could re-enroll since Jan 5, 2026');
  const title = (reason) => revokedItem({ reason }, now).title;
  assert.match(title('424.535(A)(8)(Ii) Abuse Of Billing Privileges: Pattern Or Practice'), /abuse of billing privileges/);
  assert.match(title('424.535(A)(1) Noncompliance (Not Professionally Licensed)'), /not properly licensed/);
  assert.match(title('424.535(A)(99) Something New'), /Reason: Something New$/);
});
