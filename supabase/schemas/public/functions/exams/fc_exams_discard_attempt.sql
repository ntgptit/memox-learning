CREATE OR REPLACE FUNCTION public.fc_exams_discard_attempt(p_attempt uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts;
begin
  perform public.fc_accounts_assert_signed_in();
  v_attempt := public.fc_exams_get_own_attempt(p_attempt);
  if v_attempt.trial and v_attempt.status = 'in_progress' and v_attempt.mode = 'mock'
     and v_attempt.deadline_at + public.fc_exams_get_grace() < now() then
    raise exception 'a closed attempt is kept' using errcode = '23514';
  end if;
  if v_attempt.status <> 'in_progress' then
    raise exception 'a closed attempt is kept' using errcode = '23514';
  end if;
  if v_attempt.assignment_status = 'counted' then
    raise exception 'a counted assignment attempt is kept' using errcode = '23514';
  end if;
  delete from public.exam_attempts where id = p_attempt;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_discard_attempt(p_attempt uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_discard_attempt(p_attempt uuid) TO authenticated;

comment on function public.fc_exams_discard_attempt(p_attempt uuid) is '
domain: exams
primary_entity: attempt
purpose: Discard attempt
reads: exam_attempts
writes: exam_attempts
access: authenticated
sync_impact: exam_attempts
';
