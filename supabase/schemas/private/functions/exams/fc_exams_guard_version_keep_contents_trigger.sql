CREATE OR REPLACE FUNCTION private.fc_exams_guard_version_keep_contents_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- A trial version is an editor's draft and is deleted when the trial ends (exam_purge_trials): never copied.
  if not new.trial then
    insert into public.exam_version_contents (version_id, snapshot) values (new.id, new.snapshot);
  end if;
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_exams_guard_version_keep_contents_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_exams_guard_version_keep_contents_trigger() is '
domain: exams
primary_entity: version_keep_contents
purpose: Trigger: guard version keep contents
reads: none
writes: none
access: trigger
sync_impact: none
';
