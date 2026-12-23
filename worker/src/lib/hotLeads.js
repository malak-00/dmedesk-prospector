// Hot leads: the good leads of people who left (account turned off), for any rep to take over. Pure, tested without a
// database. Which leads may go is decided by leaverPlan (staleLeads.js): never a client, a meeting, a callback to come,
// anyone who said no, or a business another person also holds. Businesses are taken whole, never split.
import { leaverPlan } from "./staleLeads.js";
import { callEvents, noteKind, parseNoteLines } from "./teamActivity.js";

export const HOT_PAYMENT = 10_000; // Medicare paid them this much or more in the last year on record
export const HOT_CAP = 10; // businesses a rep may hold that they took here and have not contacted yet
export const MAX_BRANCHES = 150; // a business is moved in one request; a bigger one is left for an admin
export const HOT_SOURCE = "hot_leads"; // lead_ownership_events.source

const businessKey = (r) => r.group_id || `lead:${r.id}`;

// rows: every active claimed lead (those of people who are still here need only npi, group_id and claimed_by).
// off: ids of the turned-off accounts. Returns the businesses that may be taken: [{ ownerId, rows }].
export function openBusinesses(rows, off, taps = new Map(), nowMs = Date.now()) {
  const out = [];
  for (const ownerId of off) {
    const byBusiness = new Map();
    for (const row of leaverPlan(rows, ownerId, taps, nowMs).move) {
      const key = businessKey(row);
      if (!byBusiness.has(key)) byBusiness.set(key, { ownerId, rows: [] });
      byBusiness.get(key).rows.push(row);
    }
    for (const b of byBusiness.values()) if (b.rows.length <= MAX_BRANCHES) out.push(b);
  }
  return out;
}

// What the page shows about one business, or null when it is not hot. payments: Map npi -> dollars a year;
// products: Map npi -> [{ product, payment }]; revoked: anything with has(npi).
export function describeBusiness(business, { payments, products, revoked }) {
  const good = business.rows.filter((r) => String(r.phone || "").trim() && !revoked.has(String(r.npi)));
  const paid = (r) => payments.get(String(r.npi)) || 0;
  const hot = good.filter((r) => paid(r) >= HOT_PAYMENT || (products.get(String(r.npi)) || []).length);
  if (!hot.length) return null;
  const top = hot.slice().sort((a, b) => paid(b) - paid(a) || String(a.npi).localeCompare(String(b.npi)))[0];
  const sold = new Map();
  hot.forEach((r) => (products.get(String(r.npi)) || []).forEach((p) => sold.set(p.product, (sold.get(p.product) || 0) + p.payment)));
  return {
    npi: String(top.npi),
    name: top.company_name || "",
    city: top.city || "",
    states: [...new Set(business.rows.map((r) => r.state).filter(Boolean))].sort(),
    specialty: top.specialty || "",
    leads: business.rows.length,
    payment: Math.round(good.reduce((sum, r) => sum + paid(r), 0)),
    products: [...sold.entries()].sort((a, b) => b[1] - a[1]).map(([product]) => product),
    // Anything somebody did on it before: a call logged, or a number tapped.
    tried: business.rows.some((r) => r.tapped || callEvents(parseNoteLines(r.notes)).length > 0),
  };
}

export const byValue = (a, b) => b.payment - a.payment || b.leads - a.leads || a.name.localeCompare(b.name);

// Businesses this rep took here, still holds and has not contacted since. events: this rep's take-over events
// ({ npi, group_id, created_at }); mine: the rep's active leads; taps: Map npi -> last tap.
export function waitingBusinesses(events, mine, taps = new Map()) {
  const takenAt = new Map();
  for (const e of events || []) {
    const at = Date.parse(e.created_at) || 0;
    if (at > (takenAt.get(String(e.npi)) || 0)) takenAt.set(String(e.npi), at);
  }
  const groups = new Map();
  for (const row of mine || []) {
    const at = takenAt.get(String(row.npi));
    if (!at) continue;
    const key = businessKey(row);
    const g = groups.get(key) || { rows: [], at, contacted: false };
    g.rows.push(row);
    g.at = Math.max(g.at, at);
    // Call-log lines carry the minute only, so one written in the minute of the take-over counts.
    const worked = parseNoteLines(row.notes).some((l) => noteKind(l.text) !== "import" && Date.parse(`${l.date}T${l.time}:00Z`) >= at - 60_000);
    if (worked || Date.parse(taps.get(String(row.npi))) > at || Date.parse(row.status_updated_at) > at) g.contacted = true;
    groups.set(key, g);
  }
  return [...groups.values()].filter((g) => !g.contacted).sort((a, b) => b.at - a.at)
    .map((g) => ({ npi: String(g.rows[0].npi), name: g.rows[0].company_name || "", city: g.rows[0].city || "", state: g.rows[0].state || "", leads: g.rows.length, takenAt: new Date(g.at).toISOString() }));
}
