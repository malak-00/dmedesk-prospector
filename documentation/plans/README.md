# Plans & Specifications Directory

**Directory:** `documentation/plans/`  
**Parent Index:** [`documentation/README.md`](../README.md)  
**Live Status Checklist:** [`checklist.md`](checklist.md)  
**Execution History:** [`documentation/operations/WORKLOG.md`](../operations/WORKLOG.md)

---

## Overview

This directory contains **authoritative feature plans, system roadmaps, and integration protocols** for the DME Desk Prospector.

While [`architecture/`](../architecture/) documents the system as it currently runs in production, the documents in this directory define the **approved target architecture and workflows**.

---

## Directory Navigation by Functional Domain

### 1. 🔍 Discovery & Prospect Search
- **[`SEARCH_INSIGHTS_PLAN.md`](SEARCH_INSIGHTS_PLAN.md)** `[✅ Live]`  
  Architecture of the modern prospect search engine: cutover to the internal `dmedesk` provider table, live availability scanning, territory map caching (`sql/025`), removal of legacy lead scoring (`sql/024`), and pagination bug resolutions.

### 2. 📞 Call Mode & Sales Meetings
- **[`MEETINGS_PLAN.md`](MEETINGS_PLAN.md)** `[✅ Live]`  
  Upcoming meeting scheduler on claimed leads: opener notes, privacy protection triggers on reassignment, browser reminder badges, and Today screen meeting outcome tracking (`sql/020`).
- **[`FEATURE_PLAN.md`](FEATURE_PLAN.md)** `[✅ Live]`  
  Five confirmed features ported from the DME Dialer: unified call mode with one-tap prospect claim on disposition click, lead local time display, shuffle queue toggle, admin default taxonomy (`sql/028`), and "9am States" calling-window indicator.
- **[`CALL_MODE_DISPOSITION_LATENCY_FIX_PLAN.md`](CALL_MODE_DISPOSITION_LATENCY_FIX_PLAN.md)** `[📋 Approved / Ready to Implement]`  
  Plan to eliminate disposition click latency when dialing via optimistic queue advance, single-call prospect claim enrichment, and a unified `POST /leads/disposition` endpoint.
- **[`UNIFIED_DISCONNECTED_AND_KEYWORD_EXEMPTION_TRACKING_PLAN.md`](UNIFIED_DISCONNECTED_AND_KEYWORD_EXEMPTION_TRACKING_PLAN.md)** `[📋 Ready for Review / Malak]`  
  Unified "One-Button" Call-Mode Disconnected flow (intelligent alternative-number dial-next prompt) and hybrid Keyword Exemption tracking/diff system.

### 3. 🏢 Lead Identity Grouping & Ownership
- **[`MASTER_PLAN.md`](MASTER_PLAN.md)** `[🟡 In Progress Roadmap]`  
  The 7-phase master roadmap governing lead grouping, NPI consolidation, claim conflict resolution, and provider data updates.
- **[`LEAD_INTAKE_AND_GROUPING_GUIDE.md`](LEAD_INTAKE_AND_GROUPING_GUIDE.md)** `[🟡 Foundation Applied]`  
  Technical overview of `lead_groups`, `lead_group_members`, and group-aware ownership constraints (`public.claim_leads`).
- **[`PROVIDER_CHANGE_TRACKING_PLAN.md`](PROVIDER_CHANGE_TRACKING_PLAN.md)** `[🟡 Foundation Applied]`  
  Data model and staging workflow for tracking CMS/NPPES monthly updates and provider legal name changes without overwriting sales rep notes (`sql/015`).
- **[`PHONE_DELETION_AND_DISCONNECTED_GROUP_HANDLING.md`](PHONE_DELETION_AND_DISCONNECTED_GROUP_HANDLING.md)** `[📝 Draft / RFC]`  
  Rules for archiving deleted/non-working provider phone numbers and cascading `Disconnected` lead statuses across branch locations sharing a `group_id`.
- **[`NAME_CHANGE_OWNERSHIP_PLAN_DRAFT.md`](NAME_CHANGE_OWNERSHIP_PLAN_DRAFT.md)** & **[`MASTER_PLAN_NAME_HISTORY_ADDENDUM.md`](MASTER_PLAN_NAME_HISTORY_ADDENDUM.md)** `[📝 Draft / RFC]`  
  Architecture for distinguishing between company renames, trade names, and successor corporate entities (`npi_aliases`, `npi_successor_links`).

### 4. 📊 Google Sheets Sync & Ingestion Protocols
- **[`SHEET_LEAD_IMPORT_PROTOCOL.md`](SHEET_LEAD_IMPORT_PROTOCOL.md)** `[✅ Executed Standard]`  
  The standardized protocol for qualifying, deduplicating, and claiming leads from BD Google Sheets/CSVs (e.g. Onboarded batches), respecting ownership preservation and campaign filters.
- **[`BD_MEETINGS_SYNC_BRIDGE_PLAN.md`](BD_MEETINGS_SYNC_BRIDGE_PLAN.md)** `[📋 Approved / Ready to Implement]`  
  Automated live bridge connecting the `BD MEETINGS 2026` Google Spreadsheet to Prospector via Apps Script using `bd-meetings-bot` and `/admin/claim-for-user`.
- **[`BD_MAIN_MIGRATION_PLAN.md`](BD_MAIN_MIGRATION_PLAN.md)** `[🟡 Staging Ready]`  
  Migration blueprint for ingesting historical BD Main lead archives through `sql/008_lead_import_staging.sql` and `scripts/lead-intake/upload_august.py`.

- **[`MEDICARE_REVOCATION_AND_ENROLLMENT_PLAN.md`](MEDICARE_REVOCATION_AND_ENROLLMENT_PLAN.md)** `[Phase 1 live]`
  Flag suppliers whose Medicare billing was revoked and leave them out of searches (phase 1); enrollment badge (phase 2, not started).
- **[`MEDICARE_ADVANTAGE_DATA_PLAN.md`](MEDICARE_ADVANTAGE_DATA_PLAN.md)** `[Phase A live; B built, not live; C not started]`  
  Leads beyond regular Medicare billers: a "No Medicare billing on record" filter (phase A), a Medicare Advantage label (B), biggest insurers per county (C).
- **[`HOT_LEADS_PLAN.md`](HOT_LEADS_PLAN.md)** `[Built, not live]`  
  Reps take over the good leads of people who left, one whole business at a time.

- **[`PRODUCT_FILTER_AND_BIDDING_PLAN.md`](PRODUCT_FILTER_AND_BIDDING_PLAN.md)** `[Phase 1 live]`  
  Search by what a supplier bills Medicare for (phase 1), a label for Medicare's next bidding round (2), other business names and phones (3).
- **[`LEAD_OUTCOMES_PLAN.md`](LEAD_OUTCOMES_PLAN.md)** `[📝 Draft / RFC]`  
  Read-only `lead_outcomes` table fed from the BD MEETINGS tabs (Onboarded, Contract Sent, Dead, Disqualified): real conversion labels for lead chips, funnel checks, and later score calibration and prediction.

### 5. 💡 Unconfirmed Ideas & Backlog
- **[`UNCONFIRMED_SUGGESTIONS.md`](UNCONFIRMED_SUGGESTIONS.md)** `[💡 Backlog]`  
  Proposals under consideration: Cooldown/Suppress-Today system, Google Search shortcut, and two-way Google Sheets sync (BD Meetings claim append + BD 2026 Disconnected tab 2-way sync).

---

## File Navigation Index

| Document | Primary Focus | Current Status |
|---|---|---|
| [`checklist.md`](checklist.md) | Comprehensive checklist of all plan execution statuses | **Active Tracking** |
| [`SEARCH_INSIGHTS_PLAN.md`](SEARCH_INSIGHTS_PLAN.md) | Search source cutover, availability, territory explorer | **✅ Done (Live)** |
| [`MEETINGS_PLAN.md`](MEETINGS_PLAN.md) | Claimed lead meeting scheduler & outcome tracking | **✅ Done (Live)** |
| [`SHEET_LEAD_IMPORT_PROTOCOL.md`](SHEET_LEAD_IMPORT_PROTOCOL.md) | Standardized sheet ingestion and qualification protocol | **✅ Done (Active)** |
| [`MASTER_PLAN.md`](MASTER_PLAN.md) | 7-phase master roadmap for grouping and intake | **🟡 Partially Done** |
| [`LEAD_INTAKE_AND_GROUPING_GUIDE.md`](LEAD_INTAKE_AND_GROUPING_GUIDE.md) | Architecture guide for lead identity grouping | **🟡 Partially Done** |
| [`BD_MAIN_MIGRATION_PLAN.md`](BD_MAIN_MIGRATION_PLAN.md) | Historical CSV import staging and `bd-main-v1` rules | **🟡 Partially Done** |
| [`PROVIDER_CHANGE_TRACKING_PLAN.md`](PROVIDER_CHANGE_TRACKING_PLAN.md) | Monthly NPPES refresh tracking without sales overwrite | **🟡 Partially Done** |
| [`FEATURE_PLAN.md`](FEATURE_PLAN.md) | Confirmed dialer features (unified call mode, local time, shuffle, default specialty, calling-window dots) | **✅ Done (Live)** |
| [`BD_MEETINGS_SYNC_BRIDGE_PLAN.md`](BD_MEETINGS_SYNC_BRIDGE_PLAN.md) | Google Sheet ↔ Prospector live sync bridge specification | **📋 Approved / Pending** |
| [`PHONE_DELETION_AND_DISCONNECTED_GROUP_HANDLING.md`](PHONE_DELETION_AND_DISCONNECTED_GROUP_HANDLING.md) | Deleted phone preservation and group disconnect sync | **📝 Draft / RFC** |
| [`NAME_CHANGE_OWNERSHIP_PLAN_DRAFT.md`](NAME_CHANGE_OWNERSHIP_PLAN_DRAFT.md) | Name change handling and successor entity links | **📝 Draft / RFC** |
| [`MASTER_PLAN_NAME_HISTORY_ADDENDUM.md`](MASTER_PLAN_NAME_HISTORY_ADDENDUM.md) | Addendum to Master Plan for aliases and name history | **📝 Draft / RFC** |
| [`UNIFIED_DISCONNECTED_AND_KEYWORD_EXEMPTION_TRACKING_PLAN.md`](UNIFIED_DISCONNECTED_AND_KEYWORD_EXEMPTION_TRACKING_PLAN.md) | Unified call-mode disconnected flow & keyword exemption tracking | **📋 Ready for Review** |
| [`MEDICARE_REVOCATION_AND_ENROLLMENT_PLAN.md`](MEDICARE_REVOCATION_AND_ENROLLMENT_PLAN.md) | Medicare-revoked flag and enrollment badge | **Phase 1 live** |
| [`HOT_LEADS_PLAN.md`](HOT_LEADS_PLAN.md) | Good leads of people who left, for reps to take over | **Built, not live** |
| [`PRODUCT_FILTER_AND_BIDDING_PLAN.md`](PRODUCT_FILTER_AND_BIDDING_PLAN.md) | Product filter, Medicare bidding label, extra names and phones | **Phase 1 live** |
| [`LEAD_OUTCOMES_PLAN.md`](LEAD_OUTCOMES_PLAN.md) | BD MEETINGS outcomes as per-NPI conversion labels | **📝 Draft / RFC** |
| [`ADVENT_CALENDAR_ART_LIST.md`](ADVENT_CALENDAR_ART_LIST.md) | Pictures still to paint for the December advent calendar | **🟡 In progress** |
| [`UNCONFIRMED_SUGGESTIONS.md`](UNCONFIRMED_SUGGESTIONS.md) | Backlog of feature ideas and 2-way sheets sync concepts | **💡 Backlog** |
