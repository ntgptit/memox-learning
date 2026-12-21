CREATE OR REPLACE FUNCTION public.fc_exams_get_my_attempt(p_attempt uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_overdue_id uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  for v_overdue_id in
    select a.id from public.exam_attempts a
    where a.user_id = (select auth.uid()) and a.trial and a.status = 'in_progress' and a.mode = 'mock'
      and a.deadline_at + public.fc_exams_get_grace() < now()
  loop
    perform public.fc_exams_grade_exam_attempt(v_overdue_id, 'expired');
  end loop;
  return public.fc_exams_get_attempt_payload(public.fc_exams_get_own_attempt(p_attempt));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_my_attempt(p_attempt uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_my_attempt(p_attempt uuid) TO authenticated;

comment on function public.fc_exams_get_my_attempt(p_attempt uuid) is '
domain: exams
primary_entity: my_attempt
purpose: Get my attempt
reads: none
writes: none
access: authenticated
sync_impact: none
';
