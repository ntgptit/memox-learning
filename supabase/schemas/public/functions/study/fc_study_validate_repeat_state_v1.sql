CREATE OR REPLACE FUNCTION public.fc_study_validate_repeat_state_v1(p_state jsonb) RETURNS boolean
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO ''
    AS $$
declare
  v_queue_length integer;
  v_position integer;
  v_pending jsonb;
begin
  if jsonb_typeof(p_state) is distinct from 'object' then
    return false;
  end if;

  -- deckIds and queue: non-empty arrays of distinct uuids
  if jsonb_typeof(p_state -> 'deckIds') is distinct from 'array' or jsonb_array_length(p_state -> 'deckIds') = 0
     or jsonb_typeof(p_state -> 'queue') is distinct from 'array' or jsonb_array_length(p_state -> 'queue') = 0 then
    return false;
  end if;
  if exists (
    select 1 from jsonb_array_elements((p_state -> 'deckIds') || (p_state -> 'queue')) as item
    where jsonb_typeof(item) <> 'string' or not public.fc_common_check_uuid_text(item #>> '{}')
  ) then
    return false;
  end if;
  if (select count(distinct item #>> '{}') from jsonb_array_elements(p_state -> 'deckIds') as item) <> jsonb_array_length(p_state -> 'deckIds') then
    return false;
  end if;
  v_queue_length := jsonb_array_length(p_state -> 'queue');
  if (select count(distinct item #>> '{}') from jsonb_array_elements(p_state -> 'queue') as item) <> v_queue_length then
    return false;
  end if;

  if jsonb_typeof(p_state -> 'game') is distinct from 'string' or public.fc_study_get_new_learning_step_index(p_state ->> 'game') is null then
    return false;
  end if;

  if not public.fc_common_check_non_negative_integer(p_state -> 'position') then
    return false;
  end if;
  v_position := (p_state ->> 'position')::integer;
  if v_position >= v_queue_length then
    return false;
  end if;

  v_pending := p_state -> 'pending';
  if v_pending is null then
    return false; -- the key is required; JSON null means no pending answer
  end if;
  if jsonb_typeof(v_pending) <> 'null' then
    if jsonb_typeof(v_pending) <> 'object'
       or (v_pending ->> 'cardId') is distinct from (p_state -> 'queue' ->> v_position)
       or jsonb_typeof(v_pending -> 'revealed') is distinct from 'boolean'
       or coalesce(jsonb_typeof(v_pending -> 'answer'), 'null') not in ('null', 'string') then
      return false;
    end if;
  end if;

  -- results: { cardId in queue: "correct" | "wrong" | "forgot" }
  if jsonb_typeof(p_state -> 'results') is distinct from 'object' then
    return false;
  end if;
  if exists (
    select 1 from jsonb_each(p_state -> 'results') as outcome
    where not public.fc_common_check_uuid_text(outcome.key)
       or not ((p_state -> 'queue') @> jsonb_build_array(outcome.key))
       or jsonb_typeof(outcome.value) <> 'string'
       or (outcome.value #>> '{}') not in ('correct', 'wrong', 'forgot')
  ) then
    return false;
  end if;

  return true;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_study_validate_repeat_state_v1(p_state jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_study_validate_repeat_state_v1(p_state jsonb) is '
domain: study
primary_entity: repeat_state_v1
purpose: Validate repeat state v1
reads: none
writes: none
access: internal
sync_impact: none
';
