CREATE OR REPLACE FUNCTION public.fc_exams_close_overdue_attempts() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
begin
  for v_id in
    select a.id from public.exam_attempts a
    where a.user_id = (select auth.uid()) and a.status = 'in_progress' and a.mode = 'mock' and a.deadline_at + public.fc_exams_get_grace() < now()
  loop
    perform public.fc_exams_grade_exam_attempt(v_id, 'expired');
  end loop;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_close_overdue_attempts() FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_close_overdue_attempts() is '
domain: exams
primary_entity: overdue_attempts
purpose: Close overdue attempts
reads: exam_attempts
writes: none
access: internal
sync_impact: none
';
