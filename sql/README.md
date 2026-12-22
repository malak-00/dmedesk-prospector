# Supabase SQL bundle

These files are ordered and intended for manual execution in the Supabase SQL
Editor by the project owner. The agent does not execute them against Supabase.

Required manual sequence:

```text
001_identity_schema.sql
002_identity_backfill_safe.sql
003_identity_verification.sql
004_nppes_refresh_staging.sql
005_ownership_conflict_resolution.sql
006_resolve_known_conflicts.sql
007_nppes_refresh_lifecycle.sql   (only before an NPPES apply; needs 004)
008_identity_match_tiers.sql
009_identity_match_review.sql
010_group_aware_claim.sql
011_claim_for_user.sql
012_medicare_refresh.sql          (before the first Medicare load)
013_release_claimed_leads.sql     (Return to Prospect)
014_claim_preflight.sql           (before "Send to Sheet" can refuse anything)
015_provider_change_alerts.sql    (before the first NPPES apply; needs 007)
016_refresh_run_recovery.sql      (abort a Medicare run; abort a 'complete' run)
017_lead_sync_restart.sql         (run a claimed-lead sync again from the start)
018_provider_search.sql           (before search can read from this project)
020_lead_meetings.sql             (before "Book a meeting" works; run on its own, not in RUN_PENDING)
021_search_insights.sql           (before lead counts, quality filters and sorting work; needs 018)
022_search_speed.sql              (after 021: cheaper counts, one-call quick picks, no per-row specialty lookup)
024_remove_scoring.sql           (after 022: leads are no longer scored; replaces two search functions, drops the score function)
025_territory_cache.sql           (after 021: the Territory map counts one specialty at a time into a small table, so it stops timing out)
026_user_controls.sql            (adds app_users.disabled_at so an admin can remove and restore users from Admin > Controls)
027_account_security.sql         (adds app_users.failed_logins, locked_until, must_change_password: sign-in lockout and forced password change)
028_default_taxonomy.sql          (adds taxonomies.default_for_search so an admin can choose the specialty the search form starts with)
029_call_taps.sql                (a small table remembering every tap on a phone number, claimed or not, so it counts as a call)
031_avatar_notes.sql             (two small tables for notes the avatar shows: message of the day, or a note for one person)
032_avatar_extras.sql            (after 031: team wins, repeating notes, reactions and replies, birthdays and anniversaries)
033_avatar_team.sql              (after 032: kudos between teammates, a daily mood tap, call scripts)
034_avatar_handover.sql         (a note to tomorrow's you, shown once at the next sign-in)
037_user_avatars.sql            (a small profile picture for each person, uploaded from Admin > Controls)
038_bad_numbers.sql              (phone numbers the team flagged as wrong or not in service, so nobody redials them)
039_last_updated_range.sql      (the "last updated" year filter as a date range, so its index is used)
040_search_page_index.sql       (one index so a search page reads only its own rows instead of the whole state)
041_single_value_equality.sql  (one state / specialty as plain equality so the page index stops early)
042_exclusion_flag.sql            (hide keyword-excluded providers via a flag column; dry-run-first apply function)
043_territory_excludes_flagged.sql  (Territory map ignores keyword-excluded providers; needs 042)
044_remove_excluded_providers.sql   (batched permanent removal of flagged providers; dry run first, confirm phrase required)
049_identity_keys_one_row.sql     (planner hint: identity_candidate_keys() returns one row, so the ownership check uses index lookups)
054_owner_name_index.sql         (index on the authorized official's name, so opening a Prospect card's same-owner lookup stops scanning the whole table)
055_suggestion_done.sql           (done_at / done_by on suggestions, so an admin can mark a suggestion done)
057_claim_others_set_based.sql  (claim_leads: other reps' leads keyed in one pass; ONLY after sql/audit_claim_cost.sql shows 0 differences)
058_advent_calendar.sql          (December advent calendar: opened doors and the look each person wears; two new tables, nothing existing touched)
059_lead_shown.sql               (one "already shown" list per rep: lead_shown table, backfilled from search_progress; per-rep "left for you")
060_clear_applied_staging.sql    (frees NPPES staging rows of applied runs; then run: select public.clear_applied_nppes_staging();)
061_clear_applied_medicare_staging.sql (same cleanup also frees medicare_refresh_staging; run after 060, then the same select)
063_medicare_revocations.sql     (suppliers whose Medicare billing was revoked: list, staging table, apply function; two new tables, nothing existing touched)
064_lead_shown_business.sql      (already shown follows the business, not only the NPI: other locations of a shown business are skipped; run after 059)
065_no_medicare_billing_filter.sql (Prospect filter "No Medicare billing on record"; replaces the sql/052 wrapper; run after 052)
066_ma_network_listings.sql (Medicare Advantage label and filter; replaces the sql/065 wrapper; run after 016 and 065)
067_review_candidates_one_pass.sql (Admin duplicates list stops timing out: same rows, keys worked out in one pass; run after 010, 040 and 049)
068_group_lookup_index.sql (index so the "Merge all eligible" count reads far less from disk; run after 001)
069_claimed_lead_last_taps.sql (Insights and Old leads agree on "never called": every claimed lead's last phone tap in one request; run after 029)
070_supplier_products.sql (what suppliers bill Medicare for: filter and tag; replaces the sql/066 wrapper; run after 016 and 066)
071_power_hours.sql           (Power hour: calling together with one team total; run after 029 and 049)
```

**Outstanding: `017` and `018`.** The bundle described next always holds
whatever that is.

**Everything still outstanding is bundled into one file:**
[`RUN_PENDING.sql`](./RUN_PENDING.sql) — regenerated whenever the backlog
changes, currently `015` (re-run) and `016`, unchanged apart from their own
`begin`/`commit` and wrapped in a single transaction, so a failure anywhere
leaves the database untouched. Paste the whole file with nothing selected (a
partial selection cuts a dollar-quoted function body in half), then run the
verification queries at its bottom — they also list any release that was
applied without reaching claimed leads, and any run stuck in `staged` with no
rows. Running the files individually, in order, does exactly the same thing.

Run each file in the Supabase SQL Editor, save its read-only verification
output, and stop if verification reports an error. No SQL is executed
automatically by the repository tools.

Run one file at a time, in order, and stop if its verification query reports
an error. Read-only verification queries live at the bottom of each file (or
in `003`); save their output with the run.

| File | Purpose | Status |
|---|---|---|
| `000_schema_checkpoint.sql` | Read-only check of required tables, columns, indexes | Executed 2026-08-31 |
| `001_identity_schema.sql` | Identity, audit, and refresh-run tables | Executed 2026-08-31 |
| `002_identity_backfill.sql` | First draft of the backfill | **Superseded — do not run** |
| `002_identity_backfill_safe.sql` | Safe identity + historical-claim backfill | Executed 2026-08-31 |
| `003_identity_verification.sql` | Read-only validation queries | Executed 2026-08-31 |
| `004_nppes_refresh_staging.sql` | Staging table written by `scripts/nppes_ingest` | Executed 2026-09-17 (in the bundle) |
| `005_ownership_conflict_resolution.sql` | `resolve_ownership_conflict()` + `ownership_conflicts` view | Executed 2026-09-16 |
| `006_resolve_known_conflicts.sql` | Applies the two approved owner decisions | Executed 2026-09-16 (approver: Ben Arthur) |
| `007_nppes_refresh_lifecycle.sql` | Recover/abort staging, `nppes_apply_column_map()`, batched schema-adaptive `apply_nppes_refresh_batch()` + `finish_nppes_apply()` | Executed 2026-09-17 (in the bundle) |
| `008_identity_match_tiers.sql` | Three-tier identity keys, regroup of existing leads, `conflict_detected` events, `identity_review_candidates` view | Executed 2026-09-16 |
| `009_identity_match_review.sql` | `identity_match_decisions`, `identity_review_queue` view, `resolve_identity_match()` for the admin Possible duplicates screen | Executed 2026-09-16 |
| `010_group_aware_claim.sql` | Identity helpers, `owned_group_npis()` for search, `assign_lead_groups()`, `identity_claim_requests`, extended `identity_review_queue`, backfill of ungrouped leads (`claim_leads()` now lives in 011) | Executed 2026-09-16 (Worker deployed after) |
| `011_claim_for_user.sql` | `app_users.can_claim_for_others`; `claim_leads()` redefined with an optional actor for claims on behalf of another user | Executed 2026-09-16 (Worker deployed after) |
| `012_medicare_refresh.sql` | `medicare_refresh_staging` + `apply_medicare_refresh()`: CMS DMEPOS by-Supplier data into `npi_cms_enrichment`, with history and claim-drop alerts | Executed 2026-09-17; re-run 2026-09-17 with the narrowed duplicate guard, so the 9,292 suppliers skipped on the first load can be picked up by the next `--apply` |
| `013_release_claimed_leads.sql` | `release_claimed_leads()`: "Return to Prospect" as a soft release with a `released` event | Executed 2026-09-17 (Worker deployed after) |
| `038_auto_claim_group.sql` | A claimed business's whole identity group goes to its owner: `auto_claim_group_siblings()`, `_for()`, one-off `auto_claim_existing_groups()` (dry run by default); `resolve_identity_match` calls it after a merge. Skips groups with a conflict, more than 50 siblings, disconnected or deactivated NPIs | Not run yet |
| `037_registry_review_page.sql` | `registry_review_page()`: the All providers list pages through the candidates table with cheap tests and applies the expensive "already decided" check only to one page (the review view hung after thousands of merges) | Not run yet |
| `036_registry_merge_batch.sql` | `registry_merge_next_batch()` reads Merge-all batches straight from the candidates table (the review view timed out after ~9,000 merges); `merge_identity_pair_if_safe()` also honors group-level "already decided" | Not run yet |
| `035_registry_merge_all.sql` | `registry_merge_preview()` + `merge_identity_pair_if_safe()` behind "Merge all eligible" (Tier 2 + official+phone; refuses groups owned by different agents) | Not run yet |
| `033_release_keeps_claimed_at.sql` | Fixes "Return to Prospect" failing on `leads.claimed_at` NOT NULL: `release_claimed_leads()` no longer nulls `claimed_at` | Not run yet |
| `014_claim_preflight.sql` | `identity_group_lookup()` + `claim_leads(..., p_dry_run)`: the claim rules with nothing written, so "Send to Sheet" refuses what claiming would refuse | Executed 2026-09-17 (Worker deployed after) |
| `015_provider_change_alerts.sql` | `apply_provider_changes_to_leads()`: refreshes claimed leads from an applied release and raises `provider_data_changed` alerts; `provider_change_queue` + `resolve_provider_change()` for the admin queue | Executed 2026-09-17, re-run the same day with the lead-scoped sync |
| `016_refresh_run_recovery.sql` | `abort_medicare_refresh()`, and `abort_nppes_refresh()` relaxed to accept a `complete` run: closing out a staged run whose staging is gone | Executed 2026-09-17 (used to close out the empty Medicare run) |
| `017_lead_sync_restart.sql` | `reset_lead_sync()`: clears the sync cursor so a run that has been synced can be synced again | **Not yet run — needed for `--sync-run --restart`** |
| `018_provider_search.sql` | `search_providers()` + its indexes: provider search against this project's own `npi_records`, every filter in SQL | **Production verification pending — required before `NPI_SOURCE=dmedesk`** |
| `020_lead_meetings.sql` | Adds `leads.meeting_at`, `meeting_duration_min`, `meeting_remind_before_min`, `meeting_email`, `meeting_opener_notes` (additive, nullable) plus a trigger that clears them when `claimed_by` changes | **Run (live)** See `documentation/plans/MEETINGS_PLAN.md` |
| `021_search_insights.sql` | Read-only: `search_insights()` (matched / unclaimed / left for you), `search_territory()`, `search_providers_v2()` (quality filters, ZIP, phone and text lookup, sort before paging) and their helpers. Leaves `search_providers()` untouched | **Run (live)** See `documentation/plans/SEARCH_INSIGHTS_PLAN.md` |
| `022_search_speed.sql` | Replaces three of 021's functions with cheaper versions: `search_insights()` counts in one pass, new `search_quick_counts()`, and `search_providers_v2()` drops the per-row specialty-name lookup. Read-only, rerun-safe | **Run (live)** |
| `024_remove_scoring.sql` | Removes fit scoring from search: `provider_filter_sql()` loses the minimum-score filter, `search_providers_v2()` loses the score (default order is NPI order; `sortBy` is `medicare`, `updated` or `name`), and `provider_score_sql()` is dropped. Functions only: no table or data changes; `leads.score_value` / `score_percentage` are left in place, unused | **Run (live)** |
| `025_territory_cache.sql` | Territory map without the timeout: new small table `territory_totals` (a few thousand rows), `refresh_territory_code()` recounts one specialty, `territory_stale_codes()` says which need it, and `search_territory()` now reads the table and subtracts claimed/disconnected leads live. Rerun-safe. Nothing else is touched | **Run (live)** |
| `026_user_controls.sql` | Adds one nullable column, `app_users.disabled_at`. A removed user keeps their row (leads and the append-only history point at it) but cannot sign in, and an open session ends within about 30 seconds. Rerun-safe, no data changes | **Run (live)** |
| `027_account_security.sql` | Adds three columns to `app_users`: `failed_logins`, `locked_until`, `must_change_password`. After 5 wrong passwords an account is locked for 15 minutes (an admin can unlock it); a temporary password set by an admin must be replaced at first sign-in. Rerun-safe, no data changes | **Run (live)** |
| `028_default_taxonomy.sql` | Adds `taxonomies.default_for_search` (and a unique index so at most one specialty is the default). Rerun-safe, no data changes | **Not yet run. Only the starting-specialty setting in Admin > Controls needs it; search works without it** |
| `029_call_taps.sql` | Creates `call_taps` (who tapped which NPI's number, and when; about 100 bytes a tap). Today and Team activity count a tap as a call, and a result logged soon after is the same call. Rerun-safe, touches nothing existing | **Not yet run. Until it is, taps on your own claimed leads are still counted (written to the lead's call log); taps on leads you have not claimed are not kept** |
| `031_avatar_notes.sql` | Creates `buddy_notes` and `buddy_seen` (notes an admin writes for everyone or one person, and who has been shown them). Rerun-safe, touches nothing existing | **Not yet run. Until it is, the avatar still greets and cheers people; Admin > Controls > Avatar notes can't save notes** |
| `032_avatar_extras.sql` | Adds `buddy_notes.kind` and `repeat_weekday`, and creates `buddy_reactions`, `buddy_people` (month-day birthday, start date) and `buddy_settings`. Rerun-safe, nothing dropped or rewritten | **Not yet run. Until it is, the avatar works as before; repeating notes, reactions and replies, birthdays and the team-win announcement need it** |
| `033_avatar_team.sql` | Creates `buddy_kudos`, `buddy_mood` (one tap a day; admins see anonymous totals only) and `buddy_scripts`. Rerun-safe, touches nothing existing | **Not yet run. Until it is, kudos, the mood check-in and call scripts say what they need; everything else in the avatar works** |
| `034_avatar_handover.sql` | Creates `buddy_handover` (one row per person: the note they left for their next shift, shown once). Rerun-safe, touches nothing existing | **Not yet run. Until it is, the handover note says what it needs; everything else works** |
| `037_user_avatars.sql` | Creates `user_avatars` (one row per person: a small profile picture, set by an admin; removed by setting it to null). Rerun-safe, touches nothing existing | **Not yet run. Until it is, everyone shows their initials and uploading a picture says what it needs** |
| `038_bad_numbers.sql` | Creates `bad_numbers` (one row per lead and 10-digit number flagged in call mode; taken back by setting `cleared_at`). Rerun-safe, touches nothing existing | **Not yet run. Until it is, call mode works as before and flagging a number says what it needs** |
| `039_last_updated_range.sql` | Replaces only `provider_filter_sql()` so the year filter is `lastupdated >= Jan 1 and < next Jan 1` instead of `to_char(...)` on every row. Same rows match. No table, index or data touched; rerun-safe | **Not yet run. Searches work as before until it is, just slower on "Updated in YYYY"** |
| `040_search_page_index.sql` | Creates `idx_npi_records_active_state_taxonomy` (state, specialty, NPI; active organisations) and refreshes statistics on `npi_records`. No table or data changed; rerun-safe; takes about a second and briefly blocks writes to `npi_records` | **Not yet run. Searches work as before, just reading far more per page** |
| `041_single_value_equality.sql` | Replaces only `provider_filter_sql()`: a single state or specialty is `= 'FL'` instead of `= any('{FL}')`, so sql/040's index returns rows in NPI order and a page stops after its own rows. Same rows; two or more values unchanged. No table, index or data touched; rerun-safe | **Not yet run. Searches work as before (a page reads ~6,000 rows and sorts them)** |
| `042_exclusion_flag.sql` | Adds nullable `npi_records.excluded_reason`; replaces `provider_filter_sql()` (041 plus one line) so flagged providers are hidden from search; adds `apply_exclusion_keywords()` (dry run by default, skips rep-held providers, never touches status/deactivation_date). Column add is catalog-only; the apply step updates ~120k rows in batches | **Not yet run. Searches work as before until it is; run the dry run before applying** |
| `043_territory_excludes_flagged.sql` | Replaces only `refresh_territory_code()` and `search_territory()` (025's versions plus `excluded_reason is null`) so the Territory map ignores keyword-excluded providers; marks the small `territory_totals` cache stale so it recounts. Needs 042. Rerun after the 042 apply finishes. No provider data touched | **Not yet run. The map keeps counting excluded providers until it is** |
| `044_remove_excluded_providers.sql` | Creates `remove_excluded_providers(dry_run, batch, confirm)`: permanently deletes keyword-flagged `npi_records` (plus their `npi_cms_enrichment`, `npi_identity_keys`, `lead_group_members` rows) in batches. Keeps any flagged provider with a lead, call, ownership event, claim request, or a shared identity group with a lead. No archive, no undo. Creating the function deletes nothing | **Not yet run. Nothing is removed until it is called with dry_run = false and the confirm phrase** |
| `049_identity_keys_one_row.sql` | `ALTER FUNCTION identity_candidate_keys(jsonb) ROWS 1`: a planner estimate only. Function body, results, tables and data untouched; rerun-safe | **Run 2026-10-19 (at the user's request). `prorows` is now 1** |
| `054_owner_name_index.sql` | Creates `idx_npi_records_official_name` (official last name, first name). No table or data changed; rerun-safe; about a second, briefly blocks writes to `npi_records` | **Not yet run. The same-owner lookup on a Prospect card keeps scanning the whole table and often times out** |
| `055_suggestion_done.sql` | Adds nullable `done_at` and `done_by` to `suggestions`. Existing rows stay open; nothing dropped; rerun-safe | **Not yet run. Admin still lists suggestions, but "Mark done" says this file is needed** |
| `057_claim_others_set_based.sql` | Patches the LIVE `claim_leads()` in place: step 3's per-lead `identity_candidate_keys()` call becomes one set-based pass with the same inputs and key functions. Stops with an error and changes nothing if the live text is not the sql/014 text. **Run `sql/audit_claim_cost.sql` first; query 4 must show 0 and 0** | **Not yet run. Claims keep timing out roughly half the time** |
| `058_advent_calendar.sql` | Creates `advent_doors` (one row per person per opened door) and `advent_people` (worn look and small jumper/cocoa design per person per year), RLS on, no grants to anon/authenticated. Nothing existing changed; rerun-safe | **Not yet run. The calendar shows on Today, but opening a door says this file is needed** |
| `059_lead_shown.sql` | Creates `lead_shown (user_id, npi, first_shown_at)`, RLS on, backfilled from every `search_progress.seen_npis` (~110k rows, ~15 MB); adds `lead_shown_among`, `record_leads_shown`, `search_insights_for_user`. Nothing existing changed; rerun-safe | **Run 2026-12-02 by the user; 111,132 rows backfilled** |
| `060_clear_applied_staging.sql` | Adds `clear_applied_nppes_staging()`: TRUNCATEs `nppes_refresh_staging` when every row belongs to an `applied` run, otherwise deletes only applied runs' rows. The loader calls it after each apply. Then run `select public.clear_applied_nppes_staging();` once | **Run 2026-12-02 by the user; NPPES staging now empty** |
| `061_clear_applied_medicare_staging.sql` | Replaces `clear_applied_nppes_staging()` so it applies the same rule to `medicare_refresh_staging` (truncate when every row belongs to an applied run, else delete only applied runs' rows). Same name and grants; the Medicare loader now calls it too. Then run `select public.clear_applied_nppes_staging();` once | **Run 2026-12-02 by the user; Medicare staging now empty** |
| `063_medicare_revocations.sql` | Creates `medicare_revocations` (one row per NPI) and `medicare_revocation_staging`, RLS on, no grants to anon/authenticated; adds `apply_medicare_revocations(run, alerts)`. Nothing existing changed; rerun-safe | **Run 2026-12-15 by the user; first load 7,377 rows, no alerts** |
| `064_lead_shown_business.sql` | Creates `lead_shown_business (user_id, business_key)`, RLS on, backfilled from `lead_shown` (~180k rows, ~18 MB estimated); adds `provider_business_keys` and `lead_shown_or_related`; replaces `record_leads_shown` and `search_insights_for_user` (same signatures). No lead, claim or group data touched; rerun-safe | **Run 2026-12-16 by the user; lookups checked on production** |
| `065_no_medicare_billing_filter.sql` | Replaces `provider_filter_sql(jsonb)` with sql/052's version plus the optional key `noMedicareBilling`. Every other search gets the same text as before. No table or data touched; rerun-safe. **If sql/052 is ever run again, run this after it** | **Run; confirmed installed on production 2026-12-16** |
| `066_ma_network_listings.sql` | Creates `ma_network_listings` and `ma_network_listing_staging` (RLS on, service role only) and `apply_ma_network_listings(run)`; replaces `provider_filter_sql(jsonb)` with sql/065's version plus the optional key `medicareAdvantage`. No existing data touched; rerun-safe. About 0.5 MB for 3,900 rows. **If sql/052 or sql/065 is ever run again, run this after it** | Run; confirmed installed 2026-12-16. Tested on a local PostgreSQL 18 first |
| `067_review_candidates_one_pass.sql` | Replaces the view `identity_review_candidates` with one that returns the same rows without calling `identity_candidate_keys()` once per lead. No table, function or data touched; rerun-safe. **Run the read-only check at its bottom first (expect 0 and 0). If sql/010 is ever run again, run this after it** | Run 2026-12-21 (check showed 0 and 0). Tested on a local PostgreSQL 18 first |
| `068_group_lookup_index.sql` | Creates `idx_lead_group_members_npi_group` (npi, with group_id; about 3.5 MB) so `registry_merge_preview()` and `registry_merge_next_batch()` stop reading the whole membership table. No table, function or data changed; rerun-safe; blocks claims and merges for seconds while it builds. **Also run the separate `vacuum` line in the file, or there may be no gain** | **Run 2026-12-21 by the user, with the vacuum line; the count then took 1.3 to 7.5 s on production** |
| `069_claimed_lead_last_taps.sql` | Adds the read-only function `claimed_lead_last_taps()` (service_role only). No table, view or data touched; rerun-safe. Without it Old leads reads the taps itself and Insights counts leads called before the chosen period as never called. |
| `070_supplier_products.sql` | Creates `supplier_products` and `supplier_products_staging` (RLS on, service role only) and `apply_supplier_products(run)`; replaces `provider_filter_sql(jsonb)` with sql/066's version plus the optional key `products`. No existing data touched; rerun-safe. About 8,000 rows. **If sql/052, sql/065 or sql/066 is ever run again, run this after it** | **Run 2026-12-22 by the user.** Tested on a local in-memory PostgreSQL (PGlite) first |
| `071_power_hours.sql` | Creates `power_hours` and `power_hour_members` (RLS on, service role only). Changes nothing existing. Without it the app shows no power hour. | Rerun-safe |

## Notes on individual files

**`002_identity_backfill.sql` is superseded.** It could overwrite a
previously reviewed NPI membership on a rerun. Use
`002_identity_backfill_safe.sql`, which preserves an existing membership.

**Before `002_*`,** confirm `public.npi_records` has the columns referenced
there. The repository's existing audit SQL confirms `npi`, `name`,
`address_state`, `authorizedofficial_firstname`,
`authorizedofficial_lastname`, `phone`, and `authorizedofficial_phone`; the
backfill also uses optional address fields only through a separately marked
adaptation point.

**`004`** must be installed before the ingestion CLI can stage a real
release. The CLI's staging row and this table's columns are written to match
each other exactly — change one and you must change the other.

**`007`** adds `deactivation_date` and `taxonomy_codes` to `npi_records`
(the live table, checked 2026-09-16, has neither; the first fill of
`taxonomy_codes` writes no history), then applies a staged run to
`npi_records` in batches, driven by
`python -m nppes_ingest ... --apply` (or `--apply-run <id>`). It writes only
columns present in both staging and the live `npi_records` — check with
`select * from public.nppes_apply_column_map();` before the first apply —
records a `provider_field_history` row per real change (canonical comparison,
so formatting-only differences don't count) and one `record_created` row per
new provider, refuses to apply the same source file twice without
`operator_override`, and never inserts from a deactivation file. Batches are
resumable. It replaces the earlier single-transaction draft of this file,
which was never run.

**`005`** is what the admin UI's "Resolve" button calls. Until it is
installed, the Admin tab still *lists* ownership conflicts (the Worker
aggregates those from tables that already exist), but resolving one returns
a clear "isn't installed yet" message instead of moving anything.

**`008`** changes group keys: legal suffixes are stripped from names, middle
initials are ignored, and name + official + phone auto-groups across states.
It moves automatically-assigned memberships only (never one with
`reviewed_by` set). Groups it newly splits across owners get a pending
`conflict_detected` event and appear in the Admin tab's Ownership conflicts
panel. Its key functions must stay in step with
`worker/src/services/leadPreflight.js`. Rerun-safe. Run it **after `006`**:
`006` expects each known conflict group to have exactly two members, and
regrouping can change that.

**`009`** backs the Admin tab's **Possible duplicates** list. Until it is
installed, that panel shows an "isn't installed yet" message. An admin's
"Same business — merge" combines the two NPIs' groups in one transaction
(moved memberships are marked reviewed, so a rerun of `008` never splits
them) and, if that puts different users' claims together, writes pending
`conflict_detected` events so the group appears under Ownership conflicts.
Ownership never changes here. "Not the same" records a dismissal and nothing
moves. Each pair can be decided once; both decisions require a reason.

**`010`** makes claiming group-aware. `POST /export/sheets` calls
`claim_leads()`, which for each lead (one transaction, groups locked in a
fixed order):

- skips an NPI the caller already claims;
- **blocks** an NPI whose identity group has an active claim by someone else;
- **holds for review** an NPI with an undecided Tier 2/3 match to someone
  else's active lead, recording an `identity_claim_requests` row so the pair
  shows in the Admin tab's Possible duplicates list;
- otherwise inserts the lead with its `group_id` and a `claimed` event.

A "Not the same" decision covers both businesses (every NPI in either
group), so a dismissed pair never holds a later claim. Search hides NPIs whose
group a teammate owns (`owned_group_npis()`), and Disconnected rows get a
group via `assign_lead_groups()` without an ownership check. Identity uses
`npi_records`, falling back to the search result or the lead's own columns
when the NPI isn't there — `008` now uses the same fallback, so rerunning it
keeps those groups. `010` backfills a group for every lead that has none.
Run it **before** deploying the Worker: until it exists, claiming returns an
"isn't installed yet" error instead of claiming without the check. Rerun-safe.

**`013`** fixes "Return to Prospect". It used to DELETE the lead row, which
now fails: every claim writes a `claimed` ownership event, and deleting the
lead makes Postgres null that event's `lead_id`, which the append-only
trigger rejects. `release_claimed_leads()` instead writes a `released` event
and clears `claimed_by` / `claimed_at` / `reminder_at`, resetting status to
`new`. The row and its history stay; ownership checks all test
`claimed_by is not null`, so the NPI is claimable again — though its identity
group stays protected while the same owner holds another NPI in it. Search
was also updated to stop hiding released NPIs. Install this and redeploy the
Worker together.

**`015`** is the second half of a refresh. `007` updates `npi_records` and
records every changed field in `provider_field_history`, and deliberately
stops there. `apply_provider_changes_to_leads(run_id)` then refreshes the
provider-owned snapshot on active leads (company name, phone, address,
specialty, NPPES last-updated, and the contact only when `contact_source =
'nppes'` — a scraped contact is the rep's own find) and raises one pending
`provider_data_changed` alert per claimed lead whose provider changed in a
way its rep has to know: phone, authorized official, organization name,
city/state, status, deactivation. It never touches `claimed_by`, `status`,
`notes`, `reminder_at` or `is_disconnected`, and it never moves a lead
between groups — a change to the identity keys themselves is flagged
`metadata.group_review` for an admin instead. Batched and resumable off a
cursor on the run, so an interrupted sync continues and a finished one is a
no-op; the alert for one lead in one run can only be raised once. Decisions
live in `provider_change_decisions` rather than on the event, because
`lead_ownership_events` is append-only. `python -m nppes_ingest --apply`
runs it automatically once the apply finishes (`--skip-lead-sync` opts out;
applying the same run again picks it up later). Rerun-safe.

**`018`** lets search read from this project instead of the mirror. The app
has always searched the fakeNPI project over HTTP, one page at a time, while
this project holds the same providers in `npi_records` — 387k of them after
the September refresh, covering 3,579 of the 3,611 leads people own.
`search_providers(criteria, limit, skip)` does that search here: every filter
runs in SQL, including the three the mirror can't do (name terms, excluded
keywords, last-updated years) which the Worker used to apply *after* paging —
and the specialty filter resolves through `public.taxonomies`, because
`npi_records.taxonomy_description` has never been populated (only the code
is) — against the column alone a specialty search matched nothing at all —
which is why a page of 200 could come back with three usable rows. Deactivated
providers and individuals are left out unless asked for, Medicare enrichment
is joined in the same query, and the full match count rides on every row.
Results are ordered by NPI because paging needs a stable order.

Only the filters a search actually carries reach the query. Written the
obvious way — one static query with `(:param is null or column = :param)`
per filter — the planner can't see any of the comparisons and scans all
394k rows every time: a search by specialty alone took over 8s and was
cancelled by Supabase's statement timeout. Built per search, each filter is
a plain comparison answered from an index.

The expensive half of a search is the match count: it has to account for
every matching provider, not just the fifty on the page — 24,078 for a single
state — and that cost grows with how popular the search is. Counting now
stops at 5,000 and the row says `count_capped`, so the work any search can do
is bounded whatever the table looks like that day; and `includeCount: false`
skips it altogether, which is what a rep's search does — it fans out into
dozens of these queries per request and reads none of the counts, since the
Prospect view reports how many leads came back, not how many providers
matched. Paging past the cap is unaffected.

Two partial indexes also carry the active-organization test in the index
predicate and the NPI in the index itself, so what counting remains can be
answered from the index alone. Measured on 394,755 generated providers, every
search shape lands between 4ms and 90ms. **Run `vacuum (analyze)
public.npi_records;` once after this file**, as the only statement in the
editor (it can't run inside a transaction): an index-only scan needs the
visibility map, which a bulk load leaves unset, and each refresh updates
~200k rows. Worth repeating after every refresh. Every value goes through
`quote_literal`; nothing from the caller is interpolated raw. A trigram
index for name search is created where `pg_trgm` is available; without it
search still works, just slower. The Worker picks a source with `NPI_SOURCE`
(see `worker/README.md`), so the cutover is a variable, not a deploy.
Read-only and rerun-safe.

**`017`** makes a finished lead sync runnable again. The sync resumes from a
cursor on the run, which means a run that has been synced once can never be
synced again: the cursor sits past the last NPI, the next call finds nothing
below it and reports "nothing to do". That bit — a release synced once under
the older, unscoped query left a cursor past the end, so the next run
reported 0 refreshed while 3,558 claimed leads still showed pre-refresh data.
`reset_lead_sync(run)` clears the cursor, and `--sync-run <id> --restart`
calls it. Re-running a sync is safe by construction: the snapshot copy is
idempotent, and an alert for one lead in one run can only exist once.

**`016`** closes out a run that can't go anywhere. A Medicare run was left
at `staged` / `staging_state = complete` with `row_count` 60,060 while
`medicare_refresh_staging` held none of its rows — the loader's rollback
deleted the rows and then failed to mark the run failed. Applying it is
correctly refused ("staging count changed (0 staged, 60060 recorded)"), but
nothing could close it: Medicare had no abort, and `abort_nppes_refresh`
refused any run whose `staging_state` was `complete`. Now there is an abort
per source, and the rule that matters is the one enforced — a run that is
mid-apply or applied is never abortable. The loader was fixed to mark a run
failed *before* deleting its rows, so a half-finished rollback leaves a
failed run with orphan rows (which every apply refuses) instead of a run
that still looks applyable. Rerun-safe.

**`014`** makes "Send to Sheet" ask before it copies. It used to write a
rep's search results into their `Claimed - <Name>` tab without asking the
database anything, so a lead a teammate already owned could be copied into a
second rep's spreadsheet while the app said it was someone else's. Rather
than repeat the claim rules in a second place, `claim_leads` gained a
`p_dry_run` argument: it decides every lead exactly as a real claim would and
writes nothing — no lead, no group or membership, no ownership event, no
review request, and no advisory locks, so a preflight can never hold up a
real claim. `identity_group_lookup()` is `ensure_identity_membership()` made
read-only for it. The Worker falls back to the coarser 010 checks (claimed
NPIs and teammate-owned groups, but no Tier 2/3 hold) until this is
installed. The file redefines `claim_leads` rather than adding an overload,
for the same reason `011` did. Rerun-safe.

**`012`** backs the Medicare loader (`python -m nppes_ingest.medicare`).
`npi_cms_enrichment` in DME Desk exists but was empty (checked 2026-09-16), so
search can't switch off fakeNPI until this has loaded. `apply_medicare_refresh()`
applies only NPIs present in `npi_records`, records changed values in
`provider_field_history` (source `medicare`), raises a pending
`provider_data_changed` event for a claimed lead whose claims fell by more
than half, never clears an NPI just because it's missing from a release, and refuses
identical content without `operator_override` only when there are no
newly eligible providers to load (so re-running after an NPPES refresh picks
up suppliers that were skipped before). CMS publishes one data year at a
time, so most monthly runs change little. Re-run this file to update the
function (it is rerun-safe).

**`011`** lets an integration account (e.g. BD MEETINGS) claim for a named
teammate via `POST /admin/claim-for-user` (see
`documentation/operations/BD_MEETINGS_CLAIM_FOR_USER.md`). It adds
`app_users.can_claim_for_others` and replaces `claim_leads(uuid, jsonb)` with
`claim_leads(uuid, jsonb, p_actor_id uuid default null)`: normal claims call it
exactly as before; an on-behalf claim records `source = 'claim_for_user'`,
`approved_by` and `metadata.actor_user_id`, and the database refuses an actor
that is neither an admin nor flagged. `claim_leads` is defined only in `011`
(no longer in `010`), so re-running `010` can't recreate the old overload
beside it. Rerun-safe.

**`006`** carries the two approved owner decisions from 2026-09-02. The
usernames at the top are filled in: Ben Arthur approves, Rick Nelson receives
1FOOT 2FOOT, and Nora Atkins receives Advanced Home Medical Supplies. The
groups are found by NPI, so the other current owner (Kaity James) and users
not involved need no entry. All three usernames are checked for exactly one
match, and the approver must be an admin; it raises rather than guessing. It
is one transaction and is safe to re-run — once a group has a single owner
there is nothing left to reassign.

The table above records the current execution state: 000, 001, safe 002, and
003 were executed on 2026-08-31; 005, 006, 008, 009, 010, and 011 on 2026-09-16;
012, 013, 014 and then 004, 007 and 015 (as one bundle) on 2026-09-17 (the
Worker was deployed after 013 and again after 014)
(006 and 008 were first fixed for the Supabase SQL Editor in PR #31; the Worker
with group-aware claiming was deployed after 010, and with claim-for-user after
011). 004 and 007 are
still manual and are only needed before the NPPES ingest applies a release.
The agent never executes SQL against Supabase. Verify after every step.

The future staged-to-live apply must reject any run unless status is staged,
staging_state is complete, expected and recorded staged counts match, and the
database staging count matches those recorded counts. A hard process
termination can leave separate REST calls incomplete; it cannot be rolled
back by REST alone, so apply preflight must reject uploading and failed runs.

