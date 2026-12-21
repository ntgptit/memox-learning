CREATE OR REPLACE FUNCTION public.fc_exams_lock_exam(p_exam uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select null from public.exams where id = p_exam for update
$$;

REVOKE ALL ON FUNCTION public.fc_exams_lock_exam(p_exam uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_lock_exam(p_exam uuid) is '
domain: exams
primary_entity: exam
purpose: Lock exam
reads: exams
writes: none
access: internal
sync_impact: none
';
