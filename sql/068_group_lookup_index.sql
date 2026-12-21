-- DME Desk Prospector: an index so "Merge all eligible" can count its matches without timing out.
-- MANUAL ONLY: review against the live schema before execution. The agent never executes SQL against Supabase.
-- Run any time after 001; best when nobody is claiming or merging. Rerun-safe. It creates ONE INDEX (about 3.5 MB).
-- No table, function, grant or row is changed, and nothing is dropped, so every count stays the same.
--
-- Why: registry_merge_preview() (sql/035) looks up the group of almost every NPI in the match list: 92,900 of the
-- 100,700 pairs fit the merge rules. It needs two short columns of lead_group_members, npi and group_id, but no index
-- holds both, so it reads the whole table, most of which is merge evidence it never uses. On production the work takes
-- about 1.2 s once the data is in memory; when it has to come from disk it passes the 8 s limit. On a throwaway
-- PostgreSQL with invented data at production size one call read 53 MB before this index and 22 MB after.
-- registry_merge_next_batch() (sql/036), the step after the count, reads the same data and gains the same.
--
-- STEP 1. Select from "begin" to "commit" and run it. It takes seconds and blocks claims and merges while it builds.
-- If someone holds the table for more than 5 seconds it stops with a lock timeout and changes nothing: run it again.

begin;

set local lock_timeout = '5s';

create index if not exists idx_lead_group_members_npi_group
  on public.lead_group_members (npi) include (group_id);

commit;

-- STEP 2. Run this line on its own (it cannot run inside a transaction). REQUIRED: until it has run,
-- Postgres may keep reading the whole table and nothing gets faster. It blocks nobody and deletes no live rows.
-- A bulk merge undoes part of this until Postgres's own cleanup runs; running the line again is safe.
--   vacuum (analyze) public.lead_group_members;
--
-- STEP 3. Check (read-only). Expect "Execution Time" well under 8000 ms and the same counts as before.
--   explain (analyze, buffers) select public.registry_merge_preview(array['name+state+phone','name+state+official','state+official+phone','official+phone']);
--   select public.registry_merge_preview(array['name+state+phone','name+state+official','state+official+phone','official+phone']);
--
-- To undo: drop index if exists public.idx_lead_group_members_npi_group;
