-- DME Desk Prospector: when each claimed lead's phone number was last tapped, in one request.
-- MANUAL ONLY: review against the live schema before execution. The agent never executes SQL against Supabase.
-- Run after 029. Rerun-safe. It adds ONE READ-ONLY FUNCTION. No table, view, grant on a table or data is changed.
--
-- Why: Insights reads the phone taps of the chosen period only (28 days unless changed), so a lead called before that
-- was counted as "never called". Reading every tap would take one request per 1,000 taps, and the Worker may make 50
-- per call on Cloudflare's free plan. This answers for every claimed lead at once.
--
-- Until this is run: Old leads reads the taps itself (slower, same numbers), and Insights keeps counting as before.

begin;

create or replace function public.claimed_lead_last_taps()
returns jsonb
language sql
stable
set search_path = ''
as $$
  -- { "1234567890": "2026-12-01T15:04:05+00:00", ... }: only leads somebody holds now, only those that were tapped.
  select coalesce(jsonb_object_agg(x.npi, x.last_at), '{}'::jsonb)
    from (select t.npi, max(t.tapped_at) as last_at
            from public.call_taps t
           where exists (select 1 from public.leads l
                          where l.npi = t.npi and l.claimed_by is not null and not l.is_disconnected)
           group by t.npi) x;
$$;

revoke all on function public.claimed_lead_last_taps() from public, anon, authenticated;
grant execute on function public.claimed_lead_last_taps() to service_role;

commit;

-- Check (read-only): how many claimed leads were ever tapped.
-- select count(*) from jsonb_object_keys(public.claimed_lead_last_taps());
