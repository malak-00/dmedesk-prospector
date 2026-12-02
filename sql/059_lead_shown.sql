-- DME Desk Prospector: one "already shown" list per rep, whatever the filters.
-- MANUAL ONLY: review against the live schema before execution.
-- Run after 022 (search_insights). Rerun-safe. Adds one table and three functions and backfills the table
-- from search_progress. Nothing existing is changed, dropped or rewritten; no lead, claim or audit data.
--
-- Why: search_progress keeps a separate "seen" list per exact filter combination, so changing the
-- year, keywords, sort, states or specialties showed the same unclaimed leads again (2026-12-02 audit:
-- 38-53% of each rep's shown leads had been shown more than once).
--
-- lead_shown                 (user_id, npi): this rep has been shown this lead in Prospect.
-- lead_shown_among(u, npis)  which of these NPIs the rep has been shown (one call per search round).
-- record_leads_shown(u, npis) adds them; already-shown ones are left as they were.
-- search_insights_for_user   search_insights (022) where "left for you" also leaves out lead_shown.
--
-- Size: about 110k rows from the backfill (~15 MB with the primary key). Rollback: drop the three
-- functions and the table; the Worker falls back to the per-bookmark lists by itself.

begin;

create table if not exists public.lead_shown (
  user_id uuid not null references public.app_users (id) on delete cascade,
  npi text not null check (npi ~ '^\d{10}$'),
  first_shown_at timestamptz not null default now(),
  primary key (user_id, npi)
);

alter table public.lead_shown enable row level security;
revoke all on table public.lead_shown from public, anon, authenticated;

-- Backfill: everything each rep's bookmarks already list as seen.
insert into public.lead_shown (user_id, npi, first_shown_at)
select sp.user_id, s.npi, min(sp.updated_at)
  from public.search_progress sp
  cross join lateral unnest(sp.seen_npis) as s(npi)
  join public.app_users u on u.id = sp.user_id
 where s.npi ~ '^\d{10}$'
 group by sp.user_id, s.npi
on conflict (user_id, npi) do nothing;

create or replace function public.lead_shown_among(p_user uuid, p_npis text[])
returns setof text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select s.npi from public.lead_shown s
   where s.user_id = p_user and s.npi = any (coalesce(p_npis, '{}'))
$$;

create or replace function public.record_leads_shown(p_user uuid, p_npis text[])
returns integer
language sql
security definer
set search_path = public, pg_temp
as $$
  with ins as (
    insert into public.lead_shown (user_id, npi)
    select p_user, n from unnest(coalesce(p_npis, '{}')) as n
     where n ~ '^\d{10}$'
    on conflict (user_id, npi) do nothing
    returning 1
  )
  select count(*)::integer from ins
$$;

-- Same as search_insights (022), except "left" also leaves out what this rep has been shown.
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
  v_out jsonb;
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
    select jsonb_build_object(
      'matched',   (select count(*) from m),
      'unclaimed', (select count(*) from m where not taken),
      'left',      (select count(*) from m
                     where not taken
                       and not (m.npi = any (%3$L::text[]))
                       and not exists (select 1 from public.lead_shown s
                                        where s.user_id = %4$L::uuid and s.npi = m.npi)),
      'cap',       %2$s)
  $q$, v_where, v_cap, v_seen, p_user) into v_out;
  return v_out;
end
$fn$;

revoke all on function public.lead_shown_among(uuid, text[]) from public, anon, authenticated;
revoke all on function public.record_leads_shown(uuid, text[]) from public, anon, authenticated;
revoke all on function public.search_insights_for_user(jsonb, uuid, text[]) from public, anon, authenticated;
grant execute on function public.lead_shown_among(uuid, text[]) to service_role;
grant execute on function public.record_leads_shown(uuid, text[]) to service_role;
grant execute on function public.search_insights_for_user(jsonb, uuid, text[]) to service_role;

commit;

-- Verification (read-only):
-- select u.display_name, count(*) from public.lead_shown s join public.app_users u on u.id = s.user_id group by 1 order by 2 desc;
-- select public.search_insights_for_user('{"states":["VA"]}'::jsonb, (select id from public.app_users limit 1), '{}');
