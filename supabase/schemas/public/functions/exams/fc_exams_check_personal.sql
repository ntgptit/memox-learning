CREATE OR REPLACE FUNCTION public.fc_exams_check_personal(p_exam uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((select owner_user_id is not null or owner_org_id is not null from public.exams where id = p_exam), false)
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_personal(p_exam uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_check_personal(p_exam uuid) is '
domain: exams
primary_entity: personal
purpose: Check personal
reads: exams
writes: none
access: internal
sync_impact: none
';
