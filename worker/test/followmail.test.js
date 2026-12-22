import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../../docs/followmail.js');
const now = Date.parse('2026-12-22T15:00:00Z');
const about = { business: 'Harbor View', contact: 'MARIA LOPEZ', timeZone: 'America/New_York', signature: 'Jo\n(555) 555-0100', now };

test('the email has the name, the business and the rep sign-off', () => {
  const d = M.draft(about);
  assert.equal(d.subject, 'Billing and back-office support for Harbor View');
  assert.match(d.body, /^Hi Maria,\n\nThank you/);
  assert.match(d.body, /15-minute call/);
  assert.match(d.body, /Best regards,\nJo\n\(555\) 555-0100$/);
  assert.match(M.draft({ ...about, contact: 'J' }).body, /^Hi,\n/);
});

test('a meeting is written on the supplier clock and wins over a callback; a past one is not mentioned', () => {
  const d = M.draft({ ...about, meetingAt: '2027-01-07T19:00:00Z', minutes: 20, callAt: '2026-12-29T14:00:00Z' });
  assert.match(d.subject, /Thursday, January 7 at 2:00 PM EST/);
  assert.match(d.body, /about 20 minutes/);
  assert.doesNotMatch(d.body, /call you again/);
  assert.match(M.draft({ ...about, meetingAt: '2026-12-01T19:00:00Z', callAt: '2026-12-29T14:00:00Z' }).body, /call you again on Tuesday, December 29/);
});

test('"We talked about" appears only for the topics that were ticked', () => {
  assert.doesNotMatch(M.topicLine([]), /talked about/);
  assert.match(M.topicLine(['auth', 'billing']), /^We talked about billing and denials follow-up and prior authorizations\./);
  assert.match(M.topicLine(['billing', 'auth', 'calls']), /follow-up, prior authorizations and patient and resupply calls/);
});

test('links keep line breaks and cannot be broken by what is typed', () => {
  const l = M.links({ to: ' a@b.co?bcc=x@y.z ', subject: 'A & B', body: 'one\ntwo' });
  assert.equal(l.mail, 'mailto:a@b.co%3Fbcc%3Dx@y.z?subject=A%20%26%20B&body=one%0D%0Atwo');
  assert.equal(new URL(l.gmail).searchParams.get('to'), 'a@b.co?bcc=x@y.z');
  assert.equal(new URL(l.gmail).searchParams.get('bcc'), null);
});
