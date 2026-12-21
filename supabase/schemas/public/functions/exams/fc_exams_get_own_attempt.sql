CREATE OR REPLACE FUNCTION public.fc_exams_get_own_attempt(p_attempt uuid) RETURNS public.exam_attempts
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_attempt from public.exam_attempts where id = p_attempt and user_id = (select auth.uid()) for update;
  if not found then
    raise exception 'unknown attempt' using errcode = '22023';
  end if;
  return v_attempt;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_own_attempt(p_attempt uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_own_attempt(p_attempt uuid) is '
domain: exams
primary_entity: own_attempt
purpose: Get own attempt
reads: exam_attempts
writes: none
access: internal
sync_impact: none
';
