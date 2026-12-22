// What is known about each person who holds leads of the same business, so an admin can decide who keeps it:
// how far they got, whether they called, what is planned and who claimed first. Pure, so it is tested on its own.
// It suggests an owner only when something tells them apart. It never decides.
import { leadStages } from "./funnel.js";
import { callEvents, noteKind, parseNoteLines, tapsToLines } from "./teamActivity.js";

const DAY_MS = 86_400_000;
const STAGE_RANK = ["claimed", "contacted", "booked", "held", "won"];
const AHEAD = { won: "has already signed them", held: "has already met with them", booked: "has a meeting booked", contacted: "has already worked on it" };
const BEHIND = { held: "has only met with them", booked: "has only a meeting booked", contacted: "has worked on it but has no meeting", claimed: "hasn't started yet" };
const MAX_NOTE = 160;

const rankOf = (lead) => { const s = leadStages(lead); return STAGE_RANK.reduce((best, key, i) => (s[key] ? i : best), 0); };
const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const iso = (ms) => (Number.isFinite(ms) ? new Date(ms).toISOString() : "");
const latest = (list) => Math.max(-Infinity, ...list);
const joined = (list) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);

// The person ahead on `value` by more than `margin`, or null when the best two are level.
function ahead(people, value, margin = 0) {
  const order = [...people].sort((a, b) => value(b) - value(a));
  const [first, second] = [value(order[0]), value(order[1])];
  return first > second && !(first - second < margin) ? order[0] : null;
}

function suggest(people) {
  if (people.length < 2) return null;
  const names = (winner) => joined(people.filter((p) => p !== winner).map((p) => p.name));
  const byStage = ahead(people, (p) => p.rank);
  if (byStage) {
    const rest = people.filter((p) => p !== byStage).map((p) => `${p.name} ${BEHIND[STAGE_RANK[p.rank]]}`);
    return { userId: byStage.userId, reason: "stage", text: `${byStage.name} ${AHEAD[STAGE_RANK[byStage.rank]]}. ${joined(rest)}.` };
  }
  const byCall = ahead(people, (p) => p.lastCall, DAY_MS);
  if (byCall) return { userId: byCall.userId, reason: "lastCall", text: `${byCall.name} called them more recently than ${names(byCall)}.` };
  const byClaim = ahead(people, (p) => -p.claimed, DAY_MS);
  if (byClaim) return { userId: byClaim.userId, reason: "claimedFirst", text: `${people.some((p) => p.rank) ? "They got equally far" : "Nobody has started yet"}. ${byClaim.name} claimed it first.` };
  return null;
}

// leads: the group's claimed rows (id, npi, claimed_by, claimed_at, status, notes, reminder_at, meeting_at).
// owners: [{ userId, displayName }]. taps: call_taps rows for those NPIs.
export function buildOwnershipEvidence({ leads = [], owners = [], taps = [], now = Date.now() } = {}) {
  const nameOf = new Map(owners.map((o) => [o.userId, o.displayName]));
  const tapLines = tapsToLines(taps, (id) => nameOf.get(id) || "someone else");
  const facts = leads.map((lead) => {
    const lines = parseNoteLines(lead.notes);
    const calls = callEvents(lines.concat(tapLines.filter((t) => t.npi === String(lead.npi))));
    const last = calls[calls.length - 1];
    const written = lines.filter((l) => !["import", "dial"].includes(noteKind(l.text)))
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))[0];
    return { lead, calls, last, written, rank: rankOf(lead) };
  });

  const people = owners.map((o) => {
    const mine = facts.filter((f) => f.lead.claimed_by === o.userId);
    const calls = facts.flatMap((f) => f.calls).filter((c) => same(c.by, o.displayName));
    // Someone who called has started, even when the lead still says "new".
    const best = mine.reduce((a, b) => (!a || b.rank > a.rank ? b : a), null);
    const soonest = (key, from) => Math.min(Infinity, ...mine.map((f) => Date.parse(f.lead[key])).filter((t) => t >= from));
    return {
      userId: o.userId, name: o.displayName, rank: Math.max(best ? best.rank : 0, calls.length ? 1 : 0), status: (best && best.lead.status) || "new", calls: calls.length,
      lastCall: latest(calls.map((c) => c.at)), claimed: soonest("claimed_at", 0), meeting: soonest("meeting_at", now), callback: soonest("reminder_at", 0),
    };
  });

  return {
    owners: new Map(people.map((p) => [p.userId, {
      status: p.status, calls: p.calls, lastCallAt: iso(p.lastCall), claimedAt: iso(p.claimed), meetingAt: iso(p.meeting), callbackAt: iso(p.callback),
    }])),
    leads: new Map(facts.map((f) => [f.lead.id, {
      status: f.lead.status || "new",
      lastCallAt: f.last ? iso(f.last.at) : "", lastCallBy: f.last ? f.last.by : "",
      note: f.written ? { text: f.written.text.length > MAX_NOTE ? `${f.written.text.slice(0, MAX_NOTE - 1).trimEnd()}…` : f.written.text, by: f.written.by, date: f.written.date } : null,
    }])),
    suggestion: suggest(people),
  };
}
