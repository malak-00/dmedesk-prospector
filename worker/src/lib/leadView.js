// What the Claimed table and the Today screen ask the server for, instead of loading every
// claimed lead into the browser. Pure (no database), so it is tested on its own.
//
//   parseListParams   the query string of GET /leads/page -> a safe, clamped description
//   buildTodayView    the lists, numbers and nudges of the Today screen from a rep's leads
import { allCallEvents, noteKind, parseNoteLines, tapsToLines, HELD_STATUS } from "./teamActivity.js";
import { classifyResult } from "./bestTimes.js";
import { PROMISING_STATUSES, canonicalStatus, cleanStatus } from "./statuses.js";

const DAY = 86_400_000;

/* ---------------- paging and filtering ---------------- */

export const PAGE_SIZES = { min: 10, max: 200, default: 50 };

// Column(s) each sort key orders by, and which way it goes first. `updated` is "last touched": the
// status stamp, falling back to when it was claimed.
export const SORTS = {
  company: { columns: ["company_name"], firstDir: "asc" },
  location: { columns: ["state", "city"], firstDir: "asc" },
  status: { columns: ["status"], firstDir: "asc" },
  reminder: { columns: ["reminder_at"], firstDir: "asc", nullsLast: true },
  claimed: { columns: ["claimed_at"], firstDir: "desc", nullsLast: true },
  updated: { columns: ["status_updated_at", "claimed_at"], firstDir: "desc", nullsLast: true },
};

const clampInt = (value, min, max, fallback) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fallback;
};

// Wildcards and the characters that carry meaning inside a PostgREST `or(...)` filter must not
// come from the search box.
export function cleanSearchTerm(raw) {
  return String(raw ?? "").replace(/[%_,()*\\"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

export function parseListParams(query = {}, nowMs = Date.now()) {
  const sortKey = Object.prototype.hasOwnProperty.call(SORTS, query.sort) ? query.sort : "";
  const dir = String(query.dir || "").toLowerCase() === "desc" ? "desc" : String(query.dir || "").toLowerCase() === "asc" ? "asc" : "";
  const endOfDay = Date.parse(query.endOfDay);
  return {
    page: clampInt(query.page, 1, 100000, 1),
    pageSize: clampInt(query.pageSize, PAGE_SIZES.min, PAGE_SIZES.max, PAGE_SIZES.default),
    status: String(query.status ?? "").trim().slice(0, 60),
    term: cleanSearchTerm(query.q),
    overdueOnly: query.overdue === "1" || query.overdue === "true",
    // The other counts above the list that can be clicked: callbacks due by the end of today, or any callback.
    callbacks: ["due", "withReminder"].includes(query.callbacks) ? query.callbacks : "",
    // Pages made of whole business groups (see chunkIntoGroupPages), not of single rows.
    grouped: query.grouped === "1" || query.grouped === "true",
    states: String(query.states ?? "").split(",").map((s) => s.trim().toUpperCase()).filter((s) => /^[A-Z]{2}$/.test(s)).slice(0, 60),
    sortKey,
    dir: sortKey ? (dir || SORTS[sortKey].firstDir) : "",
    // "Due by the end of today" is the rep's day, not the server's.
    endOfDayMs: Number.isFinite(endOfDay) ? endOfDay : nowMs + DAY,
    nowMs,
  };
}

/* ---------------- pages made of whole business groups ---------------- */

// keys: [{ id, group_id }] in the order the rep asked for (the filter and sort are already applied).
// A business group sits at the place of its first member, so a group is never split across pages and
// the sort still reads naturally. A page closes once it holds `pageSize` leads, so it can run over by
// the size of the group that crossed the line. A lead with no group is a group of one.
export function chunkIntoGroupPages(keys, pageSize) {
  const order = [];
  const idsByGroup = new Map();
  for (const key of keys || []) {
    const group = key.group_id || `lead:${key.id}`;
    if (!idsByGroup.has(group)) { idsByGroup.set(group, []); order.push(group); }
    idsByGroup.get(group).push(key.id);
  }
  const size = Math.max(1, Math.floor(pageSize) || PAGE_SIZES.default);
  const pages = [];
  let current = { ids: [], groups: 0 };
  for (const group of order) {
    current.ids.push(...idsByGroup.get(group));
    current.groups += 1;
    if (current.ids.length >= size) { pages.push(current); current = { ids: [], groups: 0 }; }
  }
  if (current.groups > 0) pages.push(current);
  return { pages, groups: order.length };
}

/* ---------------- the Today screen ---------------- */

export const TERMINAL = /not interested|do not call|disconnected|onboard|closed|lost|\bwon\b|signed|customer/i;
const isNew = (l) => !l.status || String(l.status).toLowerCase() === "new";
const t = (iso) => Date.parse(iso) || 0;
const meetingEnd = (l) => t(l.meetingAt) + (Number(l.meetingDurationMin) || 30) * 60000;

// The most recent thing that happened on a lead: its status stamp, claim, newest call-log line, or a tap on its number.
export function lastActivityMs(lead) {
  let latest = Math.max(t(lead.lastUpdated), t(lead.claimedAt), t(lead.lastTapAt));
  for (const line of parseNoteLines(lead.notes)) {
    const at = Date.parse(`${line.date}T${line.time}:00Z`);
    if (at > latest) latest = at;
  }
  return latest;
}

// Quiet for `staleDays`, nothing coming up, and not already won, lost or refused.
export function isStale(lead, nowMs, staleDays) {
  if (TERMINAL.test(String(lead.status || ""))) return false;
  if (lead.meetingAt && meetingEnd(lead) >= nowMs) return false;
  if (lead.reminderAt && t(lead.reminderAt) > nowMs) return false;
  const last = lastActivityMs(lead);
  return last > 0 && nowMs - last >= staleDays * DAY;
}

// How many whole days a lead has been quiet, or null when quiet does not apply (finished, or a meeting or
// callback is still ahead). The Claimed list shows a chip once this passes the rep's own "cold after" setting.
export function quietDaysOf(lead, nowMs) {
  if (TERMINAL.test(String(lead.status || ""))) return null;
  if (lead.meetingAt && meetingEnd(lead) >= nowMs) return null;
  if (lead.reminderAt && t(lead.reminderAt) > nowMs) return null;
  const last = lastActivityMs(lead);
  return last > 0 ? Math.max(0, Math.floor((nowMs - last) / DAY)) : null;
}

function streakOf(days, todayIdx) {
  let day = days.has(todayIdx) ? todayIdx : todayIdx - 1; // not lost before the first call of the day
  let n = 0;
  while (days.has(day)) { n += 1; day -= 1; }
  return n;
}

// How close a lead is to signing (its place in PROMISING_STATUSES), or -1 when it isn't on the way. Statuses brought over
// from the sheet count too. Only Today reads them this way: which leads stay with a rep still goes by isPromising.
const FROM_SHEET = [[/^no show\b/, "callback"], [/^meeting attended$/, "meeting held"], [/^(trial sent|pending \w+|not ready|(on )?hold)$/, "follow up"]];
export function warmStage(status) {
  const text = cleanStatus(status);
  const known = canonicalStatus(status) || (FROM_SHEET.find(([words]) => words.test(text)) || [])[1];
  return PROMISING_STATUSES.indexOf(known);
}

// The leads never called, as one row per business. A business with another location already worked is left out (and
// counted). The location with a person to ask for goes first, then the one billing Medicare most. Businesses that share
// a phone number are one call. Medicare billers first, then the longest waiting.
export function firstCallBusinesses(leads, uncalled) {
  const businessOf = (l) => l.groupId || `lead:${l.npi}`;
  const worked = new Set(leads.filter((l) => !uncalled.has(l.npi)).map(businessOf));
  const claims = (l) => Number(l.medicareClaims) || 0;
  const waiting = new Map();
  let others = 0;
  for (const l of leads) {
    if (!uncalled.has(l.npi)) continue;
    const id = businessOf(l);
    if (worked.has(id)) others += 1;
    else if (waiting.has(id)) waiting.get(id).push(l);
    else waiting.set(id, [l]);
  }
  const rows = [...waiting.values()].map((list) => {
    const best = list.slice().sort((a, b) => Boolean(b.contactPhone) - Boolean(a.contactPhone) || claims(b) - claims(a) || t(a.claimedAt) - t(b.claimedAt))[0];
    return { ...best, places: list.length };
  }).sort((a, b) => claims(b) - claims(a) || t(a.claimedAt) - t(b.claimedAt));
  const byPhone = new Map();
  const items = rows.filter((row) => {
    const phone = String(row.contactPhone || row.companyPhone || "").replace(/\D/g, "").slice(-10);
    const same = phone.length === 10 && byPhone.get(phone);
    if (same) same.places += row.places;
    else if (phone.length === 10) byPhone.set(phone, row);
    return !same;
  });
  return { items, others };
}

const CAPS = { review: 50, meetingsToday: 50, callbacks: 100, next: 100, firstCalls: 100, stale: 50, upNext: 6, retry: 60 };

// "Try again": the last call that said anything about being answered went to voicemail or nobody picked up.
// Worth another dial once a few hours have passed, and for two weeks after. The browser picks the ones whose
// local time is a good time to call right now. tries = misses in a row since someone last answered.
export const RETRY_AFTER_MS = 3 * 60 * 60 * 1000;
export const RETRY_WITHIN_MS = 14 * DAY;

export function retryInfo(lead, nowMs) {
  let tries = 0;
  let lastAt = 0;
  let lastText = "";
  for (const line of parseNoteLines(lead.notes)) {
    if (noteKind(line.text) !== "call") continue;
    const verdict = classifyResult(line.text);
    if (!verdict) continue;
    if (verdict === "answered") break;
    tries += 1;
    if (!lastAt) { lastAt = Date.parse(`${line.date}T${line.time}:00Z`) || 0; lastText = line.text.split(/\s+[\u2014\u2013-]\s+/)[0]; }
  }
  if (!tries || !lastAt) return null;
  const age = nowMs - lastAt;
  if (age < RETRY_AFTER_MS || age > RETRY_WITHIN_MS) return null;
  return { tries, lastAt: new Date(lastAt).toISOString(), lastResult: lastText };
}

// leads: the rep's active claimed leads as the app shows them (see leadsRepo.toLeadDTO).
// opts: nowMs, startOfDayMs, endOfDayMs, startOfWeekMs (the rep's own day and week),
//       tzOffsetMin (Date.getTimezoneOffset() of the rep's browser), staleDays, me (display name).
export function buildTodayView(leads, opts) {
  const { nowMs, endOfDayMs, startOfDayMs, startOfWeekMs, tzOffsetMin = 0, staleDays = 14, me = "" } = opts;
  const meLower = String(me).trim().toLowerCase();
  const pastMeeting = (l) => l.meetingAt && meetingEnd(l) < nowMs;

  const review = leads.filter(pastMeeting).sort((a, b) => t(a.meetingAt) - t(b.meetingAt));
  const reviewing = new Set(review.map((l) => l.npi));
  const meetingsToday = leads.filter((l) => l.meetingAt && !pastMeeting(l) && t(l.meetingAt) <= endOfDayMs).sort((a, b) => t(a.meetingAt) - t(b.meetingAt));
  const callbacks = leads.filter((l) => l.reminderAt && t(l.reminderAt) <= endOfDayMs && !reviewing.has(l.npi)).sort((a, b) => t(a.reminderAt) - t(b.reminderAt));
  const queued = new Set(callbacks.map((l) => l.npi));
  const tappedAt = new Map();
  for (const tap of opts.taps || []) if (t(tap.tapped_at) > t(tappedAt.get(String(tap.npi)))) tappedAt.set(String(tap.npi), tap.tapped_at);
  // Interested, follow up, meeting or contract, and no date for what happens next. The closest to signing first.
  const next = leads
    .filter((l) => warmStage(l.status) >= 0 && !queued.has(l.npi) && !reviewing.has(l.npi) && !(t(l.meetingAt) && !pastMeeting(l)) && !(t(l.reminderAt) > nowMs))
    .map((l) => ({ lead: l, stage: warmStage(l.status), last: lastActivityMs({ ...l, lastTapAt: tappedAt.get(String(l.npi)) }) }))
    .sort((a, b) => b.stage - a.stage || a.last - b.last);
  const needNext = new Set(next.map((x) => x.lead.npi));
  // Never called: a tap on the number is a call, even with no result logged.
  const firstCalls = leads
    .filter((l) => isNew(l) && !String(l.notes || "").trim() && !l.meetingAt && !queued.has(l.npi) && !needNext.has(l.npi) && !tappedAt.has(String(l.npi)));
  const uncalled = new Set(firstCalls.map((l) => l.npi));
  const businesses = firstCallBusinesses(leads, uncalled);
  const stale = leads
    .map((l) => (tappedAt.has(String(l.npi)) ? { ...l, lastTapAt: tappedAt.get(String(l.npi)) } : l))
    .filter((l) => isStale(l, nowMs, staleDays) && !queued.has(l.npi) && !reviewing.has(l.npi) && !needNext.has(l.npi) && !uncalled.has(l.npi)) // each lead is in one list
    .map((l) => ({ lead: l, last: lastActivityMs(l) }))
    .sort((a, b) => a.last - b.last);
  const retry = leads
    .filter((l) => !queued.has(l.npi) && !reviewing.has(l.npi) && !needNext.has(l.npi) && !TERMINAL.test(String(l.status || "")) && !(l.meetingAt && !pastMeeting(l)))
    .map((l) => ({ lead: l, info: retryInfo(l, nowMs) }))
    .filter((x) => x.info)
    .sort((a, b) => Date.parse(a.info.lastAt) - Date.parse(b.info.lastAt))
    .map((x) => ({ ...x.lead, retryTries: x.info.tries, retryAt: x.info.lastAt, retryResult: x.info.lastResult }));
  const nextMeeting = leads.filter((l) => l.meetingAt && !pastMeeting(l) && t(l.meetingAt) > endOfDayMs).sort((a, b) => t(a.meetingAt) - t(b.meetingAt))[0] || null;

  // The rep's own call-log lines (lines with no name are older ones and count as theirs).
  const lines = [];
  const entries = [];
  for (const lead of leads) {
    const mine = parseNoteLines(lead.notes).filter((line) => !(line.by && meLower && line.by.trim().toLowerCase() !== meLower));
    for (const line of mine) {
      lines.push({ at: Date.parse(`${line.date}T${line.time}:00Z`), text: line.text, kind: noteKind(line.text), npi: lead.npi, name: lead.name });
    }
    entries.push({ npi: lead.npi, lines: mine });
  }
  lines.sort((a, b) => b.at - a.at);
  // A tap on a phone number (claimed or not) is a call; a result logged soon after it is the same call.
  const calls = allCallEvents(entries, tapsToLines(opts.taps || [], () => me)).map((line) => ({ at: line.at }));
  const localDay = (ms) => Math.floor((ms - tzOffsetMin * 60000) / DAY);
  const days = new Set(calls.map((l) => localDay(l.at)));

  const tally = new Map();
  leads.forEach((l) => { const k = isNew(l) ? "new" : String(l.status).toLowerCase(); tally.set(k, (tally.get(k) || 0) + 1); });

  const ahead = [];
  for (const l of leads) {
    if (l.meetingAt && !pastMeeting(l) && t(l.meetingAt) > endOfDayMs && t(l.meetingAt) <= endOfDayMs + 7 * DAY) ahead.push({ npi: l.npi, name: l.name, at: l.meetingAt, kind: "Meeting" });
    if (l.reminderAt && t(l.reminderAt) > endOfDayMs && t(l.reminderAt) <= endOfDayMs + 7 * DAY) ahead.push({ npi: l.npi, name: l.name, at: l.reminderAt, kind: "Callback" });
  }
  ahead.sort((a, b) => t(a.at) - t(b.at));

  // Meetings recorded only by setting the status (Onboarded, Contract sent ...) have no call-log line.
  const statusHeldWeek = leads.filter((l) => HELD_STATUS.test(String(l.status || "")) && t(l.lastUpdated) >= startOfWeekMs
    && !parseNoteLines(l.notes).some((line) => noteKind(line.text) === "held")).length;

  const cap = (list, n) => list.slice(0, n);
  return {
    totals: { claimed: leads.length, touched: leads.filter((l) => !isNew(l) || String(l.notes || "").trim()).length },
    review: cap(review, CAPS.review),
    meetingsToday: cap(meetingsToday, CAPS.meetingsToday),
    callbacks: cap(callbacks, CAPS.callbacks),
    callbacksTotal: callbacks.length,
    next: { total: next.length, items: cap(next.map((x) => ({ ...x.lead, quietDays: x.last > 0 ? Math.max(0, Math.floor((nowMs - x.last) / DAY)) : 0 })), CAPS.next) },
    // total: businesses. leads: every lead never called. others: those whose business is already being worked.
    firstCalls: { total: businesses.items.length, leads: firstCalls.length, others: businesses.others, items: cap(businesses.items, CAPS.firstCalls) },
    stale: { total: stale.length, days: staleDays, items: cap(stale.map((s) => ({ ...s.lead, quietDays: Math.floor((nowMs - s.last) / DAY) })), CAPS.stale) },
    retry: { total: retry.length, items: cap(retry, CAPS.retry) },
    nextMeeting,
    stats: {
      callsToday: calls.filter((l) => l.at >= startOfDayMs).length,
      callsWeek: calls.filter((l) => l.at >= startOfWeekMs).length,
      heldWeek: lines.filter((l) => l.kind === "held" && l.at >= startOfWeekMs).length + statusHeldWeek,
      streak: streakOf(days, localDay(nowMs)),
    },
    pipeline: [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([status, count]) => ({ status, count })),
    comingUp: cap(ahead, CAPS.upNext),
    recent: cap(lines, CAPS.upNext).map((l) => ({ at: new Date(l.at).toISOString(), text: l.text, npi: l.npi, name: l.name })),
    generatedAt: new Date(nowMs).toISOString(),
  };
}
