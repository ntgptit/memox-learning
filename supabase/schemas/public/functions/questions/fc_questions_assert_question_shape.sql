CREATE OR REPLACE FUNCTION public.fc_questions_assert_question_shape(p_type text, p_options jsonb, p_correct jsonb) RETURNS void
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO ''
    AS $$
declare
  v_count integer := coalesce(jsonb_array_length(case when jsonb_typeof(p_options) = 'array' then p_options else '[]'::jsonb end), 0);
begin
  if p_type = 'mcq' then
    if v_count < 2 or v_count > 8 then
      raise exception 'a multiple choice question needs 2 to 8 options' using errcode = '23514';
    end if;
    if jsonb_typeof(p_correct) <> 'number' then
      raise exception 'the right answer must be the position of one option' using errcode = '23514';
    end if;
    if (p_correct #>> '{}')::numeric <> trunc((p_correct #>> '{}')::numeric) or (p_correct #>> '{}')::numeric < 1 or (p_correct #>> '{}')::numeric > v_count then
      raise exception 'the right answer must be the position of one option' using errcode = '23514';
    end if;
    return;
  end if;
  if v_count <> 0 then
    raise exception 'a fill question has no options' using errcode = '23514';
  end if;
  if jsonb_typeof(p_correct) <> 'array' or jsonb_array_length(p_correct) = 0 or jsonb_array_length(p_correct) > 10
     or exists (select 1 from jsonb_array_elements(p_correct) as a where jsonb_typeof(a) <> 'string' or btrim(a #>> '{}') = '') then
    raise exception 'a fill question needs 1 to 10 accepted answers' using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_questions_assert_question_shape(p_type text, p_options jsonb, p_correct jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_questions_assert_question_shape(p_type text, p_options jsonb, p_correct jsonb) is '
domain: questions
primary_entity: question_shape
purpose: Assert question shape
reads: none
writes: none
access: internal
sync_impact: none
';
