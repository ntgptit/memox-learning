CREATE OR REPLACE FUNCTION public.fc_study_validate_new_learning_state_v1(p_state jsonb) RETURNS boolean
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO ''
    AS $$
declare
  queue_length integer;
  current_position integer;
  pending jsonb;
  step_key text;
  step_results jsonb;
begin
  if jsonb_typeof(p_state) is distinct from 'object' then
    return false;
  end if;

  if jsonb_typeof(p_state -> 'deckId') is distinct from 'string'
     or not public.fc_common_check_uuid_text(p_state ->> 'deckId') then
    return false;
  end if;

  if jsonb_typeof(p_state -> 'queue') is distinct from 'array' then
    return false;
  end if;
  queue_length := jsonb_array_length(p_state -> 'queue');
  if queue_length = 0 then
    return false;
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_state -> 'queue') as item
    where jsonb_typeof(item) <> 'string' or not public.fc_common_check_uuid_text(item #>> '{}')
  ) then
    return false;
  end if;
  if (select count(distinct item #>> '{}') from jsonb_array_elements(p_state -> 'queue') as item) <> queue_length then
    return false;
  end if;

  if (p_state ->> 'currentStep') is null
     or (p_state ->> 'currentStep') not in ('review', 'match', 'guess', 'recall', 'fill') then
    return false;
  end if;

  if not public.fc_common_check_non_negative_integer(p_state -> 'position') then
    return false;
  end if;
  current_position := (p_state ->> 'position')::integer;
  if current_position >= queue_length then
    return false;
  end if;

  if not public.fc_common_check_non_negative_integer(p_state -> 'round') or (p_state ->> 'round')::integer < 1 then
    return false;
  end if;

  pending := p_state -> 'pending';
  if pending is null then
    return false; -- the key is required; use JSON null for "no pending answer"
  end if;
  if jsonb_typeof(pending) <> 'null' then
    if jsonb_typeof(pending) <> 'object'
       or (pending ->> 'cardId') is distinct from (p_state -> 'queue' ->> current_position)
       or jsonb_typeof(pending -> 'revealed') is distinct from 'boolean'
       or coalesce(jsonb_typeof(pending -> 'answer'), 'null') not in ('null', 'string') then
      return false;
    end if;
  end if;

  if jsonb_typeof(p_state -> 'results') is distinct from 'object' then
    return false;
  end if;
  for step_key, step_results in select key, value from jsonb_each(p_state -> 'results') loop
    if step_key not in ('review', 'match', 'guess', 'recall', 'fill') or jsonb_typeof(step_results) <> 'object' then
      return false;
    end if;
    if exists (
      select 1
      from jsonb_each(step_results) as outcome
      where not public.fc_common_check_uuid_text(outcome.key)
         or jsonb_typeof(outcome.value) <> 'string'
         or (outcome.value #>> '{}') not in ('correct', 'wrong')
    ) then
      return false;
    end if;
  end loop;

  return true;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_study_validate_new_learning_state_v1(p_state jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_study_validate_new_learning_state_v1(p_state jsonb) is '
domain: study
primary_entity: new_learning_state_v1
purpose: Validate new learning state v1
reads: none
writes: none
access: internal
sync_impact: none
';
