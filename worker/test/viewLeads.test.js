import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { listClaimedLeadsForUser } from '../src/repos/leadsRepo.js';

const docs = (file) => readFileSync(new URL('../../docs/' + file, import.meta.url), 'utf8');

test("a person's leads come with what the window shows, and nothing heavier", async () => {
  const row = { npi: '1', name: 'ACME', city: 'MIAMI', state: 'FL', status: 'new', claimed_by: 'u1', claimed_at: '2026-12-01T00:00:00Z', group_id: 'g1', practice_phone: '3055550101' };
  const asked = [];
  const db = { from: (table) => {
    asked.push(table);
    const q = new Proxy({}, { get: (_, key) => (key === 'then' ? (done) => done({ data: [row], error: null, count: 1 }) : () => q) });
    return q;
  } };
  const [lead] = await listClaimedLeadsForUser(db, 'u1', 'Pat');
  assert.equal(lead.npi, '1');
  assert.equal(lead.status, 'new');
  assert.ok(lead.claimedAt);
  assert.deepEqual(Object.keys(lead).sort(), ['city', 'claimedAt', 'companyPhone', 'contactName', 'contactPhone', 'name', 'npi', 'state', 'status', 'taxonomy']);
  assert.deepEqual([...new Set(asked)], ['leads']);
});

test('View leads sits on every row in Admin > People and Insights > Reps, not inside an opened row', () => {
  assert.match(docs('controls.js'), /data-admin-view-leads[^\n]+data-ctl="edit"/);
  const rep = docs('insights.js').split('<details class="rep"')[1];
  assert.ok(rep.indexOf('data-admin-view-leads') > 0 && rep.indexOf('data-admin-view-leads') < rep.indexOf('</summary>'));
});
