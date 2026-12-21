CREATE OR REPLACE FUNCTION public.fc_exams_check_answer_is_correct(p_type text, p_correct jsonb, p_answer jsonb) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select case
    when p_answer is null or p_correct is null then false
    when p_type = 'mcq' then jsonb_typeof(p_answer) = 'number' and jsonb_typeof(p_correct) = 'number' and (p_answer #>> '{}')::numeric = (p_correct #>> '{}')::numeric
    when jsonb_typeof(p_answer) <> 'string' or jsonb_typeof(p_correct) <> 'array' then false
    else exists (select 1 from jsonb_array_elements_text(p_correct) as accepted where public.fc_exams_normalize_text(accepted) = public.fc_exams_normalize_text(p_answer #>> '{}'))
  end
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_answer_is_correct(p_type text, p_correct jsonb, p_answer jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_check_answer_is_correct(p_type text, p_correct jsonb, p_answer jsonb) is '
domain: exams
primary_entity: answer_is_correct
purpose: Check answer is correct
reads: none
writes: none
access: internal
sync_impact: none
';
