CREATE OR REPLACE FUNCTION public.fc_exams_get_answer_type(p_attempt public.exam_attempts, p_question_ref text, p_answer jsonb) RETURNS text
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_type text;
begin
  select q.type into v_type from public.exam_version_index q
  where q.version_id = p_attempt.version_id and q.ref = p_question_ref and (p_attempt.skill is null or q.skill = p_attempt.skill);
  if not found then
    raise exception 'the question is not part of this attempt' using errcode = '22023';
  end if;
  if p_answer is null then
    return v_type;
  end if;
  if v_type = 'mcq' and (jsonb_typeof(p_answer) <> 'number' or (p_answer #>> '{}')::numeric <> trunc((p_answer #>> '{}')::numeric) or (p_answer #>> '{}')::numeric not between 1 and 8) then
    raise exception 'the answer must be the position of one option' using errcode = '22023';
  end if;
  if v_type = 'fill' and (jsonb_typeof(p_answer) <> 'string' or char_length(p_answer #>> '{}') > 200) then
    raise exception 'the answer must be a short text' using errcode = '22023';
  end if;
  return v_type;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_answer_type(p_attempt public.exam_attempts, p_question_ref text, p_answer jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_answer_type(p_attempt public.exam_attempts, p_question_ref text, p_answer jsonb) is '
domain: exams
primary_entity: answer_type
purpose: Get answer type
reads: exam_version_index
writes: none
access: internal
sync_impact: none
';
