-- 048: delete first-fill rows from provider_field_history, then reclaim the space.
-- APPLIED 2026-10-19 at the user's explicit request, ALREADY RUN - do not re-run.
-- provider_field_history is an append-only audit table (trigger
-- provider_field_history_append_only), so the delete is rejected unless that
-- trigger is disabled. It was disabled and re-enabled inside the same
-- transaction as each delete batch (3 batches); afterwards tgenabled = 'O'.
-- Result: 405,843 rows deleted (25,094 remain); table 82 MB -> 7.6 MB.
--
-- What these rows are: the 2026-09-17 NPPES refresh (run 45cff87f-...) logged the
-- first value of address_line1, enumeration_date and address_line2 for each NPI
-- (old_value is null). They record no change, and the change-alert logic
-- (sql/015, nppes_escalating_fields()) never reads these three fields.
-- Measured 2026-10-19: 405,843 rows, about 47 MB of row data.
--
-- Not touched: every row with a non-null old_value (real changes), every other
-- field, every other refresh run, and the 2026-09-16 Medicare run.
--
-- Step 0 - preview (read-only). Expect about 405,843 rows:
select count(*) as rows_to_delete
  from public.provider_field_history
 where refresh_run_id = '45cff87f-e413-4022-b123-fa19736ae665'
   and source = 'nppes'
   and old_value is null
   and field_name in ('address_line1', 'enumeration_date', 'address_line2');

-- Step 1 - delete in batches of 50,000. Re-run this statement until it reports
-- DELETE 0 (about 9 runs). Each run is its own transaction, so a timeout loses
-- at most one batch.
delete from public.provider_field_history
 where id in (
   select id
     from public.provider_field_history
    where refresh_run_id = '45cff87f-e413-4022-b123-fa19736ae665'
      and source = 'nppes'
      and old_value is null
      and field_name in ('address_line1', 'enumeration_date', 'address_line2')
    limit 50000
 );

-- Step 2 - give the space back. A plain DELETE leaves the disk space inside the
-- table, so Supabase's database size does not drop until this runs. Run it ALONE
-- (it cannot run inside a transaction block). It rewrites the table and its
-- indexes and holds an exclusive lock on provider_field_history while it runs;
-- nothing in the live app reads this table, but do not start it during an NPPES
-- refresh. Needs temporary room for the rewritten copy (about 40 MB).
--
-- vacuum full public.provider_field_history;
--
-- Step 3 - confirm:
-- select pg_size_pretty(pg_total_relation_size('public.provider_field_history'));
-- select pg_size_pretty(pg_database_size(current_database()));
