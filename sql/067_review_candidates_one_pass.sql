-- DME Desk Prospector: make Admin > To review > Duplicates load without timing out.
-- MANUAL ONLY: review against the live schema before execution. The agent never executes SQL against Supabase.
-- Run after 010, 040 and 049. Rerun-safe. It replaces ONE VIEW with one that returns the same rows.
-- No table, function, grant or data is changed, and nothing is dropped.
--
-- Why: identity_review_candidates works out the matching keys (name, state, official, phone) of every active lead
-- each time it is read, through one identity_candidate_keys() call per lead. That function has its own search_path
-- setting, so Postgres cannot fold it into the query and starts it again for each lead. Measured on a throwaway
-- PostgreSQL with invented data at production size (7,540 active leads): 3.2 s of 3.9 s went there; pairing the
-- leads took 0.1 s and the "already decided" check 0.4 s. On production the list needs 7 to 9 s against a limit of 8 s.
--
-- Fix: join npi_records once and call the same four key functions directly, as sql/057 already does for claims.
-- Everything from "pairs" down is the sql/010 text, unchanged. identity_review_queue (sql/040) reads this view and
-- needs no change. Re-running sql/010 would bring the slow version back; run this file again after it.
--
-- BEFORE running it: run the check at the bottom on its own. It is read-only and must show 0 and 0.

begin;

create or replace view public.identity_review_candidates as
with active_leads as (
  select distinct on (l.npi) l.npi, l.group_id, l.company_name, l.state, l.phone,
         l.contact_name, l.contact_phone, l.contact_source
    from public.leads l
   where not l.is_disconnected
   order by l.npi, l.claimed_at desc nulls last
), keyed as (
  -- Same inputs as identity_candidate_keys(): the npi_records row when there is one, else the lead's own columns.
  select a.npi, a.group_id, coalesce(s.name, a.company_name) as name,
         public.identity_name_key(s.name) as name_key,
         public.identity_state_key(s.state) as state_key,
         public.identity_official_key(s.first_name, s.last_name) as official_key,
         public.identity_phone_key(s.phone, s.official_phone) as phone_key
    from active_leads a
    left join public.npi_records r on r.npi = btrim(coalesce(a.npi, ''))
   cross join lateral (select
           case when r.npi is not null then r.name else a.company_name end as name,
           case when r.npi is not null then r.address_state else a.state end as state,
           case when r.npi is not null then r.authorizedofficial_firstname
                when a.contact_source = 'nppes' then a.contact_name end as first_name,
           case when r.npi is not null then r.authorizedofficial_lastname end as last_name,
           case when r.npi is not null then r.phone else a.phone end as phone,
           case when r.npi is not null then r.authorizedofficial_phone
                when a.contact_source = 'nppes' then a.contact_phone end as official_phone) s
), pairs as (
  select a.npi as left_npi, b.npi as right_npi from keyed a join keyed b
      on a.npi < b.npi and a.phone_key <> '' and a.phone_key = b.phone_key
  union
  select a.npi, b.npi from keyed a join keyed b
      on a.npi < b.npi and a.official_key <> '' and a.official_key = b.official_key
  union
  select a.npi, b.npi from keyed a join keyed b
      on a.npi < b.npi and a.name_key <> '' and a.name_key = b.name_key
), flags as (
  select p.left_npi, p.right_npi, a.group_id as left_group_id, b.group_id as right_group_id,
         a.name as left_name, b.name as right_name,
         (a.name_key <> '' and a.name_key = b.name_key) as n,
         (a.state_key <> '' and a.state_key = b.state_key) as s,
         (a.official_key <> '' and a.official_key = b.official_key) as o,
         (a.phone_key <> '' and a.phone_key = b.phone_key) as p
    from pairs p
    join keyed a on a.npi = p.left_npi
    join keyed b on b.npi = p.right_npi
), ruled as (
  select f.*,
         case when n and o and p then null
              when n and s and p then 2
              when n and s and o then 2
              when s and o and p then 2
              when o and p then 3
              when n and p then 3
              when n and o then 3 end as tier,
         case when n and o and p then null
              when n and s and p then 'name+state+phone'
              when n and s and o then 'name+state+official'
              when s and o and p then 'state+official+phone'
              when o and p then 'official+phone'
              when n and p then 'name+phone'
              when n and o then 'name+official' end as matched_keys
    from flags f
)
select tier, matched_keys, left_npi, left_name, left_group_id, right_npi, right_name, right_group_id
  from ruled
 where tier is not null
   and left_group_id is distinct from right_group_id;

commit;

-- ---------------------------------------------------------------------------------------------------------------
-- 1. CHECK (read-only). Select from here to the semicolon and run it on its own BEFORE the change. It compares
--    the keys of every active lead worked out both ways, so it takes 10 to 20 seconds. It works before and after.
--    Expect only_in_current = 0 and only_in_one_pass = 0. If either is not 0, do NOT run this file.
/*
with active_leads as (
  select distinct on (l.npi) l.npi, l.company_name, l.state, l.phone, l.contact_name, l.contact_phone, l.contact_source
    from public.leads l
   where not l.is_disconnected
   order by l.npi, l.claimed_at desc nulls last
), current_method as materialized (
  select a.npi, coalesce(k.name, a.company_name) as name, k.name_key, k.state_key, k.official_key, k.phone_key
    from active_leads a
   cross join lateral public.identity_candidate_keys(jsonb_build_object(
     'npi', a.npi, 'name', a.company_name, 'state', a.state, 'phone', a.phone,
     'officialName', case when a.contact_source = 'nppes' then a.contact_name end,
     'officialPhone', case when a.contact_source = 'nppes' then a.contact_phone end)) k
), one_pass as materialized (
  select a.npi, coalesce(s.name, a.company_name) as name,
         public.identity_name_key(s.name) as name_key,
         public.identity_state_key(s.state) as state_key,
         public.identity_official_key(s.first_name, s.last_name) as official_key,
         public.identity_phone_key(s.phone, s.official_phone) as phone_key
    from active_leads a
    left join public.npi_records r on r.npi = btrim(coalesce(a.npi, ''))
   cross join lateral (select
           case when r.npi is not null then r.name else a.company_name end as name,
           case when r.npi is not null then r.address_state else a.state end as state,
           case when r.npi is not null then r.authorizedofficial_firstname
                when a.contact_source = 'nppes' then a.contact_name end as first_name,
           case when r.npi is not null then r.authorizedofficial_lastname end as last_name,
           case when r.npi is not null then r.phone else a.phone end as phone,
           case when r.npi is not null then r.authorizedofficial_phone
                when a.contact_source = 'nppes' then a.contact_phone end as official_phone) s
)
select (select count(*) from current_method) as current_rows,
       (select count(*) from one_pass) as one_pass_rows,
       (select count(*) from (select * from current_method except select * from one_pass) x) as only_in_current,
       (select count(*) from (select * from one_pass except select * from current_method) x) as only_in_one_pass;
*/

-- 2. AFTER the change (read-only): read "Execution Time" at the bottom of the result; it should be well under 8000 ms.
--   explain (analyze, timing off) select * from public.identity_review_queue;
--
-- To undo: run the "create or replace view public.identity_review_candidates" statement from sql/010 again.
