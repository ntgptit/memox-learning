CREATE OR REPLACE FUNCTION public.fc_exams_add_blank_questions(p_exam uuid, p_group uuid, p_count integer, p_options integer) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_question jsonb;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  perform public.fc_exams_assert_exam_group(p_exam, p_group);
  perform public.fc_exams_lock_exam(p_exam);
  if p_count is null or p_count < 1 or p_count > (public.fc_exams_get_section(p_exam)).question_count then
    raise exception 'between 1 and the frame''s questions at a time' using errcode = '22023';
  end if;
  v_question := jsonb_build_object('type', 'mcq', 'prompt', '', 'points', null,
    'options', (select coalesce(jsonb_agg(jsonb_build_object('body', '')), '[]'::jsonb) from generate_series(1, greatest(coalesce(p_options, 0), 0))));
  for i in 1..p_count loop
    -- exam_save_question checks the option count.
    perform public.fc_exams_save_question(p_exam, p_group, null, v_question);
  end loop;
  return p_count;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_add_blank_questions(p_exam uuid, p_group uuid, p_count integer, p_options integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_add_blank_questions(p_exam uuid, p_group uuid, p_count integer, p_options integer) TO authenticated;

comment on function public.fc_exams_add_blank_questions(p_exam uuid, p_group uuid, p_count integer, p_options integer) is '
domain: exams
primary_entity: blank_questions
purpose: Add blank questions
reads: none
writes: none
access: authenticated
sync_impact: none
';
