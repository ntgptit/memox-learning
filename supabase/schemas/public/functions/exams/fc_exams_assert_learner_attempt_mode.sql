CREATE OR REPLACE FUNCTION public.fc_exams_assert_learner_attempt_mode(p_exam uuid, p_mode text) RETURNS void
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
  -- TPK-KIND-02 as changed 2026-12-17: a learner takes a test as a mock or as practice, a practice exam as practice only.
  if not (p_mode = 'practice' or (p_mode = 'mock' and v_kind is distinct from 'practice')) then
    raise exception 'this exam is a % exam: no % attempt', v_kind, p_mode using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_learner_attempt_mode(p_exam uuid, p_mode text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_learner_attempt_mode(p_exam uuid, p_mode text) is '
domain: exams
primary_entity: attempt_mode
purpose: Assert that a learner attempt mode fits the exam kind (test: mock or practice, practice: practice)
reads: exams
writes: none
access: internal
sync_impact: none
';
