CREATE OR REPLACE FUNCTION public.fc_exams_check_version_is_trial(p_version uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((select v.trial from public.exam_versions v where v.id = p_version), false)
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_version_is_trial(p_version uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_check_version_is_trial(p_version uuid) is '
domain: exams
primary_entity: version_is_trial
purpose: Check version is trial
reads: exam_versions
writes: none
access: internal
sync_impact: none
';
