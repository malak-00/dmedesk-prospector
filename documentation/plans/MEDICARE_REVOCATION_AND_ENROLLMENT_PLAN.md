# Medicare revocation flag and enrollment badge — plan

**Status.** Draft for review, 2026-12-14. Nothing built yet.
**Author.** Caro (with Claude).

Two free CMS datasets on data.cms.gov, loaded beside the existing CMS
DMEPOS-by-Supplier data (`npi_cms_enrichment`, `sql/012`) by the same
`scripts/nppes_ingest` tooling:

| Dataset | Dataset ID checked 2026-12-14 | Rows | Updated |
|---|---|---|---|
| Revoked Medicare Providers and Suppliers | `a6496a7d-4e19-479a-a9ad-d4c0a49e07c3` | 8,620 | monthly (latest 2026-09 version, modified 2026-10-21) |
| Medicare Fee-For-Service Public Provider Enrollment | `2457ea29-fc82-48b0-86ec-3b0755de7515` | 3,030,022 (69,769 DME-supplier rows) | quarterly (latest 2026-10-01) |

Dataset IDs change with each release. The loader must discover them from
`https://data.cms.gov/data.json` by title base (text before " : "),
preferring the distribution marked `latest`, as `medicare.discover_latest_dataset`
does since 2026-11-17, with the IDs above as fallbacks.

Medicaid Managed Care was also reviewed and **dropped**: 4 states, three service
categories (behavioral health, pediatric dental, prenatal), no DME and no
supplier-level rows.

## Why

Measured read-only against production on 2026-12-14:

- **Revoked:** 1,535 providers in `npi_records` are on the revoked list
  (1,060 DME suppliers, 532 Part B suppliers, mostly labs/clinics). **213 are
  claimed leads.** 779 revocations are dated 2025–2026. Common reasons:
  `424.535(a)(1)` DMEPOS standards noncompliance, `(a)(5)` on-site review,
  `(a)(8)` billing abuse. 155 of ours have a re-enrollment bar ending before 2027.
- **Enrollment:** 34,693 providers in `npi_records` are enrolled as a
  "DME SUPPLIER - …" type. Only 2,556 of 11,028 claimed leads match by NPI.
  That gap is partly real and partly NPI mismatch (a company can enroll under
  a different NPI, `MULTIPLE_NPI_FLAG`), so "not enrolled" must not be shown
  as fact until phase 2's sample check is done.

## Phase 1 — Revoked-by-Medicare flag (build first)

### Database — `sql/062_medicare_revocations.sql` (reviewed, run manually)

- `public.medicare_revocations` — one row per NPI (keep the latest revocation
  when an NPI has several): `npi text primary key`, `enrollment_id`,
  `provider_type`, `reason`, `revoked_on date`, `bar_expires_on date`,
  `state`, `refresh_run_id uuid`, `first_seen_at`, `updated_at`.
- `public.medicare_revocation_staging` + `apply_medicare_revocations(p_run_id)`,
  following the `sql/012` staging → apply pattern and `refresh_runs`
  (`source = 'medicare_revocations'`).
- Apply is a full replace of the current list, in one transaction: insert new
  NPIs, update changed rows, and **delete NPIs no longer listed** (reinstated).
  Every change writes `provider_field_history` (`field_name = 'medicare_revoked'`)
  so history survives the delete. Refuse to apply when the staged count is
  below 90% of the previous run (truncated download guard).
- Alerts: for each claimed, non-disconnected lead whose NPI is **newly**
  revoked in this run, insert one `lead_ownership_events` row,
  `event_type = 'medicare_revoked'`, `source = 'medicare_revocations'`,
  `requires_review = true`, metadata with reason, dates and `owner_user_id`.
  Same not-exists guard as `sql/015` so a rerun never duplicates. Append-only;
  nothing on the lead itself changes, no release, no regrouping.
- Search: add `revoked_on`, `bar_expires_on`, `revocation_reason` to
  `search_providers_v2` output via a left join (latest definition is in
  `sql/052_team_search_filters.sql`; redefine from that, not an older file),
  and an optional `hideRevoked` filter in `provider_filter_sql`.

**First run:** the 213 existing claimed leads would all raise alerts at once.
Proposed: the first run loads silently (`--no-alerts`), and the 213 are
handed to admins as one list instead (see Rollout).

### Loader — `scripts/nppes_ingest/revocations.py`

`python -m nppes_ingest.revocations --dry-run | --apply [--no-alerts]`.
Stdlib only, pages the data API (5,000 per page), validates NPI check digits,
counts rows against the stats endpoint, writes a manifest to `scripts/out/`.
Add `-Revocations` to `monthly_refresh.ps1` after the Medicare step. Unit tests
in `scripts/tests/test_revocations.py` with a fake client (discovery,
paging, truncated-file refusal, rejected NPIs).

### Worker and frontend

- `worker/src/services/providerSearch.js` `toProvider`: add
  `medicareRevocation: { revokedOn, barExpiresOn, reason } | null`.
- `docs/whycall.js`: a red "Revoked by Medicare" item first in the list, text
  "Revoked <date> · can re-enroll <bar date>", reason in the tooltip. Reasons
  shown in plain words (map the `424.535` codes).
- Prospect search: "Hide Medicare-revoked" checkbox, **on by default**.
- Claimed leads: the alert shows in the existing "Provider data changed" /
  Provider changes review flow with its own label.

### Tests and checks

Worker unit test for `toProvider`; SQL checked on a branch/local copy first;
manual browser check of the card, the filter and an alert (user, not automated).

## Phase 2 — Medicare enrollment badge (after phase 1)

### Sample check first (no build until done)

Take 100 claimed leads that do **not** match the DME enrollment list by NPI
and look them up by name/state in the full enrollment file. Decide from the
result whether the badge can say "Not Medicare-enrolled" or only shows the
positive case.

### Database — `sql/063_medicare_enrollment.sql`

- `public.medicare_enrollment` — `npi`, `enrollment_id`, `provider_type_code`,
  `provider_type`, `state`, `multiple_npi bool`, `refresh_run_id`; primary key
  `(npi, enrollment_id)`. Only `DME SUPPLIER - %` and `PART B SUPPLIER - %`
  rows that match an `npi_records` NPI are kept (about 35k rows, small).
- Full replace per quarterly run with the same staging/apply/90% guard.
  History rows only for NPIs that become enrolled or stop being enrolled.
  No lead alerts (enrollment is context, not a warning).
- Search output gains `medicare_enrolled bool` and `medicare_supplier_type`;
  optional filters `medicareEnrolled` and supplier type (useful for O&P:
  "… WITH ORTHOTIC-PROSTHETIC", "ORTHOTIC PERSONNEL", "PROSTHETIC PERSONNEL").

### Loader

`python -m nppes_ingest.enrollment`, same shape as revocations, server-side
filter `PROVIDER_TYPE_DESC CONTAINS 'SUPPLIER'` so only ~70k rows are paged
instead of 3M. Run quarterly; the script skips when the dataset ID has not
changed since the last applied run.

### Frontend

A neutral "Medicare DME supplier · <type>" chip on the card; the negative
wording only if the sample check supports it.

## Rollout

1. Phase 1 SQL reviewed, applied manually in the Supabase SQL editor, worklog entry.
2. First revocation load with `--no-alerts`; export the 213 claimed leads
   (owner, reason, dates) for an admin to review with the reps.
3. Worker + frontend deployed; manual browser check.
4. From the next month, the loader runs with alerts in the monthly refresh.
5. Phase 2 sample check, then the same steps for enrollment.

## Open questions

- Hide revoked providers from search by default, or only badge them?
- Should a newly revoked claimed lead go to the rep, the admin, or both?
- Phase 2 wording, after the sample check.
