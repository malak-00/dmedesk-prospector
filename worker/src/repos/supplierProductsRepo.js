// What each supplier bills Medicare for (sql/070), for the tag on a lead. Read-only and best-effort: until sql/070 has
// been run, or if the lookup fails, nobody is tagged. CMS leaves out small numbers, so a supplier without a tag may
// still sell the product, and nothing may ever say that they don't.
const CHUNK = 200;

// npi -> [{ product, payment, share, year }], the most paid first
export async function supplierProductsAmong(supabase, npis) {
  const list = [...new Set((npis || []).map(String).filter(Boolean))];
  const out = new Map();
  try {
    for (let i = 0; i < list.length; i += CHUNK) {
      const { data, error } = await supabase.from("supplier_products").select("npi, product, payment, share, data_year").in("npi", list.slice(i, i + CHUNK));
      if (error) throw new Error(error.message);
      (data || []).forEach((r) => {
        const npi = String(r.npi);
        if (!out.has(npi)) out.set(npi, []);
        out.get(npi).push({ product: r.product, payment: Number(r.payment) || 0, share: Number(r.share) || 0, year: r.data_year });
      });
    }
  } catch (err) {
    console.log("[supplierProductsRepo] Product lookup skipped: " + err.message);
  }
  out.forEach((products) => products.sort((a, b) => b.payment - a.payment || a.product.localeCompare(b.product)));
  return out;
}

// Is there anything to filter on yet? False before sql/070 and before the first load.
export async function hasSupplierProducts(supabase) {
  try {
    const { data, error } = await supabase.from("supplier_products").select("npi").limit(1);
    return !error && Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}
