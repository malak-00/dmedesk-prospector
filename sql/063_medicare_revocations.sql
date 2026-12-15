-- DME Desk Prospector: suppliers whose Medicare billing privileges were revoked.
-- MANUAL ONLY: review against the live schema before execution.
-- Run after 001, 007, 015 and 016. Rerun-safe. Adds two tables and one function; nothing existing is changed.
--
-- Loaded by: python -m nppes_ingest.revocations [--apply]
-- which reads CMS's "Revoked Medicare Providers and Suppliers" list (~8,600 rows, updated monthly) into
-- medicare_revocation_staging under one refresh_runs row, then calls apply_medicare_revocations().
--
-- refresh_runs.source and provider_field_history.source only allow 'nppes' and 'medicare' (sql/001), so these
-- runs use source 'medicare' and are told apart by metadata.run_type = 'medicare-revocations'.
-- apply_medicare_refresh() refuses such a run (it has no rows in medicare_refresh_staging).
--
-- apply_medicare_revocations(run, alerts) in one transaction:
--   * medicare_revocations becomes exactly the staged list: new NPIs inserted, changed ones updated, and NPIs
--     CMS no longer lists deleted (reinstated). Every NPI on the list is kept, in npi_records or not, so a
--     provider added by a later NPPES refresh is flagged straight away;
--   * each change to a provider we hold (npi_records) writes one provider_field_history row,
--     field_name 'medicare_revoked', so the history outlives the delete;
--   * a claimed, not disconnected lead whose NPI is NEWLY revoked gets one pending review event in the existing
--     provider-change queue (event_type 'provider_data_changed', the only type sql/001 allows for this).
--     Nothing on the lead changes: no release, no regrouping;
--   * the FIRST load never alerts, whatever p_alerts says: every revocation would look new at once;
--   * refused when the staged list is under 90% of the current one (a cut-off download would otherwise read as
--     mass reinstatement), unless refresh_runs.metadata.operator_override = 'true';
--   * refused when a newer revocation run was already applied.
--
-- ROLLBACK (if ever needed; the app treats a missing table as "no flags"):
--   drop function public.apply_medicare_revocations(uuid, boolean);
--   drop table public.medicare_revocation_staging; drop table public.medicare_revocations;

begin;

create table if not exists public.medicare_revocations (
  npi text primary key check (npi ~ '^\d{10}$'),
  enrollment_id text,
  provider_type text,
  reason text,
  revoked_on date,
  bar_expires_on date,
  state text,
  refresh_run_id uuid references public.refresh_runs(id) on delete set null,
  first_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.medicare_revocation_staging (
  refresh_run_id uuid not null references public.refresh_runs(id) on delete cascade,
  npi text not null check (npi ~ '^\d{10}$'),
  enrollment_id text,
  provider_type text,
  reason text,
  revoked_on date,
  bar_expires_on date,
  state text,
  created_at timestamptz not null default now(),
  primary key (refresh_run_id, npi)
);

alter table public.medicare_revocations enable row level security;
alter table public.medicare_revocation_staging enable row level security;
revoke all on public.medicare_revocations from public, anon, authenticated;
revoke all on public.medicare_revocation_staging from public, anon, authenticated;
grant select on public.medicare_revocations to service_role;
grant select, insert, delete on public.medicare_revocation_staging to service_role;

comment on table public.medicare_revocations is
  'CMS Revoked Medicare Providers and Suppliers, latest revocation per NPI. Replaced by apply_medicare_revocations().';
comment on table public.medicare_revocation_staging is
  'Rows awaiting apply_medicare_revocations(). Written by scripts/nppes_ingest/revocations.py.';

create or replace function public.apply_medicare_revocations(p_run_id uuid, p_alerts boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_run public.refresh_runs%rowtype;
  v_staged integer;
  v_current integer;
  v_first boolean;
  v_inserted integer := 0;
  v_updated integer := 0;
  v_removed integer := 0;
  v_alerts integer := 0;
begin
  -- One apply at a time; searches can still read the list.
  lock table public.medicare_revocations in share row exclusive mode;

  select * into v_run from public.refresh_runs where id = p_run_id for update;
  if not found then raise exception 'refresh run % does not exist', p_run_id; end if;
  if v_run.source <> 'medicare'
     or coalesce(v_run.metadata->>'run_type', '') <> 'medicare-revocations'
     or v_run.status <> 'staged'
     or coalesce(v_run.metadata->>'staging_state', '') <> 'complete' then
    raise exception 'refresh run % must be a staged, complete Medicare revocation run to apply', p_run_id;
  end if;

  select count(*) into v_staged from public.medicare_revocation_staging where refresh_run_id = p_run_id;
  if v_staged = 0 or v_staged <> coalesce(v_run.row_count, -1) then
    raise exception 'refresh run % staging count changed (% staged, % recorded)', p_run_id, v_staged, v_run.row_count;
  end if;

  if exists (select 1 from public.refresh_runs x
              where x.id <> p_run_id and x.source = 'medicare' and x.status = 'applied'
                and x.metadata->>'run_type' = 'medicare-revocations'
                and x.started_at > v_run.started_at) then
    raise exception 'a newer revocation run than % was already applied', p_run_id;
  end if;

  select count(*) into v_current from public.medicare_revocations;
  v_first := v_current = 0;
  if v_staged < v_current * 0.9 and coalesce(v_run.metadata->>'operator_override', 'false') <> 'true' then
    raise exception 'refresh run % holds % revocations but the current list has %; refusing a list this much shorter (set metadata.operator_override to apply it)',
      p_run_id, v_staged, v_current;
  end if;

  -- Alerts and history first, while the old list is still in place.
  if p_alerts and not v_first then
    insert into public.lead_ownership_events
      (lead_id, npi, group_id, event_type, reason, source, source_ref, requires_review, review_status, metadata)
    select l.id, l.npi, l.group_id, 'provider_data_changed',
           'CMS revoked this provider''s Medicare billing privileges',
           'medicare_revocations', p_run_id::text, true, 'pending',
           jsonb_build_object(
             'changes', jsonb_build_array(jsonb_build_object(
               'field', 'medicare_revoked',
               'oldValue', null,
               'newValue', concat_ws('; ',
                 'Revoked ' || s.revoked_on::text,
                 'can re-enroll ' || s.bar_expires_on::text,
                 nullif(s.reason, '')))),
             'fields', jsonb_build_array('medicare_revoked'),
             'group_review', false,
             'revoked_on', s.revoked_on,
             'bar_expires_on', s.bar_expires_on,
             'revocation_reason', s.reason,
             'owner_user_id', l.claimed_by,
             'refresh_run_id', p_run_id)
      from public.medicare_revocation_staging s
      join public.leads l on l.npi = s.npi and l.claimed_by is not null and not coalesce(l.is_disconnected, false)
     where s.refresh_run_id = p_run_id
       and not exists (select 1 from public.medicare_revocations m where m.npi = s.npi)
       and not exists (select 1 from public.lead_ownership_events x
                        where x.lead_id = l.id and x.event_type = 'provider_data_changed'
                          and x.source = 'medicare_revocations' and x.source_ref = p_run_id::text);
    get diagnostics v_alerts = row_count;
  end if;

  insert into public.provider_field_history (npi, field_name, old_value, new_value, source, refresh_run_id)
  select coalesce(s.npi, m.npi), 'medicare_revoked',
         case when m.npi is not null then jsonb_build_object(
           'revoked_on', m.revoked_on, 'bar_expires_on', m.bar_expires_on, 'reason', m.reason) end,
         case when s.npi is not null then jsonb_build_object(
           'revoked_on', s.revoked_on, 'bar_expires_on', s.bar_expires_on, 'reason', s.reason) end,
         'medicare', p_run_id
    from (select * from public.medicare_revocation_staging where refresh_run_id = p_run_id) s
    full join public.medicare_revocations m on m.npi = s.npi
   where (s.npi is null or m.npi is null
          or (m.revoked_on, m.bar_expires_on, m.reason) is distinct from (s.revoked_on, s.bar_expires_on, s.reason))
     and exists (select 1 from public.npi_records r where r.npi = coalesce(s.npi, m.npi));

  delete from public.medicare_revocations m
   where not exists (select 1 from public.medicare_revocation_staging s
                      where s.refresh_run_id = p_run_id and s.npi = m.npi);
  get diagnostics v_removed = row_count;

  update public.medicare_revocations m
     set enrollment_id = s.enrollment_id, provider_type = s.provider_type, reason = s.reason,
         revoked_on = s.revoked_on, bar_expires_on = s.bar_expires_on, state = s.state,
         refresh_run_id = p_run_id, updated_at = now()
    from public.medicare_revocation_staging s
   where s.refresh_run_id = p_run_id and s.npi = m.npi
     and (m.enrollment_id, m.provider_type, m.reason, m.revoked_on, m.bar_expires_on, m.state)
         is distinct from (s.enrollment_id, s.provider_type, s.reason, s.revoked_on, s.bar_expires_on, s.state);
  get diagnostics v_updated = row_count;

  insert into public.medicare_revocations
    (npi, enrollment_id, provider_type, reason, revoked_on, bar_expires_on, state, refresh_run_id)
  select s.npi, s.enrollment_id, s.provider_type, s.reason, s.revoked_on, s.bar_expires_on, s.state, p_run_id
    from public.medicare_revocation_staging s
   where s.refresh_run_id = p_run_id
     and not exists (select 1 from public.medicare_revocations m where m.npi = s.npi);
  get diagnostics v_inserted = row_count;

  -- The list now holds these rows, so this run's staging copy is done with.
  delete from public.medicare_revocation_staging where refresh_run_id = p_run_id;

  update public.refresh_runs
     set status = 'applied', completed_at = now(),
         metadata = metadata || jsonb_build_object(
           'apply_state', 'applied', 'apply_finished_at', now(), 'apply_first_load', v_first,
           'apply_inserted', v_inserted, 'apply_updated', v_updated, 'apply_removed', v_removed,
           'apply_unchanged', v_staged - v_inserted - v_updated, 'apply_alerts', v_alerts)
   where id = p_run_id;

  return jsonb_build_object(
    'run_id', p_run_id, 'status', 'applied', 'first_load', v_first,
    'inserted', v_inserted, 'updated', v_updated, 'removed', v_removed,
    'unchanged', v_staged - v_inserted - v_updated, 'alerts', v_alerts);
end $$;

revoke all on function public.apply_medicare_revocations(uuid, boolean) from public, anon, authenticated;
grant execute on function public.apply_medicare_revocations(uuid, boolean) to service_role;

commit;

-- Verification (read-only). Right after running this file both counts are 0:
-- select (select count(*) from public.medicare_revocations) as revoked,
--        (select count(*) from public.medicare_revocation_staging) as staged;
--
-- After the first load (python -m nppes_ingest.revocations --apply --no-alerts):
-- select id, status, row_count, metadata->>'apply_inserted' inserted, metadata->>'apply_updated' updated,
--        metadata->>'apply_removed' removed, metadata->>'apply_alerts' alerts
--   from public.refresh_runs where metadata->>'run_type' = 'medicare-revocations' order by started_at desc limit 5;
--
-- The claimed leads that are on the list, for an admin to go through with the reps:
-- select u.display_name as owner, l.company_name, l.npi, l.city, l.state, l.status,
--        m.revoked_on, m.bar_expires_on, m.reason
--   from public.medicare_revocations m
--   join public.leads l on l.npi = m.npi and l.claimed_by is not null and not coalesce(l.is_disconnected, false)
--   left join public.app_users u on u.id = l.claimed_by
--  order by u.display_name, m.revoked_on desc;
