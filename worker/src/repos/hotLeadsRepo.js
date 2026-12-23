// Hot leads (lib/hotLeads.js): the list, and taking one business over. No table of its own: it is worked out from the
// leads of turned-off accounts, what Medicare paid them (npi_cms_enrichment) and what they bill for (sql/070).
import { fetchAllRows, ownersNow, claimedLastTaps, tapsOn, noteWrites, STALE_COLUMNS } from "./adminRepo.js";
import { supplierProductsAmong } from "./supplierProductsRepo.js";
import { HOT_CAP, HOT_SOURCE, byValue, describeBusiness, openBusinesses, waitingBusinesses } from "../lib/hotLeads.js";

const CHUNK = 300; // NPIs per lookup: the answers stay under the 1,000-row cap
const NOTE_WRITES = 20; // a Worker request may make 50 calls on the free plan

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// A failed lookup stops the page: a supplier that lost its Medicare billing must not look like a good lead.
async function rowsFor(supabase, table, columns, npis) {
  const chunks = [];
  for (let i = 0; i < npis.length; i += CHUNK) chunks.push(npis.slice(i, i + CHUNK));
  const parts = await Promise.all(chunks.map((part) => supabase.from(table).select(columns).in("npi", part)));
  const bad = parts.find((p) => p.error);
  if (bad) throw httpError(500, "Failed to load hot leads: " + bad.error.message);
  return parts.flatMap((p) => p.data || []);
}

async function signals(supabase, npis) {
  const [paid, revoked, products] = await Promise.all([
    rowsFor(supabase, "npi_cms_enrichment", "npi, medicare_payment", npis),
    rowsFor(supabase, "medicare_revocations", "npi", npis),
    supplierProductsAmong(supabase, npis),
  ]);
  return { payments: new Map(paid.map((r) => [String(r.npi), Number(r.medicare_payment) || 0])), revoked: new Set(revoked.map((r) => String(r.npi))), products };
}

async function load(supabase, session, now) {
  const { names, off } = await ownersNow(supabase);
  const gone = [...off];
  const active = (columns) => supabase.from("leads").select(columns, { count: "exact" }).not("claimed_by", "is", null).eq("is_disconnected", false);
  const [left, others, mine, events, allTaps] = await Promise.all([
    gone.length ? fetchAllRows(() => active(`${STALE_COLUMNS}, city, phone`).in("claimed_by", gone), "claimed leads", true) : [],
    // Only to see which businesses somebody else also holds.
    gone.length ? fetchAllRows(() => active("id, npi, group_id, claimed_by").not("claimed_by", "in", `(${gone.join(",")})`).not("group_id", "is", null), "claimed leads", true) : [],
    fetchAllRows(() => active("id, npi, company_name, city, state, group_id, claimed_by, status_updated_at, notes").eq("claimed_by", session.id), "your leads", true),
    fetchAllRows(() => supabase.from("lead_ownership_events").select("npi, group_id, created_at", { count: "exact" }).eq("source", HOT_SOURCE).eq("to_user_id", session.id), "your hot leads", true),
    claimedLastTaps(supabase),
  ]);
  const took = new Set(events.map((e) => String(e.npi)));
  const taps = allTaps || await tapsOn(supabase, [...left, ...mine.filter((r) => took.has(String(r.npi)))].map((r) => String(r.npi)));
  left.forEach((r) => { r.tapped = taps.has(String(r.npi)); });
  return { names, open: openBusinesses([...left, ...others], off, taps, now), waiting: waitingBusinesses(events, mine, taps) };
}

export async function getHotLeads(supabase, session, now = Date.now()) {
  const { names, open, waiting } = await load(supabase, session, now);
  const info = await signals(supabase, open.flatMap((b) => b.rows.map((r) => String(r.npi))));
  const items = open.map((b) => {
    const about = describeBusiness(b, info);
    return about && { ...about, from: names.get(b.ownerId) || "someone who left" };
  }).filter(Boolean).sort(byValue);
  return { items, waiting, cap: HOT_CAP };
}

// npi: any lead of the business. The whole business moves in one conditional update, so when two people press the
// button together one gets all of it and the other gets nothing. Status, notes, reminders and claimed_at stay.
export async function takeHotLead(supabase, session, { npi } = {}, now = Date.now()) {
  const { names, open, waiting } = await load(supabase, session, now);
  if (waiting.length >= HOT_CAP) throw httpError(409, `You have ${waiting.length} hot leads you haven't contacted yet. Call one of those first, then take another.`);
  const business = open.find((b) => b.rows.some((r) => String(r.npi) === String(npi)));
  const goneMessage = "Somebody just took this one, or it changed. Pick another.";
  if (!business) throw httpError(409, goneMessage);
  const { rows, ownerId } = business;
  if (!describeBusiness(business, await signals(supabase, rows.map((r) => String(r.npi))))) throw httpError(409, goneMessage);

  const ids = rows.map((r) => r.id);
  const moved = await supabase.from("leads").update({ claimed_by: session.id }).in("id", ids).eq("claimed_by", ownerId).eq("is_disconnected", false).select("id");
  if (moved.error) throw httpError(500, "Couldn't take this lead: " + moved.error.message);
  const got = new Set((moved.data || []).map((r) => r.id));
  if (!got.size) throw httpError(409, goneMessage);

  const from = names.get(ownerId) || "someone who left";
  const me = session.displayName || session.username || "A rep";
  const mine = rows.filter((r) => got.has(r.id));
  const log = await supabase.from("lead_ownership_events").insert(mine.map((row) => ({
    lead_id: row.id, npi: row.npi, group_id: row.group_id || null, event_type: "reassigned", from_user_id: ownerId, to_user_id: session.id,
    approved_by: session.id, reason: `Taken from Hot leads: ${from} left the team`, source: HOT_SOURCE, metadata: { company_name: row.company_name },
  })));
  if (log.error) {
    // No change of owner without its record: put the business back.
    const undo = await supabase.from("leads").update({ claimed_by: ownerId }).in("id", [...got]).eq("claimed_by", session.id);
    if (undo.error) console.log("[hotLeadsRepo] could not put a business back: " + undo.error.message);
    throw httpError(500, "Couldn't take this lead: " + log.error.message);
  }
  // "Reassigned by" is how the call log marks a change of owner, so it never counts as a call.
  const line = `${new Date(now).toISOString().slice(0, 16).replace("T", " ")} — ${me}: Reassigned by ${me} from ${from}, who left the team (Hot leads).`;
  const writes = noteWrites(supabase, mine, () => line, {}, (q) => q.eq("claimed_by", session.id)).slice(0, NOTE_WRITES);
  for (const write of writes) {
    const res = await write.run();
    if (res.error) console.log("[hotLeadsRepo] note not written: " + res.error.message);
  }
  const top = mine.find((r) => String(r.npi) === String(npi)) || mine[0];
  return { name: top.company_name || "", leads: mine.length, from };
}
