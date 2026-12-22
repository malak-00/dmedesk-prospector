-- BD Lead Prospector: power hours, a 45-minute calling round the team does together.
-- MANUAL ONLY: review against the live schema before execution. The agent never executes SQL against Supabase
-- without being told to. Rerun-safe. Needs sql/029 (call_taps) and sql/049 (lead_comments). Adds two small tables;
-- nothing existing is changed. Without this file the app shows no power hour.
--
--   power_hours         one row per round: who started it and when it ends (moved earlier when everyone has left)
--   power_hour_members  who joined. Calls and results are counted from the existing call and note records.
--
-- ROLLBACK: drop table public.power_hour_members; drop table public.power_hours;

begin;

create table if not exists public.power_hours (
  id uuid primary key default gen_random_uuid(),
  started_by uuid not null references public.app_users (id),
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  check (ends_at >= started_at and ends_at <= started_at + interval '2 hours')
);
create index if not exists power_hours_ends_at on public.power_hours (ends_at desc);

create table if not exists public.power_hour_members (
  hour_id uuid not null references public.power_hours (id) on delete cascade,
  user_id uuid not null references public.app_users (id),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (hour_id, user_id)
);

-- Service role only, like the other team tables.
alter table public.power_hours enable row level security;
alter table public.power_hour_members enable row level security;
revoke all on table public.power_hours from public, anon, authenticated;
revoke all on table public.power_hour_members from public, anon, authenticated;

commit;

-- Verification (read-only):
-- select count(*) from public.power_hours;
