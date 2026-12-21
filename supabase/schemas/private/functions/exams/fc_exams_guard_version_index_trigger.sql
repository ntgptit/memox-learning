CREATE OR REPLACE FUNCTION private.fc_exams_guard_version_index_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if tg_op = 'DELETE' and public.fc_exams_check_version_is_trial(old.version_id) then
    return old;
  end if;
  raise exception 'the question index of a published exam version never changes' using errcode = '23514';
end;
$$;

REVOKE ALL ON FUNCTION private.fc_exams_guard_version_index_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_exams_guard_version_index_trigger() is '
domain: exams
primary_entity: version_index
purpose: Trigger: guard version index
reads: none
writes: none
access: trigger
sync_impact: none
';
