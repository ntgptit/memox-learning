CREATE OR REPLACE FUNCTION public.fc_accounts_initialize_account(p_user_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_group_id uuid;
  v_day_ms constant bigint := 86400000;
begin
  if p_user_id is null then
    raise exception 'initialize_account requires a user id' using errcode = '22023';
  end if;

  -- Serialise concurrent calls for the same user (trigger + repair RPC).
  perform pg_advisory_xact_lock(hashtextextended('initialize_account:' || p_user_id::text, 0));

  -- 1. SRS box group + 9 boxes (only when the user has no group yet).
  select g.id into v_group_id
  from public.srs_box_groups g
  where g.owner_id = p_user_id
  order by g.created_at
  limit 1;

  if v_group_id is null then
    v_group_id := gen_random_uuid();
    insert into public.srs_box_groups (id, owner_id) values (v_group_id, p_user_id);
  end if;

  insert into public.srs_boxes as b (id, owner_id, group_id, position, review_interval_ms, progress_percent, wrong_answer_action)
  select gen_random_uuid(), p_user_id, v_group_id, box.box_position, box.interval_ms, box.progress, 'move_to_first_box'
  from (values
    (0::smallint,   0::bigint,          0::smallint),
    (1::smallint,   1 * v_day_ms,      12::smallint),
    (2::smallint,   2 * v_day_ms,      25::smallint),
    (3::smallint,   3 * v_day_ms,      37::smallint),
    (4::smallint,   7 * v_day_ms,      50::smallint),
    (5::smallint,  14 * v_day_ms,      62::smallint),
    (6::smallint,  30 * v_day_ms,      75::smallint),
    (7::smallint,  90 * v_day_ms,      87::smallint),
    (100::smallint, 0::bigint,        100::smallint)
  ) as box(box_position, interval_ms, progress)
  on conflict on constraint srs_boxes_group_id_position_key do nothing;

  -- 2. Study settings (id = owner id by baseline constraint).
  insert into public.study_settings (id, owner_id)
  values (p_user_id, p_user_id)
  on conflict on constraint study_settings_pkey do nothing;

  -- 3. One enabled setting per existing study game.
  insert into public.study_game_settings (id, owner_id, game_id, is_enabled)
  select gen_random_uuid(), p_user_id, game.id, true
  from public.study_games game
  on conflict on constraint study_game_settings_owner_id_game_id_key do nothing;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_initialize_account(p_user_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_initialize_account(p_user_id uuid) is '
domain: accounts
primary_entity: account
purpose: Initialize account
reads: srs_box_groups, study_games
writes: srs_boxes
access: internal
sync_impact: srs_boxes
';
