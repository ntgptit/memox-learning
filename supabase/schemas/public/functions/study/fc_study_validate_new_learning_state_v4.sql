CREATE OR REPLACE FUNCTION public.fc_study_validate_new_learning_state_v4(p_state jsonb) RETURNS boolean
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO ''
    AS $$
declare
  v_learned jsonb;
  v_last_step text;
begin
  if jsonb_typeof(p_state) is distinct from 'object' then
    return false;
  end if;

  v_learned := p_state -> 'learned';
  if jsonb_typeof(v_learned) is distinct from 'array' then
    return false;
  end if;

  -- Everything but "learned" is v3. That check also proves "queue" and "steps" are well-formed arrays.
  if not public.fc_study_validate_new_learning_state_v3(p_state - 'learned') then
    return false;
  end if;

  if jsonb_array_length(v_learned) = 0 then
    return true;
  end if;

  if exists (
    select 1 from jsonb_array_elements(v_learned) as item
    where jsonb_typeof(item) <> 'string'
       or not public.fc_common_check_uuid_text(item #>> '{}')
       or not ((p_state -> 'queue') @> jsonb_build_array(item #>> '{}'))
  ) then
    return false;
  end if;
  if (select count(distinct item #>> '{}') from jsonb_array_elements(v_learned) as item) <> jsonb_array_length(v_learned) then
    return false;
  end if;

  -- A card can only have passed the last game once the session is in it.
  v_last_step := p_state -> 'steps' ->> (jsonb_array_length(p_state -> 'steps') - 1);
  return (p_state ->> 'currentStep') = v_last_step;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_study_validate_new_learning_state_v4(p_state jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_study_validate_new_learning_state_v4(p_state jsonb) is '
domain: study
primary_entity: new_learning_state_v4
purpose: Validate new learning state v4
reads: none
writes: none
access: internal
sync_impact: none
';
