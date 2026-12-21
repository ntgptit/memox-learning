CREATE OR REPLACE FUNCTION public.fc_exams_get_transcript(p_version uuid, p_group_ref text) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((select t.transcripts ->> p_group_ref from public.exam_version_transcripts t where t.version_id = p_version), '')
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_transcript(p_version uuid, p_group_ref text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_transcript(p_version uuid, p_group_ref text) is '
domain: exams
primary_entity: transcript
purpose: Get transcript
reads: exam_version_transcripts
writes: none
access: internal
sync_impact: none
';
