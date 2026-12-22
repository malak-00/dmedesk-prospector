-- DME Desk Prospector: what each supplier bills Medicare for (Prospect filter "Bills Medicare for" and tags).
-- MANUAL ONLY: review against the live schema before execution. Run after 001, 016 and 066. Rerun-safe.
--
-- Loaded by: python -m nppes_ingest.supplier_products [--apply], from CMS's yearly supplier-and-service file.
--
--   supplier_products            one row per supplier and product: what Medicare paid for it that year (an estimate:
--                                services x average payment) and its share of the supplier's Medicare payments.
--                                CMS leaves out small numbers, so no row NEVER means "doesn't sell it".
--   supplier_products_staging    rows waiting for apply_supplier_products()
--   apply_supplier_products()    makes the table match the staged run. Refused when the run is not complete, when a
--                                newer run was applied, when it is an older year than the table holds, or when it has
--                                under 80% of the current rows (a cut-off read), unless
--                                refresh_runs.metadata.operator_override = 'true'
--   provider_filter_sql()        sql/066's version plus the optional key products, a list of product names
--                                (cgm, ort, lymph). Without the key the text is what sql/066 returned, so existing
--                                searches do not change.
--
-- refresh_runs.source only allows 'nppes' and 'medicare' (sql/001), so these runs use 'medicare' and are told apart
-- by metadata.run_type = 'supplier-products'. Leads are never changed and no alert is raised.
-- If sql/052, sql/065 or sql/066 is ever run again, run this file after it.
--
-- ROLLBACK: run sql/066 again, then
--   drop function public.apply_supplier_products(uuid);
--   drop table public.supplier_products_staging; drop table public.supplier_products;

begin;

do $do$
begin
  if to_regprocedure('public.provider_filter_sql_base(jsonb)') is null
     or public.provider_filter_sql('{"medicareAdvantage":true}') not like '%ma_network_listings%' then
    raise exception 'Run sql/066_ma_network_listings.sql first';
  end if;
end
$do$;

create table if not exists public.supplier_products (
  npi text not null check (npi ~ '^\d{10}$'),
  product text not null check (product ~ '^[a-z][a-z_]{1,29}$'),
  payment numeric(14, 2) not null check (payment >= 0),
  share numeric(5, 4) not null check (share between 0 and 1),
  data_year integer not null check (data_year between 2013 and 2100),
  refresh_run_id uuid references public.refresh_runs(id) on delete set null,
  primary key (npi, product)
);

create table if not exists public.supplier_products_staging (
  refresh_run_id uuid not null references public.refresh_runs(id) on delete cascade,
  npi text not null check (npi ~ '^\d{10}$'),
  product text not null check (product ~ '^[a-z][a-z_]{1,29}$'),
  payment numeric(14, 2) not null check (payment >= 0),
  share numeric(5, 4) not null check (share between 0 and 1),
  data_year integer not null check (data_year between 2013 and 2100),
  primary key (refresh_run_id, npi, product)
);

alter table public.supplier_products enable row level security;
alter table public.supplier_products_staging enable row level security;
revoke all on public.supplier_products from public, anon, authenticated;
revoke all on public.supplier_products_staging from public, anon, authenticated;
grant select on public.supplier_products to service_role;
grant select, insert, delete on public.supplier_products_staging to service_role;

comment on table public.supplier_products is
  'What each supplier billed Original Medicare for, from CMS''s yearly file. A missing row never means "doesn''t sell it".';

create or replace function public.apply_supplier_products(p_run_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_run public.refresh_runs%rowtype;
  v_override boolean;
  v_staged integer;
  v_years integer;
  v_year integer;
  v_current integer;
  v_current_year integer;
  v_removed integer;
  v_written integer;
begin
  -- One apply at a time; searches can still read the table.
  lock table public.supplier_products in share row exclusive mode;

  select * into v_run from public.refresh_runs where id = p_run_id for update;
  if not found then raise exception 'refresh run % does not exist', p_run_id; end if;
  if v_run.source <> 'medicare'
     or coalesce(v_run.metadata->>'run_type', '') <> 'supplier-products'
     or v_run.status <> 'staged'
     or coalesce(v_run.metadata->>'staging_state', '') <> 'complete' then
    raise exception 'refresh run % must be a staged, complete supplier products run to apply', p_run_id;
  end if;
  v_override := coalesce(v_run.metadata->>'operator_override', 'false') = 'true';

  select count(*), count(distinct data_year), max(data_year) into v_staged, v_years, v_year
    from public.supplier_products_staging where refresh_run_id = p_run_id;
  if v_staged = 0 or v_staged <> coalesce(v_run.row_count, -1) then
    raise exception 'refresh run % staging count changed (% staged, % recorded)', p_run_id, v_staged, v_run.row_count;
  end if;
  if v_years <> 1 then raise exception 'refresh run % mixes % years', p_run_id, v_years; end if;

  if exists (select 1 from public.refresh_runs x
              where x.id <> p_run_id and x.source = 'medicare' and x.status = 'applied'
                and x.metadata->>'run_type' = 'supplier-products'
                and x.started_at > v_run.started_at) then
    raise exception 'a newer supplier products run than % was already applied', p_run_id;
  end if;

  select count(*), max(data_year) into v_current, v_current_year from public.supplier_products;
  if not v_override and v_year < v_current_year then
    raise exception 'refresh run % holds % data but the table already has %', p_run_id, v_year, v_current_year;
  end if;
  if not v_override and v_staged < v_current * 0.8 then
    raise exception 'refresh run % holds % rows but there are % now; refusing a list this much shorter (set metadata.operator_override to apply it)',
      p_run_id, v_staged, v_current;
  end if;

  delete from public.supplier_products p
   where not exists (select 1 from public.supplier_products_staging s
                      where s.refresh_run_id = p_run_id and s.npi = p.npi and s.product = p.product);
  get diagnostics v_removed = row_count;

  insert into public.supplier_products (npi, product, payment, share, data_year, refresh_run_id)
  select s.npi, s.product, s.payment, s.share, s.data_year, p_run_id
    from public.supplier_products_staging s
   where s.refresh_run_id = p_run_id
  on conflict (npi, product) do update
     set payment = excluded.payment, share = excluded.share,
         data_year = excluded.data_year, refresh_run_id = excluded.refresh_run_id;
  get diagnostics v_written = row_count;

  -- The table now holds these rows, so this run's staging copy is done with.
  delete from public.supplier_products_staging where refresh_run_id = p_run_id;

  update public.refresh_runs
     set status = 'applied', completed_at = now(),
         metadata = metadata || jsonb_build_object(
           'apply_state', 'applied', 'apply_finished_at', now(),
           'apply_before', v_current, 'apply_written', v_written, 'apply_removed', v_removed)
   where id = p_run_id;

  return jsonb_build_object('run_id', p_run_id, 'status', 'applied', 'data_year', v_year,
                            'before', v_current, 'written', v_written, 'removed', v_removed);
end $$;

revoke all on function public.apply_supplier_products(uuid) from public, anon, authenticated;
grant execute on function public.apply_supplier_products(uuid) to service_role;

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
  v_products text;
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
  -- Billed Medicare for any of these products. A list nothing can match (all unknown names) matches nothing.
  if jsonb_typeof(v_j->'products') = 'array' and jsonb_array_length(v_j->'products') > 0 then
    select string_agg(quote_literal(p.value), ', ' order by p.value) into v_products
      from (select distinct value from jsonb_array_elements_text(v_j->'products') where value ~ '^[a-z][a-z_]{1,29}$') p;
    v_extra := array_append(v_extra, case when v_products is null then 'false'
      else format('exists (select 1 from public.supplier_products sp where sp.npi = r.npi and sp.product in (%s))', v_products) end);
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
-- select product, data_year, count(*) from public.supplier_products group by 1, 2 order by 1;
-- select public.provider_filter_sql('{"states":["FL"],"products":["cgm"]}');   -- ends with exists (... supplier_products ...)
-- select id, status, row_count, metadata->>'apply_written' written, metadata->>'apply_removed' removed
--   from public.refresh_runs where metadata->>'run_type' = 'supplier-products' order by started_at desc limit 5;
