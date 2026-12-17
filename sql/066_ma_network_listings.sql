-- DME Desk Prospector: suppliers listed in an insurer's Medicare Advantage network (label and Prospect filter).
-- MANUAL ONLY: review against the live schema before execution. Run after 001, 016 and 065. Rerun-safe.
--
-- Loaded by: python -m nppes_ingest.ma_networks ... [--apply], one insurer per run.
--
--   ma_network_listings          one row per supplier and insurer: the plan year and how many of the insurer's MA
--                                plans in the supplier's own state list it. No row NEVER means "not in network".
--   ma_network_listing_staging   rows waiting for apply_ma_network_listings()
--   apply_ma_network_listings()  makes ONE insurer's rows match the staged run. Other insurers are not touched.
--                                Refused when the run is not complete, when a newer run of that insurer was applied,
--                                or when it holds under 80% of the insurer's current rows (a cut-off read), unless
--                                refresh_runs.metadata.operator_override = 'true'
--   provider_filter_sql()        sql/065's version plus the optional key medicareAdvantage. Without the key the text
--                                is what sql/065 returned, so existing searches do not change.
--
-- refresh_runs.source only allows 'nppes' and 'medicare' (sql/001), so these runs use 'medicare' and are told apart
-- by metadata.run_type = 'ma-networks', like sql/063. Leads are never changed and no alert is raised.
-- If sql/052 or sql/065 is ever run again, run this file after it.
--
-- ROLLBACK: run sql/065 again, then
--   drop function public.apply_ma_network_listings(uuid);
--   drop table public.ma_network_listing_staging; drop table public.ma_network_listings;

begin;

do $do$
begin
  if to_regprocedure('public.provider_filter_sql_base(jsonb)') is null
     or public.provider_filter_sql('{"noMedicareBilling":true}') not like '%total_claims, 0) = 0%' then
    raise exception 'Run sql/065_no_medicare_billing_filter.sql first';
  end if;
end
$do$;

create table if not exists public.ma_network_listings (
  npi text not null check (npi ~ '^\d{10}$'),
  insurer text not null check (insurer = btrim(insurer) and insurer <> ''),
  plan_year integer not null check (plan_year between 2020 and 2100),
  plans_in_state integer not null check (plans_in_state > 0),
  refresh_run_id uuid references public.refresh_runs(id) on delete set null,
  checked_at timestamptz not null default now(),
  primary key (npi, insurer)
);

create table if not exists public.ma_network_listing_staging (
  refresh_run_id uuid not null references public.refresh_runs(id) on delete cascade,
  npi text not null check (npi ~ '^\d{10}$'),
  plan_year integer not null,
  plans_in_state integer not null,
  primary key (refresh_run_id, npi)
);

alter table public.ma_network_listings enable row level security;
alter table public.ma_network_listing_staging enable row level security;
revoke all on public.ma_network_listings from public, anon, authenticated;
revoke all on public.ma_network_listing_staging from public, anon, authenticated;
grant select on public.ma_network_listings to service_role;
grant select, insert, delete on public.ma_network_listing_staging to service_role;

comment on table public.ma_network_listings is
  'Suppliers listed in an insurer''s Medicare Advantage network in their own state. A missing row never means "not in network".';

create or replace function public.apply_ma_network_listings(p_run_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_run public.refresh_runs%rowtype;
  v_insurer text;
  v_staged integer;
  v_current integer;
  v_removed integer;
  v_written integer;
begin
  -- One apply at a time; searches can still read the listings.
  lock table public.ma_network_listings in share row exclusive mode;

  select * into v_run from public.refresh_runs where id = p_run_id for update;
  if not found then raise exception 'refresh run % does not exist', p_run_id; end if;
  v_insurer := nullif(btrim(v_run.metadata->>'insurer'), '');
  if v_run.source <> 'medicare'
     or coalesce(v_run.metadata->>'run_type', '') <> 'ma-networks'
     or v_insurer is null
     or v_run.status <> 'staged'
     or coalesce(v_run.metadata->>'staging_state', '') <> 'complete' then
    raise exception 'refresh run % must be a staged, complete Medicare Advantage network run to apply', p_run_id;
  end if;

  select count(*) into v_staged from public.ma_network_listing_staging where refresh_run_id = p_run_id;
  if v_staged = 0 or v_staged <> coalesce(v_run.row_count, -1) then
    raise exception 'refresh run % staging count changed (% staged, % recorded)', p_run_id, v_staged, v_run.row_count;
  end if;

  if exists (select 1 from public.refresh_runs x
              where x.id <> p_run_id and x.source = 'medicare' and x.status = 'applied'
                and x.metadata->>'run_type' = 'ma-networks'
                and btrim(x.metadata->>'insurer') = v_insurer
                and x.started_at > v_run.started_at) then
    raise exception 'a newer % run than % was already applied', v_insurer, p_run_id;
  end if;

  select count(*) into v_current from public.ma_network_listings where insurer = v_insurer;
  if v_staged < v_current * 0.8 and coalesce(v_run.metadata->>'operator_override', 'false') <> 'true' then
    raise exception 'refresh run % holds % suppliers but % has % now; refusing a list this much shorter (set metadata.operator_override to apply it)',
      p_run_id, v_staged, v_insurer, v_current;
  end if;

  delete from public.ma_network_listings m
   where m.insurer = v_insurer
     and not exists (select 1 from public.ma_network_listing_staging s
                      where s.refresh_run_id = p_run_id and s.npi = m.npi);
  get diagnostics v_removed = row_count;

  insert into public.ma_network_listings (npi, insurer, plan_year, plans_in_state, refresh_run_id, checked_at)
  select s.npi, v_insurer, s.plan_year, s.plans_in_state, p_run_id, now()
    from public.ma_network_listing_staging s
   where s.refresh_run_id = p_run_id
  on conflict (npi, insurer) do update
     set plan_year = excluded.plan_year, plans_in_state = excluded.plans_in_state,
         refresh_run_id = excluded.refresh_run_id, checked_at = excluded.checked_at;
  get diagnostics v_written = row_count;

  -- The listings now hold these rows, so this run's staging copy is done with.
  delete from public.ma_network_listing_staging where refresh_run_id = p_run_id;

  update public.refresh_runs
     set status = 'applied', completed_at = now(),
         metadata = metadata || jsonb_build_object(
           'apply_state', 'applied', 'apply_finished_at', now(),
           'apply_before', v_current, 'apply_written', v_written, 'apply_removed', v_removed)
   where id = p_run_id;

  return jsonb_build_object('run_id', p_run_id, 'status', 'applied', 'insurer', v_insurer,
                            'before', v_current, 'written', v_written, 'removed', v_removed);
end $$;

revoke all on function public.apply_ma_network_listings(uuid) from public, anon, authenticated;
grant execute on function public.apply_ma_network_listings(uuid) to service_role;

create or replace function public.provider_filter_sql(p_criteria jsonb)
returns text
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $f$
declare
  v_base text := public.provider_filter_sql_base(p_criteria);
  v_j jsonb := coalesce(p_criteria, '{}'::jsonb);
  v_extra text[] := '{}';
  v_tag text := nullif(lower(btrim(coalesce(v_j->>'tag', ''))), '');
  v_obj text := nullif(lower(btrim(coalesce(v_j->>'objection', ''))), '');
begin
  -- A lookup by NPI, phone or name finds one business wherever it is: leave it exactly as the base builds it.
  if nullif(btrim(coalesce(v_j->>'npi', '')), '') is not null
     or length(right(regexp_replace(coalesce(v_j->>'phone', ''), '\D', '', 'g'), 10)) = 10
     or nullif(btrim(coalesce(v_j->>'q', '')), '') is not null then
    return v_base;
  end if;

  if coalesce((v_j->>'newSupplier')::boolean, false) then
    v_extra := array_append(v_extra, 'r.enumeration_date >= current_date - interval ''2 years''');
  end if;
  if coalesce((v_j->>'establishedSupplier')::boolean, false) then
    v_extra := array_append(v_extra, 'r.enumeration_date <= current_date - interval ''15 years''');
  end if;
  if coalesce((v_j->>'untouched')::boolean, false) then
    v_extra := array_append(v_extra,
      'not exists (select 1 from public.leads l where l.npi = r.npi and (l.claimed_by is not null or coalesce(l.is_disconnected, false) or lower(coalesce(l.status, ''new'')) <> ''new'' or nullif(btrim(coalesce(l.notes, '''')), '''') is not null))'
      || ' and not exists (select 1 from public.lead_comments c where c.npi = r.npi)'
      || ' and not exists (select 1 from public.lead_tags tg where tg.npi = r.npi)'
      || ' and not exists (select 1 from public.call_taps ct where ct.npi = r.npi)');
  end if;
  -- No claims figure from CMS, or a zero one. The exact opposite of activeMedicare in the base.
  if coalesce((v_j->>'noMedicareBilling')::boolean, false) then
    v_extra := array_append(v_extra, 'coalesce(e.total_claims, 0) = 0');
  end if;
  -- Listed in at least one insurer's Medicare Advantage network.
  if coalesce((v_j->>'medicareAdvantage')::boolean, false) then
    v_extra := array_append(v_extra, 'exists (select 1 from public.ma_network_listings ma where ma.npi = r.npi)');
  end if;
  if v_tag is not null then
    v_extra := array_append(v_extra, format('exists (select 1 from public.lead_tags tg where tg.npi = r.npi and tg.tag = %L)', v_tag));
  end if;
  if v_obj is not null then
    v_extra := array_append(v_extra, format('exists (select 1 from public.lead_intel li where li.npi = r.npi and li.objection = %L)', v_obj));
  end if;

  if cardinality(v_extra) = 0 then
    return v_base;
  end if;
  return '(' || v_base || ') and ' || array_to_string(v_extra, ' and ');
end
$f$;

-- Same access as before: only the service role (the Worker) may run them.
revoke all on function public.provider_filter_sql(jsonb) from public, anon, authenticated;
revoke all on function public.provider_filter_sql_base(jsonb) from public, anon, authenticated;
grant execute on function public.provider_filter_sql(jsonb) to service_role;
grant execute on function public.provider_filter_sql_base(jsonb) to service_role;

commit;

-- Verification (read-only). Right after running this file the first query returns no rows:
-- select insurer, plan_year, count(*) from public.ma_network_listings group by 1, 2 order by 1;
-- select public.provider_filter_sql('{"states":["FL"],"medicareAdvantage":true}');   -- ends with exists (... ma_network_listings ...)
-- select id, status, row_count, metadata->>'insurer' insurer, metadata->>'apply_written' written, metadata->>'apply_removed' removed
--   from public.refresh_runs where metadata->>'run_type' = 'ma-networks' order by started_at desc limit 5;
