// Prospect leads this rep called without luck (voicemail, no answer, hung up), ready for another try, for Today.
// Read from the rep's own team notes; nothing is stored for it.
import { isTableMissing } from "../lib/annotations.js";
import { TRY_AGAIN_WITHIN_DAYS, stillOpen, tryAgainCandidates } from "../lib/callResult.js";
import { COMPANY_COLUMNS, toCompany } from "./followUpRepo.js";

const WANTED = 30;
const LOT = 120; // leads looked up at a time: five requests each
const MAX_LOTS = 4;
const PAGE = 1000;
const MAX_PAGES = 6;

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function myNotes(supabase, userId, since) {
  const rows = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await supabase.from("lead_comments").select("npi, body, created_at").eq("user_id", userId).gte("created_at", since)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) {
      if (isTableMissing(error)) return [];
      throw httpError(500, "Failed to read your call results: " + error.message);
    }
    rows.push(...(data || []));
    if ((data || []).length < PAGE) break;
  }
  return rows;
}

export async function listTryAgain(supabase, session, now = Date.now()) {
  const candidates = tryAgainCandidates(await myNotes(supabase, session.id, new Date(now - TRY_AGAIN_WITHIN_DAYS * 86_400_000).toISOString()), now);
  const items = [];
  let looked = 0;
  for (let lot = 0; lot < MAX_LOTS && items.length < WANTED && looked < candidates.length; lot++) {
    const part = candidates.slice(looked, looked + LOT);
    looked += part.length;
    const npis = part.map((c) => c.npi);
    const oldest = new Date(Math.min(...part.map((c) => c.at))).toISOString();
    const read = async (query, what) => {
      const { data, error } = await query;
      if (error && isTableMissing(error)) return [];
      if (error) throw httpError(500, `Failed to check ${what}: ${error.message}`);
      return data || [];
    };
    const [taps, comments, held, bad, records] = await Promise.all([
      read(supabase.from("call_taps").select("npi, tapped_at").in("npi", npis).gt("tapped_at", oldest).order("tapped_at", { ascending: false }), "recent calls"),
      read(supabase.from("lead_comments").select("npi, body, created_at").in("npi", npis).gt("created_at", oldest).order("created_at", { ascending: false }), "team notes"),
      // Claimed by someone, or sent to Disconnected.
      read(supabase.from("leads").select("npi").in("npi", npis).or("claimed_by.not.is.null,is_disconnected.eq.true"), "claimed leads"),
      read(supabase.from("bad_numbers").select("npi").in("npi", npis).is("cleared_at", null), "flagged numbers"),
      read(supabase.from("npi_records").select(COMPANY_COLUMNS).in("npi", npis), "the companies"),
    ]);
    const company = new Map(records.map((r) => [String(r.npi), r]));
    for (const c of stillOpen(part, { taps, comments, held, bad })) {
      const row = company.get(c.npi);
      if (!row || items.length >= WANTED) continue;
      const at = new Date(c.at).toISOString();
      items.push({ npi: c.npi, at, result: c.result, tries: c.tries, company: { ...toCompany(row), lastCall: { at, result: c.result, kind: "missed", by: session.displayName || "", mine: true } } });
    }
  }
  return { items, more: candidates.length > looked || items.length >= WANTED };
}
