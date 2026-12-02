-- 047: drop unused indexes to shrink the database (Supabase free plan: 0.5 GB limit).
-- DRAFT FOR REVIEW - NOT APPLIED.
--
-- Evidence (pg_stat_user_indexes, 2026-10-19; recheck idx_scan before running):
--   idx_npi_identity_keys_name           16 MB   0 scans
--   idx_npi_identity_keys_official       11 MB   0 scans
--   idx_npi_records_state_taxonomy      4.8 MB   2 scans (superseded by idx_npi_records_active_state_taxonomy)
-- Total reclaimed: about 32 MB.
--
-- Deliberately KEPT: idx_npi_records_city (1 scan, but the same-address lookup
-- uses it), idx_npi_records_taxonomy_code (11 scans), all primary/unique keys.
--
-- Rollback: the original definitions are in sql/030_registry_identity_matching.sql
-- (lines 48-49) and sql/018_provider_search.sql (state_taxonomy).
--
-- Dropping an index is instant and takes only a brief lock; no data is touched.
-- Run each statement separately in the SQL editor if CONCURRENTLY is preferred
-- (CONCURRENTLY cannot run inside a transaction block).

drop index if exists public.idx_npi_identity_keys_name;
drop index if exists public.idx_npi_identity_keys_official;
drop index if exists public.idx_npi_records_state_taxonomy;

-- Optional, separate step: medicare_refresh_staging has 0 rows but a 2.9 MB index.
-- Reclaim it only when no refresh is running:
--   vacuum full public.medicare_refresh_staging;
