CREATE OR REPLACE FUNCTION public.fc_exams_get_question_number(p_exam uuid, p_question uuid) RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select n from (
    select q.id, row_number() over (order by i.position, q.position)::integer as n
    from public.exam_items i join public.questions q on q.group_id = i.group_id
    where i.exam_id = p_exam and q.status <> 'retired'
  ) x where id = p_question
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_question_number(p_exam uuid, p_question uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_question_number(p_exam uuid, p_question uuid) is '
domain: exams
primary_entity: question_number
purpose: Get question number
reads: exam_items, questions
writes: none
access: internal
sync_impact: none
';
