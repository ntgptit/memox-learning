CREATE OR REPLACE FUNCTION public.fc_exams_repoint_questions(p_exam uuid, p_before jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_points integer[] := (public.fc_exams_get_section(p_exam)).points;
  v_after jsonb := public.fc_exams_list_question_numbers(p_exam);
begin
  if v_points is null then
    return;
  end if;
  update public.questions q
  set points = v_points[least((v_after ->> q.id::text)::integer, cardinality(v_points))], updated_at = now()
  where q.id::text in (select jsonb_object_keys(v_after))
    and p_before ? q.id::text
    and (p_before ->> q.id::text) <> (v_after ->> q.id::text)
    and q.points = v_points[least((p_before ->> q.id::text)::integer, cardinality(v_points))];
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_repoint_questions(p_exam uuid, p_before jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_repoint_questions(p_exam uuid, p_before jsonb) is '
domain: exams
primary_entity: questions
purpose: Repoint questions
reads: none
writes: questions
access: internal
sync_impact: none
';
