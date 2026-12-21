CREATE OR REPLACE FUNCTION public.fc_exams_assert_exam_writable(p_exam uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_exam from public.exams where id = p_exam;
  if not found then
    -- As before for editors (an unknown exam); anyone else cannot tell an unknown exam from someone else's.
    if public.fc_accounts_check_permission('exams.edit') then
      raise exception 'unknown exam' using errcode = '22023';
    end if;
    raise exception 'not your exam' using errcode = '42501';
  end if;
  if v_exam.owner_user_id is null and v_exam.owner_org_id is null then
    perform public.fc_accounts_assert_permission('exams.edit');
    return;
  end if;
  if v_exam.owner_user_id is distinct from (select auth.uid()) then
    raise exception 'not your exam' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_exam_writable(p_exam uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_exam_writable(p_exam uuid) is '
domain: exams
primary_entity: exam_writable
purpose: Assert exam writable
reads: exams
writes: none
access: internal
sync_impact: none
';
