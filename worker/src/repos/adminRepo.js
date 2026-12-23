// Admin dashboard queries -- every export here assumes the caller has
// already checked session.isAdmin (see index.js's /admin routes); nothing
// in this file re-checks it, same trust boundary as leadsRepo's
// listClaimedLeadsForUser.
import { buildTeamActivity, isDay } from "../lib/teamActivity.js";
import { buildFunnel } from "../lib/funnel.js";
import { buildOwnershipEvidence } from "../lib/ownershipEvidence.js";
import { buildInsights } from "../lib/insights.js";
import { createNote } from "./buddyRepo.js";
import { buildStaleList, pickHandBack, leaverPlan, cleanDays, lastTaps, HAND_BACK_CAP } from "../lib/staleLeads.js";
import { cleanStatus, isJunkStatus, normalizeStatus, statusCleanupRows, CANONICAL_STATUSES } from "../lib/statuses.js";
import { toLeadDTO } from "./leadsRepo.js";
import { isTimeout } from "../services/searchInsights.js";

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// A plain unbounded .select() silently gets capped by PostgREST's own row
// limit (the project's db-max-rows setting) -- with thousands of rows in
// `leads`, that would silently undercount every per-user tally below
// instead of erroring. `queryFactory` must return a FRESH query builder
// each call (a builder can't be re-range()'d after it's already run), and
// pagination continues until a page comes back with zero rows -- not
// merely fewer than requested, since PostgREST enforces its own cap
// regardless of what a wider range asks for.
const FETCH_ALL_PAGE_SIZE = 1000;
const FETCH_ALL_MAX_PAGES = 200; // safety net (200k+ rows even at a pessimistic 1k/page cap), not an expected ceiling

// byId: also order by the table's id, so paging never skips or repeats a row (not for views, which have no id).
// endBelow: a page with fewer rows than this is the last one. Keep it well under any row cap the server may have
// (the project's is 1,000), or a capped page would pass for the end of the list.
export async function fetchAllRows(queryFactory, errorContext, byId = false, endBelow = 1) {
  const rows = [];
  let offset = 0;
  for (let page = 0; page < FETCH_ALL_MAX_PAGES; page++) {
    const query = byId ? queryFactory().order("id") : queryFactory();
    const { data, error, count } = await query.range(offset, offset + FETCH_ALL_PAGE_SIZE - 1);
    if (error) throw httpError(500, `Failed to load ${errorContext}: ` + error.message);
    const batch = data || [];
    rows.push(...batch);
    if (batch.length < endBelow) break;
    offset += batch.length;
    // When the query asked for { count: "exact" } the total is known, so the last page ends the loop. Without it the
    // loop needed one more, empty, request to find the end: one wasted subrequest per table, and a Worker request
    // is allowed only 50 of them on the free plan (see getInsights).
    if (Number.isFinite(count) && offset >= count) break;
  }
  return rows;
}

// Per-user counts, tallied in JS from one query per table (leads,
// suggestions, search_progress) instead of one query per user per table --
// cheap enough at this table size and avoids an N+1 fan-out as the team
// grows. "distinctSearches" counts rows in search_progress, i.e. distinct
// state/specialty/etc filter combinations a user has searched -- the
// closest available proxy for search activity, since individual search
// requests themselves aren't logged anywhere.
export async function getUserActivitySummary(supabase) {
  const usersRes = await supabase.from("app_users").select("id, username, display_name, is_admin").order("display_name");
  if (usersRes.error) throw httpError(500, "Failed to load users: " + usersRes.error.message);

  const [leadsRows, suggestionsRows, searchesRows] = await Promise.all([
    fetchAllRows(() => supabase.from("leads").select("claimed_by, is_disconnected"), "leads", true),
    fetchAllRows(() => supabase.from("suggestions").select("submitted_by"), "suggestions", true),
    fetchAllRows(() => supabase.from("search_progress").select("user_id"), "search activity", true),
  ]);

  const claimedCounts = {};
  const disconnectedCounts = {};
  leadsRows.forEach((row) => {
    if (!row.claimed_by) return;
    const bucket = row.is_disconnected ? disconnectedCounts : claimedCounts;
    bucket[row.claimed_by] = (bucket[row.claimed_by] || 0) + 1;
  });

  const suggestionCounts = {};
  suggestionsRows.forEach((row) => {
    if (!row.submitted_by) return;
    suggestionCounts[row.submitted_by] = (suggestionCounts[row.submitted_by] || 0) + 1;
  });

  const searchCounts = {};
  searchesRows.forEach((row) => {
    if (!row.user_id) return;
    searchCounts[row.user_id] = (searchCounts[row.user_id] || 0) + 1;
  });

  return (usersRes.data || []).map((u) => ({
    id: u.id,
    username: u.username,
    displayName: u.display_name,
    isAdmin: Boolean(u.is_admin),
    claimedCount: claimedCounts[u.id] || 0,
    disconnectedCount: disconnectedCounts[u.id] || 0,
    suggestionsCount: suggestionCounts[u.id] || 0,
    distinctSearches: searchCounts[u.id] || 0,
  }));
}

// Team-wide totals -- exact counts via head:true (no rows fetched).
export async function getAggregateStats(supabase) {
  const [usersRes, activeLeadsRes, disconnectedLeadsRes, suggestionsRes] = await Promise.all([
    supabase.from("app_users").select("id", { count: "exact", head: true }),
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("is_disconnected", false).not("claimed_by", "is", null), // released leads are nobody's
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("is_disconnected", true),
    supabase.from("suggestions").select("id", { count: "exact", head: true }),
  ]);
  if (usersRes.error) throw httpError(500, "Failed to load user count: " + usersRes.error.message);
  if (activeLeadsRes.error) throw httpError(500, "Failed to load claimed lead count: " + activeLeadsRes.error.message);
  if (disconnectedLeadsRes.error) throw httpError(500, "Failed to load disconnected lead count: " + disconnectedLeadsRes.error.message);
  if (suggestionsRes.error) throw httpError(500, "Failed to load suggestion count: " + suggestionsRes.error.message);

  return {
    totalUsers: usersRes.count || 0,
    totalClaimedLeads: activeLeadsRes.count || 0,
    totalDisconnectedLeads: disconnectedLeadsRes.count || 0,
    totalSuggestions: suggestionsRes.count || 0,
  };
}

// ---- group-level ownership conflicts --------------------------------------

// Why a group's NPIs were put together, from the tier recorded on the group
// (see sql/008_identity_match_tiers.sql). Groups keyed before 008 keep their
// original 'strict:' keys until it runs, so they're labelled separately.
function describeGroupMatch(group) {
  const tier = group && group.grouping_tier;
  const key = (group && group.identity_key) || "";
  if (tier === "singleton") return { matchTier: null, matchReason: "Same NPI" };
  if (key.startsWith("group:") && tier === "strict") {
    return { matchTier: 1, matchReason: "Same name, state, authorized official and phone" };
  }
  if (key.startsWith("group:") && tier === "cross_state") {
    return { matchTier: 2, matchReason: "Same name, authorized official and phone in different states" };
  }
  if (tier === "strict") return { matchTier: 1, matchReason: "Same name, state, authorized official and phone (pre-tier grouping)" };
  if (tier === "review") return { matchTier: null, matchReason: "Grouped by manual review" };
  return { matchTier: null, matchReason: "" };
}

// What was done on the leads in conflict: their status, call log, callback and meeting, and taps on their numbers.
// Read only for these few leads, not for every claimed one.
async function conflictWork(supabase, rows) {
  const columns = "id, status, notes, reminder_at";
  const read = (cols) => fetchInChunks(rows.map((r) => r.id), (chunk) => supabase.from("leads").select(cols).in("id", chunk), "leads in conflict");
  const details = await read(`${columns}, meeting_at`).catch(() => read(columns)); // meeting_at needs sql/020
  // Taps need sql/029; without them the call log alone is counted.
  const taps = await fetchInChunks([...new Set(rows.map((r) => String(r.npi)))], (chunk) => supabase.from("call_taps").select("user_id, npi, tapped_at").in("npi", chunk), "phone taps").catch(() => []);
  return { details: new Map(details.map((d) => [d.id, d])), taps };
}

// An identity group whose active claims are split across more than one
// person. The authoritative definition lives in SQL as
// public.ownership_conflicts (sql/005_ownership_conflict_resolution.sql);
// this aggregates the same thing in JS from tables that already exist, so
// the admin review queue works as soon as the Worker deploys, whether or
// not that file has been installed yet.
//
// Returns { available, conflicts, reason } rather than throwing when the
// identity schema is missing: an environment without `leads.group_id` has
// no conflicts to show, and that shouldn't take down the admin page.
export async function getOwnershipConflicts(supabase) {
  let leadRows;
  try {
    leadRows = await fetchAllRows(
      () =>
        supabase
          .from("leads")
          .select("id, npi, company_name, city, state, claimed_by, claimed_at, group_id")
          .eq("is_disconnected", false)
          .not("claimed_by", "is", null)
          .not("group_id", "is", null),
      "claimed leads"
    );
  } catch (err) {
    // Only the "identity schema isn't installed" case degrades to a
    // message; a transient failure has to keep surfacing as an error, or
    // the panel would quietly claim the feature is missing whenever
    // Supabase hiccups.
    if (/group_id/.test(err.message || "") && /does not exist|schema cache|42703/.test(err.message || "")) {
      return {
        available: false,
        conflicts: [],
        reason: "Identity grouping isn't installed yet (leads.group_id is missing). Run sql/001 and sql/002 first.",
      };
    }
    throw err;
  }

  const byGroup = new Map();
  for (const row of leadRows) {
    if (!byGroup.has(row.group_id)) byGroup.set(row.group_id, []);
    byGroup.get(row.group_id).push(row);
  }

  const conflicted = [...byGroup.entries()].filter(
    ([, rows]) => new Set(rows.map((r) => r.claimed_by)).size > 1
  );
  if (conflicted.length === 0) return { available: true, conflicts: [] };

  const groupIds = conflicted.map(([groupId]) => groupId);
  const [groupsRes, usersRes] = await Promise.all([
    supabase.from("lead_groups").select("id, canonical_name, state, identity_key, grouping_tier").in("id", groupIds),
    supabase.from("app_users").select("id, display_name"),
  ]);
  if (usersRes.error) throw httpError(500, "Failed to load users: " + usersRes.error.message);
  // A missing lead_groups table is survivable -- the conflict is still real
  // and still actionable, it just shows without a friendly group name.
  const groupById = new Map((groupsRes.error ? [] : groupsRes.data || []).map((g) => [g.id, g]));
  const userNameById = new Map((usersRes.data || []).map((u) => [u.id, u.display_name]));
  const work = await conflictWork(supabase, conflicted.flatMap(([, rows]) => rows));

  const conflicts = conflicted.map(([groupId, rows]) => {
    const evidence = buildOwnershipEvidence({
      leads: rows.map((row) => ({ ...row, ...work.details.get(row.id) })),
      owners: [...new Set(rows.map((row) => row.claimed_by))].map((userId) => ({ userId, displayName: userNameById.get(userId) || "(unknown user)" })),
      taps: work.taps.filter((t) => rows.some((row) => String(row.npi) === String(t.npi))),
    });
    const ownerCounts = new Map();
    rows.forEach((row) => ownerCounts.set(row.claimed_by, (ownerCounts.get(row.claimed_by) || 0) + 1));
    const group = groupById.get(groupId);
    const states = [...new Set(rows.map((row) => row.state).filter(Boolean))].sort();
    return {
      groupId,
      groupName: (group && group.canonical_name) || rows[0].company_name || "(unnamed group)",
      groupState: (group && group.state) || states.join(", "),
      identityKey: (group && group.identity_key) || "",
      ...describeGroupMatch(group),
      owners: [...ownerCounts.entries()]
        .map(([userId, leadCount]) => ({
          userId,
          displayName: userNameById.get(userId) || "(unknown user)",
          leadCount,
          ...evidence.owners.get(userId),
        }))
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
      leads: rows
        .map((row) => ({
          leadId: row.id,
          npi: row.npi,
          companyName: row.company_name || "",
          city: row.city || "",
          state: row.state || "",
          claimedBy: row.claimed_by,
          claimedByName: userNameById.get(row.claimed_by) || "(unknown user)",
          claimedAt: row.claimed_at || "",
          ...evidence.leads.get(row.id),
        }))
        .sort((a, b) => String(a.npi).localeCompare(String(b.npi))),
      suggestion: evidence.suggestion,
    };
  });

  conflicts.sort((a, b) => a.groupName.localeCompare(b.groupName));
  return { available: true, conflicts };
}

// ---- identity review flags (Tier 2 / Tier 3) ---------------------------------

// Pairs of NPIs that matched a review-only tier rule and haven't been merged
// or dismissed yet. The pairs come from public.identity_review_queue
// (sql/008 + sql/009); this adds what an admin needs to decide -- both
// records side by side, group sizes, and who currently holds each claim.
const IN_CHUNK_SIZE = 200; // keeps .in() filters well under URL length limits

const MATCH_KEY_ORDER = ["name", "state", "official", "phone"];

function isMissingRelation(error, name) {
  const message = (error && error.message) || "";
  return (
    (error && (error.code === "42P01" || error.code === "PGRST205")) ||
    (message.includes(name) && /does not exist|Could not find the table|schema cache/i.test(message))
  );
}

async function fetchInChunks(values, queryForChunk, errorContext) {
  const rows = [];
  for (let i = 0; i < values.length; i += IN_CHUNK_SIZE) {
    const chunk = values.slice(i, i + IN_CHUNK_SIZE);
    rows.push(...(await fetchAllRows(() => queryForChunk(chunk), errorContext)));
  }
  return rows;
}

// What a monthly NPPES refresh changed about a lead someone owns
// (sql/015). Each row is one claimed lead in one refresh run, with every
// escalating field that moved. Reps see their own as a badge in Claimed
// leads; an admin works through all of them here.
const PROVIDER_CHANGE_COLUMNS =
  "event_id, npi, created_at, reason, changes, group_review, lead_id, company_name, city, state, " +
  "lead_status, owner_user_id, owner_display_name, refresh_run_id";

export async function getProviderChanges(supabase, { ownerUserId } = {}) {
  let rows;
  try {
    rows = await fetchAllRows(
      () => {
        const query = supabase.from("provider_change_queue").select(PROVIDER_CHANGE_COLUMNS).order("created_at", { ascending: false });
        return ownerUserId ? query.eq("owner_user_id", ownerUserId) : query;
      },
      "provider changes"
    );
  } catch (err) {
    if (isMissingRelation({ message: err.message }, "provider_change_queue")) {
      return {
        available: false,
        changes: [],
        reason: "Provider change alerts aren't installed yet. Run sql/015_provider_change_alerts.sql first.",
      };
    }
    throw err;
  }

  return {
    available: true,
    changes: rows.map((row) => ({
      eventId: row.event_id,
      npi: String(row.npi),
      companyName: row.company_name || "",
      city: row.city || "",
      state: row.state || "",
      leadStatus: row.lead_status || "",
      ownerUserId: row.owner_user_id || null,
      ownerName: row.owner_display_name || "(unclaimed)",
      groupReview: row.group_review === true,
      refreshRunId: row.refresh_run_id || "",
      changedAt: row.created_at || "",
      changes: (row.changes || []).map((change) => ({
        field: change.field,
        oldValue: change.oldValue === null || change.oldValue === undefined ? "" : String(change.oldValue),
        newValue: change.newValue === null || change.newValue === undefined ? "" : String(change.newValue),
      })),
    })),
  };
}

export async function resolveProviderChange(supabase, { eventId, decision, reviewerId, note }) {
  if (!eventId) throw httpError(400, "eventId is required");
  if (decision !== "approved" && decision !== "dismissed") {
    throw httpError(400, "decision must be approved or dismissed");
  }

  const { data, error } = await supabase.rpc("resolve_provider_change", {
    p_event_id: eventId,
    p_reviewer_id: reviewerId,
    p_decision: decision,
    p_note: note || null,
  });
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883" || /Could not find the function/i.test(error.message || "")) {
      throw httpError(503, "Provider change alerts aren't installed yet. Run sql/015_provider_change_alerts.sql, then try again.");
    }
    if (/is not an admin/i.test(error.message || "")) throw httpError(403, "Only an admin can resolve a provider change.");
    if (/does not exist/i.test(error.message || "")) throw httpError(404, "That provider change alert no longer exists.");
    throw httpError(500, "Failed to resolve the provider change: " + error.message);
  }
  const result = data || {};
  return {
    eventId: result.eventId || eventId,
    decision: result.decision || decision,
    alreadyDecided: result.alreadyDecided === true,
  };
}

// Clears several alerts at once: each is recorded on its own, exactly as when it is cleared by hand.
export const CLEAR_CAP = 40;
export async function resolveProviderChanges(supabase, { eventIds, reviewerId } = {}) {
  const ids = [...new Set((Array.isArray(eventIds) ? eventIds : []).filter(Boolean))];
  if (!ids.length) throw httpError(400, "Choose at least one alert.");
  if (ids.length > CLEAR_CAP) throw httpError(400, `Clear up to ${CLEAR_CAP} alerts at a time.`);
  let cleared = 0;
  for (let i = 0; i < ids.length; i += 5) {
    const done = await Promise.all(ids.slice(i, i + 5).map((eventId) => resolveProviderChange(supabase, { eventId, decision: "approved", reviewerId })));
    cleared += done.filter((d) => !d.alreadyDecided).length;
  }
  return { cleared, already: ids.length - cleared };
}

function formatPhone(value) {
  const digits = String(value || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return digits.length === 10 ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` : String(value || "");
}

const QUEUE_COLUMNS = "tier, matched_keys, left_npi, left_name, left_group_id, right_npi, right_name, right_group_id";
// Added by sql/010 (claims held for review). Read separately so the queue
// still works on a database that has 009 but not 010 yet.
const QUEUE_REQUEST_COLUMNS = ", source, requested_by, requested_npi, request_snapshot";

// Every read of this view compares all active leads again, seconds of work, so a short page ends the list instead of
// one more read that comes back empty. Not { count: "exact" }: the count makes the database run the view once more.
const REVIEW_QUEUE_SHORT_PAGE = 100;

async function fetchQueuePairs(supabase, columns) {
  return fetchAllRows(
    () => supabase.from("identity_review_queue").select(columns).order("tier").order("left_npi").order("right_npi"),
    "review flags",
    false,
    REVIEW_QUEUE_SHORT_PAGE
  );
}

// sql/030: pairs found across every organization NPI in npi_records, not just
// leads. Far too many to load at once, so this scope is read one page at a time.
const REGISTRY_QUEUE_COLUMNS = QUEUE_COLUMNS + ", source, left_is_lead, right_is_lead, first_seen_at";
export const REGISTRY_PAGE_DEFAULT = 25;
export const REGISTRY_PAGE_MAX = 100;

async function getRegistryMatchReviews(supabase, { tier, after, limit }) {
  const pageSize = Math.min(Math.max(Number.parseInt(limit, 10) || REGISTRY_PAGE_DEFAULT, 1), REGISTRY_PAGE_MAX);
  const tierNumber = Number.parseInt(tier, 10);
  const afterLeft = after && /^\d{10}$/.test(String(after.leftNpi || "")) ? String(after.leftNpi) : null;
  const afterRight = after && /^\d{10}$/.test(String(after.rightNpi || "")) ? String(after.rightNpi) : null;

  // sql/037: pages through the candidates table in key order and only then
  // applies the expensive "already decided" test, to one page of pairs. The
  // registry_review_queue view applied it to every pair scanned and timed out
  // once many groups had been merged.
  const { data, error } = await supabase.rpc("registry_review_page", {
    p_tier: tierNumber === 2 || tierNumber === 3 ? tierNumber : null,
    p_after_left: afterLeft && afterRight ? afterLeft : null,
    p_after_right: afterLeft && afterRight ? afterRight : null,
    p_limit: pageSize,
  });
  if (error) {
    if (isMissingRpc(error) || isMissingRelation(error, "registry_match_candidates")) {
      return {
        available: false,
        scope: "registry",
        reviews: [],
        reason: "Registry-wide matching isn't installed yet. Run sql/030, sql/036 and sql/037 in Supabase, then python -m nppes_ingest --match-registry.",
      };
    }
    throw httpError(500, "Failed to load registry matches: " + error.message);
  }

  const result = data || {};
  const rows = (result.rows || []).map((row) => ({ ...row, source: "registry" }));
  const reviews = await buildMatchReviews(supabase, rows);
  return { available: true, scope: "registry", reviews, limit: pageSize, hasMore: result.hasMore === true, next: result.next || null };
}
export async function getMatchReviews(supabase, { scope = "leads", tier = null, after = null, limit = null } = {}) {
  if (scope === "registry") return getRegistryMatchReviews(supabase, { tier, after, limit });

  let pairs;
  try {
    try {
      pairs = await fetchQueuePairs(supabase, QUEUE_COLUMNS + QUEUE_REQUEST_COLUMNS);
    } catch (err) {
      if (!/requested_by|requested_npi|request_snapshot|source/.test(err.message || "") || !/does not exist|42703|schema cache/.test(err.message || "")) throw err;
      pairs = await fetchQueuePairs(supabase, QUEUE_COLUMNS);
    }
  } catch (err) {
    if (isMissingRelation({ message: err.message }, "identity_review_queue")) {
      return {
        available: false,
        reviews: [],
        reason: "The review queue isn't installed yet. Run sql/008_identity_match_tiers.sql and sql/009_identity_match_review.sql first.",
      };
    }
    throw err;
  }
  return { available: true, scope: "leads", reviews: await buildMatchReviews(supabase, pairs) };
}

// Turns queue rows into the side-by-side records an admin decides on.
async function buildMatchReviews(supabase, pairs) {
  if (pairs.length === 0) return [];

  const npis = [...new Set(pairs.flatMap((p) => [p.left_npi, p.right_npi]))];
  const groupIds = [...new Set(pairs.flatMap((p) => [p.left_group_id, p.right_group_id]).filter(Boolean))];

  const [records, leads, members, usersRes] = await Promise.all([
    fetchInChunks(
      npis,
      (chunk) =>
        supabase
          .from("npi_records")
          .select("npi, name, address_state, authorizedofficial_firstname, authorizedofficial_lastname, phone, authorizedofficial_phone")
          .in("npi", chunk),
      "provider records"
    ),
    fetchInChunks(
      npis,
      (chunk) => supabase.from("leads").select("npi, company_name, city, state, claimed_by, is_disconnected").in("npi", chunk),
      "leads"
    ),
    fetchInChunks(groupIds, (chunk) => supabase.from("lead_group_members").select("group_id").in("group_id", chunk), "group members"),
    supabase.from("app_users").select("id, display_name"),
  ]);
  if (usersRes.error) throw httpError(500, "Failed to load users: " + usersRes.error.message);

  const recordByNpi = new Map(records.map((r) => [r.npi, r]));
  const userNameById = new Map((usersRes.data || []).map((u) => [u.id, u.display_name]));
  const groupSize = new Map();
  members.forEach((m) => groupSize.set(m.group_id, (groupSize.get(m.group_id) || 0) + 1));
  const leadsByNpi = new Map();
  leads.forEach((row) => {
    if (!leadsByNpi.has(row.npi)) leadsByNpi.set(row.npi, []);
    leadsByNpi.get(row.npi).push(row);
  });

  // snapshot: the search-result identity a held claim was made with, used
  // when the requested NPI has no npi_records row to show.
  const side = (npi, fallbackName, groupId, snapshot) => {
    const record = recordByNpi.get(npi) || {};
    const snap = (!record.npi && snapshot) || {};
    const rows = leadsByNpi.get(npi) || [];
    const lead = rows.find((row) => !row.is_disconnected) || rows[0] || {};
    const owners = [...new Set(rows.filter((row) => !row.is_disconnected && row.claimed_by).map((row) => row.claimed_by))];
    const phone = record.phone || snap.phone;
    const officialPhone = record.authorizedofficial_phone || snap.officialPhone;
    return {
      npi,
      name: record.name || fallbackName || lead.company_name || snap.name || "",
      city: lead.city || "",
      state: record.address_state || lead.state || snap.state || "",
      official: [record.authorizedofficial_firstname, record.authorizedofficial_lastname].filter(Boolean).join(" ") || snap.officialName || "",
      phone: formatPhone(phone || officialPhone),
      phoneSource: phone ? "location" : officialPhone ? "authorized official" : "",
      // Registry matching (sql/030) matches on either number, so the official's
      // phone is shown on its own whenever the card already shows the location phone.
      officialPhone: phone && officialPhone ? formatPhone(officialPhone) : "",
      isLead: rows.some((row) => !row.is_disconnected),
      groupId: groupId || null,
      groupSize: groupId ? groupSize.get(groupId) || 1 : 1,
      owners: owners.map((id) => ({ userId: id, displayName: userNameById.get(id) || "(unknown user)" })),
    };
  };

  const reviews = pairs.map((p) => {
    const isRequest = p.source === "claim_request";
    const snapshot = isRequest ? p.request_snapshot || {} : null;
    return {
      leftNpi: p.left_npi,
      rightNpi: p.right_npi,
      tier: p.tier,
      matchedKeys: String(p.matched_keys || "")
        .split("+")
        .filter(Boolean)
        .sort((a, b) => MATCH_KEY_ORDER.indexOf(a) - MATCH_KEY_ORDER.indexOf(b)),
      source: isRequest ? "claim_request" : p.source === "registry" ? "registry" : "leads",
      firstSeenAt: p.first_seen_at || null,
      // A held claim: requestedNpi is the NPI someone tried to claim.
      requestedNpi: isRequest ? p.requested_npi : null,
      requestedBy: isRequest && p.requested_by
        ? { userId: p.requested_by, displayName: userNameById.get(p.requested_by) || "(unknown user)" }
        : null,
      left: side(p.left_npi, p.left_name, p.left_group_id, isRequest && p.requested_npi === p.left_npi ? snapshot : null),
      right: side(p.right_npi, p.right_name, p.right_group_id, isRequest && p.requested_npi === p.right_npi ? snapshot : null),
    };
  });

  return reviews;
}

// Merge or dismiss one flagged pair. Like conflict resolution, the whole
// decision is one SQL function (sql/009_identity_match_review.sql) so a merge
// can't be left half-applied.
export async function resolveMatchReview(supabase, { leftNpi, rightNpi, decision, decidedBy, reason, tier, matchedKeys }) {
  if (!leftNpi || !rightNpi) throw httpError(400, "Both NPIs are required");
  if (decision !== "merged" && decision !== "dismissed") throw httpError(400, "decision must be merged or dismissed");
  if (!reason || !String(reason).trim()) {
    throw httpError(400, "A reason is required -- review decisions have to record why they were made");
  }

  const { data, error } = await supabase.rpc("resolve_identity_match", {
    p_left_npi: String(leftNpi),
    p_right_npi: String(rightNpi),
    p_decision: decision,
    p_decided_by: decidedBy,
    p_reason: String(reason).trim(),
    p_tier: Number.isInteger(tier) ? tier : null,
    p_matched_keys: Array.isArray(matchedKeys) ? matchedKeys.join("+") : null,
  });

  if (error) {
    if (error.code === "PGRST202" || /Could not find the function/i.test(error.message || "")) {
      throw httpError(503, "Review decisions aren't installed yet. Run sql/009_identity_match_review.sql in Supabase, then try again.");
    }
    if (/already been decided/i.test(error.message || "")) {
      throw httpError(409, "Someone already decided this pair. Refresh to see the current list.");
    }
    throw httpError(500, "Failed to save the decision: " + error.message);
  }

  return data || {};
}

function canonicalReviewPair(leftNpi, rightNpi) {
  const left = String(leftNpi || "").trim();
  const right = String(rightNpi || "").trim();
  return [left, right].sort((a, b) => a.localeCompare(b));
}

// Bulk merging is deliberately stricter than the manual merge action. A
// client-side checkbox is only a request; the Worker re-reads the pending
// queue and current owners before every decision.
export function getBulkMergeEligibility(review) {
  const leftOwners = Array.isArray(review?.left?.owners) ? review.left.owners : [];
  const rightOwners = Array.isArray(review?.right?.owners) ? review.right.owners : [];
  const ownerById = new Map();
  [...leftOwners, ...rightOwners].forEach((owner) => {
    if (owner?.userId) ownerById.set(String(owner.userId), owner.displayName || "(unknown agent)");
  });
  const ownerIds = [...ownerById.keys()];

  if (ownerIds.length > 1) {
    return { eligible: false, reason: "Different agents own these leads; review manually." };
  }

  if (ownerIds.length === 0) {
    // isLead is false only for registry matches (sql/030), where neither NPI has been claimed.
    if (review?.left?.isLead === false && review?.right?.isLead === false) {
      return { eligible: true, reason: "Bulk merge: neither NPI is a lead yet (registry match); no claims are affected." };
    }
    return { eligible: true, reason: "Bulk merge: both leads are unclaimed." };
  }

  const ownerName = ownerById.get(ownerIds[0]);
  const leftClaimed = leftOwners.length > 0;
  const rightClaimed = rightOwners.length > 0;
  if (leftClaimed && rightClaimed) {
    return { eligible: true, reason: `Bulk merge: both leads are owned by ${ownerName}; ownership is consistent.` };
  }
  return { eligible: true, reason: `Bulk merge: one lead is unclaimed and the other is owned by ${ownerName}.` };
}

const PAIR_LOOKUP_CHUNK = 100;

// Current queue entries for exactly these pairs. A pair is pending if it is in
// either queue; the lead queue wins when it is in both.
async function getPendingReviewsForPairs(supabase, requested) {
  const rowsByKey = new Map();
  for (const view of ["identity_review_queue", "registry_review_queue"]) {
    for (let i = 0; i < requested.length; i += PAIR_LOOKUP_CHUNK) {
      const chunk = requested.slice(i, i + PAIR_LOOKUP_CHUNK);
      const wanted = new Set(chunk.map((pair) => pair.key));
      const { data, error } = await supabase
        .from(view)
        .select(QUEUE_COLUMNS)
        .in("left_npi", [...new Set(chunk.map((pair) => pair.leftNpi))])
        .in("right_npi", [...new Set(chunk.map((pair) => pair.rightNpi))]);
      if (error) {
        if (isMissingRelation(error, view)) {
          if (view === "identity_review_queue") throw httpError(503, "The review queue isn't installed yet.");
          break; // registry matching (sql/030) just isn't installed
        }
        throw httpError(500, "Failed to read the review queue: " + error.message);
      }
      for (const row of data || []) {
        const [left, right] = canonicalReviewPair(row.left_npi, row.right_npi);
        const key = `${left}:${right}`;
        if (wanted.has(key) && !rowsByKey.has(key)) rowsByKey.set(key, row);
      }
    }
  }
  return buildMatchReviews(supabase, [...rowsByKey.values()]);
}

// "Merge selected" for the All providers list. The leads path above re-reads
// the lead queue and the registry queue view to confirm each pair is still
// pending, which timed out on large merged groups. Here the database does the
// whole check itself, atomically with the merge (merge_identity_pair_if_safe,
// sql/035/036): already decided, owned by different agents, or fine.
export async function bulkMergeRegistryPairs(supabase, { pairs, decidedBy }) {
  if (!Array.isArray(pairs) || pairs.length === 0) throw httpError(400, "At least one pair is required");
  if (pairs.length > 40) throw httpError(400, "A maximum of 40 pairs can be merged per request");

  const requested = [];
  const seen = new Set();
  for (const pair of pairs) {
    const [leftNpi, rightNpi] = canonicalReviewPair(pair?.leftNpi, pair?.rightNpi);
    if (!/^\d{10}$/.test(leftNpi) || !/^\d{10}$/.test(rightNpi) || leftNpi === rightNpi) continue;
    const key = `${leftNpi}:${rightNpi}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const matchedKeys = Array.isArray(pair.matchedKeys) ? pair.matchedKeys.join("+") : String(pair.matchedKeys || "");
    requested.push({ leftNpi, rightNpi, key, tier: Number.isInteger(pair.tier) ? pair.tier : null, matchedKeys: matchedKeys || null });
  }
  if (requested.length === 0) throw httpError(400, "At least one valid pair is required");

  // Stable order keeps two admins' overlapping batches taking locks the same way.
  requested.sort((a, b) => a.key.localeCompare(b.key));
  const merged = [];
  const skipped = [];
  const failed = [];
  for (const pair of requested) {
    const { data, error } = await supabase.rpc("merge_identity_pair_if_safe", {
      p_left_npi: pair.leftNpi,
      p_right_npi: pair.rightNpi,
      p_decided_by: decidedBy,
      p_reason: `Bulk merge of selected registry match${pair.matchedKeys ? ` (${pair.matchedKeys})` : ""}; no other agent owns anything in either group.`,
      p_tier: pair.tier,
      p_matched_keys: pair.matchedKeys,
    });
    const info = { leftNpi: pair.leftNpi, rightNpi: pair.rightNpi };
    if (error) {
      if (isMissingRpc(error)) throw httpError(503, "Bulk merge needs the latest update. Run sql/035 and sql/036 in Supabase, then try again.");
      if (/already been decided/i.test(error.message || "")) skipped.push({ ...info, reason: "Already decided." });
      else failed.push({ ...info, reason: error.message || "Failed to merge this pair." });
    } else if (data && data.skipped) {
      skipped.push({ ...info, reason: data.reason || "Not eligible." });
    } else {
      merged.push(info);
    }
  }
  return { requested: requested.length, merged, skipped, failed };
}
export async function bulkMergeEligibleMatchReviews(supabase, { pairs, decidedBy }) {
  if (!Array.isArray(pairs) || pairs.length === 0) throw httpError(400, "At least one pair is required");
  if (pairs.length > 500) throw httpError(400, "A maximum of 500 pairs can be merged at once");

  const requested = [];
  const seen = new Set();
  for (const pair of pairs) {
    const [leftNpi, rightNpi] = canonicalReviewPair(pair?.leftNpi, pair?.rightNpi);
    if (!leftNpi || !rightNpi || leftNpi === rightNpi) continue;
    const key = `${leftNpi}:${rightNpi}`;
    if (seen.has(key)) continue;
    seen.add(key);
    requested.push({ leftNpi, rightNpi, key });
  }
  if (requested.length === 0) throw httpError(400, "At least one valid pair is required");

  // Only the requested pairs are re-read (from the lead queue and the
  // registry queue), never a whole queue: the registry queue can be huge.
  const pendingReviews = await getPendingReviewsForPairs(supabase, requested);
  const reviewByKey = new Map(pendingReviews.map((review) => [
    `${canonicalReviewPair(review.leftNpi, review.rightNpi)[0]}:${canonicalReviewPair(review.leftNpi, review.rightNpi)[1]}`,
    review,
  ]));

  const merged = [];
  const skipped = [];
  const failed = [];
  // Stable ordering prevents two admins processing overlapping pairs from
  // acquiring group locks in different orders.
  requested.sort((a, b) => a.key.localeCompare(b.key));
  for (const pair of requested) {
    const review = reviewByKey.get(pair.key);
    if (!review) {
      skipped.push({ ...pair, reason: "This pair is no longer pending." });
      continue;
    }
    const eligibility = getBulkMergeEligibility(review);
    if (!eligibility.eligible) {
      skipped.push({ ...pair, reason: eligibility.reason });
      continue;
    }
    try {
      const result = await resolveMatchReview(supabase, {
        leftNpi: review.leftNpi,
        rightNpi: review.rightNpi,
        decision: "merged",
        decidedBy,
        reason: eligibility.reason,
        tier: review.tier,
        matchedKeys: review.matchedKeys,
      });
      merged.push({ ...pair, result });
    } catch (error) {
      failed.push({ ...pair, reason: error.message || "Failed to merge this pair." });
    }
  }

  return { requested: requested.length, merged, skipped, failed };
}

// ---- merge all eligible registry matches (sql/035) ------------------------------

// Tier 2 (three of name/state/official/phone) plus same official AND phone.
// Tier 3 name+phone and name+official alone are left for a person to decide.
export const AUTO_MERGE_KEYS = ["name+state+phone", "name+state+official", "state+official+phone", "official+phone"];
// One subrequest per merge plus one to read the batch, kept under the 50
// subrequests a Worker request is allowed on the free plan.
export const AUTO_MERGE_BATCH = 25;

function isMissingRpc(error) {
  return error && (error.code === "PGRST202" || error.code === "42883" || /Could not find the function/i.test(error.message || ""));
}

// The count is slow the first time its rows are read from disk (up to the database's 8 s limit) and takes about
// 1 s right after, so one that ran out of time is asked once more. It only reads, so asking twice is safe.
export async function getRegistryMergePreview(supabase) {
  const count = () => supabase.rpc("registry_merge_preview", { p_keys: AUTO_MERGE_KEYS });
  let { data, error } = await count();
  if (isTimeout(error)) ({ data, error } = await count());
  if (error) {
    if (isMissingRpc(error)) throw httpError(503, "Merge all isn't installed yet. Run sql/035_registry_merge_all.sql in Supabase, then try again.");
    throw httpError(500, "Failed to count the matches: " + error.message);
  }
  const result = data || {};
  return {
    total: Number(result.total) || 0,
    blocked: Number(result.blocked) || 0,
    mergeable: Number(result.mergeable) || 0,
    rules: AUTO_MERGE_KEYS,
  };
}

// Merges one batch of pending registry pairs that match the rules, in NPI-pair
// order, starting after `after` ({ leftNpi, rightNpi }). A keyset cursor, not an
// offset: merged pairs leave the queue, so an offset would skip pairs. The
// caller repeats with `next` until `done`. Whether a pair is safe is decided in
// SQL, atomically with the merge (merge_identity_pair_if_safe).
export async function mergeEligibleRegistryReviews(supabase, { after, decidedBy }) {
  let afterLeft = null;
  let afterRight = null;
  if (after && (after.leftNpi || after.rightNpi)) {
    afterLeft = String(after.leftNpi || "");
    afterRight = String(after.rightNpi || "");
    if (!/^\d{10}$/.test(afterLeft) || !/^\d{10}$/.test(afterRight)) throw httpError(400, "Invalid cursor");
  }

  // sql/036: reads registry_match_candidates directly in key order. The
  // registry_review_queue view checks every pair it scans against all past
  // decisions, which timed out once thousands of pairs had been merged.
  const { data, error } = await supabase.rpc("registry_merge_next_batch", {
    p_keys: AUTO_MERGE_KEYS,
    p_after_left: afterLeft,
    p_after_right: afterRight,
    p_limit: AUTO_MERGE_BATCH,
  });
  if (error) {
    if (isMissingRpc(error)) {
      throw httpError(503, "Merge all needs the latest update. Run sql/036_registry_merge_batch.sql in Supabase, then try again.");
    }
    throw httpError(500, "Failed to read the registry matches: " + error.message);
  }

  const rows = data || [];
  const merged = [];
  const skipped = [];
  const failed = [];
  for (const row of rows) {
    const pair = { leftNpi: row.left_npi, rightNpi: row.right_npi };
    const { data: result, error: mergeError } = await supabase.rpc("merge_identity_pair_if_safe", {
      p_left_npi: row.left_npi,
      p_right_npi: row.right_npi,
      p_decided_by: decidedBy,
      p_reason: `Automatic merge of eligible registry match (${row.matched_keys}); no other agent owns anything in either group.`,
      p_tier: Number.isInteger(row.tier) ? row.tier : null,
      p_matched_keys: row.matched_keys,
    });
    if (mergeError) {
      if (isMissingRpc(mergeError)) throw httpError(503, "Merge all isn't installed yet. Run sql/035_registry_merge_all.sql in Supabase, then try again.");
      // Someone else decided this pair a moment ago: not a problem.
      if (/already been decided/i.test(mergeError.message || "")) skipped.push({ ...pair, reason: "Already decided." });
      else failed.push({ ...pair, reason: mergeError.message || "Failed to merge this pair." });
    } else if (result && result.skipped) {
      skipped.push({ ...pair, reason: result.reason || "Not eligible." });
    } else {
      merged.push(pair);
    }
  }

  const last = rows[rows.length - 1];
  return {
    merged,
    skipped,
    failed,
    next: last ? { leftNpi: last.left_npi, rightNpi: last.right_npi } : null,
    done: rows.length < AUTO_MERGE_BATCH,
  };
}

// Hands the whole decision to one SQL function. Deliberately NOT a
// read-then-write here: PostgREST gives the Worker no transaction, so a
// resolve built out of separate REST calls could interleave with a
// concurrent claim and leave the group half-moved with a partial audit
// trail. See sql/005_ownership_conflict_resolution.sql.
export async function resolveOwnershipConflict(supabase, { groupId, toUserId, approvedBy, reason }) {
  if (!groupId) throw httpError(400, "groupId is required");
  if (!toUserId) throw httpError(400, "toUserId is required");
  if (!reason || !String(reason).trim()) {
    throw httpError(400, "A reason is required -- ownership changes have to record why they were approved");
  }

  const { data, error } = await supabase.rpc("resolve_ownership_conflict", {
    p_group_id: groupId,
    p_to_user_id: toUserId,
    p_approved_by: approvedBy,
    p_reason: String(reason).trim(),
  });

  if (error) {
    // PGRST202 = no such function. That's the "SQL not installed yet" case,
    // which is a setup step, not a bug in the request.
    if (error.code === "PGRST202" || /Could not find the function/i.test(error.message || "")) {
      throw httpError(
        503,
        "Conflict resolution isn't installed yet. Run sql/005_ownership_conflict_resolution.sql in Supabase, then try again."
      );
    }
    throw httpError(500, "Failed to resolve the conflict: " + error.message);
  }

  return data || {};
}

// Who holds each of these NPIs in the app right now, for the sheet-conflicts panel that sits
// beside the sheet's own opener. Read-only; disconnected and released leads are not owned.
const MAX_SHEET_CONFLICT_NPIS = 200;
export async function getSheetConflictOwners(supabase, npis) {
  const wanted = [...new Set((Array.isArray(npis) ? npis : []).map((n) => String(n ?? "").replace(/\D/g, "")).filter((n) => n.length === 10))];
  if (wanted.length === 0) throw httpError(400, "At least one NPI is required");
  if (wanted.length > MAX_SHEET_CONFLICT_NPIS) throw httpError(400, `At most ${MAX_SHEET_CONFLICT_NPIS} NPIs per request`);

  const { data, error } = await supabase
    .from("leads")
    .select("npi, company_name, claimed_by, claimed_at, status, status_updated_at, group_id")
    .eq("is_disconnected", false)
    .not("claimed_by", "is", null)
    .in("npi", wanted);
  if (error) throw httpError(500, "Failed to look up leads: " + error.message);

  const ownerIds = [...new Set((data || []).map((r) => r.claimed_by))];
  let names = new Map();
  if (ownerIds.length) {
    const users = await supabase.from("app_users").select("id, display_name").in("id", ownerIds);
    if (users.error) throw httpError(500, "Failed to load users: " + users.error.message);
    names = new Map((users.data || []).map((u) => [u.id, u.display_name]));
  }
  return {
    leads: (data || []).map((r) => ({
      npi: String(r.npi),
      companyName: r.company_name || "",
      ownerId: r.claimed_by,
      ownerName: names.get(r.claimed_by) || "(unknown user)",
      status: r.status || "",
      statusUpdatedAt: r.status_updated_at || "",
      claimedAt: r.claimed_at || "",
      groupId: r.group_id || null,
    })),
  };
}

// Per-rep activity for the Admin "Team activity" view: claims from the
// ownership history, calls and meetings from the dated lines of each lead's
// call log, and each rep's open leads right now. See lib/teamActivity.js.
export async function getTeamActivity(supabase, { weeks = 8, from = "", to = "" } = {}) {
  const span = Math.min(Math.max(Math.round(Number(weeks)) || 8, 1), 26);
  const usersRes = await supabase.from("app_users").select("id, username, display_name, is_admin");
  if (usersRes.error) throw httpError(500, "Failed to load users: " + usersRes.error.message);

  const ranged = isDay(from) && isDay(to) && from <= to;
  if (ranged && (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 > 26 * 7) throw httpError(400, "Pick at most 26 weeks");
  const since = ranged ? new Date(Date.parse(`${from}T00:00:00Z`) - 86_400_000).toISOString() : new Date(Date.now() - (span * 7 + 7) * 86_400_000).toISOString();
  const events = await fetchAllRows(
    () => supabase.from("lead_ownership_events").select("event_type, to_user_id, created_at").eq("event_type", "claimed").gte("created_at", since),
    "claim history", true);

  // meeting_at only exists once sql/020 has been run; the view still works without it.
  let leads;
  try {
    leads = await fetchAllRows(() => supabase.from("leads").select("npi, claimed_by, is_disconnected, notes, reminder_at, meeting_at, status, status_updated_at"), "leads", true);
  } catch {
    leads = await fetchAllRows(() => supabase.from("leads").select("npi, claimed_by, is_disconnected, notes, reminder_at, status, status_updated_at"), "leads", true);
  }
  // Taps on phone numbers (sql/029), claimed or not; none before it is installed.
  let taps = [];
  try {
    taps = await fetchAllRows(() => supabase.from("call_taps").select("user_id, npi, tapped_at").gte("tapped_at", since), "phone taps", true);
  } catch { /* the counts simply have no taps */ }
  const result = buildTeamActivity({ users: usersRes.data || [], events, leads, taps, weeks: span, from: ranged ? from : "", to: ranged ? to : "" });
  // The per-person totals the Review queues tab calls "User activity", shown here too:
  // claimed, disconnected, suggestions sent and distinct searches run. Best effort.
  try {
    result.userActivity = await getUserActivitySummary(supabase);
  } catch (err) {
    console.log("[adminRepo] user activity unavailable: " + err.message);
    result.userActivity = [];
  }
  return result;
}

// How far claimed leads get: claimed, contacted, meeting booked, meeting held, onboarded.
// `days` limits it to leads claimed in the last N days (0 = all time). See lib/funnel.js.
export async function getFunnel(supabase, { days = 90, from = "", to = "" } = {}) {
  const span = Math.min(Math.max(Math.round(Number(days)) || 0, 0), 3650);
  const usersRes = await supabase.from("app_users").select("id, username, display_name");
  if (usersRes.error) throw httpError(500, "Failed to load users: " + usersRes.error.message);

  const columns = "claimed_by, claimed_at, status, notes, specialty, state, is_disconnected";
  let leads;
  try {
    leads = await fetchAllRows(() => supabase.from("leads").select(columns + ", meeting_at").not("claimed_by", "is", null), "leads", true);
  } catch {
    leads = await fetchAllRows(() => supabase.from("leads").select(columns).not("claimed_by", "is", null), "leads", true); // before sql/020
  }
  const ranged = isDay(from) && isDay(to) && from <= to;
  if (ranged) return buildFunnel({ leads, users: usersRes.data || [], sinceMs: Date.parse(`${from}T00:00:00Z`), untilMs: Date.parse(`${to}T00:00:00Z`) + 86_400_000 });
  return buildFunnel({ leads, users: usersRes.data || [], sinceMs: span ? Date.now() - span * 86_400_000 : 0 });
}

// Every active claimed lead, optionally one rep's, in the same shape the Claimed view uses,
// for the admin "Export CSV". The browser builds the file.
export async function getLeadsForExport(supabase, { userId = "" } = {}) {
  const users = await supabase.from("app_users").select("id, display_name");
  if (users.error) throw httpError(500, "Failed to load users: " + users.error.message);
  const names = new Map((users.data || []).map((u) => [u.id, u.display_name]));
  const rows = await fetchAllRows(() => {
    let q = supabase.from("leads").select("*").eq("is_disconnected", false).not("claimed_by", "is", null).order("claimed_at", { ascending: false }).order("id");
    if (userId) q = q.eq("claimed_by", userId);
    return q;
  }, "leads");
  return rows.map((row) => toLeadDTO(row, names.get(row.claimed_by) || ""));
}

// ---- status cleanup ---------------------------------------------------------------------
// Every distinct spelling of a status in use, with how many leads carry it and what it should
// probably become (see lib/statuses.js). Read-only.
export async function getStatusCleanup(supabase) {
  const rows = await fetchAllRows(() => supabase.from("leads").select("status"), "statuses", true);
  const counts = new Map();
  rows.forEach((r) => { const s = String(r.status ?? "").trim(); if (s) counts.set(s, (counts.get(s) || 0) + 1); });
  return { statuses: statusCleanupRows(counts), canonical: CANONICAL_STATUSES, totalLeads: rows.length };
}

const MAX_MERGES = 100;
const MAX_UNDO_ROWS = 20000;

// merges: [{ from: "<status exactly as stored>", to: "<status it becomes>" }].
// Changes only the status text of the leads that carry `from` (not who owns them, not their
// last-updated time) and returns every lead changed with its old status, so it can be undone.
export async function applyStatusMerges(supabase, merges) {
  if (!Array.isArray(merges) || merges.length === 0) throw httpError(400, "Nothing to change");
  if (merges.length > MAX_MERGES) throw httpError(400, `At most ${MAX_MERGES} changes at a time`);

  const plan = merges.map((m) => {
    const from = String(m && m.from != null ? m.from : "");
    const to = normalizeStatus(m && m.to);
    if (!from.trim()) throw httpError(400, "A change is missing the status to change");
    if (cleanStatus(from) === "disconnected" || cleanStatus(to) === "disconnected") throw httpError(400, "Disconnected is a move, not a status: use Send to Disconnected");
    if (!to || isJunkStatus(to)) throw httpError(400, `"${m && m.to}" isn't a usable status to change "${from}" into`);
    return { from, to };
  });

  const changed = [];
  const summary = [];
  for (const { from, to } of plan) {
    if (from === to) continue;
    const affected = await fetchAllRows(() => supabase.from("leads").select("npi").eq("status", from), `leads with status "${from}"`, true);
    if (affected.length === 0) { summary.push({ from, to, leads: 0 }); continue; }
    const { error } = await supabase.from("leads").update({ status: to }).eq("status", from);
    if (error) throw httpError(500, `Failed to change "${from}" to "${to}": ` + error.message);
    summary.push({ from, to, leads: affected.length });
    affected.forEach((r) => { if (changed.length < MAX_UNDO_ROWS) changed.push({ npi: String(r.npi), from, to }); });
  }
  return { summary, changed, leadsChanged: summary.reduce((n, s) => n + s.leads, 0) };
}

// ---- App insights (super admin) ---------------------------------------------------------
// Everything the dashboard shows, from what the app already records. Each source is best
// effort: one that is missing or slow leaves its part empty instead of failing the page.
// What to tell the reader about a failed read: the Cloudflare per-request cap gets its own plain wording.
function reason(err) {
  const text = String((err && err.message) || "");
  if (/too many subrequests/i.test(text)) return "reached Cloudflare's limit on requests per call (50 on the free plan): choose a shorter period, or upgrade the Cloudflare plan";
  return text.slice(0, 160);
}

// A source that can't be read leaves its part empty, but it is no longer SILENT about it: the reason is added to
// `problems`, which the dashboard shows, so an empty list can't pass for "nothing happened".
async function tryRows(factory, context, byId = true, problems = null) {
  try { return await fetchAllRows(factory, context, byId); } catch (err) {
    console.log(`[adminRepo] insights: ${context} unavailable: ${err.message}`);
    if (problems) problems.push({ source: context, message: reason(err) });
    return [];
  }
}

// null = could not count. A table that isn't installed yet is not a problem; anything else is reported.
async function tryCount(factory, context = "", problems = null) {
  try {
    const { count, error } = await factory();
    if (error) {
      const missing = error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message || "");
      if (problems && !missing) problems.push({ source: context, message: String(error.message || "").slice(0, 160) });
      return null;
    }
    return count || 0;
  } catch (err) {
    if (problems) problems.push({ source: context, message: reason(err) });
    return null;
  }
}

// Suggestions with their done flag (sql/055). Before that file is run the column is missing: read them without it
// (all open) and say nothing, since that is expected rather than a failure.
async function readSuggestionRows(supabase, problems) {
  const read = (columns, list) => tryRows(() => supabase.from("suggestions").select(columns, { count: "exact" }).order("created_at", { ascending: false }), "suggestions", true, list);
  const trial = [];
  const withDone = await read("id, text, submitted_by, created_at, done_at", trial);
  if (!trial.length) return withDone;
  return read("id, text, submitted_by, created_at", problems);
}

export async function getInsights(supabase, systemInfo, { days = 28 } = {}) {
  const span = Math.min(Math.max(Math.round(Number(days)) || 28, 7), 90);
  const since = new Date(Date.now() - (span + 1) * 86_400_000).toISOString();

  let users = [];
  for (const columns of ["id, username, display_name, is_admin, is_super_admin, disabled_at", "id, username, display_name, is_admin, disabled_at", "id, username, display_name, is_admin"]) {
    const res = await supabase.from("app_users").select(columns);
    if (!res.error) { users = res.data || []; break; }
  }
  if (!users.length) throw httpError(500, "Failed to load users for the insights");
  const nameById = new Map(users.map((u) => [u.id, u.display_name || u.username]));

  const problems = [];
  const [claimEvents, taps, leads, suggestionRows, badNumbers, searches, matchReviews, providerChanges, sentNotes, eventsProbe, callRecords, intel, winRows, lastTapOf] = await Promise.all([
    tryRows(() => supabase.from("lead_ownership_events").select("event_type, to_user_id, created_at", { count: "exact" }).eq("event_type", "claimed").gte("created_at", since), "claim history", true, problems),
    tryRows(() => supabase.from("call_taps").select("user_id, npi, tapped_at", { count: "exact" }).gte("tapped_at", since), "phone taps", true, problems),
    tryRows(() => supabase.from("leads").select("npi, company_name, claimed_by, claimed_at, is_disconnected, notes, reminder_at, meeting_at, status, status_updated_at, specialty, state", { count: "exact" }).not("claimed_by", "is", null), "leads", true, problems),
    readSuggestionRows(supabase, problems),
    tryRows(() => supabase.from("bad_numbers").select("reason, flagged_at, cleared_at", { count: "exact" }), "bad numbers", true, problems),
    tryRows(() => supabase.from("search_progress").select("user_id, updated_at", { count: "exact" }), "search activity", false, problems),
    tryCount(() => supabase.from("identity_review_queue").select("*", { count: "exact", head: true }), "possible duplicates", problems),
    tryCount(() => supabase.from("provider_change_queue").select("*", { count: "exact", head: true }), "provider changes", problems),
    tryRows(() => supabase.from("buddy_notes").select("to_user_id, body, created_at", { count: "exact" }).not("to_user_id", "is", null).gte("created_at", new Date(Date.now() - 7 * 86_400_000).toISOString()), "sent notes", true, problems),
    tryCount(() => supabase.from("app_events").select("*", { count: "exact", head: true }), "event log", problems),
    // sql/050: why leads said no. Empty until that file is run.
    // sql/053: the phone system's calls in the period. Empty until that file is run and a log is imported.
    tryRows(() => supabase.from("call_records").select("called_at, agent, duration_sec, disposition", { count: "exact" }).gte("called_at", since), "phone system calls", false, problems),
    tryRows(() => supabase.from("lead_intel").select("npi, objection, current_biller", { count: "exact" }).or("objection.not.is.null,current_biller.not.is.null"), "call intel", false, problems),
    // sql/056; without it this is empty and Insights simply shows nothing for it.
    tryRows(() => supabase.from("lead_intel").select("npi, win_reason", { count: "exact" }).not("win_reason", "is", null), "win reasons", false, []),
    // Taps from before the period, so a lead called back then is not "never called". Null without sql/069.
    claimedLastTaps(supabase),
  ]);
  // 'not_installed' = sql/046 isn't there (the dashboard says events aren't being collected yet); 'failed' = it is, but
  // could not be read just now (the dashboard says so, instead of showing "no errors"); 'ok' otherwise.
  // Read in id order, which never moves while events keep arriving; newest-first paging shifted under the reader.
  let appEvents = null;
  let eventsStatus = "not_installed";
  if (eventsProbe === null) {
    if (problems.some((p) => p.source === "event log")) eventsStatus = "failed";
  } else {
    const read = () => fetchAllRows(() => supabase.from("app_events").select("user_id, kind, name, status, ms, result_count, detail, created_at", { count: "exact" }).gte("created_at", since), "events", true);
    try {
      try { appEvents = await read(); } catch { await new Promise((resolve) => setTimeout(resolve, 500)); appEvents = await read(); }
      eventsStatus = "ok";
    } catch (err) {
      console.log(`[adminRepo] insights: events unavailable: ${err.message}`);
      problems.push({ source: "event log", message: reason(err) });
      appEvents = null;
      eventsStatus = "failed";
    }
  }

  const out = buildInsights({
    users, claimEvents, taps, leads, badNumbers, searches,
    suggestions: suggestionRows.map((s) => ({ ...s, submitted_by_name: nameById.get(s.submitted_by) || "" })),
    queues: { matchReviews, providerChanges },
    system: systemInfo, days: span, events: appEvents, intel, winRows, callRecords, lastTapOf,
  });
  out.problems = problems;
  out.eventsStatus = eventsStatus;
  // When each person last got a note, so the dashboard doesn't invite sending a second one on top.
  const lastNote = new Map();
  for (const n of sentNotes) {
    const at = Date.parse(n.created_at);
    if (at > (lastNote.get(n.to_user_id) || 0)) lastNote.set(n.to_user_id, at);
  }
  out.nudges = out.nudges.map((n) => ({ ...n, lastNoteAt: lastNote.has(n.userId) ? new Date(lastNote.get(n.userId)).toISOString() : null }));
  return out;
}

// A note from the super admin to one person, shown by the avatar. Refuses to send the same words twice in
// three days (a double click, or a second admin doing the same thing).
export async function sendNudge(supabase, session, { userId, body }, now = new Date()) {
  const text = String(body || "").trim();
  if (!userId) throw httpError(400, "Choose who the note is for");
  if (!text) throw httpError(400, "Write the note first");
  const recent = await supabase.from("buddy_notes").select("id").eq("to_user_id", userId).eq("body", text)
    .is("retired_at", null).gte("created_at", new Date(now.getTime() - 3 * 86_400_000).toISOString()).limit(1);
  if (!recent.error && (recent.data || []).length) throw httpError(409, "That exact note was already sent in the last 3 days");
  return createNote(supabase, session, { toUserId: userId, body: text, expiresDays: 3 }, now);
}


/* ---------- stale leads: list, and hand back to Prospect ---------- */

export const STALE_COLUMNS = "id, npi, company_name, state, specialty, claimed_by, claimed_at, status, status_updated_at, notes, reminder_at, meeting_at, meeting_duration_min, is_disconnected, group_id";

async function staleRows(supabase, extra) {
  return fetchAllRows(() => {
    let q = supabase.from("leads").select(STALE_COLUMNS, { count: "exact" }).not("claimed_by", "is", null).eq("is_disconnected", false);
    if (extra) q = extra(q);
    return q;
  }, "claimed leads", true);
}

async function userNames(supabase) {
  return (await ownersNow(supabase)).names;
}

// Everyone's name, and whose account is turned off (sql/026; nobody's without it).
export async function ownersNow(supabase) {
  let res = await supabase.from("app_users").select("id, display_name, username, disabled_at");
  if (res.error) res = await supabase.from("app_users").select("id, display_name, username");
  const people = res.data || [];
  return { names: new Map(people.map((u) => [u.id, u.display_name || u.username])), off: new Set(people.filter((u) => u.disabled_at).map((u) => u.id)) };
}

// When each of these leads' numbers was last tapped. Taps need sql/029; without them only the call log counts.
// Every claimed lead's last tap, in one request (sql/069), or null when that isn't installed.
export async function claimedLastTaps(supabase) {
  try {
    const { data, error } = await supabase.rpc("claimed_lead_last_taps");
    return error || !data ? null : new Map(Object.entries(data));
  } catch {
    return null;
  }
}

const TAP_CHUNK = 400;
export async function tapsOn(supabase, npis) {
  const chunks = [];
  for (let i = 0; i < npis.length; i += TAP_CHUNK) chunks.push(npis.slice(i, i + TAP_CHUNK));
  const read = (chunk) => fetchAllRows(() => supabase.from("call_taps").select("npi, tapped_at", { count: "exact" }).in("npi", chunk), "phone taps", true);
  try {
    return lastTaps((await Promise.all(chunks.map(read))).flat());
  } catch (err) {
    console.log("[adminRepo] old leads: phone taps unavailable: " + err.message);
    return new Map();
  }
}

// The leads an admin ticked (rows), and with them the other claimed leads of the same businesses (all): one of those can
// be the reason a ticked lead stays with its rep.
async function tickedRows(supabase, npis) {
  const [rows, names] = await Promise.all([staleRows(supabase, (q) => q.in("npi", npis)), userNames(supabase)]);
  const groups = [...new Set(rows.map((r) => r.group_id).filter(Boolean))];
  const chunks = [];
  for (let i = 0; i < groups.length; i += ID_CHUNK) chunks.push(groups.slice(i, i + ID_CHUNK));
  const mates = (await Promise.all(chunks.map((chunk) => staleRows(supabase, (q) => q.in("group_id", chunk))))).flat();
  const all = [...new Map([...rows, ...mates].map((r) => [r.id, r])).values()];
  return { rows, all, names, taps: await tapsOn(supabase, [...new Set(all.map((r) => String(r.npi)))]) };
}

// Requests to the database one action may spend on writing. A Worker call is allowed 50 in all on the free plan, and
// each lead with a call log needs its own. What does not fit is sent back as `remaining`, and the page asks again.
const WRITE_BUDGET = 36;
const ID_CHUNK = 100;

// The writes that put `entry(row)` on top of each lead's call log: one for each lead that has a log, and one for up to
// 100 leads with an empty log and the same entry. extra: other columns to set at the same time.
export function noteWrites(supabase, rows, entry, extra = {}, guard = (q) => q) {
  const writes = [];
  const bare = new Map();
  for (const row of rows) {
    const line = entry(row);
    if (row.notes) {
      const old = String(row.notes).trim();
      writes.push({ rows: [row], run: () => guard(supabase.from("leads").update({ ...extra, notes: old ? `${line}\n${old}` : line }, { count: "exact" }).eq("id", row.id), row) });
    } else {
      const key = `${row.claimed_by}|${line}`;
      bare.set(key, [...(bare.get(key) || []), row]);
    }
  }
  for (const same of bare.values()) {
    for (let i = 0; i < same.length; i += ID_CHUNK) {
      const part = same.slice(i, i + ID_CHUNK);
      // Only while the log is still empty: a note written a moment ago is never replaced.
      writes.push({ rows: part, run: () => guard(supabase.from("leads").update({ ...extra, notes: entry(part[0]) }, { count: "exact" }).in("id", part.map((r) => r.id)).or('notes.is.null,notes.eq.""'), part[0]) });
    }
  }
  return writes;
}

// all: every old lead, so the page's numbers and its list are the same leads. Without it, the first LIST_CAP.
export async function getStaleLeads(supabase, { days, all = false, now = Date.now() } = {}) {
  const span = cleanDays(days);
  const [rows, { names, off }] = await Promise.all([staleRows(supabase), ownersNow(supabase)]);
  const cap = all ? Infinity : undefined;
  const maybe = buildStaleList(rows, names, now, span, { cap: Infinity }).items.map((i) => i.npi);
  return buildStaleList(rows, names, now, span, { taps: (await claimedLastTaps(supabase)) || await tapsOn(supabase, maybe), off, cap });
}

// Returns the ticked stale leads to Prospect, using the same release function a rep's own "Return to Prospect" uses
// (sql/013): the row stays, its history stays, and a 'released' event is written. A second event records that an admin
// did it and why, so the history does not read as the owner's own choice. Leads that were worked since the list was
// loaded are left alone.
export async function handBackStaleLeads(supabase, session, { npis, days } = {}, now = Date.now()) {
  const list = [...new Set((npis || []).map(String).filter(Boolean))];
  if (!list.length) throw httpError(400, "Tick at least one lead.");
  if (list.length > HAND_BACK_CAP) throw httpError(400, `Hand back up to ${HAND_BACK_CAP} leads at a time.`);
  const span = cleanDays(days);
  const { rows, all, names, taps } = await tickedRows(supabase, list);
  const { byOwner, kept } = pickHandBack(all, list, names, now, span, taps);

  let returned = 0;
  const events = [];
  for (const [ownerId, ownerNpis] of byOwner) {
    const res = await supabase.rpc("release_claimed_leads", { p_user_id: ownerId, p_npis: ownerNpis });
    if (res.error) {
      if (/release_claimed_leads/.test(res.error.message || "") && /could not find|does not exist/i.test(res.error.message || "")) {
        throw httpError(503, "Returning leads to Prospect isn't installed yet. Run sql/013_release_claimed_leads.sql in Supabase, then try again.");
      }
      throw httpError(500, "Failed to hand the leads back: " + res.error.message);
    }
    const releasedNpis = ownerNpis.filter((n) => !((res.data && res.data.not_found) || []).includes(n));
    returned += releasedNpis.length;
    for (const row of rows.filter((r) => releasedNpis.includes(String(r.npi)) && r.claimed_by === ownerId)) {
      events.push({
        lead_id: row.id, npi: row.npi, group_id: row.group_id || null, event_type: "released",
        from_user_id: ownerId, to_user_id: null, approved_by: session.id,
        reason: `Handed back by an admin: no activity for ${span}+ days`, source: "admin_stale_handback",
        metadata: { company_name: row.company_name, admin: session.displayName || session.username || "", days: span },
      });
    }
  }
  if (events.length) {
    const log = await supabase.from("lead_ownership_events").insert(events);
    if (log.error) console.log("[adminRepo] stale hand-back event not written: " + log.error.message);
  }
  return { returned, leftAlone: kept };
}

// Moves the ticked stale leads to another rep. The move itself is the one the Ownership conflicts screen uses
// (resolve_ownership_conflict, sql/005): atomic, one 'reassigned' event per lead with the admin and the reason, and the
// whole business group goes together so it is never split between two reps. status, notes and claimed_at are untouched,
// so a dated note line is added to each moved lead: the new owner sees why it arrived, and it starts a fresh quiet clock.
// A lead with no business group cannot be moved this way and is left where it is.
export async function reassignStaleLeads(supabase, session, { npis, toUserId, days } = {}, now = Date.now()) {
  const list = [...new Set((npis || []).map(String).filter(Boolean))];
  if (!list.length) throw httpError(400, "Tick at least one lead.");
  if (list.length > HAND_BACK_CAP) throw httpError(400, `Reassign up to ${HAND_BACK_CAP} leads at a time.`);
  if (!toUserId) throw httpError(400, "Choose who should get these leads.");
  const target = await supabase.from("app_users").select("id, display_name, username, disabled_at").eq("id", toUserId).maybeSingle();
  if (target.error && /disabled_at/.test(target.error.message || "")) {
    // sql/026 not installed: no accounts can be disabled, so only existence needs checking.
    const plain = await supabase.from("app_users").select("id, display_name, username").eq("id", toUserId).maybeSingle();
    if (!plain.data) throw httpError(404, "That user does not exist.");
    target.data = plain.data; target.error = null;
  }
  if (target.error) throw httpError(500, "Failed to look up the user: " + target.error.message);
  if (!target.data) throw httpError(404, "That user does not exist.");
  if (target.data.disabled_at) throw httpError(400, "That account is disabled. Choose someone active.");

  const span = cleanDays(days);
  const { rows, all, names, taps } = await tickedRows(supabase, list);
  const { byOwner, kept } = pickHandBack(all, list, names, now, span, taps);
  const stale = new Set([...byOwner.values()].flat());
  const eligible = rows.filter((r) => stale.has(String(r.npi)) && r.claimed_by !== toUserId);
  const toName = target.data.display_name || target.data.username;

  const byGroup = new Map();
  let noGroup = 0;
  for (const r of eligible) {
    if (!r.group_id) { noGroup += 1; continue; }
    if (!byGroup.has(r.group_id)) byGroup.set(r.group_id, []);
    byGroup.get(r.group_id).push(r);
  }

  const adminName = session.displayName || session.username || "An admin";
  const stamp = new Date(now).toISOString().slice(0, 16).replace("T", " ");
  const entry = (row) => `${stamp} — ${adminName}: Reassigned by ${adminName} from ${names.get(row.claimed_by) || "the previous owner"}. It had been quiet for ${span}+ days.`;
  let reassigned = 0;
  let alsoMoved = 0; // leads of the same businesses that were not ticked
  let skipped = 0;
  let spent = 0;
  const remaining = [];
  for (const [groupId, groupRows] of byGroup) {
    const cost = 1 + noteWrites(supabase, groupRows, entry).length;
    if (spent && spent + cost > WRITE_BUDGET) { remaining.push(...groupRows.map((r) => String(r.npi))); continue; }
    spent += cost;
    const res = await supabase.rpc("resolve_ownership_conflict", {
      p_group_id: groupId, p_to_user_id: toUserId, p_approved_by: session.id,
      p_reason: `Reassigned by an admin: no activity for ${span}+ days`,
    });
    if (res.error) {
      if (/resolve_ownership_conflict/.test(res.error.message || "") && /could not find|does not exist/i.test(res.error.message || "")) {
        throw httpError(503, "Moving leads between reps isn't installed yet. Run sql/005_ownership_conflict_resolution.sql in Supabase, then try again.");
      }
      throw httpError(500, "Failed to reassign the leads: " + res.error.message);
    }
    const moved = new Set(((res.data && res.data.moved) || []).map((m) => String(m.npi)));
    reassigned += moved.size;
    skipped += ((res.data && res.data.skipped) || []).length;
    alsoMoved += [...moved].filter((npi) => !stale.has(npi)).length;
    for (const write of noteWrites(supabase, groupRows.filter((r) => moved.has(String(r.npi))), entry)) {
      const upd = await write.run();
      if (upd.error) console.log("[adminRepo] reassign note not written: " + upd.error.message);
    }
  }
  return { reassigned, alsoMoved, leftAlone: kept + (stale.size - eligible.length), noGroup, skipped, to: toName, ...(remaining.length ? { remaining } : {}) };
}

// ---- someone is leaving: what happens to their leads ----
// Interested, meetings, contracts, clients and anyone who said no stay under their name (leaverPlan). The rest can go
// back to Prospect or to another rep, in lots: every answer says how many are left, and the page asks again.

const LEAVER_LOT = 200;
const LEAVER_GROUPS = 24;

async function planFor(supabase, userId, now) {
  if (!userId) throw httpError(400, "Choose whose leads.");
  const [rows, { names, off }, taps] = await Promise.all([staleRows(supabase), ownersNow(supabase), claimedLastTaps(supabase)]);
  if (!names.has(userId)) throw httpError(404, "That user does not exist.");
  const mine = rows.filter((r) => r.claimed_by === userId).map((r) => String(r.npi));
  return { names, off, plan: leaverPlan(rows, userId, taps || await tapsOn(supabase, mine), now) };
}

export async function getLeaverLeads(supabase, userId, now = Date.now()) {
  const { plan } = await planFor(supabase, userId, now);
  return { total: plan.total, stay: plan.stay, never: plan.never, tried: plan.tried, canGive: plan.move.filter((r) => r.group_id).length };
}

export async function moveLeaverLeads(supabase, session, { id, action, toUserId } = {}, now = Date.now()) {
  if (action !== "return" && action !== "give") throw httpError(400, "Choose what should happen to the leads.");
  if (String(id) === String(session.id)) throw httpError(400, "These are your own leads. Return them from Claimed leads instead.");
  const { names, off, plan } = await planFor(supabase, id, now);
  const from = names.get(id);
  const adminName = session.displayName || session.username || "An admin";
  if (action === "return") {
    const lot = plan.move.slice(0, LEAVER_LOT);
    if (!lot.length) return { moved: 0, left: 0 };
    const res = await supabase.rpc("release_claimed_leads", { p_user_id: id, p_npis: lot.map((r) => String(r.npi)) });
    if (res.error) throw httpError(500, "Failed to put the leads back: " + res.error.message);
    const missed = new Set(((res.data && res.data.not_found) || []).map(String));
    const done = lot.filter((r) => !missed.has(String(r.npi)));
    if (done.length) {
      const log = await supabase.from("lead_ownership_events").insert(done.map((row) => ({
        lead_id: row.id, npi: row.npi, group_id: row.group_id || null, event_type: "released", from_user_id: id, to_user_id: null,
        approved_by: session.id, reason: `Put back in Prospect by an admin: ${from} left the team`, source: "admin_leaver",
        metadata: { company_name: row.company_name, admin: adminName },
      })));
      if (log.error) console.log("[adminRepo] leaver event not written: " + log.error.message);
    }
    return { moved: done.length, left: done.length ? plan.move.length - done.length : 0 };
  }
  if (!names.has(toUserId) || toUserId === id) throw httpError(400, "Choose who should get these leads.");
  if (off.has(toUserId)) throw httpError(400, "That account is turned off. Choose someone active.");
  // A lead with no business group can't be given this way (sql/005 moves whole groups), so it stays.
  const groups = new Map();
  for (const r of plan.move) if (r.group_id) groups.set(r.group_id, [...(groups.get(r.group_id) || []), r]);
  const stamp = new Date(now).toISOString().slice(0, 16).replace("T", " ");
  const entry = () => `${stamp} — ${adminName}: Reassigned by ${adminName} from ${from}, who left the team.`;
  const lot = [];
  for (const [groupId, rows] of groups) {
    if (lot.length >= LEAVER_GROUPS) break;
    if (lot.length && lot.length + 1 + noteWrites(supabase, [...lot.flatMap((g) => g.rows), ...rows], entry).length > WRITE_BUDGET) break;
    lot.push({ groupId, rows });
  }
  const movedNpis = new Set();
  let failed = "";
  for (const { groupId } of lot) {
    const res = await supabase.rpc("resolve_ownership_conflict", { p_group_id: groupId, p_to_user_id: toUserId, p_approved_by: session.id, p_reason: `Reassigned by an admin: ${from} left the team` });
    if (res.error) { failed = res.error.message; break; }
    ((res.data && res.data.moved) || []).forEach((m) => movedNpis.add(String(m.npi)));
  }
  // The notes are written even when a move failed partway, so every lead that did move says why.
  for (const write of noteWrites(supabase, lot.flatMap((g) => g.rows).filter((r) => movedNpis.has(String(r.npi))), entry)) {
    const upd = await write.run();
    if (upd.error) console.log("[adminRepo] leaver note not written: " + upd.error.message);
  }
  if (failed && !movedNpis.size) throw httpError(500, "Failed to give the leads: " + failed);
  const canGive = [...groups.values()].reduce((n, rows) => n + rows.length, 0);
  return { moved: movedNpis.size, left: movedNpis.size ? canGive - movedNpis.size : 0, to: names.get(toUserId) };
}

// Sends the ticked stale leads to Disconnected, the same state a rep's own "Move to Disconnected" gives (is_disconnected,
// status "disconnected"), for leads that cannot be reached or are not worth another try. Only leads still stale right now
// are touched. A dated note line records that an admin did it and why; it is context, not a call.
export async function disconnectStaleLeads(supabase, session, { npis, days } = {}, now = Date.now()) {
  const list = [...new Set((npis || []).map(String).filter(Boolean))];
  if (!list.length) throw httpError(400, "Tick at least one lead.");
  if (list.length > HAND_BACK_CAP) throw httpError(400, `Send up to ${HAND_BACK_CAP} leads at a time.`);
  const span = cleanDays(days);
  const { rows, all, names, taps } = await tickedRows(supabase, list);
  const { byOwner, kept } = pickHandBack(all, list, names, now, span, taps);
  const stale = new Set([...byOwner.values()].flat());
  const adminName = session.displayName || session.username || "An admin";
  const stamp = new Date(now).toISOString().slice(0, 16).replace("T", " ");
  const writes = noteWrites(supabase, rows.filter((r) => stale.has(String(r.npi))),
    () => `${stamp} — ${adminName}: Disconnected by ${adminName}. No activity for ${span}+ days.`,
    { is_disconnected: true, status: "disconnected", status_updated_by: session.id, status_updated_at: new Date(now).toISOString() },
    (q, row) => q.eq("is_disconnected", false).eq("claimed_by", row.claimed_by));
  let disconnected = 0;
  let changedSince = 0;
  for (const write of writes.slice(0, WRITE_BUDGET)) {
    const upd = await write.run();
    if (upd.error) throw httpError(500, "Failed to disconnect a lead: " + upd.error.message);
    const n = Number.isFinite(upd.count) ? upd.count : write.rows.length;
    disconnected += n;
    changedSince += write.rows.length - n;
  }
  const remaining = writes.slice(WRITE_BUDGET).flatMap((w) => w.rows.map((r) => String(r.npi)));
  return { disconnected, leftAlone: kept + changedSince, ...(remaining.length ? { remaining } : {}) };
}
