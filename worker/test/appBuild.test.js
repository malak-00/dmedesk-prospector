import test from 'node:test';
import assert from 'node:assert/strict';
import { outdatedPageMessage, pageBuild, MIN_APP_BUILD, LIVE_SITE_ORIGIN, SEARCH_MESSAGE, LOGIN_MESSAGE } from '../src/lib/appBuild.js';
import { summarizeSearch } from '../src/lib/events.js';

test('a page from the live site that sends no version is asked to reload', () => {
  assert.equal(outdatedPageMessage({ origin: LIVE_SITE_ORIGIN, build: undefined, kind: 'search' }), SEARCH_MESSAGE);
  assert.equal(outdatedPageMessage({ origin: LIVE_SITE_ORIGIN, build: '', kind: 'login' }), LOGIN_MESSAGE);
});

test('the search message says the leads and filters come back, and to save typing first', () => {
  assert.match(SEARCH_MESSAGE, /F5/);
  assert.match(SEARCH_MESSAGE, /Save anything you're typing/);
  assert.match(SEARCH_MESSAGE, /leads and filters will still be there/);
});

test('a page at or above the minimum version carries on', () => {
  assert.equal(outdatedPageMessage({ origin: LIVE_SITE_ORIGIN, build: String(MIN_APP_BUILD), kind: 'search' }), '');
  assert.equal(outdatedPageMessage({ origin: LIVE_SITE_ORIGIN, build: MIN_APP_BUILD + 1, kind: 'login' }), '');
});

test('a page below the minimum version is asked to reload', () => {
  assert.equal(outdatedPageMessage({ origin: LIVE_SITE_ORIGIN, build: String(MIN_APP_BUILD - 1), kind: 'search' }), SEARCH_MESSAGE);
});

test('requests that are not from the live site are never refused', () => {
  assert.equal(outdatedPageMessage({ origin: undefined, build: undefined, kind: 'search' }), ''); // Apps Script, scripts, tests
  assert.equal(outdatedPageMessage({ origin: '', build: undefined, kind: 'login' }), '');
  assert.equal(outdatedPageMessage({ origin: 'http://127.0.0.1:8765', build: undefined, kind: 'search' }), ''); // local testing
  assert.equal(outdatedPageMessage({ origin: 'https://script.google.com', build: undefined, kind: 'login' }), '');
});

test('the live site is recognised with a trailing slash or in capitals', () => {
  assert.equal(outdatedPageMessage({ origin: LIVE_SITE_ORIGIN + '/', build: undefined, kind: 'search' }), SEARCH_MESSAGE);
  assert.equal(outdatedPageMessage({ origin: LIVE_SITE_ORIGIN.toUpperCase(), build: undefined, kind: 'search' }), SEARCH_MESSAGE);
});

test('the version a search carries is not counted as a filter in App health', () => {
  const s = summarizeSearch(new URLSearchParams('states=TX&taxonomyDescriptions=Orthopedic Surgery&appBuild=1&limit=20'));
  assert.deepEqual(s.filters, []);
});

test('a version that is not a whole number counts as none', () => {
  assert.equal(pageBuild('1'), 1);
  assert.equal(pageBuild(2), 2);
  for (const bad of [undefined, null, '', 'abc', '1.5', '-3', '0']) assert.equal(pageBuild(bad), 0, String(bad));
});
