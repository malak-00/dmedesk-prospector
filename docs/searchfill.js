/* Keeps a Prospect search going until it has the number of leads asked for. One request reads a fixed
   amount of the registry; when most of that was already shown to the rep or is claimed, it comes back
   with few leads, or none, while more are waiting further on. So the next request carries on from where
   the last one stopped, until there are enough leads, the list really ends, or it has tried long enough.
   No page access here, so it is tested on its own (worker/test/searchfill.test.js). */
(function (root) {
  "use strict";

  const MAX_STEPS = 6;        // requests for one search, the first included
  const MAX_MS = 60000;       // no new request is started after this long
  const DEFAULT_LIMIT = 20;   // what the server uses when no limit is sent

  const npisOf = (companies) => companies.flatMap((c) => [c.npi, ...(c.locations || []).map((l) => l.npi)]).filter(Boolean).map(String);

  // ask(params) -> one answer of GET search/companies. `first` is the first request's params; `seen` the
  // NPIs it already leaves out. Returns one answer holding every lead found, plus `stopped`: the error that
  // ended it early, if any. Leads found before that are kept: the server has noted them as shown to the rep.
  async function collect({ ask, first, seen = [], onProgress = () => {}, now = Date.now }) {
    const limit = Number(first.limit) || DEFAULT_LIMIT;
    const started = now();
    const total = await ask(first);
    let stopped = null;
    const wantsMore = () => total.companies.length < limit && !total.exhaustedRegistry &&
      !(total.searchErrors || []).length && Object.keys(total.variantSkips || {}).length > 0;

    for (let step = 1; step < MAX_STEPS && wantsMore() && now() - started < MAX_MS; step++) {
      onProgress(total.companies.length, limit);
      const { rescan, variantSkips, excludeNpis, ...filters } = first;
      const leaveOut = [...seen, ...npisOf(total.companies)];
      let next;
      try {
        next = await ask({
          ...filters,
          limit: String(limit - total.companies.length),
          variantSkips: JSON.stringify(total.variantSkips),
          ...(leaveOut.length ? { excludeNpis: leaveOut.join(",") } : {}),
        });
      } catch (err) {
        stopped = err;
        break;
      }
      total.companies = total.companies.concat(next.companies);
      total.excludedAsClaimed = (total.excludedAsClaimed || 0) + (next.excludedAsClaimed || 0);
      total.excludedAsRevoked = (total.excludedAsRevoked || 0) + (next.excludedAsRevoked || 0);
      total.excludedAsSaidNo = (total.excludedAsSaidNo || 0) + (next.excludedAsSaidNo || 0);
      total.rejectedVariants = (total.rejectedVariants || []).concat(next.rejectedVariants || []);
      if (next.held) total.held = (total.held || []).concat(next.held);
      total.variantSkips = next.variantSkips || total.variantSkips;
      total.exhaustedRegistry = next.exhaustedRegistry;
      total.searchErrors = next.searchErrors || [];
    }
    total.count = total.companies.length;
    return { ...total, stopped };
  }

  const api = { collect, npisOf, MAX_STEPS, MAX_MS };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.dmeSearchFill = api;
})(typeof window !== "undefined" ? window : globalThis);
