CREATE OR REPLACE FUNCTION private.fc_exams_guard_row_owner_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  select a.user_id, a.trial into new.user_id, new.trial from public.exam_attempts a where a.id = new.attempt_id;
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_exams_guard_row_owner_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_exams_guard_row_owner_trigger() is '
domain: exams
primary_entity: row_owner
purpose: Trigger: an answer or a result takes its owner and its trial flag from its attempt, whatever is written
reads: exam_attempts
writes: none
access: trigger
sync_impact: user_exams
';
