import test from 'node:test';
import assert from 'node:assert/strict';
import { POOL, FINALES, calendarDay, presentFor, monthFor, teamPlace, unlockedLooks, cleanDesign, wrappedPresents, openThrough, opensOn } from '../src/lib/advent.js';
import { getMonth, openDoor, wear, saveDesign, saveScore } from '../src/repos/adventRepo.js';
import { variantFor } from '../src/lib/advent.js';
const presentForVariant = (id) => variantFor(id, 2026, 'santa');

const DEC3 = new Date('2026-12-03T12:00:00Z');

test('the pool has different presents and enough for the 29 ordinary days', () => {
  assert.equal(new Set(POOL.map((p) => p.key)).size, POOL.length);
  assert.ok(POOL.length >= 29);
  assert.deepEqual(Object.keys(FINALES), ['25', '31']);
});

test('on any one day everyone in a team as big as the pool gets a different present', () => {
  for (let day = 1; day <= 31; day += 1) {
    if (FINALES[day]) continue;
    const keys = Array.from({ length: POOL.length }, (_, place) => presentFor(`u${place}`, place, 2026, day).key);
    assert.equal(new Set(keys).size, POOL.length, `day ${day}`);
  }
});

test('nobody gets the same present twice in a month, and 25 and 31 are everyone\'s finales', () => {
  for (const place of [0, 1, 7, 20]) {
    const keys = [];
    for (let day = 1; day <= 31; day += 1) keys.push(presentFor('x', place, 2026, day).key);
    assert.equal(new Set(keys).size, 31);
    assert.equal(keys[24], 'finale-christmas');
    assert.equal(keys[30], 'finale-newyear');
  }
});

test('neighbours in the team are not just a day apart', () => {
  const a = presentFor('a', 0, 2026, 2).key;
  const b = presentFor('b', 1, 2026, 1).key;
  assert.notEqual(a, b);
});

test('the colour version is steady for a person and within range', () => {
  const one = presentFor('user-1', 3, 2026, 4);
  assert.deepEqual(presentFor('user-1', 3, 2026, 4), one);
  const item = POOL.find((p) => p.key === one.key);
  assert.ok(one.variant >= 0 && one.variant < item.variants);
});

test('team place follows ids, not names, and an unknown person goes last', () => {
  assert.equal(teamPlace('b', ['c', 'a', 'b']), 1);
  assert.equal(teamPlace('z', ['c', 'a', 'b']), 3);
});

test('the browser\'s own date only counts if it is really that date somewhere in the team\'s time zones', () => {
  // 3 December, 12:00 UTC: it is 3 December everywhere from Hawaii to Egypt.
  assert.deepEqual(calendarDay('2026-12-03', DEC3), { year: 2026, day: 3 });
  assert.deepEqual(calendarDay('2026-12-04', DEC3), { year: 2026, day: 3 });
  assert.deepEqual(calendarDay('2026-12-02', DEC3), { year: 2026, day: 3 });
  assert.deepEqual(calendarDay('2026-12-20', DEC3), { year: 2026, day: 3 });
  assert.deepEqual(calendarDay('nonsense', DEC3), { year: 2026, day: 3 });
  // Deploy day, 1 December in the afternoon: only door 1, whatever the computer's clock says.
  const deploy = new Date('2026-12-01T14:00:00Z');
  assert.deepEqual(calendarDay('2026-12-02', deploy), { year: 2026, day: 1 });
  assert.deepEqual(calendarDay('2026-12-31', deploy), { year: 2026, day: 1 });
  // 22:30 UTC: already 2 December in Egypt, still 1 December in the US; each gets their own day.
  const late = new Date('2026-12-01T22:30:00Z');
  assert.deepEqual(calendarDay('2026-12-02', late), { year: 2026, day: 2 });
  assert.deepEqual(calendarDay('2026-12-01', late), { year: 2026, day: 1 });
  // November is not December, until it is midnight in Egypt.
  assert.deepEqual(calendarDay('2026-11-30', new Date('2026-11-30T12:00:00Z')), { year: 2026, day: 0 });
  assert.deepEqual(calendarDay('2026-12-01', new Date('2026-11-30T20:30:00Z')), { year: 2026, day: 0 });
  assert.deepEqual(calendarDay('2026-12-01', new Date('2026-11-30T22:30:00Z')), { year: 2026, day: 1 });
});

test('the month hides what is behind tomorrow\'s doors and keeps what was opened', () => {
  const doors = monthFor('u', 0, 2026, 3, [{ day: 2, item_key: 'cocoa', variant: 0, opened_at: 'x' }]);
  assert.equal(doors.length, 31);
  assert.deepEqual(doors[3], { day: 4, locked: true, opensOn: 4 });
  assert.equal(doors[1].key, 'cocoa');
  assert.equal(doors[1].opened, true);
  assert.equal(doors[0].opened, false);
  assert.ok(doors[0].key);
});

test('looks are unlocked by opening them; the designed jumper is wearable', () => {
  assert.deepEqual(unlockedLooks([{ item_key: 'santa' }, { item_key: 'cocoa' }]), ['santa']);
  assert.deepEqual(unlockedLooks([], { jumper: { sweater: 3 } }), ['jumper-own']);
});

test('designs keep only a fixed, checked shape', () => {
  assert.deepEqual(cleanDesign({ jumper: { sweater: '4', evil: 1 } }), { jumper: { sweater: 4 } });
  assert.throws(() => cleanDesign({ jumper: { sweater: 14 } }), /Pick a jumper/);
  assert.deepEqual(cleanDesign({ jumper: { base: '2', band: 'hearts', motif: 'cat', thread: 'gold', sweater: 3, evil: 1 } }),
    { jumper: { base: 2, band: 'hearts', motif: 'cat', thread: 'gold', motifThread: 'gold', trim: '', addons: [], name: '' } });
  assert.deepEqual(cleanDesign({ jumper: { base: 0, band: 'lasers', motif: '<b>', thread: 'plaid', motifThread: 'x', trim: 'plaid', addons: 'lights', name: 'x5!' } }),
    { jumper: { base: 0, band: '', motif: '', thread: 'cream', motifThread: 'cream', trim: '', addons: [], name: 'X' } });
  const full = cleanDesign({ jumper: { base: 1, motif: 'reindeer', motifThread: 'red', trim: 'gold', addons: ['bobble', 'lights', 'lights', 'holly', 'star', 'rocket'], name: '  <Caro>!  the great' } });
  assert.deepEqual(full.jumper.addons, ['bobble', 'lights', 'holly']);
  assert.equal(full.jumper.name, 'CARO THE G');
  assert.equal(full.jumper.trim, 'gold');
  assert.deepEqual(cleanDesign({ jumper: { base: 1, motif: 'cat', addons: ['bobble', 'bow'] } }).jumper.addons, ['bow']);
  assert.deepEqual(cleanDesign({ vote: 'abc-123' }), { vote: 'abc-123' });
  assert.deepEqual(cleanDesign({ vote: '' }), { vote: '' });
  assert.throws(() => cleanDesign({ vote: 'x; drop' }), /Pick a jumper to vote for/);
  assert.throws(() => cleanDesign({ jumper: { base: 8 } }), /Pick a jumper colour/);
  assert.deepEqual(cleanDesign({ cocoa: { mug: 'navy', toppings: ['cream', 'cream', 'rocks'] } }), { cocoa: { mug: 'navy', toppings: ['cream'] } });
  const many = cleanDesign({ cocoa: { mug: 'red', toppings: ['cream', 'choc', 'caramel', 'pink', 'green', 'sprinkles', 'star', 'holly'] } });
  assert.equal(many.cocoa.toppings.length, 6);
  assert.throws(() => cleanDesign({ cocoa: { mug: '#123456' } }), /Pick a mug/);
  assert.throws(() => cleanDesign({}), /Nothing/);
});

// A small stand-in for the tables the repo touches.
function fakeDb({ users = [{ id: 'a' }, { id: 'b' }], doors = [], people = [], missing = false } = {}) {
  const tables = { app_users: users, advent_doors: doors, advent_people: people };
  const keys = { advent_doors: ['user_id', 'year', 'day'], advent_people: ['user_id', 'year'] };
  const from = (table) => {
    const filters = [];
    let op = null;
    let patch = null;
    let opts = {};
    let single = false;
    const q = {
      select: () => q,
      eq(c, v) { filters.push((r) => r[c] === v); return q; },
      upsert(p, o) { op = 'upsert'; patch = p; opts = o || {}; return q; },
      maybeSingle() { single = true; return q; },
      then(resolve) {
        if (missing && table.startsWith('advent_')) return resolve({ data: null, error: { code: '42P01', message: `relation "public.${table}" does not exist` } });
        const source = tables[table];
        if (op === 'upsert') {
          const at = source.findIndex((r) => keys[table].every((k) => r[k] === patch[k]));
          if (at >= 0 && !opts.ignoreDuplicates) source[at] = { ...source[at], ...patch };
          else if (at < 0) source.push({ ...patch });
          return resolve({ data: null, error: null });
        }
        const matched = source.filter((r) => filters.every((f) => f(r)));
        return resolve({ data: single ? matched[0] || null : matched, error: null });
      },
    };
    return q;
  };
  return { tables, from };
}

test('opening doors: today and earlier only, the present is stored, opening twice keeps it', async () => {
  const db = fakeDb();
  const month = await getMonth(db, { id: 'a' }, { day: '2026-12-03' }, DEC3);
  assert.equal(month.active, true);
  assert.equal(month.today, 3);
  const before = month.doors[0].key;
  await openDoor(db, { id: 'a' }, { day: 1, today: '2026-12-03' }, DEC3);
  await openDoor(db, { id: 'a' }, { day: 1, today: '2026-12-03' }, DEC3);
  assert.equal(db.tables.advent_doors.length, 1);
  assert.equal(db.tables.advent_doors[0].item_key, before);
  await assert.rejects(openDoor(db, { id: 'a' }, { day: 4, today: '2026-12-03' }, DEC3), /opens on 4 December/);
  // Changing the computer's clock doesn't open later doors.
  await assert.rejects(openDoor(db, { id: 'a' }, { day: 10, today: '2026-12-10' }, DEC3), /opens on 10 December/);
  const other = await getMonth(db, { id: 'b' }, { day: '2026-12-03' }, DEC3);
  assert.notEqual(other.doors[0].key, before);
});

test('a teammate leaving or joining mid-month never brings back a present already opened', async () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  for (const change of ['leave', 'join']) {
    for (const changeDay of [2, 10, 20, 28]) {
      const users = ids.map((id) => ({ id }));
      const db = fakeDb({ users });
      for (let day = 1; day <= 31; day += 1) {
        if (day === changeDay) { if (change === 'leave') users.shift(); else users.unshift({ id: '0' }); }
        const now = new Date(Date.UTC(2026, 11, day, 12));
        const today = `2026-12-${String(day).padStart(2, '0')}`;
        const shown = (await getMonth(db, { id: 'e' }, { day: today }, now)).doors[day - 1].key;
        await openDoor(db, { id: 'e' }, { day, today }, now);
        assert.equal(db.tables.advent_doors.at(-1).item_key, shown);
      }
      assert.equal(new Set(db.tables.advent_doors.map((d) => d.item_key)).size, 31, `${change} on day ${changeDay}`);
    }
  }
});

test('opening waiting doors in any order keeps what is behind the rest', () => {
  const now = [{ day: 1, item_key: presentFor('u', 4, 2026, 9).key, opened_at: '1' }, { day: 2, item_key: presentFor('u', 4, 2026, 10).key, opened_at: '2' }];
  const before = wrappedPresents('u', 4, 2026, now);
  assert.equal(new Set([...before.values()].map((p) => p.key)).size, 29);
  for (const day of before.keys()) {
    const after = wrappedPresents('u', 4, 2026, [...now, { day, item_key: before.get(day).key, opened_at: '3' }]);
    for (const [d, p] of after) assert.equal(p.key, before.get(d).key, `door ${d} after opening ${day}`);
  }
});

test('a door that already repeated a present is wrapped again and opens to a new one', async () => {
  const db = fakeDb({ doors: [
    { user_id: 'a', year: 2026, day: 1, item_key: 'santa', variant: 1, opened_at: '2026-12-01T10:00:00Z' },
    { user_id: 'a', year: 2026, day: 3, item_key: 'santa', variant: 1, opened_at: '2026-12-03T10:00:00Z' },
  ] });
  const month = await getMonth(db, { id: 'a' }, { day: '2026-12-03' }, DEC3);
  assert.equal(month.doors[0].opened, true);
  assert.equal(month.doors[2].opened, false);
  const after = await openDoor(db, { id: 'a' }, { day: 3, today: '2026-12-03' }, DEC3);
  assert.equal(db.tables.advent_doors.length, 2);
  assert.equal(after.doors[2].opened, true);
  assert.notEqual(after.doors[2].key, 'santa');
  assert.equal(after.doors[2].key, month.doors[2].key);
  assert.equal(after.doors[0].key, 'santa');
});

test('outside December the calendar is off, and missing tables are explained', async () => {
  assert.deepEqual(await getMonth(fakeDb(), { id: 'a' }, { day: '2026-11-20' }, new Date('2026-11-20T12:00:00Z')), { active: false });
  const missing = fakeDb({ missing: true });
  const month = await getMonth(missing, { id: 'a' }, { day: '2026-12-03' }, DEC3);
  assert.equal(month.unavailable, true);
  await assert.rejects(openDoor(missing, { id: 'a' }, { day: 1, today: '2026-12-03' }, DEC3), { status: 503 });
});

test('wearing a look needs the present opened first; designs are saved and shared with the team', async () => {
  const db = fakeDb({ doors: [{ user_id: 'a', year: 2026, day: 1, item_key: 'santa', variant: 1, opened_at: 'x' }] });
  await assert.rejects(wear(db, { id: 'a' }, { look: 'antlers', today: '2026-12-03' }, DEC3), /Open that present first/);
  await assert.rejects(wear(db, { id: 'a' }, { look: 'gingerbread-me', today: '2026-12-03' }, DEC3), /Open that present first/);
  const worn = await wear(db, { id: 'a' }, { look: 'santa', today: '2026-12-03' }, DEC3);
  assert.equal(worn.worn, 'santa');
  await saveDesign(db, { id: 'a' }, { cocoa: { mug: 'pink', toppings: ['cream'] }, today: '2026-12-03' }, DEC3);
  const after = await getMonth(db, { id: 'b' }, { day: '2026-12-03' }, DEC3);
  assert.deepEqual(after.team, [{ userId: 'a', worn: 'santa', variant: presentForVariant('a'), design: { cocoa: { mug: 'pink', toppings: ['cream'] } } }]);
  const off = await wear(db, { id: 'a' }, { look: '', today: '2026-12-03' }, DEC3);
  assert.equal(off.worn, null);
});

test('the colour version a teammate sees matches the one behind their door', () => {
  for (let day = 1; day <= 31; day += 1) {
    const p = presentFor('someone', 2, 2026, day);
    if (p.key.startsWith('finale')) continue;
    assert.equal(variantFor('someone', 2026, p.key), p.variant);
  }
});

test('the special edition gingerbread is a present: once opened it can be worn', () => {
  assert.deepEqual(unlockedLooks([{ item_key: 'gingerbread-me' }]), ['gingerbread-me']);
  const days = Array.from({ length: 31 }, (_, i) => presentFor('x', 0, 2026, i + 1).key);
  assert.ok(POOL.some((p) => p.key === 'gingerbread-me' && p.kind === 'special'));
  assert.equal(new Set(days).size, 31);
});

test('game scores: only for an opened game, 1 to 3 stars, only the best is kept, and the team sees them', async () => {
  const db = fakeDb({ doors: [{ user_id: 'a', year: 2026, day: 1, item_key: 'catch', variant: 0, opened_at: 'x' }] });
  await assert.rejects(saveScore(db, { id: 'a' }, { key: 'snowball', stars: 2, today: '2026-12-03' }, DEC3), /Open that present first/);
  await assert.rejects(saveScore(db, { id: 'a' }, { key: 'santa', stars: 2, today: '2026-12-03' }, DEC3), /isn't a game/);
  await assert.rejects(saveScore(db, { id: 'a' }, { key: 'catch', stars: 4, today: '2026-12-03' }, DEC3), /1 to 3/);
  await saveScore(db, { id: 'a' }, { key: 'catch', stars: 2, today: '2026-12-03' }, DEC3);
  await saveScore(db, { id: 'a' }, { key: 'catch', stars: 1, today: '2026-12-03' }, new Date('2026-12-03T13:00:00Z'));
  await saveDesign(db, { id: 'a' }, { cocoa: { mug: 'red' }, today: '2026-12-03' }, DEC3);
  const seen = await getMonth(db, { id: 'b' }, { day: '2026-12-03' }, DEC3);
  assert.deepEqual(seen.team[0].design.scores, { catch: { s: 2, at: DEC3.toISOString() } });
  assert.equal(seen.team[0].design.cocoa.mug, 'red');
});

test('the break: doors 24 to 31 open early on 21, 22 and 23 December 2026, and only then', async () => {
  assert.deepEqual([20, 21, 22, 23, 24, 31].map((d) => openThrough(2026, d)), [20, 23, 27, 31, 31, 31]);
  assert.equal(openThrough(2027, 22), 22);
  assert.deepEqual([20, 21, 22, 23, 24, 27, 28, 31].map((d) => opensOn(2026, d)), [20, 21, 21, 21, 22, 22, 23, 23]);
  const on = (d) => new Date(Date.UTC(2026, 11, d, 12));
  const db = fakeDb();
  await assert.rejects(openDoor(db, { id: 'a' }, { day: 25, today: '2026-12-21' }, on(21)), /Door 25 opens on 22 December/);
  const month = await getMonth(db, { id: 'a' }, { day: '2026-12-22' }, on(22));
  assert.equal(month.today, 22);
  assert.equal(month.through, 27);
  assert.equal(month.doors[24].key, 'finale-christmas');
  assert.deepEqual(month.doors[27], { day: 28, locked: true, opensOn: 23 });
  for (let day = 1; day <= 31; day += 1) await openDoor(db, { id: 'a' }, { day, today: '2026-12-23' }, on(23));
  assert.equal(new Set(db.tables.advent_doors.map((d) => d.item_key)).size, 31);
});

test('ties on stars go to the faster time, and only a better round is kept', async () => {
  const db = fakeDb({ doors: [{ user_id: 'a', year: 2026, day: 1, item_key: 'catch', variant: 0, opened_at: 'x' }] });
  const play = async (stars, ms) => { await saveScore(db, { id: 'a' }, { key: 'catch', stars, ms, today: '2026-12-03' }, DEC3); const { s, t } = db.tables.advent_people[0].design.scores.catch; return [s, t]; };
  assert.deepEqual(await play(3), [3, undefined]); // a best from before times were kept
  assert.deepEqual(await play(3, 15000), [3, 15000]);
  assert.deepEqual(await play(3, 16000), [3, 15000]);
  assert.deepEqual(await play(2, 9000), [3, 15000]);
  assert.deepEqual(await play(3, 12), [3, 15000]); // not a real time
  assert.deepEqual(await play(3, 14200), [3, 14200]);
});

test('from 22 December every game counts, even without its door', async () => {
  const db = fakeDb();
  await assert.rejects(saveScore(db, { id: 'a' }, { key: 'slide', stars: 2, today: '2026-12-21' }, new Date('2026-12-21T12:00:00Z')), /Open that present first/);
  const month = await saveScore(db, { id: 'a' }, { key: 'slide', stars: 2, ms: 60000, today: '2026-12-22' }, new Date('2026-12-22T12:00:00Z'));
  assert.equal(month.gamesOpen, true);
  assert.equal(month.design.scores.slide.t, 60000);
});
