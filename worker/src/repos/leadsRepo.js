// Replaces appscript/services/SheetsStore.js's lead-tracking half (the
// "Claimed - <Name>" / "Disconnected" tabs) with real queries against the
// `leads` table. One table, `claimed_by` + `is_disconnected` replacing the
// old per-teammate-tab-plus-shared-Disconnected-tab layout entirely -- see
// MIGRATION_TO_VERCEL_SUPABASE.md's schema notes for why.
import { createCompany } from "../lib/companyModel.js";
import { enumerationDatesFor } from "./enumerationRepo.js";
import { revocationsAmong } from "./revocationsRepo.js";
import { maListingsAmong } from "./maListingsRepo.js";
import { supplierProductsAmong } from "./supplierProductsRepo.js";
import { classifyRole } from "../lib/roleClassifier.js";
import { findUserByUsernameExact } from "../lib/users.js";
import { normalizeMeetingInput } from "../lib/meetings.js";
import { noteKind, parseNoteLines } from "../lib/teamActivity.js";
import { classifyResult } from "../lib/bestTimes.js";
import { SORTS, buildTodayView, chunkIntoGroupPages, quietDaysOf } from "../lib/leadView.js";
import { cleanStatus, isJunkStatus, normalizeStatus, statusOptions } from "../lib/statuses.js";
import { lastTaps } from "../lib/staleLeads.js";
import { announceWin } from "./buddyRepo.js";

const DEFAULT_STATUSES = ["new", "called", "voicemail", "interested", "not interested", "do not call"];
const MAX_STATUS_LENGTH = 40;

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// DB row -> the shape the frontend already expects (same field names
// listClaimedLeads used to return from the Sheets version).
// "That SQL file hasn't been run yet." PostgREST answers PGRST202 for a
// function it can't find; Postgres itself answers 42883, which is what a
// direct connection (and the local PGlite the SQL tests run on) reports.
function isMissingFunction(error) {
  if (!error) return false;
  if (error.code === "PGRST202" || error.code === "42883") return true;
  return /Could not find the function|^function [\w."]+\(.*\) does not exist/i.test(error.message || "");
}

export function toLeadDTO(row, claimedByDisplayName) {
  const statusUpdatedAt = row.status_updated_at || "";
  const claimedAt = row.claimed_at || "";
  const quietDays = quietDaysOf({
    status: row.status, meetingAt: row.meeting_at, meetingDurationMin: row.meeting_duration_min, reminderAt: row.reminder_at,
    lastUpdated: statusUpdatedAt || claimedAt, claimedAt, notes: row.notes,
  }, Date.now());
  return {
    npi: row.npi,
    name: row.company_name,
    addressLine1: row.address_line1,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    taxonomy: row.specialty,
    website: row.website,
    email: row.email,
    contactName: row.contact_name,
    contactTitle: row.contact_title,
    contactRole: row.contact_role,
    contactSource: row.contact_source,
    additionalContacts: row.additional_contacts_found,
    contactPhone: row.contact_phone,
    companyPhone: row.phone,
    rating: row.rating,
    sources: row.data_sources,
    medicareClaims: row.medicare_claims,
    medicareBeneficiaries: row.medicare_beneficiaries,
    medicarePayment: row.medicare_payment,
    nppesLastUpdated: row.nppes_last_updated,
    claimedBy: claimedByDisplayName,
    claimedAt,
    status: row.status || "new",
    statusUpdatedAt,
    lastUpdated: statusUpdatedAt || claimedAt,
    quietDays,
    notes: row.notes || "",
    reminderAt: row.reminder_at || "",
    meetingAt: row.meeting_at || "",
    meetingDurationMin: row.meeting_duration_min ?? "",
    meetingRemindBeforeMin: row.meeting_remind_before_min ?? "",
    meetingEmail: row.meeting_email || "",
    meetingOpenerNotes: row.meeting_opener_notes || "",
  };
}

// Company (search-result shape, see companyModel.js) -> a fresh `leads` row.
function companyToLeadRow(company, session, { status, isDisconnected }) {
  const flat = company; // already flattened by the caller (csvExport.flattenCompany)
  const now = new Date().toISOString();
  return {
    npi: String(company.npi),
    claimed_by: session.id,
    claimed_at: now,
    company_name: flat.name,
    phone: flat.phone,
    website: flat.website,
    email: flat.email,
    address_line1: flat.addressLine1,
    city: flat.city,
    state: flat.state,
    postal_code: flat.postalCode,
    specialty: flat.taxonomy,
    contact_name: flat.contactName,
    contact_title: flat.contactTitle,
    contact_role: flat.contactRole,
    contact_source: flat.contactSource,
    additional_contacts_found: String(flat.additionalContacts ?? ""),
    rating: flat.rating === "" ? null : flat.rating,
    data_sources: flat.sources,
    medicare_claims: flat.medicareClaims === "" ? null : flat.medicareClaims,
    medicare_beneficiaries: flat.medicareBeneficiaries === "" ? null : flat.medicareBeneficiaries,
    medicare_payment: flat.medicarePayment === "" ? null : flat.medicarePayment,
    contact_phone: flat.contactPhone,
    nppes_last_updated: flat.nppesLastUpdated || null,
    status: flat.leadStatus || status,
    status_updated_by: isDisconnected ? session.id : null,
    status_updated_at: isDisconnected ? now : null,
    notes: flat.leadNotes || null,
    reminder_at: null,
    is_disconnected: isDisconnected,
    ...(flat.leadOpenerNotes ? { meeting_opener_notes: flat.leadOpenerNotes } : {}),
  };
}

// Which of these specific NPIs are already handled by ANYONE (claimed or
// disconnected) -- used to filter fresh NPPES search results, same as
// SheetsStore.getClaimedNpis. Targeted at a candidate list (one NPPES page
// at a time, <=200 NPIs) instead of scanning the whole `leads` table, which
// used to be reloaded in full on every single search request.
//
// A released lead (returned to Prospect: the row stays with claimed_by null,
// see sql/013) must NOT be filtered out -- that's the whole point of
// returning it. Disconnected rows still are, claimed or not.
export async function getClaimedNpisAmong(supabase, npis) {
  const candidates = [...new Set((npis || []).map(String).filter(Boolean))];
  const out = new Set();
  // In lots: around 1,500 at once makes an address too long to send, and a failed check lets claimed leads through.
  for (let i = 0; i < candidates.length; i += 800) {
    const { data, error } = await supabase
      .from("leads")
      .select("npi")
      .or("claimed_by.not.is.null,is_disconnected.is.true")
      .in("npi", candidates.slice(i, i + 800));
    if (error) throw httpError(500, "Failed to load claimed NPIs: " + error.message);
    (data || []).forEach((row) => out.add(String(row.npi)));
  }
  return out;
}

// npi -> { userId, by, status, at, disconnected }: who holds each of these leads, for a lookup.
export async function getHoldersAmong(supabase, npis) {
  const { data, error } = await supabase.from("leads").select("npi, claimed_by, status, status_updated_at, claimed_at, is_disconnected").in("npi", (npis || []).map(String));
  if (error) throw httpError(500, "Failed to load who holds these leads: " + error.message);
  const rows = (data || []).filter((r) => r.claimed_by || r.is_disconnected);
  const ids = [...new Set(rows.map((r) => r.claimed_by).filter(Boolean))];
  const names = new Map();
  if (ids.length) {
    const users = await supabase.from("app_users").select("id, display_name").in("id", ids);
    (users.data || []).forEach((u) => names.set(u.id, u.display_name));
  }
  return new Map(rows.map((r) => [String(r.npi), {
    userId: r.claimed_by, by: names.get(r.claimed_by) || "", status: r.status || "", at: r.status_updated_at || r.claimed_at || null, disconnected: Boolean(r.is_disconnected),
  }]));
}

// Which of these search candidates belong to an identity group that someone
// other than userId actively claims (sql/010's owned_group_npis). candidates:
// [{ npi, name, state, phone, officialFirstName, officialLastName, officialPhone }].
export async function getOwnedGroupNpisAmong(supabase, userId, candidates) {
  const list = (candidates || []).filter((c) => c && c.npi);
  if (!userId || list.length === 0) return new Set();
  const { data, error } = await supabase.rpc("owned_group_npis", { p_user_id: userId, p_candidates: list });
  if (error) throw httpError(500, "Failed to check group ownership: " + error.message);
  return new Set((data || []).map(String));
}

export async function getKnownStatuses(supabase) {
  const { data, error } = await supabase.from("leads").select("status").eq("is_disconnected", false);
  if (error) throw httpError(500, "Failed to load statuses: " + error.message);
  return statusOptions((data || []).map((row) => row.status));
}

// A plain unbounded .select("*") silently gets capped by PostgREST's own
// row limit (the project's db-max-rows setting) -- for someone with
// thousands of claimed leads that meant only the first page ever reached
// the browser, with no error, no indication anything was cut off, and no
// way for the client-side search box to find anything past it. .range()
// keeps paging until a page comes back with fewer rows than requested;
// requestSize is deliberately NOT assumed to be what actually comes back
// each page, since PostgREST enforces its own cap regardless of what a
// wider range asks for -- offset always advances by the real batch
// length, and only a genuinely empty batch ends the loop. The extra
// .order("id") is a stable tiebreaker: status_updated_at/claimed_at alone
// can tie or both be null, and without a unique final sort key, rows can
// be skipped or repeated across pages.
const CLAIMED_LEADS_PAGE_SIZE = 1000;
const MAX_CLAIMED_LEADS_PAGES = 200; // 200k+ rows even at a pessimistic 1k/page cap -- a real safety net, not an expected ceiling

async function fetchAllClaimedRows(supabase, matchColumn, matchValue, columns = "*") {
  const rows = [];
  let offset = 0;
  for (let page = 0; page < MAX_CLAIMED_LEADS_PAGES; page++) {
    const { data, error } = await supabase
      .from("leads")
      .select(columns)
      .eq(matchColumn, matchValue)
      .eq("is_disconnected", false)
      .order("status_updated_at", { ascending: false, nullsFirst: false })
      .order("claimed_at", { ascending: false })
      .order("id")
      .range(offset, offset + CLAIMED_LEADS_PAGE_SIZE - 1);
    if (error) throw httpError(500, "Failed to load claimed leads: " + error.message);
    const batch = data || [];
    rows.push(...batch);
    if (batch.length === 0) break;
    offset += batch.length;
  }
  return rows;
}

// A claimed lead is a single NPI, but one business can hold several: branch
// locations of the same organization, or NPIs an admin merged in Possible
// duplicates. sql/010 records that as the lead's identity group, so the
// Claimed view can show a rep the other locations of the business they are
// looking at. Claimed leads stay one row per NPI (unlike the Prospect view,
// which merges branches into one search result) because each branch carries
// its own status, notes and reminder.
const BRANCH_COLUMNS = "npi,company_name,address_line1,city,state,postal_code,phone,status,claimed_by,is_disconnected,group_id";
const GROUP_IDS_PER_REQUEST = 50; // keeps the ?group_id=in.(...) URL well short of any length limit

function toBranchDTO(row, ownerId) {
  const claimedBy = row.claimed_by || null;
  return {
    npi: String(row.npi),
    name: row.company_name || "",
    addressLine1: row.address_line1 || "",
    city: row.city || "",
    state: row.state || "",
    postalCode: row.postal_code || "",
    phone: row.phone || "",
    status: row.status || "new",
    // A released branch (sql/013) keeps its group membership, so a group can
    // hold NPIs nobody currently claims -- and after an admin merge or a
    // conflict resolution it can briefly hold one a teammate claims.
    ownership: row.is_disconnected ? "disconnected" : !claimedBy ? "none" : claimedBy === ownerId ? "yours" : "teammate",
  };
}

async function fetchGroupBranches(supabase, groupIds) {
  const byGroup = new Map();
  for (let i = 0; i < groupIds.length; i += GROUP_IDS_PER_REQUEST) {
    const chunk = groupIds.slice(i, i + GROUP_IDS_PER_REQUEST);
    const { data, error } = await supabase.from("leads").select(BRANCH_COLUMNS).in("group_id", chunk);
    if (error) throw new Error(error.message);
    (data || []).forEach((row) => {
      const list = byGroup.get(row.group_id) || [];
      list.push(row);
      byGroup.set(row.group_id, list);
    });
  }
  return byGroup;
}

// Degrades to plain ungrouped leads: before sql/010 there is no group_id to
// read, and a failed branch lookup is not a reason to fail the whole
// Claimed view -- the leads themselves are already in hand.
async function attachGroupBranches(supabase, rows, leads, ownerId) {
  const groupIds = [...new Set(rows.map((row) => row.group_id).filter(Boolean))];
  if (groupIds.length === 0) return leads;
  let byGroup;
  try {
    byGroup = await fetchGroupBranches(supabase, groupIds);
  } catch (err) {
    console.log("[leadsRepo] Branch lookup failed: " + err.message);
    return leads;
  }
  leads.forEach((lead, index) => {
    const groupId = rows[index].group_id;
    if (!groupId) return;
    const branches = (byGroup.get(groupId) || [])
      .filter((row) => String(row.npi) !== String(lead.npi))
      .map((row) => toBranchDTO(row, ownerId))
      .sort((a, b) => a.name.localeCompare(b.name) || a.npi.localeCompare(b.npi));
    lead.groupId = groupId;
    if (branches.length > 0) lead.branches = branches;
  });
  return leads;
}

// What the last NPPES refresh changed about this rep's leads (sql/015):
// one pending alert per lead, so the Claimed view can flag the ones whose
// provider moved. Degrades to no flags when 015 isn't installed.
async function attachProviderChanges(supabase, leads, ownerId) {
  const { data, error } = await supabase
    .from("provider_change_queue")
    .select("npi, changes, group_review, created_at")
    .eq("owner_user_id", ownerId);
  if (error) {
    console.log("[leadsRepo] Provider change lookup failed: " + error.message);
    return leads;
  }
  if (!data || data.length === 0) return leads;

  // A lead can have more than one open alert (a registry change and a Medicare revocation, say): show them all.
  const byNpi = new Map();
  data.forEach((row) => byNpi.set(String(row.npi), [...(byNpi.get(String(row.npi)) || []), row]));
  leads.forEach((lead) => {
    const rows = byNpi.get(String(lead.npi));
    if (!rows) return;
    lead.providerChange = {
      changedAt: rows.map((row) => row.created_at || "").sort().pop(),
      groupReview: rows.some((row) => row.group_review === true),
      fields: [...new Set(rows.flatMap((row) => (row.changes || []).map((change) => change.field)))],
    };
  });
  return leads;
}

// Always scoped to the caller's own leads -- same privacy boundary
// Code.js's leads/list enforced (session.displayName, never a raw param).
export async function listClaimedLeads(supabase, session) {
  const rows = await fetchAllClaimedRows(supabase, "claimed_by", session.id);
  const leads = rows.map((row) => toLeadDTO(row, session.displayName));
  await attachGroupBranches(supabase, rows, leads, session.id);
  return attachProviderChanges(supabase, leads, session.id);
}

// Admin-only escape hatch from listClaimedLeads' own-session scoping --
// callers MUST check session.isAdmin themselves before calling this (see
// index.js's /admin routes). displayName is passed in separately since,
// unlike listClaimedLeads, there's no session to pull it from.
// Only what that window shows: whole leads with every branch came to 9.5 MB for the longest list.
const VIEW_FIELDS = ["npi", "name", "city", "state", "contactName", "contactPhone", "companyPhone", "taxonomy", "status", "claimedAt"];
export async function listClaimedLeadsForUser(supabase, userId, displayName) {
  const rows = await fetchAllClaimedRows(supabase, "claimed_by", userId);
  return rows.map((row) => {
    const lead = toLeadDTO(row, displayName);
    return Object.fromEntries(VIEW_FIELDS.map((key) => [key, lead[key]]));
  });
}

// Same shape/scoping as listClaimedLeads, just narrowed to a checked
// subset -- used by the Claimed leads view's own "Export to Sheet" button.
export async function getClaimedLeadsByNpis(supabase, npis, session) {
  const wanted = [...new Set((npis || []).map(String).filter(Boolean))];
  if (wanted.length === 0) return [];
  const { data, error } = await supabase
    .from("leads")
    .select("*")
    .eq("claimed_by", session.id)
    .eq("is_disconnected", false)
    .in("npi", wanted);
  if (error) throw httpError(500, "Failed to load claimed leads: " + error.message);
  return (data || []).map((row) => toLeadDTO(row, session.displayName));
}

// The identity signals claim_leads() groups a lead by (sql/010). Only the
// NPPES authorized official counts as the official -- a contact scraped from
// a website is someone else. npi_records wins over these when the NPI is
// there, so this only decides identity for NPIs missing from it.
function identityFromCompany(company, flat) {
  const official = (company.decisionMakers || []).find((d) => d && d.source === "nppes" && d.name);
  return {
    name: flat.name || null,
    state: flat.state || null,
    phone: flat.phone || null,
    officialName: official ? official.name : null,
    officialPhone: official && official.phone ? official.phone : null,
  };
}

// Claiming is one database function (sql/010_group_aware_claim.sql), not a
// read-then-insert here: it locks each lead's identity group, refuses NPIs
// whose group someone else owns, holds Tier 2/3 near-matches of someone
// else's lead for admin review, and inserts + audits the rest -- atomically,
// so two simultaneous claims on one company can't both get through. A batch
// is partial on purpose: allowed leads are claimed, the others are returned.
// options.actorId: set when someone other than `session` performs the claim
// (claimForUser below); recorded on the claimed event by sql/011.
function companiesToClaimItems(companies, session, flattenCompany) {
  companies = companies || [];
  if (!Array.isArray(companies) || companies.length === 0) throw httpError(400, "At least one company is required to export");

  const items = companies
    .filter((c) => c && c.npi)
    .map((c) => {
      const flat = { ...flattenCompany(c), leadStatus: c.leadStatus, leadNotes: c.leadNotes, leadOpenerNotes: c.leadOpenerNotes };
      return {
        npi: String(c.npi),
        identity: identityFromCompany(c, flat),
        lead: companyToLeadRow(flat, session, { status: "new", isDisconnected: false }),
      };
    });
  if (items.length === 0) throw httpError(400, "At least one company with an NPI is required to claim");
  return items;
}

// claim_leads' verdict on each lead, in the shape the claim dialog reads.
function fromClaimResult(data) {
  const result = data || {};
  const claimed = result.claimed || [];
  const skipped = result.skipped || [];
  return {
    claimedNpis: claimed.map((c) => String(c.npi)),
    alreadyClaimedNpis: skipped.filter((s) => s.reason === "already_claimed_by_you").map((s) => String(s.npi)),
    blocked: (result.blocked || []).map((b) => ({
      npi: String(b.npi),
      companyName: b.companyName || "",
      groupName: b.groupName || "",
      owners: (b.owners || []).map((o) => o.displayName || "(unknown user)"),
      // For the admin's sheet-conflicts panel, which moves the group to the sheet's rep.
      groupId: b.groupId || null,
      ownerIds: (b.owners || []).map((o) => o.userId).filter(Boolean),
    })),
    heldForReview: (result.held || []).map((h) => ({
      npi: String(h.npi),
      companyName: h.companyName || "",
      matches: (h.matches || []).map((m) => ({
        npi: String(m.npi),
        companyName: m.companyName || "",
        tier: m.tier,
        matchedKeys: String(m.matchedKeys || "").split("+").filter(Boolean),
        ownerName: m.ownerDisplayName || "(unknown user)",
      })),
    })),
    invalid: skipped.filter((s) => s.reason !== "already_claimed_by_you").map((s) => ({ npi: String(s.npi || ""), reason: s.reason })),
  };
}

export async function exportCompaniesToLeads(supabase, companies, session, flattenCompany, options = {}) {
  const items = companiesToClaimItems(companies, session, flattenCompany);

  const args = { p_user_id: session.id, p_leads: items };
  if (options.actorId) args.p_actor_id = options.actorId;
  const { data, error } = await supabase.rpc("claim_leads", args);
  if (error) {
    if (isMissingFunction(error)) {
      throw httpError(
        503,
        options.actorId
          ? "Claiming on behalf of another user isn't installed yet. Run sql/011_claim_for_user.sql in Supabase, then try again."
          : "Group-aware claiming isn't installed yet. Run sql/010_group_aware_claim.sql and sql/011_claim_for_user.sql in Supabase, then try again."
      );
    }
    if (/not allowed to claim on behalf/i.test(error.message || "")) {
      throw httpError(403, "This account isn't allowed to claim leads for other users.");
    }
    throw httpError(500, "Failed to claim leads: " + error.message);
  }

  const verdict = fromClaimResult(data);
  const groupMates = await claimGroupMates(supabase, data, options.actorId);
  return Object.assign({ rowsAdded: verdict.claimedNpis.length, claimedBy: session.displayName }, verdict, groupMates);
}

// A claimed business's other NPIs (merged by an admin, or branches grouped by
// identity) become the same rep's leads (sql/038), so the whole group sits in
// their Claimed leads and no one else sees it. Best-effort on purpose: the
// claim itself has already succeeded, so a failure here is logged, not thrown.
async function claimGroupMates(supabase, claimResult, actorId) {
  const none = { groupMatesClaimed: 0, groupsTooLarge: 0 };
  const groupIds = [...new Set(((claimResult && claimResult.claimed) || []).map((c) => c && c.groupId).filter(Boolean))];
  if (groupIds.length === 0) return none;
  const { data, error } = await supabase.rpc("auto_claim_group_siblings_for", { p_group_ids: groupIds, p_actor: actorId || null });
  if (error) {
    if (!isMissingFunction(error)) console.log("[leadsRepo] group-mate claim failed: " + error.message);
    return none;
  }
  const result = data || {};
  return {
    groupMatesClaimed: Number(result.claimed) || 0,
    groupsTooLarge: (result.skipped_groups || []).filter((g) => g && g.skipped === "too_many").length,
  };
}

// "Send to Sheet" asks the same question claiming asks, and writes nothing:
// a lead a teammate owns, or one waiting on a Tier 2/3 review, must not be
// copied into a second rep's sheet tab while the app says it is someone
// else's. Returns the same blocked/held detail the claim dialog shows, plus
// the NPIs that are free to send (including leads the rep already owns).
export async function preflightCompaniesForSheet(supabase, companies, session, flattenCompany) {
  const items = companiesToClaimItems(companies, session, flattenCompany);
  const { data, error } = await supabase.rpc("claim_leads", {
    p_user_id: session.id,
    p_leads: items,
    p_dry_run: true,
  });
  if (error) {
    if (isMissingFunction(error)) {
      return coarsePreflight(supabase, items, session);
    }
    throw httpError(500, "Failed to check lead ownership: " + error.message);
  }
  const verdict = fromClaimResult(data);
  return {
    allowedNpis: verdict.claimedNpis.concat(verdict.alreadyClaimedNpis),
    blocked: verdict.blocked,
    heldForReview: verdict.heldForReview,
    invalid: verdict.invalid,
  };
}

// Before sql/014 there is no dry run to ask, so fall back to what 010 does
// give us: NPIs someone actively claims, and NPIs whose group a teammate
// owns. It can't see Tier 2/3 near-matches, so it holds nothing -- which is
// why the answer is worth installing 014 for.
async function coarsePreflight(supabase, items, session) {
  const npis = items.map((item) => item.npi);
  const { data, error } = await supabase
    .from("leads")
    .select("npi,company_name,claimed_by")
    .eq("is_disconnected", false)
    .not("claimed_by", "is", null)
    .in("npi", npis);
  if (error) throw httpError(500, "Failed to check lead ownership: " + error.message);

  const blockedByNpi = new Map();
  (data || []).forEach((row) => {
    if (String(row.claimed_by) === String(session.id)) return; // the rep's own lead
    blockedByNpi.set(String(row.npi), {
      npi: String(row.npi),
      companyName: row.company_name || "",
      groupName: "",
      owners: ["a teammate"],
    });
  });

  const owned = await getOwnedGroupNpisAmong(
    supabase,
    session.id,
    items.map((item) => ({ npi: item.npi, ...item.identity }))
  ).catch(() => new Set());
  owned.forEach((npi) => {
    if (!blockedByNpi.has(String(npi))) {
      const item = items.find((i) => i.npi === String(npi));
      blockedByNpi.set(String(npi), {
        npi: String(npi),
        companyName: (item && item.identity && item.identity.name) || "",
        groupName: "",
        owners: ["a teammate"],
      });
    }
  });

  return {
    allowedNpis: npis.filter((npi) => !blockedByNpi.has(npi)),
    blocked: [...blockedByNpi.values()],
    heldForReview: [],
    invalid: [],
  };
}

// ---- claim on behalf of another user ----------------------------------------

// For integrations such as BD MEETINGS: the integration signs in as its own
// account (with app_users.can_claim_for_others, or an admin) and names the
// teammate the leads belong to. No teammate password is involved, and there
// is no impersonated session: the lead is owned by the named user while the
// claimed event records the caller as the actor (sql/011). Every group-aware
// rule (blocked / held for review) applies exactly as for a normal claim.
const MAX_CLAIM_FOR_USER_COMPANIES = 200;

// Accepts either the search-result company shape the app already sends, or a
// flat row: { npi, name, state, city, addressLine1, postalCode, phone,
// website, email, taxonomy, authorizedOfficial, authorizedOfficialTitle,
// authorizedOfficialPhone }. `authorizedOfficial` must be the NPPES
// authorized official (it takes part in business grouping), not just any
// contact person.
function toCompany(input) {
  if (!input || typeof input !== "object") return input;
  if (input.address || input.decisionMakers) return input;
  const official = input.authorizedOfficial ? String(input.authorizedOfficial).trim() : "";
  const company = createCompany({
    npi: input.npi != null ? String(input.npi).trim() : null,
    name: input.name || null,
    phone: input.phone || null,
    website: input.website || null,
    email: input.email || null,
    address: { line1: input.addressLine1 || null, city: input.city || null, state: input.state || null, postalCode: input.postalCode || null },
    taxonomy: { code: input.taxonomyCode || null, description: input.taxonomy || null },
    decisionMakers: official
      ? [{
          name: official,
          title: input.authorizedOfficialTitle || null,
          roleCategory: classifyRole(input.authorizedOfficialTitle || "authorized official"),
          phone: input.authorizedOfficialPhone || null,
          source: "nppes",
          sourceUrl: null,
        }]
      : [],
    sources: { nppes: true },
  });
  // What the sheet already knew about the lead, kept with it (see lib/sheetImport.js for the limits).
  const typed = normalizeStatus(input.status);
  const status = typed && !isJunkStatus(typed) && cleanStatus(typed) !== "disconnected" ? typed : "";
  const notes = String(input.notes ?? "").trim().slice(0, 4000);
  const opener = String(input.meetingOpenerNotes ?? "").trim().slice(0, 2000);
  if (status) company.leadStatus = status;
  if (notes) company.leadNotes = notes;
  if (opener) company.leadOpenerNotes = opener;
  return company;
}

// A sheet row only knows an NPI, a name and a few notes. Business grouping (and a lead
// that reads properly in the app) needs the registry's name, address, owner and
// specialty, so fill those in from npi_records for rows that came without an address.
// What the sheet did say (phone, email, status, notes) is kept. One lookup, by NPI.
export async function enrichFromRegistry(supabase, inputs) {
  const wanted = (inputs || []).filter((c) => c && c.npi && !c.address && !c.decisionMakers && !c.state && !c.addressLine1);
  if (wanted.length === 0) return inputs;
  const npis = [...new Set(wanted.map((c) => String(c.npi).trim()))];
  const { data, error } = await supabase
    .from("npi_records")
    .select("npi, name, phone, address_line1, address_city, address_state, address_postalcode, taxonomy_code, taxonomy_description, authorizedofficial_firstname, authorizedofficial_lastname, authorizedofficial_title, authorizedofficial_phone")
    .in("npi", npis);
  if (error) throw httpError(500, "Failed to look up the providers: " + error.message);
  const byNpi = new Map((data || []).map((r) => [String(r.npi), r]));

  return inputs.map((c) => {
    const r = c && byNpi.get(String(c.npi).trim());
    if (!r || !wanted.includes(c)) return c;
    const official = [r.authorizedofficial_firstname, r.authorizedofficial_lastname].filter(Boolean).join(" ").trim();
    return {
      ...c,
      name: r.name || c.name,
      phone: c.phone || r.phone || null,
      addressLine1: r.address_line1 || null,
      city: r.address_city || null,
      state: r.address_state || null,
      postalCode: r.address_postalcode || null,
      taxonomyCode: r.taxonomy_code || null,
      taxonomy: r.taxonomy_description || c.taxonomy || null,
      // The registry's official takes part in grouping; the sheet's "authorized person" is kept
      // as the contact only when the registry has none.
      authorizedOfficial: official || c.authorizedOfficial || null,
      authorizedOfficialTitle: r.authorizedofficial_title || c.authorizedOfficialTitle || null,
      authorizedOfficialPhone: r.authorizedofficial_phone || c.authorizedOfficialPhone || null,
    };
  });
}

// Read the permission fresh from the database rather than trusting the
// token, so revoking can_claim_for_others takes effect immediately.
async function requireClaimForOthers(supabase, callerSession) {
  const { data: caller, error: callerErr } = await supabase
    .from("app_users")
    .select("id, is_admin, can_claim_for_others")
    .eq("id", callerSession.id)
    .maybeSingle();
  if (callerErr) {
    if (/can_claim_for_others/.test(callerErr.message || "") && /does not exist|42703|schema cache/.test(callerErr.message || "")) {
      throw httpError(503, "Claiming on behalf of another user isn't installed yet. Run sql/011_claim_for_user.sql in Supabase, then try again.");
    }
    throw httpError(500, "Failed to check permissions: " + callerErr.message);
  }
  if (!caller || !(caller.is_admin || caller.can_claim_for_others)) {
    throw httpError(403, "This account isn't allowed to claim leads for other users.");
  }
}

const MAX_SHEET_SYNC_STATUS_NPIS = 200;

function normalizeSheetSyncNpis(npis) {
  if (!Array.isArray(npis) || npis.length === 0) throw httpError(400, "At least one NPI is required");

  const normalized = npis.map((npi) => String(npi ?? "").replace(/\D/g, ""));
  if (normalized.some((npi) => npi.length !== 10)) throw httpError(400, "Every NPI must contain exactly 10 digits");
  const wanted = [...new Set(normalized)];
  if (wanted.length > MAX_SHEET_SYNC_STATUS_NPIS) throw httpError(400, `At most ${MAX_SHEET_SYNC_STATUS_NPIS} NPIs per request`);
  return wanted;
}

// Returns the current active owner for exactly the NPIs supplied by the sheet.
// This deliberately uses two reads rather than a write-capable RPC: the bot
// must be able to reconcile claims without changing a lead in any way.
export async function getSheetSyncStatus(supabase, callerSession, npis) {
  const wanted = normalizeSheetSyncNpis(npis);
  await requireClaimForOthers(supabase, callerSession);

  const { data, error } = await supabase
    .from("leads")
    .select("npi, claimed_by, claimed_at, status, status_updated_at")
    .eq("is_disconnected", false)
    .not("claimed_by", "is", null)
    .in("npi", wanted);
  if (error) throw httpError(500, "Failed to look up leads: " + error.message);

  const rowsByNpi = new Map((data || []).map((row) => [String(row.npi), row]));
  const ownerIds = [...new Set((data || []).map((row) => row.claimed_by).filter(Boolean))];
  let ownersById = new Map();
  if (ownerIds.length) {
    const users = await supabase.from("app_users").select("id, display_name, username").in("id", ownerIds);
    if (users.error) throw httpError(500, "Failed to load users: " + users.error.message);
    ownersById = new Map((users.data || []).map((user) => [user.id, user]));
  }

  const leads = [];
  const missingNpis = [];
  for (const npi of wanted) {
    const row = rowsByNpi.get(npi);
    if (!row) {
      missingNpis.push(npi);
      continue;
    }
    const owner = ownersById.get(row.claimed_by) || {};
    leads.push({
      npi,
      ownerId: row.claimed_by,
      ownerName: owner.display_name || "(unknown user)",
      ownerUsername: owner.username || "",
      claimedAt: row.claimed_at || "",
      status: row.status || "",
      statusUpdatedAt: row.status_updated_at || "",
    });
  }
  return { leads, missingNpis };
}

export async function claimForUser(supabase, callerSession, { username, companies, dryRun = false }, flattenCompany) {
  if (!username || !String(username).trim()) throw httpError(400, "username is required");
  if (!Array.isArray(companies) || companies.length === 0) throw httpError(400, "At least one company is required to claim");
  if (companies.length > MAX_CLAIM_FOR_USER_COMPANIES) {
    throw httpError(400, `At most ${MAX_CLAIM_FOR_USER_COMPANIES} companies per request -- split the batch`);
  }

  await requireClaimForOthers(supabase, callerSession);

  const target = await findUserByUsernameExact(supabase, username, "id, username, display_name");
  if (!target) throw httpError(404, `No user with username "${String(username).trim()}"`);

  const prepared = (await enrichFromRegistry(supabase, companies)).map(toCompany);

  // A dry run answers "what would happen" (claimed, already theirs, blocked by whom, held for
  // review, invalid) and writes nothing.
  if (dryRun) {
    const verdict = await preflightCompaniesForSheet(supabase, prepared, { id: target.id, displayName: target.display_name }, flattenCompany);
    return { dryRun: true, ...verdict, claimedFor: { username: target.username, displayName: target.display_name } };
  }

  const result = await exportCompaniesToLeads(
    supabase,
    prepared,
    { id: target.id, displayName: target.display_name },
    flattenCompany,
    { actorId: callerSession.id }
  );
  return {
    ...result,
    claimedFor: { username: target.username, displayName: target.display_name },
    claimedVia: callerSession.username,
  };
}

// The BD MEETINGS sheet is the source of truth for status: it overwrites the
// status of leads the named teammate already holds, and moves the call date
// (status_updated_at, which the Claimed view sorts on) forward when the sheet's
// Last Call is newer. It never touches ownership, never reopens a disconnected
// lead, and a lead someone else owns is reported as notOwned, not changed.
// Wins aren't announced to the team: this is a bulk catch-up, not a rep's action.
// Body: { username, leads: [{ npi, status?, lastCallAt? }] }
export async function syncLeadStatusesFromSheet(supabase, callerSession, { username, leads }) {
  if (!username || !String(username).trim()) throw httpError(400, "username is required");
  if (!Array.isArray(leads) || leads.length === 0) throw httpError(400, "At least one lead is required to sync");
  if (leads.length > MAX_CLAIM_FOR_USER_COMPANIES) {
    throw httpError(400, `At most ${MAX_CLAIM_FOR_USER_COMPANIES} leads per request -- split the batch`);
  }
  await requireClaimForOthers(supabase, callerSession);
  const target = await findUserByUsernameExact(supabase, username, "id, username, display_name");
  if (!target) throw httpError(404, `No user with username "${String(username).trim()}"`);

  const result = { updated: [], unchanged: [], notOwned: [], skipped: [] };
  const seen = new Set();
  const wanted = [];
  const nowMs = Date.now();
  for (const item of leads) {
    const npi = String((item && item.npi) ?? "").trim();
    if (!/^\d{10}$/.test(npi)) { result.skipped.push({ npi, reason: "invalid_npi" }); continue; }
    if (seen.has(npi)) { result.skipped.push({ npi, reason: "duplicate_in_request" }); continue; }
    seen.add(npi);

    const typed = item.status == null ? "" : normalizeStatus(item.status);
    if (typed && cleanStatus(typed) === "disconnected") { result.skipped.push({ npi, reason: "disconnected_not_synced" }); continue; }
    if (typed && isJunkStatus(typed)) { result.skipped.push({ npi, reason: "junk_status" }); continue; }

    // A date in the future is a typo; one a day ahead is clock skew and is allowed.
    const callMs = item.lastCallAt ? Date.parse(item.lastCallAt) : NaN;
    const lastCallAt = Number.isFinite(callMs) && callMs <= nowMs + 86400000 ? new Date(Math.min(callMs, nowMs)).toISOString() : null;
    if (!typed && !lastCallAt) { result.skipped.push({ npi, reason: "nothing_to_sync" }); continue; }
    wanted.push({ npi, status: typed, lastCallAt });
  }

  if (wanted.length > 0) {
    const { data, error } = await supabase
      .from("leads")
      .select("npi, status, status_updated_at")
      .eq("claimed_by", target.id)
      .eq("is_disconnected", false)
      .in("npi", wanted.map((w) => w.npi));
    if (error) throw httpError(500, "Failed to load leads: " + error.message);
    const byNpi = new Map((data || []).map((r) => [String(r.npi), r]));

    for (const w of wanted) {
      const row = byNpi.get(w.npi);
      if (!row) { result.notOwned.push(w.npi); continue; }
      const statusChanged = Boolean(w.status) && cleanStatus(row.status) !== cleanStatus(w.status);
      const currentMs = row.status_updated_at ? Date.parse(row.status_updated_at) : null;
      const newerCall = Boolean(w.lastCallAt) && (currentMs == null || Date.parse(w.lastCallAt) > currentMs);
      if (!statusChanged && !newerCall) { result.unchanged.push(w.npi); continue; }

      const patch = statusChanged
        ? { status: w.status, status_updated_by: callerSession.id, status_updated_at: w.lastCallAt || new Date().toISOString() }
        : { status_updated_at: w.lastCallAt };
      const { error: updErr } = await supabase
        .from("leads")
        .update(patch)
        .eq("claimed_by", target.id)
        .eq("npi", w.npi)
        .eq("is_disconnected", false);
      if (updErr) throw httpError(500, "Failed to update lead " + w.npi + ": " + updErr.message);
      result.updated.push(w.npi);
    }
  }

  return { ...result, syncedFor: { username: target.username, displayName: target.display_name }, syncedVia: callerSession.username };
}

export async function exportCompaniesToDisconnected(supabase, companies, session, flattenCompany) {
  companies = companies || [];
  if (!Array.isArray(companies) || companies.length === 0) throw httpError(400, "At least one company is required to send to Disconnected");

  const rows = companies.map((c) => companyToLeadRow(flattenCompany(c), session, { status: "disconnected", isDisconnected: true }));
  const { error } = await supabase.from("leads").insert(rows);
  if (error) throw httpError(500, "Failed to save disconnected leads: " + error.message);

  // Disconnected rows aren't claims, so there's no ownership check -- but they
  // still get an identity group so they line up with the rest of the business.
  // Best-effort: a missing sql/010 must not fail the disconnect itself.
  const { error: groupErr } = await supabase.rpc("assign_lead_groups", { p_npis: rows.map((r) => r.npi) });
  if (groupErr) console.log("[leadsRepo] assign_lead_groups failed: " + groupErr.message);

  return { rowsAdded: rows.length };
}

export async function moveClaimedLeadsToDisconnected(supabase, npis, session) {
  npis = (npis || []).map(String).filter(Boolean);
  if (npis.length === 0) throw httpError(400, "At least one NPI is required");

  const { data: existing, error: findErr } = await supabase
    .from("leads")
    .select("npi")
    .eq("claimed_by", session.id)
    .eq("is_disconnected", false)
    .in("npi", npis);
  if (findErr) throw httpError(500, "Failed to look up leads: " + findErr.message);
  const foundNpis = new Set((existing || []).map((r) => String(r.npi)));
  const notFound = npis.filter((npi) => !foundNpis.has(npi));

  const { error } = await supabase
    .from("leads")
    .update({ is_disconnected: true, status: "disconnected", status_updated_by: session.id, status_updated_at: new Date().toISOString() })
    .eq("claimed_by", session.id)
    .eq("is_disconnected", false)
    .in("npi", npis);
  if (error) throw httpError(500, "Failed to disconnect leads: " + error.message);

  return { movedCount: foundNpis.size, notFound };
}

// Releasing is a soft release in SQL (sql/013_release_claimed_leads.sql), not
// a delete: the lead row keeps its ownership history, which a delete can't --
// the foreign key would null lead_ownership_events.lead_id and the
// append-only trigger rejects that. The row stays with claimed_by = null, so
// the NPI (and its identity group, unless the owner still holds another NPI
// in it) is free for anyone to claim again.
export async function returnClaimedLeadsToProspect(supabase, npis, session) {
  npis = (npis || []).map(String).filter(Boolean);
  if (npis.length === 0) throw httpError(400, "At least one NPI is required");

  const { data, error } = await supabase.rpc("release_claimed_leads", { p_user_id: session.id, p_npis: npis });
  if (error) {
    if (isMissingFunction(error)) {
      throw httpError(503, "Returning leads to Prospect isn't installed yet. Run sql/013_release_claimed_leads.sql in Supabase, then try again.");
    }
    throw httpError(500, "Failed to return leads to Prospect: " + error.message);
  }

  const result = data || {};
  return { returnedCount: result.released_count || 0, notFound: result.not_found || [] };
}

async function requireOwnLead(supabase, npi, session) {
  const { data, error } = await supabase.from("leads").select("npi, notes, reminder_at, meeting_at").eq("claimed_by", session.id).eq("npi", String(npi)).maybeSingle();
  if (error) throw httpError(500, "Failed to look up lead: " + error.message);
  if (!data) throw httpError(404, "No lead with NPI " + npi + " found in your claimed leads");
  return data;
}

export async function getOwnedLeadForBooking(supabase, npi, session) {
  if (!npi) throw httpError(400, "npi is required");
  const { data, error } = await supabase
    .from("leads")
    .select("*")
    .eq("claimed_by", session.id)
    .eq("npi", String(npi))
    .eq("is_disconnected", false)
    .maybeSingle();
  if (error) throw httpError(500, "Failed to look up lead: " + error.message);
  if (!data) throw httpError(404, "No lead with NPI " + npi + " found in your claimed leads");
  return toLeadDTO(data, session.displayName);
}

export async function updateLeadStatus(supabase, npi, status, session) {
  if (!npi) throw httpError(400, "npi is required");
  if (!String(status || "").trim()) throw httpError(400, "status is required");
  if (String(status).trim().length > MAX_STATUS_LENGTH) throw httpError(400, `status must be ${MAX_STATUS_LENGTH} characters or fewer`);
  // "VM", "Voice mail" and "voicemail" are one status; the stored form is the tidy one.
  const trimmedStatus = normalizeStatus(status);
  if (cleanStatus(trimmedStatus) === "disconnected") throw httpError(400, "To disconnect a lead use Send to Disconnected, not a status");
  if (isJunkStatus(trimmedStatus)) throw httpError(400, "That status doesn't say anything. Pick one from the list, or type a short descriptive one");

  const own = await requireOwnLead(supabase, npi, session);
  // Before the change, so a lead that was already onboarded isn't announced twice.
  const before = cleanStatus(trimmedStatus) === "onboarded"
    ? (await supabase.from("leads").select("status, company_name").eq("claimed_by", session.id).eq("npi", String(npi)).maybeSingle()).data
    : null;

  const { error } = await supabase
    .from("leads")
    .update({ status: trimmedStatus, status_updated_by: session.id, status_updated_at: new Date().toISOString() })
    .eq("claimed_by", session.id)
    .eq("npi", String(npi));
  if (error) throw httpError(500, "Failed to update status: " + error.message);

  if (before && cleanStatus(before.status) !== "onboarded") await announceWin(supabase, session, before.company_name);

  // When the next step is, if one is set, so the page only asks for a date when there is none.
  const nextAt = [own.meeting_at, own.reminder_at].filter((at) => Date.parse(at) > Date.now()).sort()[0] || "";
  return { npi: String(npi), status: trimmedStatus, nextAt, rowsUpdated: 1 };
}

export async function addLeadNote(supabase, npi, noteText, session) {
  if (!npi) throw httpError(400, "npi is required");
  const trimmedNote = String(noteText || "").trim();
  if (!trimmedNote) throw httpError(400, "note text is required");

  const existing = await requireOwnLead(supabase, npi, session);

  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  const entry = stamp + (session.displayName ? " — " + session.displayName : "") + ": " + trimmedNote;
  const finalNotes = String(existing.notes || "").trim() ? entry + "\n" + existing.notes.trim() : entry;

  const { error } = await supabase.from("leads").update({ notes: finalNotes }).eq("claimed_by", session.id).eq("npi", String(npi));
  if (error) throw httpError(500, "Failed to save note: " + error.message);

  return { npi: String(npi), notes: finalNotes, rowsUpdated: 1 };
}

export async function replaceLeadNotes(supabase, npi, notesText, session) {
  if (!npi) throw httpError(400, "npi is required");
  await requireOwnLead(supabase, npi, session);

  const finalNotes = String(notesText || "");
  const { error } = await supabase.from("leads").update({ notes: finalNotes }).eq("claimed_by", session.id).eq("npi", String(npi));
  if (error) throw httpError(500, "Failed to save notes: " + error.message);

  return { npi: String(npi), notes: finalNotes, rowsUpdated: 1 };
}

export async function setLeadReminder(supabase, npi, reminderAt, session) {
  if (!npi) throw httpError(400, "npi is required");
  const trimmed = String(reminderAt || "").trim();
  if (trimmed && isNaN(Date.parse(trimmed))) throw httpError(400, "reminderAt must be a valid date/time, or empty to clear it");

  await requireOwnLead(supabase, npi, session);

  const { error } = await supabase
    .from("leads")
    .update({ reminder_at: trimmed || null })
    .eq("claimed_by", session.id)
    .eq("npi", String(npi));
  if (error) throw httpError(500, "Failed to set reminder: " + error.message);

  return { npi: String(npi), reminderAt: trimmed, rowsUpdated: 1 };
}

// Days for many of the caller's leads at once (Today's "Plan all"). items: [{ npi, reminderAt }]. Only a lead with no
// date gets one, so a date set meanwhile is never replaced. undo: takes back exactly these dates, nothing else.
const MAX_REMINDERS = 100;
const MAX_REMINDER_DAYS = 40; // one update per day: a Worker call may only make 50 requests
export async function setLeadReminders(supabase, items, session, { undo = false } = {}) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length || list.length > MAX_REMINDERS) throw httpError(400, `Send 1 to ${MAX_REMINDERS} leads`);
  const byDay = new Map();
  for (const item of list) {
    const npi = String((item && item.npi) || "").trim();
    const at = Date.parse(item && item.reminderAt);
    if (!/^\d{10}$/.test(npi) || !Number.isFinite(at)) throw httpError(400, "Each lead needs a 10-digit NPI and a date");
    const day = new Date(at).toISOString();
    byDay.set(day, [...(byDay.get(day) || []), npi]);
  }
  if (byDay.size > MAX_REMINDER_DAYS) throw httpError(400, "That is too many different days");
  const done = [];
  for (const [day, npis] of byDay) {
    const change = supabase.from("leads").update({ reminder_at: undo ? null : day }).eq("claimed_by", session.id).in("npi", npis);
    const { data, error } = await (undo ? change.eq("reminder_at", day) : change.is("reminder_at", null)).select("npi");
    if (error) throw httpError(500, `Failed to save the dates after ${done.length} leads: ${error.message}`);
    (data || []).forEach((r) => done.push({ npi: String(r.npi), reminderAt: day }));
  }
  return { done };
}

// PostgREST answers PGRST204 for a column it doesn't know; Postgres itself
// answers 42703. Either way it means sql/020 hasn't been run yet.
function isMissingColumn(error) {
  if (!error) return false;
  return error.code === "PGRST204" || error.code === "42703" || /column .*meeting_.* does not exist|Could not find the 'meeting_/i.test(error.message || "");
}

// Books, changes or cancels the caller's one upcoming meeting with a lead
// (sql/020_lead_meetings.sql). A blank meetingAt cancels. Each change is also
// written into the call log so a rescheduled meeting leaves a trail.
export async function setLeadMeeting(supabase, npi, input, session) {
  if (!npi) throw httpError(400, "npi is required");
  const parsed = normalizeMeetingInput(input);
  const existing = await requireOwnLead(supabase, npi, session);

  const columns = parsed.clear
    ? { meeting_at: null, meeting_duration_min: null, meeting_remind_before_min: null, meeting_email: null, meeting_opener_notes: null }
    : {
        meeting_at: parsed.meetingAt,
        meeting_duration_min: parsed.durationMin,
        meeting_remind_before_min: parsed.remindBeforeMin,
        meeting_email: parsed.email,
        meeting_opener_notes: parsed.openerNotes,
      };

  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  let what;
  if (!parsed.clear) what = "Meeting booked" + (parsed.label ? " for " + parsed.label : "");
  else if (parsed.outcome === "held") what = "Meeting held" + (parsed.label ? " \u2014 " + parsed.label : "");
  else if (parsed.outcome === "no-show") what = "Meeting no-show";
  else what = "Meeting cancelled";
  const entry = stamp + (session.displayName ? " — " + session.displayName : "") + ": " + what;
  const notes = String(existing.notes || "").trim() ? entry + "\n" + existing.notes.trim() : entry;

  const { error } = await supabase
    .from("leads")
    .update({ ...columns, notes })
    .eq("claimed_by", session.id)
    .eq("npi", String(npi));
  if (error) {
    if (isMissingColumn(error)) {
      throw httpError(503, "Meetings aren't installed yet. Run sql/020_lead_meetings.sql in Supabase, then try again.");
    }
    throw httpError(500, "Failed to save meeting: " + error.message);
  }

  return {
    npi: String(npi),
    meetingAt: parsed.clear ? "" : parsed.meetingAt,
    meetingDurationMin: parsed.clear ? "" : parsed.durationMin,
    meetingRemindBeforeMin: parsed.clear ? "" : (parsed.remindBeforeMin ?? ""),
    meetingEmail: parsed.clear ? "" : (parsed.email || ""),
    meetingOpenerNotes: parsed.clear ? "" : (parsed.openerNotes || ""),
    notes,
    rowsUpdated: 1,
  };
}

// A lead that was claimed, worked and later returned to Prospect keeps its row
// (status, call log) but no longer shows anywhere a rep would see it. This
// turns those rows into a short "contacted before" summary for the search
// results. Pure, so it is unit tested without a database.
export function summarizePriorContact(rows, namesById = new Map()) {
  const out = new Map();
  for (const row of rows || []) {
    const status = String(row.status || "").trim();
    const notes = String(row.notes || "").trim();
    const worked = (status && status.toLowerCase() !== "new") || notes;
    if (!worked || row.claimed_by || row.is_disconnected) continue;
    const lines = parseNoteLines(notes);
    const latest = lines[0];
    out.set(String(row.npi), {
      status: status && status.toLowerCase() !== "new" ? status : "",
      at: (latest && latest.date) || String(row.status_updated_at || "").slice(0, 10),
      by: (latest && latest.by) || namesById.get(row.status_updated_by) || "",
      note: latest ? latest.text : "",
      calls: pickupCounts(lines),
    });
  }
  return out;
}

// How many logged calls reached a person. Only lines whose result says so count (voicemail and
// no answer are misses; a plain "Called" or a free-text note says nothing and is left out).
export function pickupCounts(lines) {
  let answered = 0;
  let total = 0;
  for (const line of lines || []) {
    if (noteKind(line.text) !== "call") continue;
    const verdict = classifyResult(line.text);
    if (!verdict) continue;
    total += 1;
    if (verdict === "answered") answered += 1;
  }
  return { answered, total };
}

export async function getPriorContactAmong(supabase, npis) {
  const candidates = [...new Set((npis || []).map(String).filter(Boolean))];
  if (candidates.length === 0) return new Map();
  const { data, error } = await supabase
    .from("leads")
    .select("npi, status, status_updated_at, status_updated_by, notes, claimed_by, is_disconnected")
    .in("npi", candidates)
    .is("claimed_by", null)
    .eq("is_disconnected", false);
  if (error) throw httpError(500, "Failed to load earlier contact history: " + error.message);
  const rows = data || [];

  const ids = [...new Set(rows.map((r) => r.status_updated_by).filter(Boolean))];
  const namesById = new Map();
  if (ids.length) {
    const users = await supabase.from("app_users").select("id, display_name").in("id", ids);
    if (!users.error) (users.data || []).forEach((u) => namesById.set(u.id, u.display_name));
  }
  return summarizePriorContact(rows, namesById);
}

export { DEFAULT_STATUSES };

// ---- paged and summarised views of a rep's claimed leads --------------------------
// The Claimed table asks for one page at a time (filtered and sorted here, not in the
// browser) and Today asks for ready-made lists, so neither has to hold every lead.

const COUNT_FILTERS = {
  total: (q) => q,
  due: (q, p) => q.not("reminder_at", "is", null).lte("reminder_at", new Date(p.endOfDayMs).toISOString()),
  withReminder: (q) => q.not("reminder_at", "is", null),
  overdue: (q, p) => q.not("reminder_at", "is", null).lt("reminder_at", new Date(p.nowMs).toISOString()),
};

async function claimedCounts(supabase, session, params) {
  const entries = await Promise.all(Object.entries(COUNT_FILTERS).map(async ([key, narrow]) => {
    const base = supabase.from("leads").select("id", { count: "exact", head: true }).eq("claimed_by", session.id).eq("is_disconnected", false);
    const { count, error } = await narrow(base, params);
    if (error) throw httpError(500, "Failed to count claimed leads: " + error.message);
    return [key, count || 0];
  }));
  return Object.fromEntries(entries);
}

// A search for a 10-digit NPI also finds the lead whose business holds that NPI as another
// location (the same thing the browser search used to do over the full list).
async function groupIdsForNpi(supabase, npi) {
  try {
    const { data } = await supabase.from("leads").select("group_id").eq("npi", npi).not("group_id", "is", null).limit(5);
    return [...new Set((data || []).map((r) => r.group_id).filter(Boolean))];
  } catch {
    return [];
  }
}

// The rep's claimed leads, narrowed and ordered the way the Claimed table asked for. Returned inside
// an object: a query builder is thenable, so returning it bare from an async function would run it.
async function claimedFilteredQuery(supabase, session, params, columns, options) {
  let query = supabase.from("leads").select(columns, options).eq("claimed_by", session.id).eq("is_disconnected", false);
  // Case-insensitive, so "Voicemail" and "voicemail" are one status (Today groups them that way too).
  if (params.status) query = /[%_]/.test(params.status) ? query.eq("status", params.status) : query.ilike("status", params.status);
  if (params.overdueOnly) query = COUNT_FILTERS.overdue(query, params);
  if (params.callbacks) query = COUNT_FILTERS[params.callbacks](query, params); // the same rule as the count that was clicked
  if (params.states.length) query = query.in("state", params.states);
  if (params.term) {
    const like = `%${params.term}%`;
    const clauses = ["company_name", "npi", "city", "state", "contact_name"].map((c) => `${c}.ilike.${like}`);
    if (/^\d{10}$/.test(params.term)) {
      const groups = await groupIdsForNpi(supabase, params.term);
      if (groups.length) clauses.push(`group_id.in.(${groups.join(",")})`);
    }
    query = query.or(clauses.join(","));
  }

  const sort = SORTS[params.sortKey];
  if (sort) {
    sort.columns.forEach((column) => {
      query = query.order(column, { ascending: params.dir === "asc", nullsFirst: !sort.nullsLast });
    });
  } else {
    query = query.order("status_updated_at", { ascending: false, nullsFirst: false }).order("claimed_at", { ascending: false });
  }
  query = query.order("id"); // a unique last key, so a row is never skipped or repeated between pages
  return { query };
}

const GROUP_PAGE_ID_CHUNK = 100; // ids per ?id=in.(...) request, well short of any URL limit

// A page made of whole business groups. The filter and sort run in the database over just
// (id, group_id) to learn the order; a business group is then placed where its first member
// falls, pages are cut between groups, and only the rows of the page asked for are loaded.
async function listClaimedPageGrouped(supabase, session, params) {
  const keys = [];
  let offset = 0;
  for (let pass = 0; pass < MAX_CLAIMED_LEADS_PAGES; pass++) {
    const { query } = await claimedFilteredQuery(supabase, session, params, "id, group_id");
    const { data, error } = await query.range(offset, offset + CLAIMED_LEADS_PAGE_SIZE - 1);
    if (error) throw httpError(500, "Failed to load claimed leads: " + error.message);
    const batch = data || [];
    keys.push(...batch);
    if (batch.length === 0) break;
    offset += batch.length;
  }

  const { pages, groups } = chunkIntoGroupPages(keys, params.pageSize);
  const pageNumber = Math.min(Math.max(params.page, 1), Math.max(pages.length, 1));
  const ids = pages.length ? pages[pageNumber - 1].ids : [];

  const rowsById = new Map();
  for (let i = 0; i < ids.length; i += GROUP_PAGE_ID_CHUNK) {
    const { data, error } = await supabase.from("leads").select("*").in("id", ids.slice(i, i + GROUP_PAGE_ID_CHUNK));
    if (error) throw httpError(500, "Failed to load claimed leads: " + error.message);
    (data || []).forEach((row) => rowsById.set(row.id, row));
  }
  const rows = ids.map((id) => rowsById.get(id)).filter(Boolean);

  const [counts, statuses] = await Promise.all([claimedCounts(supabase, session, params), getKnownStatuses(supabase)]);
  const leads = rows.map((row) => toLeadDTO(row, session.displayName));
  await attachGroupBranches(supabase, rows, leads, session.id);
  // Members of a group that are on this page are shown in the group itself, so they are not
  // repeated as "other locations" inside every lead (a 100-lead group would send 100 x 99 entries).
  const onPage = new Set(leads.map((lead) => String(lead.npi)));
  leads.forEach((lead) => {
    if (!lead.branches) return;
    lead.branches = lead.branches.filter((b) => !(b.ownership === "yours" && onPage.has(String(b.npi))));
    if (lead.branches.length === 0) delete lead.branches;
  });
  await attachProviderChanges(supabase, leads, session.id);
  await attachEnumerationDates(supabase, leads);
  await attachMedicareFlags(supabase, leads);
  await countTapsAsActivity(supabase, leads);
  return {
    leads, total: keys.length, page: pageNumber, pageSize: params.pageSize,
    pages: Math.max(1, pages.length), groups, grouped: true, counts, statuses,
  };
}

export async function listClaimedPage(supabase, session, params) {
  if (params.grouped) return listClaimedPageGrouped(supabase, session, params);
  const { query } = await claimedFilteredQuery(supabase, session, params, "*", { count: "exact" });
  const from = (params.page - 1) * params.pageSize;
  const [{ data, error, count }, counts, statuses] = await Promise.all([
    query.range(from, from + params.pageSize - 1),
    claimedCounts(supabase, session, params),
    getKnownStatuses(supabase),
  ]);
  if (error) throw httpError(500, "Failed to load claimed leads: " + error.message);

  const rows = data || [];
  const leads = rows.map((row) => toLeadDTO(row, session.displayName));
  await attachGroupBranches(supabase, rows, leads, session.id);
  await attachProviderChanges(supabase, leads, session.id);
  await attachEnumerationDates(supabase, leads);
  await attachMedicareFlags(supabase, leads);
  await countTapsAsActivity(supabase, leads);
  const total = count ?? leads.length;
  return { leads, total, page: params.page, pageSize: params.pageSize, pages: Math.max(1, Math.ceil(total / params.pageSize)), counts, statuses };
}

// A lead whose number was tapped since its last note is not as quiet as its call log says: the "Quiet 21d" chip then
// matches Today and the admins' Old leads. Best-effort; taps need sql/029.
async function countTapsAsActivity(supabase, leads, nowMs = Date.now()) {
  const quiet = leads.filter((l) => l.quietDays >= 3);
  if (!quiet.length) return;
  const { data, error } = await supabase.from("call_taps").select("npi, tapped_at").in("npi", quiet.map((l) => String(l.npi)))
    .gte("tapped_at", new Date(nowMs - Math.max(...quiet.map((l) => l.quietDays + 1)) * 86_400_000).toISOString()).order("tapped_at", { ascending: false }).limit(1000);
  if (error) return;
  const last = lastTaps(data || []);
  quiet.forEach((l) => { if (last.has(String(l.npi))) l.quietDays = Math.min(l.quietDays, Math.max(0, Math.floor((nowMs - Date.parse(last.get(String(l.npi)))) / 86_400_000))); });
}

// Leads whose Medicare billing CMS has revoked (sql/063), for the red badge, and those listed in a Medicare
// Advantage network (sql/066), and what each bills Medicare for (sql/070). Nothing is attached without those files.
async function attachMedicareFlags(supabase, leads) {
  const npis = leads.map((l) => l.npi);
  const [found, listings, products] = await Promise.all([revocationsAmong(supabase, npis), maListingsAmong(supabase, npis), supplierProductsAmong(supabase, npis)]);
  leads.forEach((l) => { if (products.has(String(l.npi))) l.products = products.get(String(l.npi)); });
  leads.forEach((l) => { if (listings.has(String(l.npi))) l.medicareAdvantage = listings.get(String(l.npi)); });
  leads.forEach((l) => { if (found.has(String(l.npi))) l.medicareRevocation = found.get(String(l.npi)); });
}

// When each claimed lead got its NPI (for the New / Established badge). Best-effort.
async function attachEnumerationDates(supabase, leads) {
  try {
    const dates = await enumerationDatesFor(supabase, leads.map((l) => l.npi));
    leads.forEach((l) => { if (dates.has(String(l.npi))) l.enumerationDate = dates.get(String(l.npi)); });
  } catch (err) {
    console.log("[leadsRepo] Enumeration dates skipped: " + err.message);
  }
}

// Exactly the columns toLeadDTO reads. Today loads every lead of the rep each time, and the ids and
// bookkeeping columns it never shows were a third of the traffic out of the database.
export const LEAD_DTO_COLUMNS = [
  "npi", "company_name", "address_line1", "city", "state", "postal_code", "specialty", "website", "email",
  "contact_name", "contact_title", "contact_role", "contact_source", "additional_contacts_found", "contact_phone",
  "phone", "rating", "data_sources", "medicare_claims", "medicare_beneficiaries", "medicare_payment",
  "nppes_last_updated", "claimed_at", "status", "status_updated_at", "notes", "reminder_at", "meeting_at",
  "meeting_duration_min", "meeting_remind_before_min", "meeting_email", "meeting_opener_notes",
].join(",");

// The Today screen, built here from all of the rep's leads and sent as just the lists it shows.
export async function getTodayView(supabase, session, opts) {
  const [rows, taps] = await Promise.all([
    fetchAllClaimedRows(supabase, "claimed_by", session.id, LEAD_DTO_COLUMNS + ",group_id"),
    getRecentTaps(supabase, session.id),
  ]);
  const leads = rows.map((row) => ({ ...toLeadDTO(row, session.displayName), groupId: row.group_id || "" }));
  const view = buildTodayView(leads, { ...opts, me: session.displayName, taps });
  // Only the leads the screen shows, so call mode started from Today carries the Medicare-revoked flag too.
  const shown = Object.values(view).flatMap((v) => (Array.isArray(v) ? v : (v && v.items) || [])).filter((l) => l && l.npi);
  await attachMedicareFlags(supabase, shown);
  return view;
}

// Just enough to notify about: callbacks that are due and meetings starting soon.
const DUE_COLUMNS = "npi, company_name, reminder_at, meeting_at, meeting_duration_min, meeting_remind_before_min, meeting_opener_notes";
export async function getDueLeads(supabase, session, nowMs = Date.now()) {
  const base = () => supabase.from("leads").select(DUE_COLUMNS).eq("claimed_by", session.id).eq("is_disconnected", false);
  const [reminders, meetings] = await Promise.all([
    base().not("reminder_at", "is", null).lte("reminder_at", new Date(nowMs).toISOString()).order("reminder_at", { ascending: false }).limit(200),
    // The longest "remind me before" is 2 days.
    base().not("meeting_at", "is", null).gte("meeting_at", new Date(nowMs).toISOString()).lte("meeting_at", new Date(nowMs + 3 * 86_400_000).toISOString()).limit(200),
  ]);
  if (reminders.error) throw httpError(500, "Failed to load due callbacks: " + reminders.error.message);
  const meetingRows = meetings.error ? [] : meetings.data || []; // before sql/020 there are no meetings
  const seen = new Set();
  return [...(reminders.data || []), ...meetingRows].filter((r) => !seen.has(r.npi) && seen.add(r.npi)).map((r) => ({
    npi: r.npi,
    name: r.company_name,
    reminderAt: r.reminder_at || "",
    meetingAt: r.meeting_at || "",
    meetingDurationMin: r.meeting_duration_min ?? "",
    meetingRemindBeforeMin: r.meeting_remind_before_min ?? "",
    meetingOpenerNotes: r.meeting_opener_notes || "",
  }));
}

// A tap on a phone number, on any lead (claimed or not): kept in call_taps (sql/029) so it counts as a
// call even when there is no lead row to write a note on. Two taps on one lead within two minutes are one.
// Before sql/029, a tap on one of your own claimed leads is written to its call log instead.
export async function logDial(supabase, npi, number, session) {
  const digits = String(number || "").replace(/[^\d+*#]/g, "").slice(0, 20);
  if (!digits) throw httpError(400, "number is required");
  const lead = String(npi || "").trim();
  if (!/^\d{10}$/.test(lead)) throw httpError(400, "a 10-digit NPI is required");

  const missing = (error) => /call_taps/.test(error.message || "") || error.code === "42P01" || error.code === "PGRST205";
  const since = new Date(Date.now() - 120_000).toISOString();
  const recent = await supabase.from("call_taps").select("id").eq("user_id", session.id).eq("npi", lead).gte("tapped_at", since).limit(1);
  if (!recent.error && (recent.data || []).length) return { npi: lead, logged: false };

  const inserted = await supabase.from("call_taps").insert({ user_id: session.id, npi: lead, number: digits });
  if (!inserted.error) return { npi: lead, logged: true };
  if (!missing(inserted.error) && !missing(recent.error || {})) throw httpError(500, "Failed to record the call: " + inserted.error.message);

  // sql/029 isn't installed: record it on the lead if it is one of yours, otherwise it can't be kept.
  const owned = await supabase.from("leads").select("npi, notes").eq("claimed_by", session.id).eq("npi", lead).maybeSingle();
  if (owned.error || !owned.data) return { npi: lead, logged: false, unavailable: true };
  const national = digits.replace(/^\+?1(?=\d{10}$)/, "");
  const shown = /^\d{10}$/.test(national) ? `(${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}` : digits;
  const saved = await addLeadNote(supabase, lead, `Dialed ${shown}`, session);
  return { ...saved, logged: true };
}

// This rep's recent taps, for Today's call counts and streak. Empty before sql/029.
export async function getRecentTaps(supabase, userId, days = 120) {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data, error } = await supabase.from("call_taps").select("user_id, npi, tapped_at").eq("user_id", userId).gte("tapped_at", since).order("tapped_at", { ascending: false }).limit(5000);
  return error ? [] : data || [];
}
