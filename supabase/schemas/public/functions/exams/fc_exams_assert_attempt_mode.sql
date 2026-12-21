CREATE OR REPLACE FUNCTION public.fc_exams_assert_attempt_mode(p_exam uuid, p_mode text) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_kind text;
begin
  select kind into v_kind from public.exams where id = p_exam;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  -- TPK-KIND-02: a test is taken as a mock only, a practice exam as practice only.
  if p_mode is distinct from (case v_kind when 'practice' then 'practice' else 'mock' end) then
    raise exception 'this exam is a % exam: no % attempt', v_kind, p_mode using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_attempt_mode(p_exam uuid, p_mode text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_attempt_mode(p_exam uuid, p_mode text) is '
domain: exams
primary_entity: attempt_mode
purpose: Assert that an attempt mode fits the exam kind (test: mock, practice: practice)
reads: exams
writes: none
access: internal
sync_impact: none
';
