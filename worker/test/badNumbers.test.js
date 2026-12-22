import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { listForNpis } from '../src/repos/badNumbersRepo.js';

const { book, working, describe } = createRequire(import.meta.url)('../../docs/badnumbers.js');
const flag = (npi, number, reason, extra = {}) => ({ npi, number, reason, by: 'Ana Lopez', at: '2026-12-03T15:00:00Z', ...extra });

test('"not in service" follows the number to other businesses; "wrong number" stays with its lead', () => {
  const flags = book();
  flags.add(flag('1', '5555550101', 'disconnected'));
  flags.add(flag('1', '5555550102', 'wrong'));
  assert.equal(flags.of('1', '(555) 555-0101').elsewhere, undefined);
  assert.equal(flags.of('2', '+1 555-555-0101').elsewhere, true);
  assert.equal(flags.of('1', '555.555.0102').reason, 'wrong');
  assert.equal(flags.of('2', '5555550102'), null);
  flags.drop('1', '5555550101');
  assert.equal(flags.of('2', '5555550101'), null);
});

test('one flag taken back leaves another business\'s flag on the same number', () => {
  const flags = book();
  flags.add(flag('1', '5555550101', 'disconnected'));
  flags.add(flag('2', '5555550101', 'disconnected'));
  flags.drop('1', '5555550101');
  assert.equal(flags.of('1', '5555550101').npi, '2');
  flags.add(flag('2', '5555550101', 'wrong')); // flagged again, for another reason
  assert.equal(flags.of('1', '5555550101'), null);
});

test('the next working number is offered, or none', () => {
  const flags = book();
  flags.add(flag('1', '5555550101', 'disconnected'));
  assert.equal(working(flags, '1', [{ number: '(555) 555-0101' }, { number: '' }, { number: '(555) 555-0109', label: 'Main line' }]).label, 'Main line');
  assert.equal(working(flags, '1', [{ number: '(555) 555-0101' }]), null);
  assert.match(describe(flags.of('9', '5555550101')).title, /^Not in service\. Flagged by Ana Lopez on .*another business/);
});

test('the server adds numbers found dead on other businesses, once each', async () => {
  const rows = [{ npi: '1000000001', number: '5555550101', reason: 'disconnected' }, { npi: '1000000002', number: '5555550102', reason: 'disconnected' }, { npi: '1000000003', number: '5555550102', reason: 'wrong' }];
  const db = { from: () => { const tests = []; const q = { select: () => q, is: () => q, in: (k, l) => { tests.push((r) => l.includes(r[k])); return q; }, eq: (k, v) => { tests.push((r) => r[k] === v); return q; }, limit: async () => ({ data: rows.filter((r) => tests.every((ok) => ok(r))), error: null }) }; return q; } };
  assert.deepEqual((await listForNpis(db, '1000000001', '(555) 555-0101,5555550102,12')).flags.map((f) => f.npi), ['1000000001', '1000000002']);
  assert.deepEqual((await listForNpis(db, '1000000001')).flags.map((f) => f.npi), ['1000000001']);
});
