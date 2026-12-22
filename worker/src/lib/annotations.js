import { classifyResult } from "./bestTimes.js";
import { lastCall } from "./callResult.js";

// Comments and tags on a lead that is not claimed (sql/049). Pure helpers, so the rules are tested
// without a database.

export const MAX_COMMENT = 500;
export const MAX_TAG = 24;
export const MAX_TAGS_PER_LEAD = 12;

// Tags the card offers as one-tap suggestions. Anything else can be typed.
export const SUGGESTED_TAGS = ["good fit", "wheelchair only", "owner reachable", "call after 2pm", "chain", "closed", "wrong specialty"];

export function cleanNpi(raw) {
  const npi = String(raw == null ? "" : raw).trim();
  return /^\d{6,12}$/.test(npi) ? npi : null;
}

// Lower case, single spaces, letters/digits and a few marks; empty means "not a tag".
export function cleanTag(raw) {
  const tag = String(raw == null ? "" : raw)
    .toLowerCase()
    .replace(/[^a-z0-9 +&'./-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return tag.length >= 1 && tag.length <= MAX_TAG ? tag : null;
}

export function cleanComment(raw) {
  const text = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim();
  return text.length >= 1 && text.length <= MAX_COMMENT ? text : null;
}

// Missing table (sql/049 not run yet): PostgREST says PGRST205 / Postgres 42P01.
export function isTableMissing(error) {
  if (!error) return false;
  return error.code === "PGRST205" || error.code === "42P01" || /could not find the table|does not exist/i.test(error.message || "");
}

// Rows for one lead -> what the card shows. users: Map id -> display name.
export function shapeAnnotations(commentRows, tagRows, users = new Map()) {
  return {
    comments: (commentRows || []).map((r) => ({ id: r.id, by: users.get(r.user_id) || "A teammate", byId: r.user_id, at: r.created_at, text: r.body })),
    tags: (tagRows || []).map((r) => ({ tag: r.tag, by: users.get(r.user_id) || "A teammate", byId: r.user_id, at: r.created_at })),
  };
}

const nameOf = (row) => (row.app_users && (row.app_users.display_name || row.app_users.username)) || "";

// Many leads at once (a page of search results): npi -> { tags: [..], comments: n, calls: { answered, total }, called }.
// called: the last call by anyone on the team and its result (see callResult.js), left out when nobody has called. tapRows: phone taps (sql/029).
// A comment that starts with a call result ("Voicemail — left a message") counts as a logged call.
export function summarize(commentRows, tagRows, tapRows = [], meId = "") {
  const out = new Map();
  const slot = (npi) => {
    const key = String(npi);
    if (!out.has(key)) out.set(key, { tags: [], comments: 0, calls: { answered: 0, total: 0 } });
    return out.get(key);
  };
  (tagRows || []).forEach((r) => slot(r.npi).tags.push(r.tag));
  (commentRows || []).forEach((r) => {
    const entry = slot(r.npi);
    entry.comments += 1;
    const verdict = classifyResult(r.body);
    if (verdict) { entry.calls.total += 1; if (verdict === "answered") entry.calls.answered += 1; }
  });
  const grouped = new Map();
  const add = (kind, r) => {
    const key = String(r.npi);
    if (!grouped.has(key)) grouped.set(key, { comments: [], taps: [] });
    grouped.get(key)[kind].push({ ...r, by: nameOf(r) });
  };
  (commentRows || []).forEach((r) => add("comments", r));
  (tapRows || []).forEach((r) => add("taps", r));
  grouped.forEach((rows, npi) => {
    const last = lastCall(rows.comments, rows.taps, meId);
    if (last) slot(npi).called = last;
  });
  return out;
}
