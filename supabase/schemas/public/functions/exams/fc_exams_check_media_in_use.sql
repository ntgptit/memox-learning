CREATE OR REPLACE FUNCTION public.fc_exams_check_media_in_use(p_media uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.exam_versions v
    where v.media_ids @> array[p_media] and not v.trial
      and (v.unpublished_at is null or exists (select 1 from public.exam_attempts a where a.version_id = v.id and not a.trial))
  )
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_media_in_use(p_media uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_check_media_in_use(p_media uuid) is '
domain: exams
primary_entity: media_in_use
purpose: Check media in use
reads: exam_versions, exam_attempts
writes: none
access: internal
sync_impact: none
';
