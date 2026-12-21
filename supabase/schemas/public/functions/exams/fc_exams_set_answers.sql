CREATE OR REPLACE FUNCTION public.fc_exams_set_answers(p_exam uuid, p_answers jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_numbers jsonb;
  v_answer record;
  v_question public.questions;
  v_count integer := 0;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  perform public.fc_exams_lock_exam(p_exam);
  if jsonb_typeof(p_answers) is distinct from 'array' then
    raise exception 'the answers are a list' using errcode = '22023';
  end if;
  if (select count(distinct a ->> 'number') from jsonb_array_elements(p_answers) a) <> jsonb_array_length(p_answers) then
    raise exception 'a question appears twice' using errcode = '22023';
  end if;
  -- {number: question id}, by the numbers the paper prints (TOPIK I reading: 31..70)
  select coalesce(jsonb_object_agg(value::integer + public.fc_exams_get_number_offset(p_exam), key), '{}'::jsonb) into v_numbers
  from jsonb_each_text(public.fc_exams_list_question_numbers(p_exam));
  for v_answer in
    select (a ->> 'number') as number, a -> 'correct' as correct from jsonb_array_elements(p_answers) a
  loop
    if not v_numbers ? coalesce(v_answer.number, '') then
      raise exception 'no question % in this exam', v_answer.number using errcode = '22023';
    end if;
    select * into v_question from public.questions where id = (v_numbers ->> v_answer.number)::uuid;
    if v_question.type <> 'mcq' then
      raise exception 'question % is not multiple choice', v_answer.number using errcode = '23514';
    end if;
    if jsonb_typeof(v_answer.correct) <> 'number' or (v_answer.correct #>> '{}')::numeric % 1 <> 0
      or (v_answer.correct #>> '{}')::numeric not between 1 and (select count(*) from public.question_options where question_id = v_question.id) then
      raise exception 'the answer of question % must be the position of one of its options', v_answer.number using errcode = '23514';
    end if;
    insert into public.question_answer_keys (question_id, correct, explanation)
    values (v_question.id, v_answer.correct, '')
    on conflict (question_id) do update set correct = excluded.correct;
    update public.questions set updated_at = now() where id = v_question.id;
    v_count := v_count + 1;
  end loop;
  perform public.fc_exams_write_exam_audit(p_exam, 'exam.answers_set', 'exam', p_exam);
  return v_count;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_set_answers(p_exam uuid, p_answers jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_set_answers(p_exam uuid, p_answers jsonb) TO authenticated;

comment on function public.fc_exams_set_answers(p_exam uuid, p_answers jsonb) is '
domain: exams
primary_entity: answers
purpose: Set answers
reads: questions, question_options
writes: questions
access: authenticated
sync_impact: none
';
