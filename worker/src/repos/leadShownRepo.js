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

// The NPIs among `npis` this rep has been shown. null when sql/059 isn't
// installed or the lookup fails, so the caller can fall back.
export async function shownAmong(supabase, userId, npis) {
  if (!userId) return null;
  const list = [...new Set((npis || []).map(String))];
  if (list.length === 0) return new Set();
  try {
    const { data, error } = await supabase.rpc("lead_shown_among", { p_user: userId, p_npis: list });
    if (error) {
      if (!isMissing(error)) console.log("[leadShownRepo] lookup failed: " + error.message);
      return null;
    }
    return new Set((data || []).map((row) => String(typeof row === "object" && row !== null ? row.lead_shown_among ?? row.npi : row)));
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
