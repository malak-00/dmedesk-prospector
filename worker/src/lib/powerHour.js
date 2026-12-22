// A power hour: 45 minutes of calling together with one team total. Pure helpers, so the rules are tested without a database.
import { readResult } from "./callResult.js";

export const MINUTES = 45;
export const RECENT_MS = 15 * 60_000; // how long a finished one is still shown to the people who were in it

const t = (iso) => Date.parse(iso) || 0;
const nameOf = (m) => (m.app_users && (m.app_users.display_name || m.app_users.username)) || "A teammate";

// The earliest one still running, so two started in the same second become one.
export const running = (hours, now) => hours.filter((h) => t(h.ends_at) > now).sort((a, b) => t(a.started_at) - t(b.started_at) || String(a.id).localeCompare(String(b.id)))[0] || null;

// The newest finished one this person was in.
export const justFinished = (hours, members, me, now) => hours
  .filter((h) => t(h.ends_at) <= now && t(h.ends_at) > now - RECENT_MS && members.some((m) => m.hour_id === h.id && m.user_id === me && !m.left_at))
  .sort((a, b) => t(b.ends_at) - t(a.ends_at))[0] || null;

// taps: call_taps. comments: lead_comments. statuses: leads with a status set. Only what a member did while they were in it
// counts. A lead with both a team note and a status is one result.
export function tally(hour, members, { taps = [], comments = [], statuses = [] } = {}) {
  const span = new Map(members.filter((m) => m.hour_id === hour.id).map((m) => [m.user_id, [Math.max(t(m.joined_at), t(hour.started_at)), Math.min(m.left_at ? t(m.left_at) : Infinity, t(hour.ends_at))]]));
  const during = (user, at) => { const s = span.get(user); return Boolean(s) && t(at) >= s[0] && t(at) <= s[1]; };
  const results = new Set();
  comments.forEach((c) => { if (during(c.user_id, c.created_at) && readResult(c.body)) results.add(`${c.user_id}:${c.npi}`); });
  statuses.forEach((l) => { if (during(l.status_updated_by, l.status_updated_at) && readResult(l.status)) results.add(`${l.status_updated_by}:${l.npi}`); });
  return { calls: taps.filter((x) => during(x.user_id, x.tapped_at)).length, results: results.size };
}

export function shape(hour, members, counts, me, now) {
  const inIt = members.filter((m) => m.hour_id === hour.id);
  const here = inIt.filter((m) => !m.left_at);
  const starter = inIt.find((m) => m.user_id === hour.started_by);
  return {
    id: hour.id, startedBy: starter ? nameOf(starter) : "A teammate", mine: hour.started_by === me,
    joined: here.some((m) => m.user_id === me), secondsLeft: Math.max(0, Math.round((t(hour.ends_at) - now) / 1000)),
    people: here.map(nameOf).sort((a, b) => a.localeCompare(b)), ...counts,
  };
}
