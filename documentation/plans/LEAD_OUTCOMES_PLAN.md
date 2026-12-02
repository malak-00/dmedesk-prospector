# Lead Outcomes: Bringing BD MEETINGS Results Into Prospector

**Status:** Draft / RFC. Nothing here is built or applied.
**Created:** 2026-10-22
**Audience:** Ben, Malak, Antigravity, Claude, Codex
**Related:** [`BD_MEETINGS_SYNC_BRIDGE_PLAN.md`](BD_MEETINGS_SYNC_BRIDGE_PLAN.md), [`LEAD_SCORING_PLAN.md`](LEAD_SCORING_PLAN.md), [`SHEET_LEAD_IMPORT_PROTOCOL.md`](SHEET_LEAD_IMPORT_PROTOCOL.md), [`MASTER_PLAN.md`](MASTER_PLAN.md)

---

## 1. Objective

Store what actually happened to each provider (meeting, contract sent, onboarded, dead, disqualified) as dated, structured, per-NPI facts, sourced from the BD MEETINGS workbook. That gives Prospector real conversion labels for analysis now and for scoring and prediction later.

This is **read-only intelligence**. It never claims, reassigns or releases a lead, and it never overwrites a rep's notes or status.

## 2. What exists today, and the gap

| Already in place | Gap this plan fills |
|---|---|
| Sheet → Prospector claims through `bd-meetings-bot` and `/admin/claim-for-user`. | Only leads the sheet claimed are known; outcomes for providers never claimed in Prospector are lost. |
| The sheet's status and Last Call overwrite the lead's status and notes (`leadsRepo.js`, reconciliation endpoint). | Outcome is a text status on a lead row. No date it changed, no history, no stage the lead reached earlier. |
| `worker/src/lib/funnel.js` infers claimed → contacted → booked → held → onboarded from status words and note text. | Inference is fragile (regex on notes). There is no authoritative label to check it against. |
| `call_records` (sql/053) holds the phone system's calls, matched to leads by phone at read time. | Pickup is covered. Outcome of the deal is not. |
| Onboarded and Contract Sent batches were imported once as claims. | No lasting record that says "this NPI converted on this date for this opener and sub-vertical." |

## 3. Data model (additive only)

One new table. No change to `leads`, `lead_groups` or any existing constraint.

`public.lead_outcomes`, migration `sql/054_lead_outcomes.sql` (number to be confirmed when written):

| Column | Type | Notes |
|---|---|---|
| `id` | uuid pk | |
| `npi` | text, 10 digits | Validated. Not a foreign key, because the NPI may not be in `leads`. |
| `group_id` | uuid null | Filled from the lead's identity group when known; never required. |
| `stage` | text | One of `meeting_booked`, `meeting_held`, `contract_sent`, `onboarded`, `dead`, `disqualified`, `cancelled`. Check constraint. |
| `stage_at` | date | When the stage happened, if the sheet gives it. Falls back to `Date Added`. |
| `opener` | text null | Name as written in the sheet. |
| `opener_user_id` | uuid null | Mapped through the same opener → user table the bridge uses. |
| `sub_vertical` | text null | ORT, CGM, LYMPH and so on, taken from the `SUB` column. |
| `close_pct` | smallint null | The sheet's Close % at the time. |
| `reason` | text null | Disqualification or cancel reason. |
| `source` | text | `bd-meetings-2026`, `bd-meetings-2025` and so on. |
| `source_ref` | text | Tab name and row key, so a re-run is idempotent. |
| `recorded_at` | timestamptz | Default `now()`. |

Rules:
- **Append-only.** One row per stage reached, with a unique key on `(npi, stage, source, source_ref)` so re-importing a tab inserts nothing twice. Later stages never delete earlier ones.
- RLS on, `anon` and `authenticated` revoked, and the same `BEFORE UPDATE OR DELETE` guard used on the other audit tables. Reads go through the Worker, as with `call_records`.
- Ignore rows the audit rules already exclude: `SUB = SUB`, Entourage Me UAE, George, Russ. Jane maps to Kaity James.
- **Same NPI is a definite match; a same group is only a signal.** An outcome attaches to the NPI it names. Group-level rollups are computed at read time, never written.

## 4. Ingestion

Follow [`SHEET_LEAD_IMPORT_PROTOCOL.md`](SHEET_LEAD_IMPORT_PROTOCOL.md). Preflight first, write second.

1. **One-off backfill from CSV exports.** Export the Onboarded, Contract Sent, Dead Leads, DISQUALIFIED and CANCELLED tabs (File, Download, CSV). Parse and validate in the browser, as `docs/calllogcsv.js` does for the call log, show what was found, then send in chunks to a new admin endpoint `POST /admin/outcomes/import` (admins only). Skipped rows are returned with a reason.
2. **Ongoing.** Extend the existing Apps Script bridge so a status change to one of the outcome stages also posts the outcome. This is a separate, later change. The CSV path is enough to prove the value first.
3. **Data quality.** NPI must be 10 digits and present in `npi_records`; otherwise the row is skipped and listed. The 86 still-unresolved rows in [`PIS_TO_RESOLVE.csv`](../../PIS_TO_RESOLVE.csv) are expected to appear here and must not be guessed.

No outcome import touches `leads`, so the claim, ownership and audit rules are unaffected.

## 5. What it unlocks

Delivered in order. Each step is useful on its own.

1. **Lead panel.** Show "Onboarded Mar 2026, opener Ben, ORT" or "Disqualified: reason" on a lead and on search results, so reps stop calling converted or dead providers. Search results get a small "Already a client" or "Previously disqualified" chip for NPIs with an outcome.
2. **Funnel truth.** Compare `funnel.js` inferred stages with recorded outcomes and fix the inference where they disagree. Add time-to-stage (claim → meeting → contract → onboarded) by rep, state and sub-vertical to Insights.
3. **Calibrated scoring.** Fit the weights in [`LEAD_SCORING_PLAN.md`](LEAD_SCORING_PLAN.md) against outcomes (positive: onboarded, contract sent; negative: dead, disqualified), with phone pickup from `call_records` and Medicare activity from `npi_records` as inputs. Only after steps 1 and 2 show the labels are trustworthy.
4. **Prediction.** Rank searches and the call queue by estimated chance of closing, and flag claimed leads that look like the ones that went dead.

## 6. Risks and limits

- **Small sample.** Expect dozens to low hundreds of converted rows. Early models are directional. Report counts beside any rate, and do not tune weights on fewer than the number agreed in review.
- **Survivorship and bias.** The sheet only holds providers the team chose to work. A model trained on it learns what the team already likes. Say this wherever a score is shown.
- **Label drift.** Stage names differ across sheets and years (the 2025 workbook is defunct). Map each tab explicitly; do not infer stages from free text.
- **Privacy.** Outcomes include rep names and reasons. Admin-only read at first; rep-facing display is limited to the chips in step 1.

## 7. Safety

- Migration is additive (one new table). It is delivered as a reviewed SQL file, executed manually, and followed by read-only verification (table exists, RLS on, no `anon`/`authenticated` access, constraints present).
- No `DROP`, `TRUNCATE` or broad `DELETE`. Re-imports are idempotent by the unique key.
- Backfill is a production write. It runs only after explicit approval, on a verified file, with a dry run that prints counts and skipped rows first.
- No secrets in the Apps Script source, plan or worklog.

## 8. Open questions

1. Which tabs, and which workbook years, count as authoritative for each stage?
2. Does the sheet carry a real stage date, or only `Date Added`? This decides whether time-to-stage is meaningful.
3. Should outcome chips be visible to all reps or admins only?
4. Is a minimum sample size agreed before any weights are fitted?

## 9. Build order

1. Review this plan (Ben, Malak).
2. Write `sql/054_lead_outcomes.sql` and the import validation in `worker/src/lib/`, with tests.
3. Dry-run the CSV import and review counts and skipped rows.
4. Apply the migration and run the backfill with approval.
5. Lead panel chips, then Insights funnel comparison.
6. Scoring and prediction as separate plans once the labels are verified.
