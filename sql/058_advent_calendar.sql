-- BD Lead Prospector: the December advent calendar (docs/advent.js, worker/src/repos/adventRepo.js).
-- MANUAL ONLY: review against the live schema before execution. The agent
-- never executes SQL against Supabase.
-- Rerun-safe. Adds two small tables; nothing existing is changed, dropped or rewritten. No lead, claim or audit data.
--
-- advent_doors   one row per person per opened door: which present was behind it (so it stays the same even if the
--                team changes later) and when it was opened.
-- advent_people  per person per year: the look they're wearing on their picture (null = none) and what they made
--                in the jumper designer and the cocoa builder (a small fixed shape, checked by the worker).
--
-- Without this file the calendar still shows on Today, but opening a door says which file to run.

begin;

create table if not exists public.advent_doors (
  user_id uuid not null references public.app_users (id),
  year smallint not null check (year between 2026 and 2100),
  day smallint not null check (day between 1 and 31),
  item_key text not null check (char_length(item_key) between 1 and 40),
  variant smallint not null default 0 check (variant between 0 and 9),
  opened_at timestamptz not null default now(),
  primary key (user_id, year, day)
);

create table if not exists public.advent_people (
  user_id uuid not null references public.app_users (id),
  year smallint not null check (year between 2026 and 2100),
  worn text check (worn is null or char_length(worn) <= 40),
  design jsonb not null default '{}'::jsonb check (pg_column_size(design) < 4000),
  updated_at timestamptz not null default now(),
  primary key (user_id, year)
);

alter table public.advent_doors enable row level security;
alter table public.advent_people enable row level security;
revoke all on table public.advent_doors, public.advent_people from public, anon, authenticated;

commit;

-- Verification (read-only):
-- select table_name from information_schema.tables where table_name in ('advent_doors', 'advent_people');
-- select year, day, count(*) from public.advent_doors group by year, day order by year, day;
