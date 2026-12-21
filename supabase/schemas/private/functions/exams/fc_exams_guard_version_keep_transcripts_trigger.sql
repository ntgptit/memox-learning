CREATE OR REPLACE FUNCTION private.fc_exams_guard_version_keep_transcripts_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  insert into public.exam_version_transcripts (version_id, transcripts) values (new.id, public.fc_exams_collect_transcripts(new.exam_id, new.snapshot));
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_exams_guard_version_keep_transcripts_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_exams_guard_version_keep_transcripts_trigger() is '
domain: exams
primary_entity: version_keep_transcripts
purpose: Trigger: guard version keep transcripts
reads: none
writes: none
access: trigger
sync_impact: none
';
