// Claimed leads nobody has touched for a while, for the admin "Old leads" page. Pure, so it is tested without a database.
// Old means what it means on a rep's Today screen (leadView.isStale): quiet for N days, no meeting or callback coming up,
// and not already won, lost or refused. A tap on the lead's phone number counts as activity, like a call-log line.
import { leadStages } from "./funnel.js";
import { isStale, lastActivityMs } from "./leadView.js";
import { canonicalStatus, cleanStatus } from "./statuses.js";
import { callEvents, noteKind, parseNoteLines } from "./teamActivity.js";

export const MIN_DAYS = 14;
export const MAX_DAYS = 365;
export const DEFAULT_DAYS = 30;
export const LIST_CAP = 400; // for pages loaded before 2026-12-22, which draw every row they are sent
export const HAND_BACK_CAP = 200;
const DAY = 86_400_000;
const MAX_LAST = 90;

export function cleanDays(raw) {
  const n = Math.round(Number(raw));
  return Number.isFinite(n) ? Math.min(Math.max(n, MIN_DAYS), MAX_DAYS) : DEFAULT_DAYS;
}

// A leads row as leadView reads it. tappedAt: when its number was last tapped, if it was.
export const quietInput = (row, tappedAt = "") => ({
  status: row.status,
  meetingAt: row.meeting_at,
  meetingDurationMin: row.meeting_duration_min,
  reminderAt: row.reminder_at,
  lastUpdated: row.status_updated_at || row.claimed_at,
  claimedAt: row.claimed_at,
  lastTapAt: tappedAt,
  notes: row.notes,
});

// Claimed and left at "new", with no call logged and no tap on its number. Insights counts the same way.
export function neverCalled(row, lines, tapped) {
  const status = String(row.status || "").trim().toLowerCase();
  return !tapped && (status === "" || status === "new") && !lines.some((l) => ["call", "dial"].includes(noteKind(l.text)));
}

// taps: call_taps rows. The newest tap on each NPI.
export function lastTaps(taps) {
  const last = new Map();
  for (const t of taps || []) {
    const npi = String(t.npi);
    if (Date.parse(t.tapped_at) > (Date.parse(last.get(npi)) || 0)) last.set(npi, t.tapped_at);
  }
  return last;
}

// What to do with an old lead depends on how far it got. Every old lead is in exactly one of these.
const WARM = new Set(["interested", "follow up", "callback", "meeting booked", "meeting held", "contract sent", "invoice sent"]);
const WARM_WORDS = /\b(no show|call ?back|meeting|demo|trial|proposal|pending|hold|not ready)\b/;
const DEAD_WORDS = /\b(wr|wrong|bad) (number|no|num|line)\b|\b(not|in) ?eligible\b|\bineligible\b|\b(inactive|not active|out of business|closed)\b/;
export function pileOf(row, lines, tapped, nowMs) {
  const text = cleanStatus(row.status);
  if (DEAD_WORDS.test(text)) return "dead";
  if (neverCalled(row, lines, tapped)) return "never";
  if (WARM.has(canonicalStatus(row.status)) || WARM_WORDS.test(text) || leadStages(row).booked) return "warm";
  if (Date.parse(row.reminder_at) <= nowMs) return "warm"; // somebody promised to call back
  return "tried";
}

// rows: leads rows (claimed, not disconnected); names: Map user id -> display name.
// taps: Map npi -> when it was last tapped (lastTaps); off: Set of user ids whose account is turned off.
export function buildStaleList(rows, names = new Map(), nowMs = Date.now(), days = DEFAULT_DAYS, { taps = new Map(), off = new Set(), cap = LIST_CAP } = {}) {
  const bizSize = new Map();
  for (const row of rows || []) if (row.group_id && row.claimed_by && !row.is_disconnected) bizSize.set(row.group_id, (bizSize.get(row.group_id) || 0) + 1);
  const bizNo = new Map(); // a short number instead of the group's id: the page only needs to know which leads go together
  const items = [];
  for (const row of rows || []) {
    if (!row.claimed_by || row.is_disconnected) continue;
    const tappedAt = taps.get(String(row.npi)) || "";
    const lead = quietInput(row, tappedAt);
    if (!isStale(lead, nowMs, days)) continue;
    const last = lastActivityMs(lead);
    const lines = parseNoteLines(row.notes);
    if (row.group_id && !bizNo.has(row.group_id)) bizNo.set(row.group_id, bizNo.size + 1);
    items.push({
      npi: String(row.npi),
      name: row.company_name || "",
      state: row.state || "",
      specialty: row.specialty || "",
      status: row.status || "new",
      repId: row.claimed_by,
      rep: names.get(row.claimed_by) || "Removed user",
      claimedAt: row.claimed_at || "",
      lastActivity: new Date(last).toISOString(),
      quietDays: Math.floor((nowMs - last) / DAY),
      pile: pileOf(row, lines, Boolean(tappedAt), nowMs),
      last: lastContact(lines, tappedAt),
      callbackAt: row.reminder_at || "",
      biz: bizNo.get(row.group_id) || 0,
      bizSize: bizSize.get(row.group_id) || 0,
    });
  }
  items.sort((a, b) => b.quietDays - a.quietDays || a.name.localeCompare(b.name));
  const byRep = new Map();
  items.forEach((i) => byRep.set(i.repId, { repId: i.repId, rep: i.rep, off: off.has(i.repId), count: (byRep.get(i.repId)?.count || 0) + 1 }));
  return {
    days,
    total: items.length,
    reps: [...byRep.values()].sort((a, b) => b.count - a.count || a.rep.localeCompare(b.rep)),
    items: items.slice(0, cap),
  };
}

// The last thing somebody did on the lead, and how many calls it had. Null when nobody did anything.
function lastContact(lines, tappedAt) {
  const done = lines.filter((l) => !["import", "dial"].includes(noteKind(l.text)))
    .map((l) => ({ text: l.text, by: l.by, at: Date.parse(`${l.date}T${l.time}:00Z`) })).sort((a, b) => b.at - a.at)[0];
  const tap = Date.parse(tappedAt) || 0;
  const calls = callEvents(lines).length;
  if (!done && !tap && !calls) return null;
  const dialed = callEvents(lines).pop();
  const best = done && done.at >= tap ? done : { text: "Called", by: "", at: Math.max(tap, dialed ? dialed.at : 0) };
  return { text: best.text.length > MAX_LAST ? `${best.text.slice(0, MAX_LAST - 1).trimEnd()}…` : best.text, by: best.by, at: new Date(best.at).toISOString(), calls: Math.max(calls, tap ? 1 : 0) };
}

// Of the NPIs an admin ticked, the ones that are still old right now, grouped by owner (a lead that someone
// worked since the list was loaded is left alone).
export function pickHandBack(rows, npis, names, nowMs, days, taps = new Map()) {
  const wanted = new Set((npis || []).map(String));
  const stale = buildStaleList(rows.filter((r) => wanted.has(String(r.npi))), names, nowMs, days, { taps }).items;
  const byOwner = new Map();
  for (const item of stale) {
    if (!byOwner.has(item.repId)) byOwner.set(item.repId, []);
    byOwner.get(item.repId).push(item.npi);
  }
  return { byOwner, kept: wanted.size - stale.length };
}
