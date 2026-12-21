CREATE OR REPLACE FUNCTION private.fc_study_guard_card_progress_counters_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  v_new_position smallint;
begin
  if new.attempt_count >= old.attempt_count and new.success_count >= old.success_count then
    return new;
  end if;

  if new.attempt_count = 0 and new.success_count = 0 then
    select b.position into v_new_position from public.srs_boxes as b where b.id = new.box_id;
    if new.box_id is null or v_new_position = 0 then
      return new;
    end if;
  end if;

  raise exception 'stale card_progress write for card %: answer counters cannot go back', new.id
    using errcode = '23514';
end;
$$;

REVOKE ALL ON FUNCTION private.fc_study_guard_card_progress_counters_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_study_guard_card_progress_counters_trigger() is '
domain: study
primary_entity: card_progress_counters
purpose: Trigger: guard card progress counters
reads: srs_boxes
writes: none
access: trigger
sync_impact: none
';
