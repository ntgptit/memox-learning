CREATE OR REPLACE FUNCTION public.fc_exams_release_coach_usage(p_usage_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  delete from public.exam_coach_usage u where u.id = p_usage_id;
  return found;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_release_coach_usage(p_usage_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_release_coach_usage(p_usage_id uuid) TO service_role;

comment on function public.fc_exams_release_coach_usage(p_usage_id uuid) is '
domain: exams
primary_entity: coach_usage
purpose: Give back a reserved AI coach or writing feedback use when the model failed, so a provider error costs the learner no quota
reads: exam_coach_usage
writes: exam_coach_usage
access: service_role
sync_impact: none
';
