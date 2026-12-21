CREATE OR REPLACE FUNCTION private.fc_exams_guard_version_contents_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  raise exception 'the content of a published exam version never changes' using errcode = '23514';
end;
$$;

REVOKE ALL ON FUNCTION private.fc_exams_guard_version_contents_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_exams_guard_version_contents_trigger() is '
domain: exams
primary_entity: version_contents
purpose: Trigger: guard version contents
reads: none
writes: none
access: trigger
sync_impact: none
';
