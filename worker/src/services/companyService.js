// Port of appscript/services/CompanyService.js -- orchestrates
// NPPES -> dedup -> optionally scrape. Logic is
// unchanged from the Apps Script version; only the I/O calls (Sheets ->
// Supabase, UrlFetchApp -> fetch) and the warn-once-per-execution comments
// (meaningless on a stateless Worker request) were dropped.
//
// Foursquare (places) and OSM (website-fallback) enrichment were both
// removed from this pipeline -- FOURSQUARE_SERVICE_API_KEY is over its
// rate limit and no longer usable, and OSM's 1 req/sec throttle made
// every website-less company (all of them, without Foursquare) add ~1s
// to the request while also eating into Cloudflare's per-invocation
// subrequest budget. foursquare.js/osm.js themselves are untouched
// (foursquare.js still backs /debug/foursquare) in case either is
// revived later.
//
// CMS enrichment is no longer a separate live lookup either -- fakeNPI's
// Edge Function now joins npi_cms_enrichment into every NPPES result
// directly (see nppes.js's normalizeMedicare), so `provider.medicare` is
// already populated by the time fromNppesProvider runs below. cms.js
// itself is untouched/unused, same as foursquare.js/osm.js, in case the
// live CMS lookup is ever needed again (e.g. for NPIs fakeNPI doesn't
// have enrichment for yet).
import * as Nppes from "./nppes.js";
import * as Scraper from "./scraper.js";
import { classifyRole } from "../lib/roleClassifier.js";
import { createCompany } from "../lib/companyModel.js";
import * as annotationsRepo from "../repos/annotationsRepo.js";
import { enumerationDatesFor } from "../repos/enumerationRepo.js";
import { attachCallRecords } from "../repos/callLogRepo.js";
import * as leadsRepo from "../repos/leadsRepo.js";
import * as searchProgressRepo from "../repos/searchProgressRepo.js";
import * as leadShownRepo from "../repos/leadShownRepo.js";
import { revocationsAmong } from "../repos/revocationsRepo.js";
import { maListingsAmong } from "../repos/maListingsRepo.js";
import { supplierProductsAmong } from "../repos/supplierProductsRepo.js";
import * as ProviderSource from "./providerSource.js";
import * as taxonomiesRepo from "../repos/taxonomiesRepo.js";
import { isLookup, usesAdvancedSearch } from "../lib/searchFilters.js";

const NPPES_PAGE_SIZE = 200;
const FIRST_PAGE_MIN = 60;    // rows read the first time a variant is looked at, at least
const FIRST_PAGE_FACTOR = 4;  // ...or this many times what the variant has to show
// A variant is exhausted once its page comes back short of
// NPPES_PAGE_SIZE (or empty) -- there's no separate skip ceiling
// (unlike the real NPPES API, which caps skip at ~1000; fakeNPI
// explicitly has none). Exhausted variants store this sentinel as
// their skip so resuming (whether from search_progress or the
// frontend echoing back the variantSkips this response returned)
// reads back as "done" instead of querying past the variant's real
// total, which fakeNPI 500s on rather than returning an empty page.
const EXHAUSTED_SKIP = -1;
// 24, because the checks around them can take about 25 more and a request may make 50 in all. Past that the last steps
// fail without a word, and one of them is remembering which leads the rep was shown.
const MAX_NPPES_FETCHES_PER_REQUEST = 24;
const MAX_HELD_SHOWN = 10;       // claimed businesses named in the answer to a lookup
const BROAD_SEARCH = 20;         // more pairs than this and each has only a lead or two to show...
const BROAD_FIRST_PAGE_MIN = 30; // ...so fewer rows are read, which also keeps the checks on them few
// fakeNPI runs on a Nano-tier Supabase project -- firing every variant's
// fetch at once (unbounded Promise.all) reliably 500s several of them at
// a time under that little compute. Capping how many are in flight
// together keeps searches working at the cost of a bit of round latency.
const NPPES_FETCH_CONCURRENCY = 2;

// Like Promise.all(items.map(fn)), but never runs more than `limit` calls
// to `fn` at once. Order of `results` matches `items`, same as Promise.all.
async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function buildNppesDecisionMaker(provider) {
  const off = provider.authorizedOfficial;
  if (!off || !off.lastName) return null;
  const name = [off.firstName, off.lastName].filter(Boolean).join(" ");
  return {
    name,
    title: off.title || null,
    roleCategory: classifyRole(off.title || "authorized official"),
    phone: off.phone || null,
    source: "nppes",
    sourceUrl: null,
  };
}

function fromNppesProvider(provider) {
  const nppesDM = buildNppesDecisionMaker(provider);
  return createCompany({
    npi: provider.npi,
    name: provider.name,
    address: provider.address,
    phone: provider.phone,
    fax: provider.fax,
    taxonomy: provider.taxonomy,
    decisionMakers: nppesDM ? [nppesDM] : [],
    lastUpdated: provider.lastUpdated,
    isOrganization: provider.isOrganization,
    medicare: provider.medicare,
    sources: { nppes: true, cms: Boolean(provider.medicare) },
  });
}

function branchDedupKeys(company) {
  const official = company.decisionMakers && company.decisionMakers[0];
  if (!official || !official.name) return { namePhone: null, companyName: null };
  const namePart = String(company.name || "").trim().toLowerCase();
  const officialPart = official.name.trim().toLowerCase();
  const phonePart = official.phone ? String(official.phone).trim() : "";

  return {
    namePhone: officialPart && phonePart ? officialPart + "|" + phonePart : null,
    companyName: namePart && officialPart ? namePart + "|" + officialPart : null,
  };
}

function createBranchMerger() {
  const keyToIndex = {};
  const merged = [];

  function add(company) {
    const keys = branchDedupKeys(company);
    const branch = { npi: company.npi, address: company.address, phone: company.phone, fax: company.fax };

    const namePhoneKey = keys.namePhone ? "np:" + keys.namePhone : null;
    const companyNameKey = keys.companyName ? "cn:" + keys.companyName : null;

    let matchIndex = null;
    if (namePhoneKey && Object.prototype.hasOwnProperty.call(keyToIndex, namePhoneKey)) {
      matchIndex = keyToIndex[namePhoneKey];
    } else if (companyNameKey && Object.prototype.hasOwnProperty.call(keyToIndex, companyNameKey)) {
      matchIndex = keyToIndex[companyNameKey];
    }

    if (matchIndex != null) {
      merged[matchIndex].locations.push(branch);
    } else {
      matchIndex = merged.length;
      merged.push(Object.assign({}, company, { locations: [branch] }));
    }

    if (namePhoneKey) keyToIndex[namePhoneKey] = matchIndex;
    if (companyNameKey) keyToIndex[companyNameKey] = matchIndex;
  }

  return { add, list: () => merged, get length() { return merged.length; } };
}

async function tryEnrichWithScrape(company) {
  if (!company.website) return company;

  try {
    const result = await Scraper.scrapeCompanyWebsite(company.website);
    if (!result.scraped) return company;

    const existingNames = new Set(company.decisionMakers.map((d) => d.name.toLowerCase()));
    const scrapedDMs = result.decisionMakers
      .filter((d) => !existingNames.has(d.name.toLowerCase()))
      .map((d) => ({ name: d.name, title: d.title, roleCategory: d.roleCategory, phone: null, source: "website", sourceUrl: d.sourceUrl }));

    return Object.assign({}, company, {
      email: company.email || result.emails[0] || null,
      decisionMakers: company.decisionMakers.concat(scrapedDMs),
      sources: Object.assign({}, company.sources, { website: true }),
    });
  } catch (err) {
    console.log(`[companyService] Scrape failed for "${company.name}": ${err.message}`);
    return company;
  }
}

// Batched per NPPES page (<=200 NPIs) instead of the old whole-table
// preload -- falls back to "assume none claimed" on failure, same as the
// preload version did.
async function getClaimedNpisAmongSafe(supabase, npis) {
  try {
    return await leadsRepo.getClaimedNpisAmong(supabase, npis);
  } catch (err) {
    console.log("[companyService] Dedup check failed: " + err.message);
    return new Set();
  }
}

// NPIs whose identity group a teammate already owns -- hidden like claimed
// NPIs, since claim_leads() would refuse them anyway. Same "assume none" on
// failure (including sql/010 not installed yet) as the claimed-NPI check.
async function getOwnedGroupNpisAmongSafe(supabase, userId, providers) {
  if (!userId || providers.length === 0) return new Set();
  const candidates = providers.map((p) => ({
    npi: String(p.npi),
    name: p.name || null,
    state: (p.address && p.address.state) || null,
    phone: p.phone || null,
    officialFirstName: (p.authorizedOfficial && p.authorizedOfficial.firstName) || null,
    officialLastName: (p.authorizedOfficial && p.authorizedOfficial.lastName) || null,
    officialPhone: (p.authorizedOfficial && p.authorizedOfficial.phone) || null,
  }));
  try {
    return await leadsRepo.getOwnedGroupNpisAmong(supabase, userId, candidates);
  } catch (err) {
    console.log("[companyService] Group ownership check failed: " + err.message);
    return new Set();
  }
}

// Marks results that were claimed and worked before and then returned to
// Prospect, so a rep sees "voicemail on Oct 2 by Ana" before claiming them
// again. Best-effort: a lookup failure leaves the results unmarked.
async function attachPriorContactSafe(loading, companies) {
  try {
    const prior = await loading;
    if (prior.size === 0) return companies;
    return companies.map((company) => {
      const matches = [company.npi, ...((company.locations || []).map((l) => l.npi))]
        .map((npi) => prior.get(String(npi))).filter(Boolean)
        .sort((a, b) => String(b.at).localeCompare(String(a.at)));
      if (!matches.length) return company;
      const calls = matches.reduce((sum, m) => ({ answered: sum.answered + ((m.calls && m.calls.answered) || 0), total: sum.total + ((m.calls && m.calls.total) || 0) }), { answered: 0, total: 0 });
      return Object.assign({}, company, { priorContact: matches[0], pickup: calls.total ? calls : null });
    });
  } catch (err) {
    console.log("[companyService] Prior-contact lookup failed: " + err.message);
    return companies;
  }
}

// Team tags and the number of comments on each result (sql/049), so a rep sees "wheelchair only" before
// opening the lead. Best-effort: if the tables are not installed the results are left as they are.
async function attachAnnotationsSafe(loading, companies) {
  try {
    const found = await loading;
    if (found.size === 0) return companies;
    return companies.map((company) => {
      const mine = [company.npi, ...((company.locations || []).map((l) => l.npi))].map((n) => found.get(String(n))).filter(Boolean);
      if (!mine.length) return company;
      // Call results logged as team comments add to the pickup history (answered / logged calls).
      const base = company.pickup || { answered: 0, total: 0 };
      const answered = base.answered + mine.reduce((sum, m) => sum + m.calls.answered, 0);
      const total = base.total + mine.reduce((sum, m) => sum + m.calls.total, 0);
      const lastCall = mine.map((m) => m.called).filter(Boolean).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
      return Object.assign({}, company, {
        ...(lastCall ? { lastCall } : {}),
        tags: [...new Set(mine.flatMap((m) => m.tags))],
        commentCount: mine.reduce((sum, m) => sum + m.comments, 0),
        pickup: total > 0 ? { answered, total } : company.pickup || null,
      });
    });
  } catch (err) {
    console.log("[companyService] Tags and comments lookup skipped: " + err.message);
    return companies;
  }
}

// Exact pickup history from the phone system's imported call log (sql/053). Best-effort.
// loading: the same companies in the same order, with the phone system's pickup where it has calls (it wins).
async function attachCallRecordsSafe(loading, companies) {
  try {
    const counted = await loading;
    return companies.map((company, i) => (counted[i].pickup ? Object.assign({}, company, { pickup: counted[i].pickup }) : company));
  } catch (err) {
    console.log("[companyService] Phone system pickup skipped: " + err.message);
    return companies;
  }
}

// When each result got its NPI, for the New / Established badge. Best-effort: a failure leaves the badge off.
async function attachEnumerationSafe(loading, companies) {
  try {
    const dates = await loading;
    if (dates.size === 0) return companies;
    return companies.map((company) => (dates.has(String(company.npi)) ? Object.assign({}, company, { enumerationDate: dates.get(String(company.npi)) }) : company));
  } catch (err) {
    console.log("[companyService] Enumeration dates skipped: " + err.message);
    return companies;
  }
}

// Who has each of these claimed businesses, for a lookup. by: "" when it is held through another location. Never throws.
async function holdersOf(supabase, providers, userId) {
  if (!providers || !providers.length) return [];
  let holders = new Map();
  try {
    holders = await leadsRepo.getHoldersAmong(supabase, providers.map((p) => p.npi));
  } catch (err) {
    console.log("[companyService] Who holds these leads wasn't read: " + err.message);
  }
  return providers.map((p) => {
    const h = holders.get(String(p.npi)) || {};
    return {
      npi: String(p.npi), name: p.name || "", city: (p.address && p.address.city) || "", state: (p.address && p.address.state) || "",
      by: h.by || "", mine: Boolean(userId) && h.userId === userId, status: h.status || "", at: h.at || null, disconnected: Boolean(h.disconnected),
    };
  });
}

async function getSearchProgressSafe(supabase, userId, criteria) {
  try {
    return await searchProgressRepo.getProgress(supabase, userId, criteria);
  } catch (err) {
    console.log("[companyService] SearchProgress resume failed: " + err.message);
    return null;
  }
}

async function saveSearchProgressSafe(supabase, userId, criteria, variantSkips, seenNpis) {
  try {
    await searchProgressRepo.saveProgress(supabase, userId, criteria, variantSkips, seenNpis);
  } catch (err) {
    console.log("[companyService] SearchProgress save failed: " + err.message);
  }
}

// fakeNPI's npi_records has taxonomy_code populated but not
// taxonomy_description, so every company comes back with a blank
// taxonomy.description (see nppes.js's header comment). Resolves it from
// our own `taxonomies` table -- best-effort, a lookup failure shouldn't
// break the search, it'd just leave descriptions blank same as before.
async function attachTaxonomyDescriptionsSafe(loading, companies) {
  let descriptionByCode;
  try {
    descriptionByCode = await loading;
  } catch (err) {
    console.log("[companyService] Taxonomy description resolve failed: " + err.message);
    return companies;
  }
  if (descriptionByCode.size === 0) return companies;

  return companies.map((company) => {
    const code = company.taxonomy && company.taxonomy.code;
    if (company.taxonomy && company.taxonomy.description) return company; // already has one, don't overwrite
    const resolved = code ? descriptionByCode.get(code) : null;
    if (!resolved) return company;
    return Object.assign({}, company, { taxonomy: Object.assign({}, company.taxonomy, { description: resolved }) });
  });
}

function buildCriteriaVariants(criteria) {
  const states = criteria.states && criteria.states.length ? criteria.states : [criteria.state || undefined];
  const taxonomies = criteria.taxonomyDescriptions && criteria.taxonomyDescriptions.length
    ? criteria.taxonomyDescriptions.map((taxonomyDescription, i) => ({ taxonomyDescription, taxonomyCode: criteria.taxonomyCodes ? criteria.taxonomyCodes[i] : undefined }))
    : [{ taxonomyDescription: criteria.taxonomyDescription || undefined, taxonomyCode: criteria.taxonomyCode }];

  const variants = [];
  states.forEach((state) => {
    taxonomies.forEach(({ taxonomyDescription, taxonomyCode }) => {
      variants.push(Object.assign({}, criteria, { state, taxonomyDescription, taxonomyCode }));
    });
  });
  return variants;
}

function variantKey(variant) {
  // One query that holds every state and specialty (the sorted / quality-filter
  // search) has one bookmark, separate from the per-state-and-specialty ones.
  if (variant.collapsed) return "*|" + (variant.sortBy || "");
  return (variant.state || "") + "|" + (variant.taxonomyDescription || "");
}

async function fetchFreshProviders(config, supabase, criteria, desiredLimit, userId) {
  // A lookup (NPI, phone, name text) finds one business wherever it is, so it
  // is one query. The sorted / quality-filter search is also one query: the
  // database applies every state and specialty at once, which is what makes a
  // sort order mean something across them. Everything else fans out into one
  // query per state-and-specialty pair, as it always has.
  const oneQuery = usesAdvancedSearch(criteria) && ProviderSource.resolveSource(config) === ProviderSource.DME_DESK;
  const variants = isLookup(criteria)
    ? [criteria]
    : oneQuery
    ? [Object.assign({}, criteria, { collapsed: true })]
    : buildCriteriaVariants(criteria);
  const mergeBranches = !criteria.npi;
  const merger = createBranchMerger();

  const fresh = [];
  let totalScanned = 0;
  let excludedAsClaimed = 0;
  // Suppliers whose Medicare billing was revoked (sql/063) are passed over like claimed ones, unless the rep asked
  // to see them or is looking up one business. Done here rather than in the query so every saved position, which
  // counts rows, still points at the same place.
  const hideRevoked = !criteria.showRevoked && !isLookup(criteria);
  const revocations = new Map();
  let excludedAsRevoked = 0;
  // Leads that said no, asked not to be called or aren't a fit are passed over too, unless asked for: with their own
  // filter, by looking for an objection or a tag, or by looking up one business.
  const resting = criteria.showSaidNo || criteria.objection || criteria.tag || isLookup(criteria)
    ? Promise.resolve(new Set())
    : annotationsRepo.restingLeads(supabase).catch((err) => { console.log("[companyService] Leads that said no weren't left out: " + err.message); return new Set(); });
  let excludedAsSaidNo = 0;
  // Looking up one business that is already claimed used to answer "nothing found". It is still not offered as a
  // lead, but the answer says it exists and who has it.
  const lookup = isLookup(criteria);
  const held = [];
  const seenNpis = {};
  (criteria.excludeNpis || []).forEach((npi) => (seenNpis[String(npi)] = true));
  // Shown to this rep by any other search (sql/059 lead_shown), or another location
  // of a business that was (sql/064): skipped, but not
  // saved into this bookmark. Without sql/059, the rep's other bookmarks for the
  // same states and specialties stand in for it.
  const seenElsewhere = new Set();
  const alreadySeen = (npi) => Object.prototype.hasOwnProperty.call(seenNpis, String(npi)) || seenElsewhere.has(String(npi));
  const skipShown = Boolean(criteria.skipShown && userId);
  let shownTable = skipShown;
  let fallbackLoaded = false;
  const loadShownAmong = async (npis) => {
    if (!skipShown) return;
    if (shownTable) {
      const shown = await leadShownRepo.shownAmong(supabase, userId, npis);
      if (shown) {
        shown.forEach((npi) => seenElsewhere.add(npi));
        return;
      }
      shownTable = false;
    }
    if (!fallbackLoaded) {
      fallbackLoaded = true;
      (await searchProgressRepo.getSeenElsewhere(supabase, userId, criteria)).forEach((npi) => seenElsewhere.add(String(npi)));
    }
  };

  let variantSkips = Object.assign({}, criteria.variantSkips || {});
  let fetchesUsed = 0;
  let hitScanBudget = false;
  const rejectedVariants = [];
  // A page that could not be fetched (a database timeout, say) is NOT the end of the results: its
  // position is left where it was so the next "Search more" retries it, and the failure is reported.
  const searchErrors = [];
  const paused = variants.map(() => false);
  const ownDatabase = ProviderSource.resolveSource(config) === ProviderSource.DME_DESK;

  const acceptedCount = () => (mergeBranches ? merger.length : fresh.length);

  const variantExhausted = variants.map((variant) => variantSkips[variantKey(variant)] === EXHAUSTED_SKIP);
  const anyVariantLeft = () => variantExhausted.some((done, i) => !done && !paused[i]);

  let firstRound = true;
  while (acceptedCount() < desiredLimit && !hitScanBudget && anyVariantLeft()) {
    const remainingVariants = variantExhausted.filter((done, i) => !done && !paused[i]).length;
    const roundQuota = Math.max(1, Math.ceil((desiredLimit - acceptedCount()) / remainingVariants));
    // The first look at each variant reads only a few times what it must show
    // (most of a 200-row page was read, checked for owners and thrown away to
    // show 20 leads). If claimed leads eat into it, later rounds read full pages.
    // The bookmark counts rows, so a page of any size continues cleanly.
    const pageSize = firstRound ? Math.min(NPPES_PAGE_SIZE, Math.max(remainingVariants > BROAD_SEARCH ? BROAD_FIRST_PAGE_MIN : FIRST_PAGE_MIN, roundQuota * FIRST_PAGE_FACTOR)) : NPPES_PAGE_SIZE;
    firstRound = false;

    // Every not-yet-exhausted variant this round is an independent NPPES
    // query -- fetched at up to NPPES_FETCH_CONCURRENCY at a time instead
    // of one at a time (turning several sequential round trips into a
    // couple) or all at once (which overloads fakeNPI's Nano-tier
    // compute, see NPPES_FETCH_CONCURRENCY above). This can fetch a page
    // or two more than strictly needed once desiredLimit is reached
    // mid-round (each variant's page is already in flight by the time
    // earlier ones satisfy the quota), which is a fine trade.
    const roundVariantIndices = [];
    for (let v = 0; v < variants.length; v++) {
      if (variantExhausted[v] || paused[v]) continue;
      if (fetchesUsed + roundVariantIndices.length >= MAX_NPPES_FETCHES_PER_REQUEST) break;
      roundVariantIndices.push(v);
    }
    if (roundVariantIndices.length === 0) {
      hitScanBudget = true;
      break;
    }
    fetchesUsed += roundVariantIndices.length;

    const pageResults = await mapWithConcurrency(roundVariantIndices, NPPES_FETCH_CONCURRENCY, async (v) => {
      const variant = variants[v];
      const key = variantKey(variant);
      const skip = variantSkips[key] || 0;
      try {
        // This loop reads rows, never the match count -- the view reports how
        // many leads came back, not how many providers matched -- and it runs
        // dozens of these per search, so it asks not to be counted for.
        const result = await ProviderSource.searchProviders(
          config, supabase, Object.assign({}, variant, { limit: pageSize, skip, includeCount: false }));
        return { v, key, skip, size: pageSize, ok: true, result };
      } catch (err) {
        return { v, key, skip, size: pageSize, ok: false, err };
      }
    });

    // One batched claimed-NPI check covering every provider fetched this
    // round (across all variants), instead of relying on a whole-table
    // preload from before the search started.
    const candidateNpis = [];
    for (const pr of pageResults) {
      if (!pr.ok) continue;
      for (const provider of pr.result.results) {
        if (provider.npi && !alreadySeen(provider.npi)) {
          candidateNpis.push(provider.npi);
        }
      }
    }
    await loadShownAmong(candidateNpis);
    const unseenProviders = pageResults.filter((pr) => pr.ok).flatMap((pr) => pr.result.results).filter((p) => p.npi && !alreadySeen(p.npi));
    const unseenNpis = unseenProviders.map((p) => p.npi);
    // Independent checks, asked side by side: one after another they were a third of the wait.
    const [claimedThisRound, ownedThisRound, revokedThisRound] = await Promise.all([
      getClaimedNpisAmongSafe(supabase, unseenNpis),
      getOwnedGroupNpisAmongSafe(supabase, userId, unseenProviders),
      revocationsAmong(supabase, unseenNpis),
    ]);
    revokedThisRound.forEach((value, npi) => revocations.set(npi, value));

    const saidNo = await resting;

    const pages = []; // the pages that came back with rows, and how far each has been looked at
    for (const pr of pageResults) {
      const variant = variants[pr.v];
      const key = pr.key;

      if (!pr.ok) {
        console.log("[companyService] NPPES query variant failed, skipping it: " + key + " -- " + pr.err.message);
        if (ownDatabase && pr.err.status !== 503) { // 503 = a SQL file is not installed (a setup problem, reported as before); anything else is a failed read
          searchErrors.push({ key, message: pr.err.message });
          paused[pr.v] = true;
          continue;
        }
        rejectedVariants.push({ state: variant.state || null, taxonomyDescription: variant.taxonomyDescription || null, message: pr.err.message });
        variantExhausted[pr.v] = true;
        continue;
      }

      const results = pr.result.results;
      const fetched = pr.result.rawCount != null ? pr.result.rawCount : results.length;
      if (fetched === 0) {
        variantExhausted[pr.v] = true;
        variantSkips[key] = EXHAUSTED_SKIP;
        continue;
      }
      totalScanned += fetched;
      pages.push({ pr, results, fetched, consumed: 0 });
    }

    // Each pass takes an even share from every page, so the leads are a mix of the
    // states and specialties asked for. Passes repeat over the pages already read
    // until there are enough leads or the pages run out: with one pass only, a
    // search over more pairs than can be read at once (30) took one lead from each
    // and could never show more than 30, whatever the rep asked for.
    let open = pages.filter((page) => page.results.length > 0);
    while (open.length > 0 && acceptedCount() < desiredLimit) {
      const share = Math.max(1, Math.floor((desiredLimit - acceptedCount()) / open.length));
      for (const page of open) {
        const acceptedBeforeThisTurn = acceptedCount();
        for (; page.consumed < page.results.length; page.consumed++) {
          if (acceptedCount() >= desiredLimit) break;
          if (acceptedCount() - acceptedBeforeThisTurn >= share) break;
          const provider = page.results[page.consumed];
          if (provider.npi && alreadySeen(provider.npi)) continue;

          const isClaimed = provider.npi && (claimedThisRound.has(String(provider.npi)) || ownedThisRound.has(String(provider.npi)));
          if (isClaimed) {
            excludedAsClaimed++;
            if (lookup && held.length < MAX_HELD_SHOWN) held.push(provider);
          } else if (hideRevoked && revocations.has(String(provider.npi))) {
            excludedAsRevoked++;
          } else if (saidNo.has(String(provider.npi))) {
            excludedAsSaidNo++;
            continue; // not marked as seen: it can come back when its rest is over
          } else {
            fresh.push(provider);
            if (mergeBranches) merger.add(fromNppesProvider(provider));
          }
          if (provider.npi) seenNpis[String(provider.npi)] = true;
        }
      }
      open = open.filter((page) => page.consumed < page.results.length);
    }

    for (const { pr, results, fetched, consumed } of pages) {
      if (consumed < results.length) {
        // Enough leads were found before the page ran out. The bookmark moves
        // by what was looked at, so the rest of the page is still there for
        // the next "Search more" (moving it by the whole page would silently
        // drop the unread rows from every later click).
        variantSkips[pr.key] = pr.skip + consumed;
      } else if (fetched < pr.size) {
        variantExhausted[pr.v] = true;
        variantSkips[pr.key] = EXHAUSTED_SKIP;
      } else {
        variantSkips[pr.key] = pr.skip + pr.size;
      }
    }
  }

  const companies = mergeBranches ? merger.list() : fresh.map(fromNppesProvider);
  return {
    held,
    companies: companies.map((company) => {
      const npi = String(company.npi);
      const extra = {};
      if (revocations.has(npi)) extra.medicareRevocation = revocations.get(npi);
      return Object.keys(extra).length ? Object.assign({}, company, extra) : company;
    }),
    totalScanned,
    excludedAsClaimed,
    excludedAsRevoked,
    excludedAsSaidNo,
    variantSkips,
    hitScanBudget,
    allVariantsExhausted: variantExhausted.every(Boolean),
    searchErrors,
    allSeenNpis: Object.keys(seenNpis),
    shownNpis: fresh.map((provider) => String(provider.npi)).filter(Boolean),
    rejectedVariants,
  };
}

export async function searchCompanies(config, supabase, criteria = {}, options = {}) {
  const requireCmsClaims = Boolean(options.requireCmsClaims || criteria.requireCmsClaims);
  const scrapeWebsites = Boolean(options.scrapeWebsites);

  const desiredLimit = criteria.limit || 20;

  const trackProgress = Boolean(options.userId) && !isLookup(criteria);
  // resetProgress is a self-contained detour, not a mutation of the saved
  // bookmark: it starts this filter combo over from skip 0 / no excluded
  // NPIs for THIS search session, but never reads OR writes
  // search_progress -- the real bookmark is left exactly as it was, so a
  // later search without the switch resumes from wherever it actually
  // left off, unaffected by this detour.
  //
  // "This search session" spans "Search more" clicks too: those arrive
  // with their own client-provided variantSkips (this response's, echoed
  // back), which always wins over resetProgress -- otherwise every
  // "Search more" click after a reset would re-wipe back to skip 0
  // instead of paging forward from the reset run's own results.
  const resetProgress = Boolean(options.resetProgress);
  let effectiveCriteria = criteria;
  if (options.clientProvidedVariantSkips) {
    effectiveCriteria = criteria;
  } else if (options.rescan && trackProgress) {
    // A position that can no longer be trusted: read the list again from the top, skipping every
    // lead already seen, so only the ones never shown come back.
    const progress = await getSearchProgressSafe(supabase, options.userId, criteria);
    effectiveCriteria = Object.assign({}, criteria, {
      variantSkips: {},
      excludeNpis: (criteria.excludeNpis || []).concat((progress && progress.seenNpis) || []),
    });
  } else if (resetProgress) {
    effectiveCriteria = Object.assign({}, criteria, { variantSkips: {}, excludeNpis: [] });
  } else if (trackProgress) {
    const progress = await getSearchProgressSafe(supabase, options.userId, criteria);
    if (progress) {
      effectiveCriteria = Object.assign({}, criteria, {
        variantSkips: progress.variantSkips,
        excludeNpis: (criteria.excludeNpis || []).concat(progress.seenNpis),
      });
    }
  }

  // Leads this rep was already shown by any other search are skipped too (not
  // after a reset, which shows everything again).
  if (trackProgress && !resetProgress) effectiveCriteria = Object.assign({}, effectiveCriteria, { skipShown: true });

  const fetchResult = await fetchFreshProviders(config, supabase, effectiveCriteria, desiredLimit, options.userId);
  const totalScanned = fetchResult.totalScanned;
  const excludedAsClaimed = fetchResult.excludedAsClaimed;
  let companies = fetchResult.companies;

  // What is known about these leads, and the notes of what was shown, are asked for side by side: none needs another.
  // They are put on the leads in a fixed order, because the later ones add to the pickup history of the earlier ones.
  const npis = companies.map((c) => c.npi).filter(Boolean);
  const allNpis = companies.flatMap((c) => [c.npi, ...((c.locations || []).map((l) => l.npi))]).filter(Boolean);
  const codes = [...new Set(companies.map((c) => c.taxonomy && c.taxonomy.code).filter(Boolean))];
  const start = (load) => { const p = load(); p.catch(() => {}); return p; }; // a failure is handled where it is read
  const loads = {
    advantage: start(() => maListingsAmong(supabase, npis)),
    products: start(() => supplierProductsAmong(supabase, npis)),
    descriptions: start(async () => (codes.length ? taxonomiesRepo.getDescriptionsByCodes(supabase, codes) : new Map())),
    prior: start(async () => leadsRepo.getPriorContactAmong(supabase, allNpis)),
    notes: start(async () => annotationsRepo.summaryAmong(supabase, allNpis, options.userId)),
    dates: start(async () => enumerationDatesFor(supabase, npis)),
    callRecords: start(async () => attachCallRecords(supabase, companies)),
    held: start(async () => holdersOf(supabase, fetchResult.held, options.userId)),
  };
  const saves = Promise.all([
    trackProgress ? leadShownRepo.recordShown(supabase, options.userId, fetchResult.shownNpis) : null,
    trackProgress && !resetProgress ? saveSearchProgressSafe(supabase, options.userId, criteria, fetchResult.variantSkips, fetchResult.allSeenNpis) : null,
  ]);
  const listings = await loads.advantage;
  companies = companies.map((company) => (listings.has(String(company.npi)) ? Object.assign({}, company, { medicareAdvantage: listings.get(String(company.npi)) }) : company));
  const products = await loads.products;
  companies = companies.map((company) => (products.has(String(company.npi)) ? Object.assign({}, company, { products: products.get(String(company.npi)) }) : company));
  companies = await attachTaxonomyDescriptionsSafe(loads.descriptions, companies);
  companies = await attachPriorContactSafe(loads.prior, companies);
  companies = await attachAnnotationsSafe(loads.notes, companies);
  companies = await attachEnumerationSafe(loads.dates, companies);
  companies = await attachCallRecordsSafe(loads.callRecords, companies);
  const held = await loads.held;
  await saves;

  if (scrapeWebsites) {
    companies = await Promise.all(companies.map(tryEnrichWithScrape));
  }

  if (requireCmsClaims) {
    companies = companies.filter((company) => company.medicare && typeof company.medicare.totalClaims === "number" && company.medicare.totalClaims > 0);
  }

  const minMedicareClaims = Number(criteria.minMedicareClaims);
  if (criteria.minMedicareClaims != null && !Number.isNaN(minMedicareClaims)) {
    companies = companies.filter(
      (company) => company.medicare && typeof company.medicare.totalClaims === "number" && company.medicare.totalClaims >= minMedicareClaims
    );
  }

  // Leads keep the order the provider table returned them in: NPI order, or the
  // sort the rep chose (applied by the database before paging, so page one is
  // the right page).

  return {
    count: companies.length,
    scannedFromRegistry: totalScanned,
    excludedAsClaimed,
    excludedAsRevoked: fetchResult.excludedAsRevoked,
    excludedAsSaidNo: fetchResult.excludedAsSaidNo,
    // Done only when every query has run out of rows. (Counting the leads shown
    // would call a search finished whenever a filter trimmed a page.)
    exhaustedRegistry: fetchResult.allVariantsExhausted && !fetchResult.hitScanBudget,
    variantSkips: fetchResult.variantSkips,
    rejectedVariants: fetchResult.rejectedVariants,
    searchErrors: fetchResult.searchErrors,
    ...(held.length ? { held } : {}),
    scanned: totalScanned,
    companies,
  };
}
