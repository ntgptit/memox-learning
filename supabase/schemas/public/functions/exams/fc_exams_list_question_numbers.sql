CREATE OR REPLACE FUNCTION public.fc_exams_list_question_numbers(p_exam uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_object_agg(id, n), '{}'::jsonb) from (
    select q.id, row_number() over (order by i.position, q.position)::integer as n
    from public.exam_items i join public.questions q on q.group_id = i.group_id
    where i.exam_id = p_exam and q.status <> 'retired'
  ) x
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_question_numbers(p_exam uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_list_question_numbers(p_exam uuid) is '
domain: exams
primary_entity: question_numbers
purpose: List question numbers
reads: exam_items, questions
writes: none
access: internal
sync_impact: none
';
