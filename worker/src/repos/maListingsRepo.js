// Suppliers listed in an insurer's Medicare Advantage network (sql/066), for the label on a lead. Read-only and
// best-effort: until sql/066 has been run, or if the lookup fails, nobody is labeled. A supplier without a label
// is not known to be out of network, so nothing may ever say that.
const CHUNK = 200;

// npi -> [{ insurer, planYear, plans }], by insurer name
export async function maListingsAmong(supabase, npis) {
  const list = [...new Set((npis || []).map(String).filter(Boolean))];
  const out = new Map();
  try {
    for (let i = 0; i < list.length; i += CHUNK) {
      const { data, error } = await supabase.from("ma_network_listings").select("npi, insurer, plan_year, plans_in_state").in("npi", list.slice(i, i + CHUNK));
      if (error) throw new Error(error.message);
      (data || []).forEach((r) => {
        const npi = String(r.npi);
        if (!out.has(npi)) out.set(npi, []);
        out.get(npi).push({ insurer: r.insurer, planYear: r.plan_year, plans: r.plans_in_state });
      });
    }
  } catch (err) {
    console.log("[maListingsRepo] Medicare Advantage lookup skipped: " + err.message);
  }
  out.forEach((listings) => listings.sort((a, b) => a.insurer.localeCompare(b.insurer)));
  return out;
}

// Is there anything to filter on yet? False before sql/066 and before the first load.
export async function hasMaListings(supabase) {
  try {
    const { data, error } = await supabase.from("ma_network_listings").select("npi").limit(1);
    return !error && Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}
