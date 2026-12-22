// What a team note says about a call ("Voicemail — left a message", "NO ORT/CGM", "Hung Up"). Results on leads nobody
// has claimed are kept as team notes (sql/049), written by the result buttons or typed, so both are read the same way.
// Pure, so the rules are tested without a database.
import { canonicalStatus, cleanStatus } from "./statuses.js";

const DAY = 86_400_000;
export const NO_REST_DAYS = 90; // someone who said "not interested" comes back to Prospect after this long
export const TRY_AGAIN_AFTER_DAYS = 3;
export const TRY_AGAIN_WITHIN_DAYS = 120;
export const MAX_TRIES = 4; // this many misses and the lead stops being offered again

// kind: missed (nobody to talk to), talked, no (not interested), never (do not call), unfit (not a business we can help), wrong (the number)
const OWN = [
  [/^(hung up|hang up|hu)$/, "Hung up", "missed"],
  [/^(left a? ?v ?m|full vm|vm full|mailbox full)$/, "Voicemail", "missed"],
  [/^no (ort|ortho|orthotics?) ?(and|or|no|&)? ?(cgm|cgms)\b|^no cgms? ?(and|or|no)? ?(ort|ortho|orthotics?)\b/, "No ORT/CGM", "unfit"],
  [/^not (an? )?(eligible )?dme\b/, "Not DME", "unfit"],
  [/^((company|dme|business) )?(is )?(closed|shut ?down)( |$)/, "Closed", "unfit"],
  [/^(wr|wrong) (number|no|num)$/, "Wrong number", "wrong"],
  [/^(disconnected|not in service|number disconnected)$/, "Not in service", "wrong"],
];
const KIND = { voicemail: "missed", "no answer": "missed", "not interested": "no", "do not call": "never" };

// The result is the part before the dash; the rest is the rep's own words.
export function readResult(body) {
  const head = cleanStatus(String(body || "").split(/\s+[—–-]\s+/)[0]);
  if (!head) return null;
  const own = OWN.find(([pattern]) => pattern.test(head));
  if (own) return { label: own[1], kind: own[2] };
  const status = canonicalStatus(head);
  if (!status || status === "new") return null;
  return { label: status.charAt(0).toUpperCase() + status.slice(1), kind: KIND[status] || "talked" };
}

// Picks the notes worth reading for restingNpis out of the whole table: every no, and what can undo one. Loose on
// purpose, because readResult decides.
export const REST_PATTERN = "not int|no int|not dme|not a|eligible|cgm|clos|shut|^ *ni *$|declin|reject|^ *pass|call|dnc|remove|opt.?out|unsub|interest|follow|meeting|booked|instead of";

// NPIs to leave out of Prospect: they said no in the last NO_REST_DAYS, asked not to be called, or aren't a fit.
// The newest word counts: a later conversation, or a correction ("Voicemail — instead of Not interested"), brings a lead back.
export function restingNpis(rows, now = Date.now()) {
  const newest = new Map();
  for (const row of rows || []) {
    const result = readResult(row.body);
    if (!result || result.kind === "wrong") continue;
    if (result.kind === "missed" && !/instead of/i.test(row.body)) continue;
    const at = Date.parse(row.created_at) || 0;
    const held = newest.get(String(row.npi));
    if (!held || at >= held.at) newest.set(String(row.npi), { at, kind: result.kind });
  }
  return new Set([...newest].filter(([, r]) => r.kind === "never" || r.kind === "unfit" || (r.kind === "no" && now - r.at < NO_REST_DAYS * DAY)).map(([npi]) => npi));
}

// The last time anyone on the team called one of these leads, and what came of it. comments: { user_id, body, created_at, by },
// taps: { user_id, tapped_at, by }. A result saved up to an hour after a tap is that call's result. null when never called.
export function lastCall(comments, taps, meId = "") {
  let result = null;
  for (const c of comments || []) {
    const read = readResult(c.body);
    const at = Date.parse(c.created_at) || 0;
    if (read && at && (!result || at > result.at)) result = { at, result: read.label, kind: read.kind, userId: c.user_id, by: c.by || "" };
  }
  let tap = null;
  for (const t of taps || []) {
    const at = Date.parse(t.tapped_at) || 0;
    if (at && (!tap || at > tap.at)) tap = { at, result: "", kind: "", userId: t.user_id, by: t.by || "" };
  }
  const last = tap && (!result || tap.at > result.at) ? tap : result;
  return last ? { at: new Date(last.at).toISOString(), result: last.result, kind: last.kind, by: last.by, mine: Boolean(meId) && last.userId === meId } : null;
}

// One rep's own notes -> the leads to try again: the newest result was a miss, at least TRY_AGAIN_AFTER_DAYS ago, and
// they haven't been tried too often. Fewest tries first, then the ones waiting longest.
export function tryAgainCandidates(rows, now = Date.now()) {
  const byNpi = new Map();
  for (const row of rows || []) {
    const result = readResult(row.body);
    if (!result) continue;
    const at = Date.parse(row.created_at) || 0;
    const held = byNpi.get(String(row.npi)) || { npi: String(row.npi), at: 0, result: "", kind: "", tries: 0 };
    if (result.kind === "missed" && !/instead of/i.test(row.body)) held.tries += 1;
    if (at >= held.at) Object.assign(held, { at, result: result.label, kind: result.kind });
    byNpi.set(held.npi, held);
  }
  return [...byNpi.values()]
    .filter((r) => r.kind === "missed" && r.tries < MAX_TRIES && now - r.at >= TRY_AGAIN_AFTER_DAYS * DAY && now - r.at <= TRY_AGAIN_WITHIN_DAYS * DAY)
    .sort((a, b) => a.tries - b.tries || a.at - b.at);
}

// Of those, the ones still open: nobody has called them or written another result since, nobody holds them, and no number was flagged.
export function stillOpen(candidates, { taps = [], comments = [], held = [], bad = [] } = {}) {
  const since = new Map();
  const note = (npi, at) => { const t = Date.parse(at) || 0; if (t > (since.get(String(npi)) || 0)) since.set(String(npi), t); };
  taps.forEach((t) => note(t.npi, t.tapped_at));
  comments.forEach((c) => { if (readResult(c.body)) note(c.npi, c.created_at); });
  const out = new Set([...held, ...bad].map((r) => String(r.npi)));
  return candidates.filter((c) => !out.has(c.npi) && (since.get(c.npi) || 0) <= c.at + 1000);
}
