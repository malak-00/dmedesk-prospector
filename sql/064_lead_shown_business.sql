-- DME Desk Prospector: "already shown" follows the business, not only the NPI.
-- MANUAL ONLY: review against the live schema before execution.
-- Run after 030 (npi_identity_keys) and 059 (lead_shown). Rerun-safe. Adds one table and two functions,
-- backfills the table from lead_shown, and replaces record_leads_shown and search_insights_for_user
-- (same names, arguments and grants). No lead, claim, group or audit data is touched.
--
-- Why: a business with several locations has several NPIs. lead_shown hides only the NPI a rep saw, so
-- the other locations kept coming back as new leads (2026-12-16 audit: 12-24% of the cards each rep was
-- shown since 2026-12-03 were a business an earlier search had already shown them).
--
-- Two NPIs count as one business when any of these holds:
--   * they are in the same saved group (lead_group_members), looked up live so later merges count;
--   * same authorized official and a shared phone number;
--   * same company name (ignoring Inc, LLC ...) and same authorized official.
-- A big chain therefore appears once per rep, not once per branch. "Start over" still shows everything.
--
-- lead_shown_business               (user_id, business_key): businesses shown to this rep, as 64-bit hashes.
-- provider_business_keys(npis)      the keys of these NPIs, from npi_identity_keys.
-- lead_shown_or_related(u, npis)    which of these NPIs to skip. Returns ONE array: a set of rows is cut
--                                   off at 1,000 by the API, which lead_shown_among could hit.
--
-- Rollback: run 059 again (restores the two replaced functions), then drop lead_shown_or_related,
-- provider_business_keys and lead_shown_business; the Worker falls back to lead_shown_among by itself.

begin;

create table if not exists public.lead_shown_business (
  user_id uuid not null references public.app_users (id) on delete cascade,
  business_key bigint not null,
  primary key (user_id, business_key)
);

alter table public.lead_shown_business enable row level security;
revoke all on table public.lead_shown_business from public, anon, authenticated;

create or replace function public.provider_business_keys(p_npis text[])
returns table (npi text, business_key bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select k.npi, hashtextextended('op|' || k.official_key || '|' || ph, 0)
    from public.npi_identity_keys k cross join lateral unnest(k.phones) as ph
   where k.npi = any (coalesce(p_npis, '{}')) and k.official_key <> ''
  union
  select k.npi, hashtextextended('no|' || k.name_key || '|' || k.official_key, 0)
    from public.npi_identity_keys k
   where k.npi = any (coalesce(p_npis, '{}')) and k.official_key <> '' and k.name_key <> ''
$$;

-- Backfill: every business behind the leads each rep has already been shown.
insert into public.lead_shown_business (user_id, business_key)
select distinct s.user_id, x.business_key
  from public.lead_shown s
  join public.npi_identity_keys k on k.npi = s.npi and k.official_key <> ''
  cross join lateral (
    select hashtextextended('op|' || k.official_key || '|' || ph, 0) as business_key from unnest(k.phones) as ph
    union all
    select hashtextextended('no|' || k.name_key || '|' || k.official_key, 0) where k.name_key <> ''
  ) x
on conflict (user_id, business_key) do nothing;

create or replace function public.lead_shown_or_related(p_user uuid, p_npis text[])
returns text[]
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with c as materialized (
    select distinct n as npi from unnest(coalesce(p_npis, '{}')) as n
  ), direct as (
    select c.npi from c join public.lead_shown s on s.user_id = p_user and s.npi = c.npi
  ), by_key as (
    select k.npi
      from public.provider_business_keys(p_npis) k
      join public.lead_shown_business b on b.user_id = p_user and b.business_key = k.business_key
  ), grouped as materialized (
    select c.npi, m.group_id from c join public.lead_group_members m on m.npi = c.npi and m.review_status = 'approved'
  ), shown_groups as (
    select g.group_id
      from (select distinct group_id from grouped) g
     where exists (select 1
                     from public.lead_group_members m
                     join public.lead_shown s on s.user_id = p_user and s.npi = m.npi
                    where m.group_id = g.group_id and m.review_status = 'approved')
  )
  select coalesce(array_agg(u.npi), '{}')
    from (select npi from direct
          union select npi from by_key
          union select g.npi from grouped g join shown_groups sg on sg.group_id = g.group_id) u
$$;

-- As in 059, and remembers the businesses too. Returns the number of NPIs newly recorded, as before.
create or replace function public.record_leads_shown(p_user uuid, p_npis text[])
returns integer
language sql
security definer
set search_path = public, pg_temp
as $$
  with biz as (
    insert into public.lead_shown_business (user_id, business_key)
    select distinct p_user, k.business_key from public.provider_business_keys(p_npis) k
    on conflict (user_id, business_key) do nothing
  ), ins as (
    insert into public.lead_shown (user_id, npi)
    select p_user, n from unnest(coalesce(p_npis, '{}')) as n
     where n ~ '^\d{10}$'
    on conflict (user_id, npi) do nothing
    returning 1
  )
  select count(*)::integer from ins
$$;

-- As in 059, except "left" also leaves out other locations of a business this rep has been shown.
create or replace function public.search_insights_for_user(
  p_criteria jsonb default '{}'::jsonb,
  p_user uuid default null,
  p_seen text[] default '{}')
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_where text := public.provider_filter_sql(p_criteria);
  v_cap constant integer := 5000;
  v_seen text[] := coalesce(p_seen, '{}');
  v_matched bigint;
  v_unclaimed bigint;
  v_open text[];
begin
  execute format($q$
    with m as (
      select r.npi,
             exists (select 1 from public.leads l
                      where l.npi = r.npi and (l.claimed_by is not null or l.is_disconnected)) as taken
        from public.npi_records r
        left join public.npi_cms_enrichment e on e.npi = r.npi
       where %1$s
       limit %2$s
    )
    select count(*),
           count(*) filter (where not taken),
           coalesce(array_agg(m.npi) filter (where not taken and not (m.npi = any (%3$L::text[]))), '{}')
      from m
  $q$, v_where, v_cap, v_seen) into v_matched, v_unclaimed, v_open;

  return jsonb_build_object(
    'matched', v_matched,
    'unclaimed', v_unclaimed,
    'left', cardinality(v_open) - cardinality(public.lead_shown_or_related(p_user, v_open)),
    'cap', v_cap);
end
$fn$;

revoke all on function public.provider_business_keys(text[]) from public, anon, authenticated;
revoke all on function public.lead_shown_or_related(uuid, text[]) from public, anon, authenticated;
revoke all on function public.record_leads_shown(uuid, text[]) from public, anon, authenticated;
revoke all on function public.search_insights_for_user(jsonb, uuid, text[]) from public, anon, authenticated;
grant execute on function public.lead_shown_or_related(uuid, text[]) to service_role;
grant execute on function public.record_leads_shown(uuid, text[]) to service_role;
grant execute on function public.search_insights_for_user(jsonb, uuid, text[]) to service_role;

commit;

-- Verification (read-only):
-- select u.display_name, count(*) from public.lead_shown_business b join public.app_users u on u.id = b.user_id group by 1 order by 2 desc;
-- select pg_size_pretty(pg_total_relation_size('public.lead_shown_business'));
