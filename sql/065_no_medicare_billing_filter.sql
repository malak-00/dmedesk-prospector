-- DME Desk Prospector: Prospect filter "No Medicare billing on record".
-- MANUAL ONLY: review against the live schema before execution. Run after 052. Rerun-safe.
--
-- Replaces provider_filter_sql(jsonb), the wrapper from sql/052, with the same function plus one optional key:
--   noMedicareBilling   CMS publishes no claims for this NPI (or zero)
-- It means "none on record", not "doesn't take Medicare": CMS leaves out suppliers with few Medicare patients,
-- and Medicare Advantage, Medicaid and private insurance are not in that file at all.
--
-- The clause reads e (npi_cms_enrichment), which every caller already joins for activeMedicare. Without the key the
-- text returned is what sql/052 returned, so existing searches do not change. No table or data is touched.
--
-- ROLLBACK: run sql/052_team_search_filters.sql again.

begin;

do $do$
begin
  if to_regprocedure('public.provider_filter_sql_base(jsonb)') is null then
    raise exception 'Run sql/052_team_search_filters.sql first';
  end if;
end
$do$;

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

-- Same access as the original: only the service role (the Worker) may run them.
revoke all on function public.provider_filter_sql(jsonb) from public, anon, authenticated;
revoke all on function public.provider_filter_sql_base(jsonb) from public, anon, authenticated;
grant execute on function public.provider_filter_sql(jsonb) to service_role;
grant execute on function public.provider_filter_sql_base(jsonb) to service_role;

commit;

-- Verification (read-only):
-- select public.provider_filter_sql('{"states":["FL"]}') = public.provider_filter_sql_base('{"states":["FL"]}') as unchanged;
-- select public.provider_filter_sql('{"states":["FL"],"noMedicareBilling":true}');  -- ends with coalesce(e.total_claims, 0) = 0
