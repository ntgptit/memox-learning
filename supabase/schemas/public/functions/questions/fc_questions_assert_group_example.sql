CREATE OR REPLACE FUNCTION public.fc_questions_assert_group_example(p_example jsonb) RETURNS void
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO ''
    AS $$
declare
  v_count integer;
begin
  if p_example is null or jsonb_typeof(p_example) = 'null' then
    return;
  end if;
  if jsonb_typeof(p_example) <> 'object'
     or jsonb_typeof(coalesce(p_example -> 'stem', '""')) <> 'string'
     or jsonb_typeof(coalesce(p_example -> 'options', '[]')) <> 'array'
     or char_length(coalesce(p_example ->> 'stem', '')) > 2000 then
    raise exception 'an example has a text and a list of options' using errcode = '23514';
  end if;
  v_count := jsonb_array_length(coalesce(p_example -> 'options', '[]'));
  if v_count > 8 or exists (select 1 from jsonb_array_elements(coalesce(p_example -> 'options', '[]')) o where jsonb_typeof(o) <> 'string' or char_length(o #>> '{}') > 500) then
    raise exception 'an example has at most 8 text options' using errcode = '23514';
  end if;
  if jsonb_typeof(coalesce(p_example -> 'answer', 'null')) <> 'null'
     and (jsonb_typeof(p_example -> 'answer') <> 'number' or (p_example ->> 'answer')::numeric not between 1 and v_count or (p_example ->> 'answer')::numeric % 1 <> 0) then
    raise exception 'the right sample option must be one of the options' using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_questions_assert_group_example(p_example jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_questions_assert_group_example(p_example jsonb) is '
domain: questions
primary_entity: group_example
purpose: Assert group example
reads: none
writes: none
access: internal
sync_impact: none
';
