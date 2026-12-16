import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readAdvancedCriteria, relaxedVariants, toFilterPayload, usesAdvancedSearch } from '../src/lib/searchFilters.js';
import { fingerprint } from '../src/repos/searchProgressRepo.js';
import { getCapabilities } from '../src/services/searchInsights.js';
import { buildEvent } from '../src/lib/events.js';

const { buildWhyCall, noMedicareOnRecord } = createRequire(import.meta.url)('../../docs/whycall.js');
const base = { states: ['FL'], taxonomyDescriptions: ['Durable Medical Equipment'] };

test('the filter is read, sent to the database and can be dropped again', () => {
  const c = readAdvancedCriteria((k) => ({ noMedicareBilling: 'on' }[k]));
  assert.deepEqual(c, { noMedicareBilling: true });
  assert.equal(usesAdvancedSearch(c), true);
  assert.equal(toFilterPayload({ states: ['FL'], ...c }, { collapsed: true }).noMedicareBilling, true);
  assert.equal('noMedicareBilling' in toFilterPayload({ states: ['FL'] }), false);
  const loosened = relaxedVariants({ ...base, ...c }).find((v) => v.key === 'noMedicareBilling');
  assert.equal(loosened.criteria.noMedicareBilling, undefined);
});

test('it has its own bookmark, and every other search keeps the one it had', () => {
  assert.equal(fingerprint(base), fingerprint({ ...base, noMedicareBilling: undefined }));
  assert.notEqual(fingerprint(base), fingerprint({ ...base, noMedicareBilling: true }));
});

test('the event log keeps the filter name', () => {
  const row = buildEvent({ method: 'GET', path: '/search/companies', status: 200, ms: 5, userId: 'u', query: { states: 'FL', noMedicareBilling: 'on' } });
  assert.deepEqual(row.detail.filters, ['noMedicareBilling']);
});

test('the card says none on record, for no figure and for a zero one', () => {
  for (const medicare of [null, undefined, { totalClaims: null }, { totalClaims: 0 }]) {
    assert.equal(noMedicareOnRecord(medicare), true);
    const item = buildWhyCall({ medicare }).items.find((i) => i.key === 'medicare');
    assert.equal(item.text, 'No Medicare billing on record');
    assert.match(item.title, /may bill Medicare Advantage/);
  }
  assert.equal(noMedicareOnRecord({ totalClaims: 12 }), false);
});
test('the checkbox is offered only once sql/065 is installed', async () => {
  // Capabilities are cached per process, so only the installed case is asked through getCapabilities here.
  const db = { rpc: async (name, args) => {
    if (name === 'search_features') return { data: { version: 1 }, error: null };
    assert.equal(args.p_criteria.noMedicareBilling, true);
    return { data: "(x) and r.enumeration_date >= current_date - interval '2 years' and coalesce(e.total_claims, 0) = 0", error: null };
  } };
  const caps = await getCapabilities({ npiSource: () => 'dmedesk' }, db);
  assert.equal(caps.advanced, true);
  assert.equal(caps.teamFilters, true);
  assert.equal(caps.noMedicareBilling, true);
});