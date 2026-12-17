import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Runs the real docs/callmode.js against a bare stand-in for the page, and presses its buttons.
const source = fs.readFileSync(new URL('../../docs/callmode.js', import.meta.url), 'utf8');

function openCallMode(count, { remembered = null } = {}) {
  const store = new Map(remembered === null ? [] : [['dmeProspectorCallShuffle', remembered]]);
  const toasts = [];
  const elements = [];
  const element = () => {
    const el = {
      listeners: {}, style: {}, dataset: {}, hidden: false, innerHTML: '', textContent: '',
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute() {}, append() {}, focus() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [],
      addEventListener(type, fn) { el.listeners[type] = fn; },
    };
    elements.push(el);
    return el;
  };
  const document = {
    createElement: element, getElementById: () => null, querySelector: () => null, addEventListener() {},
    body: { append() {} }, documentElement: element(),
  };
  const context = {
    document, console, setTimeout: () => 0, clearTimeout() {}, Math, Date, Map, Set, Promise,
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    state: { selected: new Set(), claimedSelected: new Set() }, els: {},
    escapeHtml: String, uiIcon: () => '', SIGNAL_ICONS: {}, leadInitials: () => '', rowName: String, rowPlace: () => '', websiteLink: () => '', factsHtml: () => '', capital: String,
    callResultStatuses: () => ['voicemail'], isCallbackStatus: () => false, meetingIsPast: () => false, formatMeeting: String,
    priorContactBannerHtml: () => '', priorContactSummary: () => '', showToast: (text) => toasts.push(text),
    apiGet: async () => ({ flags: [] }), apiPost: async () => ({}), getSession: () => null, removeCompaniesFromProspect() {},
  };
  context.window = context;
  context.dmeRemind = { CHOICES: [] };
  context.dmeHooks = {};
  vm.runInNewContext(source, context);

  const leads = Array.from({ length: count }, (_, i) => ({ npi: String(1000000000 + i), name: `LEAD ${i}`, phone: `305555${String(1000 + i)}` }));
  context.dmeCall.start(leads, 'prospect');
  const drawer = elements.find((el) => el.listeners.click && el.innerHTML.includes('cm-head'));
  const press = (action) => drawer.listeners.click({ target: { closest: (sel) => (sel === '[data-cm]' ? { dataset: { cm: action } } : null) } });
  const type = (text) => drawer.listeners.input({ target: { value: text, classList: { contains: (c) => c === 'cm-note' } } });
  const onScreen = () => context.dmeCall.current()?.name;
  // Skips to the end, reading off the order the leads come up in.
  const walk = () => { const seen = []; while (onScreen()) { seen.push(onScreen()); press('skip'); } return seen; };
  return { leads: leads.map((l) => l.name), press, type, onScreen, walk, toasts, html: () => drawer.innerHTML };
}

test('pressing Shuffle puts a different lead on screen, every time', () => {
  for (let run = 0; run < 30; run++) {
    const call = openCallMode(5);
    for (let i = 0; i < 4; i++) {
      const before = call.onScreen();
      call.press('shuffle');
      assert.notEqual(call.onScreen(), before);
    }
    assert.equal(call.toasts.length, 4, 'and says so');
    assert.deepEqual(call.walk().sort(), call.leads, 'nobody is lost or called twice');
  }
});

test('Shuffle still shuffles when it was left on last time', () => {
  for (let run = 0; run < 30; run++) {
    const call = openCallMode(5, { remembered: '1' });
    const before = call.onScreen();
    call.press('shuffle');
    assert.notEqual(call.onScreen(), before);
  }
});

test('In order puts the leads still to call back as they were given', () => {
  const call = openCallMode(8);
  assert.ok(!call.html().includes('data-cm="inorder"'), 'only offered once shuffled');
  call.press('shuffle');
  assert.ok(call.html().includes('data-cm="inorder"'));
  const done = call.onScreen();
  call.press('skip');
  call.press('inorder');
  assert.deepEqual(call.walk(), call.leads.filter((name) => name !== done));
});

test('a lead already being worked on stays on screen, with what was typed', () => {
  const noted = openCallMode(6);
  noted.type('left a message');
  noted.press('shuffle');
  assert.equal(noted.onScreen(), 'LEAD 0');
  assert.ok(noted.html().includes('left a message'));

  const dialled = openCallMode(6);
  dialled.press('called');
  dialled.press('shuffle');
  assert.equal(dialled.onScreen(), 'LEAD 0');
  assert.deepEqual(dialled.walk().sort(), dialled.leads);
});

test('the last lead left has nothing to shuffle with', () => {
  const call = openCallMode(2);
  call.press('skip');
  call.press('shuffle');
  assert.equal(call.onScreen(), 'LEAD 1');
  assert.match(call.toasts[0], /nothing to shuffle/i);
});
