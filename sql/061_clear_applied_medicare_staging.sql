-- DME Desk Prospector: the staging cleanup (sql/060) also frees the Medicare loading table.
-- MANUAL ONLY: review against the live schema before execution.
-- Run after 060. Rerun-safe. Replaces clear_applied_nppes_staging() (same name and grants, so both loaders
-- keep calling it). Deletes ONLY staging rows of refresh runs whose status is 'applied'.
-- Nothing in npi_records, npi_cms_enrichment, history, leads, claims or audit tables is touched.
--
-- Why (2026-12-02): medicare_refresh_staging still held the ~60k rows (8.7 MB) of the applied November
-- Medicare run (ffabc149). apply_medicare_refresh() only reads the staging rows of the run it is applying,
-- and compares other runs by their metadata checksum, so an applied run's rows are never read again.
--
-- Same rule as 060 for each table: TRUNCATE when every row belongs to an applied run (gives the space
-- back at once), otherwise delete only the applied runs' rows and leave a run in progress alone.

begin;

create or replace function public.clear_applied_nppes_staging()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_other bigint;
  v_removed bigint;
  v_nppes jsonb;
  v_medicare jsonb;
begin
  lock table public.nppes_refresh_staging in exclusive mode;
  lock table public.medicare_refresh_staging in exclusive mode;

  -- NPPES (unchanged from 060)
  select count(*) into v_other
    from public.nppes_refresh_staging s
    join public.refresh_runs r on r.id = s.refresh_run_id
   where r.status <> 'applied';
  if v_other = 0 then
    select count(*) into v_removed from public.nppes_refresh_staging;
    truncate table public.nppes_refresh_staging;
    v_nppes := jsonb_build_object('mode', 'truncate', 'removed', v_removed, 'kept', 0);
  else
    delete from public.nppes_refresh_staging s
     using public.refresh_runs r
     where r.id = s.refresh_run_id and r.status = 'applied';
    get diagnostics v_removed = row_count;
    v_nppes := jsonb_build_object('mode', 'delete', 'removed', v_removed, 'kept', v_other);
  end if;

  -- Medicare
  select count(*) into v_other
    from public.medicare_refresh_staging s
    join public.refresh_runs r on r.id = s.refresh_run_id
   where r.status <> 'applied';
  if v_other = 0 then
    select count(*) into v_removed from public.medicare_refresh_staging;
    truncate table public.medicare_refresh_staging;
    v_medicare := jsonb_build_object('mode', 'truncate', 'removed', v_removed, 'kept', 0);
  else
    delete from public.medicare_refresh_staging s
     using public.refresh_runs r
     where r.id = s.refresh_run_id and r.status = 'applied';
    get diagnostics v_removed = row_count;
    v_medicare := jsonb_build_object('mode', 'delete', 'removed', v_removed, 'kept', v_other);
  end if;

  -- Top-level mode/removed keep 060's shape for the NPPES loader's log line.
  return v_nppes
      || jsonb_build_object('removed', (v_nppes->>'removed')::bigint + (v_medicare->>'removed')::bigint,
                            'nppes', v_nppes, 'medicare', v_medicare);
end;
$$;

revoke all on function public.clear_applied_nppes_staging() from public, anon, authenticated;
grant execute on function public.clear_applied_nppes_staging() to service_role;

commit;

-- Then free the space once:
-- select public.clear_applied_nppes_staging();
--
-- After (read-only):
-- select pg_size_pretty(pg_total_relation_size('public.medicare_refresh_staging'));
-- select pg_size_pretty(pg_database_size(current_database()));
