CREATE OR REPLACE FUNCTION public.fc_study_validate_new_learning_state_v2(p_state jsonb) RETURNS boolean
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO ''
    AS $$
declare
  v_queue_length integer;
  v_position integer;
  v_replay_length integer;
  v_current_card text;
  v_pending jsonb;
  v_step_key text;
  v_step_results jsonb;
begin
  if jsonb_typeof(p_state) is distinct from 'object' then
    return false;
  end if;

  if jsonb_typeof(p_state -> 'deckId') is distinct from 'string'
     or not public.fc_common_check_uuid_text(p_state ->> 'deckId') then
    return false;
  end if;

  -- queue
  if jsonb_typeof(p_state -> 'queue') is distinct from 'array' then
    return false;
  end if;
  v_queue_length := jsonb_array_length(p_state -> 'queue');
  if v_queue_length = 0 then
    return false;
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_state -> 'queue') as item
    where jsonb_typeof(item) <> 'string' or not public.fc_common_check_uuid_text(item #>> '{}')
  ) then
    return false;
  end if;
  if (select count(distinct item #>> '{}') from jsonb_array_elements(p_state -> 'queue') as item) <> v_queue_length then
    return false;
  end if;

  -- steps: non-empty, known, strictly increasing flow index (so unique and ordered)
  if jsonb_typeof(p_state -> 'steps') is distinct from 'array' or jsonb_array_length(p_state -> 'steps') = 0 then
    return false;
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_state -> 'steps') as item
    where jsonb_typeof(item) <> 'string' or public.fc_study_get_new_learning_step_index(item #>> '{}') is null
  ) then
    return false;
  end if;
  if exists (
    select 1
    from (
      select public.fc_study_get_new_learning_step_index(item #>> '{}') as step_index,
             lag(public.fc_study_get_new_learning_step_index(item #>> '{}')) over (order by ordinality) as previous_index
      from jsonb_array_elements(p_state -> 'steps') with ordinality as entries(item, ordinality)
    ) as ordered
    where previous_index is not null and step_index <= previous_index
  ) then
    return false;
  end if;

  -- currentStep must be one of steps
  if jsonb_typeof(p_state -> 'currentStep') is distinct from 'string'
     or not ((p_state -> 'steps') @> jsonb_build_array(p_state ->> 'currentStep')) then
    return false;
  end if;

  -- position
  if not public.fc_common_check_non_negative_integer(p_state -> 'position') then
    return false;
  end if;
  v_position := (p_state ->> 'position')::integer;
  if v_position >= v_queue_length then
    return false;
  end if;

  -- replayQueue: distinct uuids that are in queue
  if jsonb_typeof(p_state -> 'replayQueue') is distinct from 'array' then
    return false;
  end if;
  v_replay_length := jsonb_array_length(p_state -> 'replayQueue');
  if exists (
    select 1 from jsonb_array_elements(p_state -> 'replayQueue') as item
    where jsonb_typeof(item) <> 'string'
       or not public.fc_common_check_uuid_text(item #>> '{}')
       or not ((p_state -> 'queue') @> jsonb_build_array(item #>> '{}'))
  ) then
    return false;
  end if;
  if (select count(distinct item #>> '{}') from jsonb_array_elements(p_state -> 'replayQueue') as item) <> v_replay_length then
    return false;
  end if;

  -- replaying
  if jsonb_typeof(p_state -> 'replaying') is distinct from 'boolean' then
    return false;
  end if;
  if (p_state ->> 'replaying')::boolean then
    if v_replay_length = 0 then
      return false;
    end if;
    v_current_card := p_state -> 'replayQueue' ->> 0;
  else
    v_current_card := p_state -> 'queue' ->> v_position;
  end if;

  -- pending (key required; JSON null means no pending answer)
  v_pending := p_state -> 'pending';
  if v_pending is null then
    return false;
  end if;
  if jsonb_typeof(v_pending) <> 'null' then
    if jsonb_typeof(v_pending) <> 'object'
       or (v_pending ->> 'cardId') is distinct from v_current_card
       or jsonb_typeof(v_pending -> 'revealed') is distinct from 'boolean'
       or coalesce(jsonb_typeof(v_pending -> 'answer'), 'null') not in ('null', 'string') then
      return false;
    end if;
  end if;

  -- results
  if jsonb_typeof(p_state -> 'results') is distinct from 'object' then
    return false;
  end if;
  for v_step_key, v_step_results in select key, value from jsonb_each(p_state -> 'results') loop
    if public.fc_study_get_new_learning_step_index(v_step_key) is null or jsonb_typeof(v_step_results) <> 'object' then
      return false;
    end if;
    if exists (
      select 1 from jsonb_each(v_step_results) as outcome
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

REVOKE ALL ON FUNCTION public.fc_study_validate_new_learning_state_v2(p_state jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_study_validate_new_learning_state_v2(p_state jsonb) is '
domain: study
primary_entity: new_learning_state_v2
purpose: Validate new learning state v2
reads: none
writes: none
access: internal
sync_impact: none
';
