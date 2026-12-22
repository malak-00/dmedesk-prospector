// Read-only answers about a search before it is run: how many leads it holds
// and how many are left for this rep, what to loosen when it holds none, what
// the one-click quick picks would find, and where the unclaimed leads are.
// All of it comes from sql/021's functions over DME Desk's own provider table,
// so it only works when searches read from that table (NPI_SOURCE=dmedesk).
import { baseLocationCriteria, quickPickDefinitions, relaxedVariants, toFilterPayload } from "../lib/searchFilters.js";
import { hasMaListings } from "../repos/maListingsRepo.js";
import { hasSupplierProducts } from "../repos/supplierProductsRepo.js";
import * as searchProgressRepo from "../repos/searchProgressRepo.js";
import * as taxonomiesRepo from "../repos/taxonomiesRepo.js";
import * as ProviderSource from "./providerSource.js";

const COUNT_CAP = 5000; // matches sql/021
const MAX_RELAXATIONS_TRIED = 8;
const SUGGESTIONS_SHOWN = 3;
const TERRITORY_STATES_SHOWN = 30;

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function isMissingFunction(error) {
  return Boolean(error) && (error.code === "PGRST202" || error.code === "42883" || /Could not find the function/i.test(error.message || ""));
}

// Postgres cancels a statement that outruns the API's limit (code 57014).
export function isTimeout(error) {
  return Boolean(error) && (error.code === "57014" || /statement timeout/i.test(error.message || ""));
}

function timeoutError() {
  return Object.assign(httpError(503, "Counting this search took too long. Narrow it down or try again in a moment."), { timedOut: true });
}

async function callRpc(supabase, name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    if (isMissingFunction(error)) throw httpError(503, "Search insights aren't installed yet. Run sql/021_search_insights.sql.");
    if (isTimeout(error)) throw timeoutError();
    throw httpError(502, `${name} failed: ${error.message}`);
  }
  return data;
}

// Small per-isolate cache for answers that are the same for everyone and cost
// a full scan (the territory grid). A new deploy or a cold isolate just
// recomputes it.
const cache = new Map();
async function cached(key, ttlMs, load) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

export async function getCapabilities(config, supabase) {
  const source = ProviderSource.resolveSource(config);
  if (source !== ProviderSource.DME_DESK) {
    return { source, advanced: false, reason: "Searches are reading from the mirror. Set NPI_SOURCE=dmedesk to turn on lead counts, quality filters and sorting." };
  }
  return cached("capabilities", 60_000, async () => {
    const { data, error } = await supabase.rpc("search_features");
    if (error) {
      return {
        source,
        advanced: false,
        reason: isMissingFunction(error) ? "Run sql/021_search_insights.sql to turn on lead counts, quality filters and sorting." : "Search insights are unavailable right now.",
      };
    }
    // sql/052: the team filters exist when the filter builder knows the new keys.
    // sql/065 the same way: noMedicareBilling adds its own clause to the text.
    let teamFilters = false;
    let noMedicareBilling = false;
    let medicareAdvantage = false;
    let products = false;
    try {
      const probe = await supabase.rpc("provider_filter_sql", { p_criteria: { newSupplier: true, noMedicareBilling: true, medicareAdvantage: true, products: ["cgm"] } });
      const text = probe.error ? "" : String(probe.data || "");
      teamFilters = /enumeration_date/.test(text);
      noMedicareBilling = /total_claims, 0\) = 0/.test(text);
      // sql/066: offered once the filter exists and an insurer has been loaded.
      medicareAdvantage = /ma_network_listings/.test(text) && await hasMaListings(supabase);
      products = /supplier_products/.test(text) && await hasSupplierProducts(supabase); // sql/070, the same way
    } catch { /* not installed */ }
    return { source, advanced: true, version: (data && data.version) || 1, teamFilters, noMedicareBilling, medicareAdvantage, products };
  });
}

const count = (value) => Number(value) || 0;

function shapeInsights(raw) {
  const cap = count(raw && raw.cap) || COUNT_CAP;
  const matched = count(raw && raw.matched);
  const unclaimed = count(raw && raw.unclaimed);
  const left = count(raw && raw.left);
  // All three figures come from one scan that stops at the cap, so once the
  // matches hit it the other two are "at least" figures too, not exact ones.
  const atCap = matched >= cap;
  return { matched, unclaimed, left, cap, capped: { matched: atCap, unclaimed: atCap || unclaimed >= cap, left: atCap || left >= cap } };
}

const INSIGHTS_CACHE_MS = 30_000;
const INSIGHTS_CACHE_MAX = 200;
const QUICK_PICKS_CACHE_MS = 60_000;

export async function getInsights(supabase, userId, criteria) {
  // Memory of what this rep has already been shown for exactly these filters.
  const progress = userId ? await searchProgressRepo.getProgress(supabase, userId, criteria) : null;
  const seen = (progress && progress.seenNpis) || [];

  // The same question asked again within a moment (toggling a filter off and
  // on, two tabs) gets the same answer without another round of counting.
  const cacheKey = `${userId}|${seen.length}|${JSON.stringify(toFilterPayload(criteria, { collapsed: true }))}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < INSIGHTS_CACHE_MS) return hit.value;
  const value = await computeInsights(supabase, criteria, seen, userId);
  if (cache.size >= INSIGHTS_CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(cacheKey, { at: Date.now(), value });
  return value;
}

// "Left for you" leaves out every lead this rep has been shown by any search
// (sql/059), not just this bookmark's list. Without sql/059 it counts as before.
async function countInsights(supabase, criteria, seen, userId) {
  const p_criteria = toFilterPayload(criteria, { collapsed: true });
  if (userId) {
    const { data, error } = await supabase.rpc("search_insights_for_user", { p_criteria, p_user: userId, p_seen: seen });
    if (!error) return shapeInsights(data);
    if (!isMissingFunction(error)) {
      if (isTimeout(error)) throw timeoutError();
      throw httpError(502, `search_insights_for_user failed: ${error.message}`);
    }
  }
  return shapeInsights(await callRpc(supabase, "search_insights", { p_criteria, p_seen: seen }));
}

// How many leads the chosen states and specialties hold, claimed or not, before any other filter: a ceiling for the real
// count, read straight from the small table of totals (sql/025), which takes about a third of a second. Taking off the
// claimed ones (search_territory) can take 8 seconds, too slow for this. null when there is nothing to read it from.
const ROUGH_TTL_MS = 5 * 60_000;
const ROUGH_ROWS = 1000;
export async function getRoughCount(supabase, criteria) {
  const { states = [], taxonomyCodes = [] } = toFilterPayload(criteria, { collapsed: true });
  if (!taxonomyCodes.length) return { total: null };
  const rows = await cached(`rough|${[...taxonomyCodes].sort().join()}`, ROUGH_TTL_MS, async () => {
    const { data, error } = await supabase.from("territory_totals").select("state, taxonomy_code, total").in("taxonomy_code", taxonomyCodes).limit(ROUGH_ROWS);
    return error ? [] : data || [];
  });
  // A specialty that hasn't been totalled yet, or a cut-off list, would make the ceiling too low.
  if (rows.length >= ROUGH_ROWS || !taxonomyCodes.every((code) => rows.some((r) => r.taxonomy_code === code))) return { total: null };
  const wanted = new Set(states.map((s) => String(s).toUpperCase()));
  return { total: rows.filter((r) => !wanted.size || wanted.has(r.state)).reduce((n, r) => n + count(r.total), 0) };
}

// Several states in one count share one database time limit, and the first read of a big state can use most of it. So
// each state is counted on its own, two at a time, and the answers are added up. It stops once the total reaches the
// cap. If some states can't be counted in time, the total is "at least" what the others hold, which beats no answer.
const COUNT_TOGETHER = 2;
const COUNT_PARTS = 12; // more states than this are counted a few at a time: a Worker call may only make 50 requests
const COUNT_BUDGET_MS = 10_000; // a count that is still short by then says "at least"
export async function countByState(supabase, criteria, seen, userId, { now = Date.now } = {}) {
  const states = [...new Set((criteria.states || []).map((s) => String(s || "").trim().toUpperCase()).filter(Boolean))];
  const lookup = criteria.npi || criteria.lookupPhone || criteria.lookupText; // finds one business in any state
  // One that runs out of time is asked once more by the page, unless the filters have changed by then.
  if (states.length < 2 || lookup) return countInsights(supabase, criteria, seen, userId);
  const sum = { matched: 0, unclaimed: 0, left: 0, cap: COUNT_CAP };
  const started = now();
  const size = Math.ceil(states.length / COUNT_PARTS);
  const queue = [];
  for (let i = 0; i < states.length; i += size) queue.push({ states: states.slice(i, i + size), tries: 0 });
  let missed = 0;
  let counted = 0;
  while (queue.length && sum.matched < sum.cap) {
    if (now() - started > COUNT_BUDGET_MS) { missed += queue.reduce((n, part) => n + part.states.length, 0); break; }
    const batch = queue.splice(0, COUNT_TOGETHER);
    const results = await Promise.allSettled(batch.map((part) => countInsights(supabase, { ...criteria, state: undefined, states: part.states }, seen, userId)));
    results.forEach((r, i) => {
      if (r.status === "fulfilled") {
        counted += batch[i].states.length;
        for (const k of ["matched", "unclaimed", "left"]) sum[k] += r.value[k];
        sum.cap = r.value.cap;
        return;
      }
      if (!r.reason.timedOut) throw r.reason;
      // Usually quick the second time, once its rows have been read.
      if (batch[i].tries) missed += batch[i].states.length;
      else queue.push({ states: batch[i].states, tries: 1 });
    });
  }
  if (missed && !sum.matched) throw timeoutError(); // "none" would be a guess
  const over = sum.matched >= sum.cap || missed > 0;
  return { matched: Math.min(sum.matched, sum.cap), unclaimed: Math.min(sum.unclaimed, sum.cap), left: Math.min(sum.left, sum.cap), cap: sum.cap, capped: { matched: over, unclaimed: over, left: over }, ...(missed ? { missedStates: missed, countedStates: counted } : {}) };
}

async function computeInsights(supabase, criteria, seen, userId) {
  const base = await countByState(supabase, criteria, seen, userId);

  // Nothing here (or nothing left for you): work out what would help.
  let suggestions = [];
  if (!base.missedStates && (base.matched === 0 || base.left === 0)) {
    // One at a time, stopping once enough have something to offer: counting is
    // the expensive part, and eight at once is what pushes them past the
    // database's time limit.
    const found = [];
    for (const variant of relaxedVariants(criteria).slice(0, MAX_RELAXATIONS_TRIED)) {
      if (found.length >= SUGGESTIONS_SHOWN) break;
      try {
        const raw = await countInsights(supabase, variant.criteria, seen, userId);
        if (raw.left > 0) found.push({ key: variant.key, label: variant.label, matched: raw.matched, unclaimed: raw.unclaimed, left: raw.left, capped: raw.capped.left });
      } catch (err) {
        // A suggestion that fails to count is simply not offered. After a timeout the rest are
        // skipped too: a busy database should get less to do, not more.
        if (err.timedOut) break;
      }
    }
    suggestions = found.sort((a, b) => b.left - a.left);
  }

  return { ...base, seenCount: seen.length, suggestions };
}

export async function getQuickPicks(supabase, criteria) {
  const base = baseLocationCriteria(criteria);
  const definitions = quickPickDefinitions();

  // With no state or specialty chosen yet, every pick would be counted across
  // the whole table, the slowest count there is. Show the picks, uncounted.
  const hasLocation = Boolean(
    (base.states && base.states.length) || base.state ||
    (base.taxonomyCodes && base.taxonomyCodes.length) || base.taxonomyCode ||
    (base.taxonomyDescriptions && base.taxonomyDescriptions.length) || base.taxonomyDescription ||
    base.city
  );
  if (!hasLocation) {
    return definitions.map((pick) => ({ id: pick.id, label: pick.label, patch: pick.patch, unclaimed: null, capped: false }));
  }

  // The same answer for every rep looking at the same location, so a rep
  // changing a filter back and forth (or a second rep) doesn't count it again.
  const cacheKey = "picks|" + JSON.stringify(definitions.map((pick) => toFilterPayload({ ...base, ...pick.criteria }, { collapsed: true })));
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < QUICK_PICKS_CACHE_MS) return hit.value;

  // sql/022's search_quick_counts takes a list of picks, but all of them in one
  // call share one 8-second database limit, and one slow count failed the lot
  // (about 1 call in 5). One pick per call: each gets its own limit and a
  // failed one is just left uncounted. They run one after another, and after a
  // timeout the rest are skipped, since a busy database should get less to do,
  // not more. Before sql/022 is installed, search_insights counts them instead.
  const picks = [];
  let missing = false;
  let timedOut = false;
  for (const pick of definitions) {
    const uncounted = { id: pick.id, label: pick.label, patch: pick.patch, unclaimed: null, capped: false };
    if (timedOut) { picks.push(uncounted); continue; }
    const { data, error } = await supabase.rpc("search_quick_counts", {
      p_picks: [{ id: pick.id, criteria: toFilterPayload({ ...base, ...pick.criteria }, { collapsed: true }) }],
    });
    if (error && isMissingFunction(error)) { missing = true; break; }
    if (error) {
      if (isTimeout(error)) timedOut = true;
      picks.push(uncounted);
      continue;
    }
    const row = Array.isArray(data) ? data.find((r) => r.id === pick.id) : null;
    picks.push(row ? { ...uncounted, unclaimed: count(row.unclaimed), capped: Boolean(row.capped) } : uncounted);
  }
  if (!missing) {
    // Only a full set of answers is kept; a partial one is retried on the next ask.
    if (picks.every((pick) => pick.unclaimed !== null)) {
      if (cache.size >= INSIGHTS_CACHE_MAX) cache.delete(cache.keys().next().value);
      cache.set(cacheKey, { at: Date.now(), value: picks });
    }
    return picks;
  }

  return Promise.all(definitions.map(async (pick) => {
    try {
      const raw = shapeInsights(await callRpc(supabase, "search_insights", {
        p_criteria: toFilterPayload({ ...base, ...pick.criteria }, { collapsed: true }),
        p_seen: [],
      }));
      return { id: pick.id, label: pick.label, patch: pick.patch, unclaimed: raw.unclaimed, capped: raw.capped.unclaimed };
    } catch {
      return { id: pick.id, label: pick.label, patch: pick.patch, unclaimed: null, capped: false };
    }
  }));
}

// The grid is read from a small table of per-specialty totals (sql/025) that is
// recounted one specialty at a time, so no single statement runs long. Missing or
// week-old specialties are recounted here, a couple at a time, for a bounded time;
// whatever is still waiting is reported as `pending` and picked up on the next
// open. Before sql/025 is installed the old one-statement count is used instead.
const TERRITORY_REFRESH_BUDGET_MS = 20_000;
const TERRITORY_REFRESH_CONCURRENCY = 2;
const TERRITORY_MAX_AGE_HOURS = 168;
const TERRITORY_TTL_MS = 10 * 60_000;
const TERRITORY_PARTIAL_TTL_MS = 15_000;

let territoryCache = null;

async function refreshStaleTerritory(supabase, codes, now = Date.now) {
  const { data, error } = await supabase.rpc("territory_stale_codes", { p_codes: codes, p_max_age_hours: TERRITORY_MAX_AGE_HOURS });
  if (error) {
    if (isMissingFunction(error)) return null; // sql/025 not installed
    throw httpError(502, `territory_stale_codes failed: ${error.message}`);
  }
  const queue = [...(data || [])];
  const deadline = now() + TERRITORY_REFRESH_BUDGET_MS;
  const failed = [];
  const worker = async () => {
    while (queue.length && now() < deadline) {
      const code = queue.shift();
      const { error: refreshError } = await supabase.rpc("refresh_territory_code", { p_code: code });
      if (refreshError) failed.push(code);
    }
  };
  await Promise.all(Array.from({ length: TERRITORY_REFRESH_CONCURRENCY }, worker));
  return queue.length + failed.length; // how many are still waiting
}

export async function getTerritory(supabase, { now = Date.now } = {}) {
  if (territoryCache && now() - territoryCache.at < territoryCache.ttl) return territoryCache.value;

  const specialties = (await taxonomiesRepo.listEnabled(supabase)).filter((t) => t.code);
  const codes = [...new Set(specialties.map((t) => String(t.code).trim()).filter(Boolean))];
  if (codes.length === 0) return { specialties: [], states: [], pending: 0, generatedAt: new Date().toISOString() };

  const waiting = await refreshStaleTerritory(supabase, codes, now);
  const rows = await callRpc(supabase, "search_territory", { p_codes: codes });
  const pending = waiting || 0;

  const byState = new Map();
  for (const row of rows || []) {
    const entry = byState.get(row.state) || { state: row.state, total: 0, unclaimed: 0, cells: {} };
    entry.total += count(row.total);
    entry.unclaimed += count(row.unclaimed);
    entry.cells[row.taxonomy_code] = { total: count(row.total), unclaimed: count(row.unclaimed) };
    byState.set(row.state, entry);
  }
  const states = [...byState.values()].sort((a, b) => b.unclaimed - a.unclaimed).slice(0, TERRITORY_STATES_SHOWN);

  // Only specialties that exist somewhere in the grid, richest first.
  const totalByCode = new Map();
  states.forEach((s) => Object.entries(s.cells).forEach(([code, cell]) => totalByCode.set(code, (totalByCode.get(code) || 0) + cell.unclaimed)));
  const seenCodes = new Set();
  const columns = specialties
    .filter((t) => totalByCode.has(String(t.code).trim()) && !seenCodes.has(String(t.code).trim()) && seenCodes.add(String(t.code).trim()))
    .map((t) => ({ code: String(t.code).trim(), label: t.facilityType || t.description, description: t.description, unclaimed: totalByCode.get(String(t.code).trim()) }))
    .sort((a, b) => b.unclaimed - a.unclaimed);

  const value = { specialties: columns, states, pending, generatedAt: new Date().toISOString() };
  // A grid that is still missing specialties is only kept briefly, so the next
  // open carries on counting instead of showing the partial picture for ten minutes.
  territoryCache = { at: now(), ttl: pending > 0 ? TERRITORY_PARTIAL_TTL_MS : TERRITORY_TTL_MS, value };
  return value;
}

export function resetTerritoryCacheForTests() {
  territoryCache = null;
}
