-- DME Desk Prospector: free the space held by NPPES staging rows of runs that are already applied.
-- MANUAL ONLY: review against the live schema before execution.
-- Rerun-safe. Deletes ONLY nppes_refresh_staging rows of refresh runs whose status is 'applied'.
-- Nothing in npi_records, provider_field_history, leads, claims or audit tables is touched.
--
-- Why (2026-12-02): the database is about 300 MB over the 500 MB free limit. The November 2026 load
-- left 628k staging rows behind (run 6f5e816c "2026-11-02-full", ~271k rows; run 022e8c41
-- "2026-11-09-deactivation", ~357k rows). Both runs are 'applied'; only the loader reads this table, and an
-- applied run never reads its staging rows again. In September the same table held 256 MB.
--
-- clear_applied_nppes_staging(): TRUNCATE when every staged row belongs to an applied run (TRUNCATE gives
-- the disk space back at once; a DELETE would need VACUUM FULL). Otherwise it deletes only the applied
-- runs' rows and leaves a staged or uploading run alone. The loader calls it after each successful apply
-- (scripts/nppes_ingest/apply.py), so staging no longer piles up month after month.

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
begin
  lock table public.nppes_refresh_staging in exclusive mode;

  select count(*) into v_other
    from public.nppes_refresh_staging s
    join public.refresh_runs r on r.id = s.refresh_run_id
   where r.status <> 'applied';

  if v_other = 0 then
    select count(*) into v_removed from public.nppes_refresh_staging;
    truncate table public.nppes_refresh_staging;
    return jsonb_build_object('mode', 'truncate', 'removed', v_removed, 'kept', 0);
  end if;

  delete from public.nppes_refresh_staging s
   using public.refresh_runs r
   where r.id = s.refresh_run_id and r.status = 'applied';
  get diagnostics v_removed = row_count;
  return jsonb_build_object('mode', 'delete', 'removed', v_removed, 'kept', v_other,
                            'note', 'Rows of runs not yet applied were kept; run VACUUM FULL public.nppes_refresh_staging to give the space back.');
end;
$$;

revoke all on function public.clear_applied_nppes_staging() from public, anon, authenticated;
grant execute on function public.clear_applied_nppes_staging() to service_role;

commit;

-- Before (read-only): staged rows per run, and the database size.
-- select r.id, r.status, r.metadata->>'label' as label, count(*) from public.nppes_refresh_staging s
--   join public.refresh_runs r on r.id = s.refresh_run_id group by 1, 2, 3;
-- select pg_size_pretty(pg_database_size(current_database()));
--
-- Then free the space:
-- select public.clear_applied_nppes_staging();
--
-- After (read-only):
-- select pg_size_pretty(pg_total_relation_size('public.nppes_refresh_staging'));
-- select pg_size_pretty(pg_database_size(current_database()));
