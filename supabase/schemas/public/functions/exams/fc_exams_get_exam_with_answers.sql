CREATE OR REPLACE FUNCTION public.fc_exams_get_exam_with_answers(p_snapshot jsonb, p_keys jsonb) RETURNS jsonb
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select p_snapshot || jsonb_build_object('groups', coalesce((
    select jsonb_agg(g || jsonb_build_object('questions', coalesce((
      select jsonb_agg(q || jsonb_build_object('answer', jsonb_build_object(
        'correct', p_keys -> (q ->> 'ref') -> 'correct', 'explanation', p_keys -> (q ->> 'ref') ->> 'explanation'
      )) order by qo)
      from jsonb_array_elements(g -> 'questions') with ordinality as x(q, qo)
    ), '[]'::jsonb)) order by go)
    from jsonb_array_elements(p_snapshot -> 'groups') with ordinality as y(g, go)
  ), '[]'::jsonb))
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_exam_with_answers(p_snapshot jsonb, p_keys jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_exam_with_answers(p_snapshot jsonb, p_keys jsonb) is '
domain: exams
primary_entity: exam_with_answers
purpose: Get exam with answers
reads: none
writes: none
access: internal
sync_impact: none
';
