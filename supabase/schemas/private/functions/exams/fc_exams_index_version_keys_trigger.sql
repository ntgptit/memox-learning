CREATE OR REPLACE FUNCTION private.fc_exams_index_version_keys_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_exams_index_version(new.version_id);
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_exams_index_version_keys_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_exams_index_version_keys_trigger() is '
domain: exams
primary_entity: version_keys
purpose: Trigger: index version keys
reads: none
writes: none
access: trigger
sync_impact: none
';
