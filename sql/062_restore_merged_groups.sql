-- DME Desk Prospector: put merged providers back together after their group record was lost.
-- MANUAL ONLY: review against the live schema before execution.
-- Run after 061. Rerun-safe. Running this file only CREATES a function; nothing changes until it is
-- called with p_dry_run => false.
--
-- Why (2026-12-15): remove_excluded_providers() (sql/044, run 2026-10-15) deleted flagged providers with
-- their lead_group_members rows but kept identity_match_decisions. When 'hair' and 'dds' were narrowed in
-- the keyword list, later imports added some of those providers back without a group. Their old 'merged'
-- decision makes merge_identity_pair_if_safe() skip the pair as "Already decided", so it never heals.
--
-- restore_merged_groups() re-reads every 'merged' decision whose two NPIs both exist in npi_records but
-- are not in one group, and joins their groups again. It writes ONLY:
--   * lead_group_members (a missing membership is created; the smaller group's members move);
--   * lead_groups (a missing group is created; updated_at on the kept group);
--   * leads.group_id, for leads in a group that moves.
-- It never claims, releases or reassigns a lead, and never calls the auto-claim step of sql/038.
-- It leaves a pair alone, and reports it, when:
--   * active leads in the two groups belong to different agents; or
--   * a 'dismissed' ("Not the same") decision exists between the two groups.
--
-- The dry run does the real work inside a block that is then rolled back, so its counts are exact.

begin;

create or replace function public.restore_merged_groups(
  p_dry_run boolean default true,
  p_limit integer default 1000
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  d record;
  v_left_group uuid;
  v_right_group uuid;
  v_target uuid;
  v_source uuid;
  v_owners integer;
  v_count integer;
  v_found integer := 0;
  v_joined integer := 0;
  v_already integer := 0;
  v_created integer := 0;
  v_moved integer := 0;
  v_leads integer := 0;
  v_skipped jsonb := '[]'::jsonb;
  v_pairs jsonb := '[]'::jsonb;
begin
  if p_limit is null or p_limit < 1 or p_limit > 5000 then
    raise exception 'p_limit must be between 1 and 5000';
  end if;

  -- Same lock as merge_identity_pair_if_safe, so a merge and a restore never overlap.
  perform pg_advisory_xact_lock(hashtext('merge_identity_pair_if_safe'));

  begin
    for d in
      select x.left_npi, x.right_npi, x.decided_by
        from public.identity_match_decisions x
        join public.npi_records lr on lr.npi = x.left_npi
        join public.npi_records rr on rr.npi = x.right_npi
        left join public.lead_group_members lm on lm.npi = x.left_npi
        left join public.lead_group_members rm on rm.npi = x.right_npi
       where x.decision = 'merged'
         and (lm.group_id is null or rm.group_id is null or lm.group_id <> rm.group_id)
       order by x.decided_at, x.left_npi, x.right_npi
       limit p_limit
    loop
      v_found := v_found + 1;

      select count(*) into v_count from public.lead_group_members where npi in (d.left_npi, d.right_npi);
      v_created := v_created + (2 - v_count);
      v_left_group := public.ensure_identity_membership(jsonb_build_object('npi', d.left_npi));
      v_right_group := public.ensure_identity_membership(jsonb_build_object('npi', d.right_npi));

      -- An earlier pair in this run (or the recreated group itself) may have joined them.
      if v_left_group = v_right_group then
        v_already := v_already + 1;
        continue;
      end if;

      perform 1 from public.lead_group_members m
        where m.group_id in (v_left_group, v_right_group)
        order by m.npi
          for update;

      if exists (
        select 1
          from public.identity_match_decisions n
          join public.lead_group_members a on a.npi = n.left_npi
          join public.lead_group_members b on b.npi = n.right_npi
         where n.decision = 'dismissed'
           and ((a.group_id = v_left_group and b.group_id = v_right_group)
             or (a.group_id = v_right_group and b.group_id = v_left_group))
      ) then
        v_skipped := v_skipped || jsonb_build_object('left_npi', d.left_npi, 'right_npi', d.right_npi, 'reason', 'dismissed');
        continue;
      end if;

      select count(distinct l.claimed_by) into v_owners
        from public.leads l
       where not l.is_disconnected
         and l.claimed_by is not null
         and (l.group_id in (v_left_group, v_right_group)
              or l.npi in (select m.npi from public.lead_group_members m
                            where m.group_id in (v_left_group, v_right_group)));
      if v_owners > 1 then
        v_skipped := v_skipped || jsonb_build_object('left_npi', d.left_npi, 'right_npi', d.right_npi, 'reason', 'different owners');
        continue;
      end if;

      -- Keep the bigger group, like resolve_identity_match.
      if (select count(*) from public.lead_group_members where group_id = v_right_group)
         > (select count(*) from public.lead_group_members where group_id = v_left_group) then
        v_target := v_right_group; v_source := v_left_group;
      else
        v_target := v_left_group; v_source := v_right_group;
      end if;

      update public.lead_group_members
         set group_id = v_target,
             review_status = 'approved',
             reviewed_by = d.decided_by,
             reviewed_at = now(),
             evidence = evidence || jsonb_build_object('restored_merge', jsonb_build_object(
               'from_group_id', v_source, 'pair', jsonb_build_array(d.left_npi, d.right_npi), 'at', now()))
       where group_id = v_source;
      get diagnostics v_count = row_count;
      v_moved := v_moved + v_count;

      update public.leads set group_id = v_target where group_id = v_source;
      get diagnostics v_count = row_count;
      v_leads := v_leads + v_count;

      update public.lead_groups set review_status = 'approved', updated_at = now() where id = v_target;

      v_joined := v_joined + 1;
      v_pairs := v_pairs || jsonb_build_object(
        'left_npi', d.left_npi, 'right_npi', d.right_npi,
        'target_group_id', v_target, 'source_group_id', v_source,
        'active_owners', v_owners);
    end loop;

    if p_dry_run then
      raise exception using errcode = 'P0062', message = 'restore_merged_groups dry run';
    end if;
  exception when sqlstate 'P0062' then
    null;  -- dry run: everything above is rolled back; the counts in the variables are kept
  end;

  return jsonb_build_object(
    'dry_run', p_dry_run,
    'found', v_found,
    'joined', v_joined,
    'already_joined_by_an_earlier_pair', v_already,
    'memberships_created', v_created,
    'memberships_moved', v_moved,
    'leads_regrouped', v_leads,
    'skipped', v_skipped,
    'pairs', v_pairs,
    'limit_reached', v_found >= p_limit
  );
end;
$$;

revoke all on function public.restore_merged_groups(boolean, integer) from public, anon, authenticated;
grant execute on function public.restore_merged_groups(boolean, integer) to service_role;

comment on function public.restore_merged_groups(boolean, integer) is
  'Re-joins the groups of providers an admin already merged but whose membership was lost (sql/044 cleanup, then re-import). Dry run by default. Never changes lead ownership. Called by the NPPES apply after each release.';

commit;

-- 1) Dry run (changes nothing). Expected on 2026-12-15: found 104.
-- select public.restore_merged_groups();
-- 2) Apply, after reading the dry run:
-- select public.restore_merged_groups(false);
-- 3) Check: found should now be only the pairs listed under "skipped".
-- select public.restore_merged_groups();
