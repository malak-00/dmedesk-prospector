// One "already shown in Prospect" list per rep, whatever the filters (sql/059).
// Each search_progress bookmark still keeps its own position; this list is what
// stops a lead coming back when a rep changes the year, keywords, states, etc.
//
// Both calls are one round trip (the NPIs travel in the POST body), so a
// search round costs one extra subrequest at most.

function isMissing(error) {
  const message = (error && error.message) || "";
  return Boolean(error) && (
    error.code === "PGRST202" || error.code === "42883" || error.code === "42P01" || error.code === "PGRST205" ||
    /Could not find the function|does not exist/i.test(message)
  );
}

// The API returns at most this many rows of a set, so a longer list is asked about in parts.
const MAX_ROWS = 1000;

// The NPIs among `npis` to skip for this rep: shown already, or another location
// of a business that was (sql/064, one array, so no row limit). Without sql/064,
// only the exact NPIs (sql/059). null when neither is installed or the lookup
// fails, so the caller can fall back.
export async function shownAmong(supabase, userId, npis) {
  if (!userId) return null;
  const list = [...new Set((npis || []).map(String))];
  if (list.length === 0) return new Set();
  try {
    const related = await supabase.rpc("lead_shown_or_related", { p_user: userId, p_npis: list });
    if (!related.error) return new Set((related.data || []).map(String));
    if (!isMissing(related.error)) console.log("[leadShownRepo] business lookup failed: " + related.error.message);

    const shown = new Set();
    for (let i = 0; i < list.length; i += MAX_ROWS) {
      const { data, error } = await supabase.rpc("lead_shown_among", { p_user: userId, p_npis: list.slice(i, i + MAX_ROWS) });
      if (error) {
        if (!isMissing(error)) console.log("[leadShownRepo] lookup failed: " + error.message);
        return null;
      }
      (data || []).forEach((row) => shown.add(String(typeof row === "object" && row !== null ? row.lead_shown_among ?? row.npi : row)));
    }
    return shown;
  } catch (err) {
    console.log("[leadShownRepo] lookup failed: " + err.message);
    return null;
  }
}

// Never throws: failing to remember is not worth failing the search over.
export async function recordShown(supabase, userId, npis) {
  if (!userId) return;
  const list = [...new Set((npis || []).map(String).filter((npi) => /^\d{10}$/.test(npi)))];
  if (list.length === 0) return;
  try {
    const { error } = await supabase.rpc("record_leads_shown", { p_user: userId, p_npis: list });
    if (error && !isMissing(error)) console.log("[leadShownRepo] record failed: " + error.message);
  } catch (err) {
    console.log("[leadShownRepo] record failed: " + err.message);
  }
}
