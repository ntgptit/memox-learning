CREATE OR REPLACE FUNCTION public.fc_exams_assert_system_exam(p_exam uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if exists (select 1 from public.exams where id = p_exam and (owner_user_id is not null or owner_org_id is not null)) then
    raise exception 'this step is for system exams' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_system_exam(p_exam uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_system_exam(p_exam uuid) is '
domain: exams
primary_entity: system_exam
purpose: Assert system exam
reads: exams
writes: none
access: internal
sync_impact: none
';
