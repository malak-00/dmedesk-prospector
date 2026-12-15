// Suppliers on CMS's "Revoked Medicare Providers and Suppliers" list (sql/063), for the red flag on a lead and
// for leaving them out of Prospect searches. Read-only and best-effort: until sql/063 has been run, or if the
// lookup fails, nobody is flagged and nothing is hidden.
const CHUNK = 200;
const COLUMNS = "npi, revoked_on, bar_expires_on, reason, provider_type, state";

// npi -> { revokedOn, barExpiresOn, reason, providerType, state }
export async function revocationsAmong(supabase, npis) {
  const list = [...new Set((npis || []).map(String).filter(Boolean))];
  const out = new Map();
  try {
    for (let i = 0; i < list.length; i += CHUNK) {
      const { data, error } = await supabase.from("medicare_revocations").select(COLUMNS).in("npi", list.slice(i, i + CHUNK));
      if (error) throw new Error(error.message);
      (data || []).forEach((r) => out.set(String(r.npi), {
        revokedOn: r.revoked_on || null,
        barExpiresOn: r.bar_expires_on || null,
        reason: r.reason || "",
        providerType: r.provider_type || "",
        state: r.state || "",
      }));
    }
  } catch (err) {
    console.log("[revocationsRepo] Medicare revocation lookup skipped: " + err.message);
  }
  return out;
}
