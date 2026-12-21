CREATE OR REPLACE FUNCTION public.fc_study_validate_new_learning_state_v3(p_state jsonb) RETURNS boolean
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO ''
    AS $$
declare
  v_deck jsonb;
  v_pair jsonb;
begin
  if jsonb_typeof(p_state) is distinct from 'object' then
    return false;
  end if;

  -- Both keys must be present; a missing key reads as SQL null, a JSON null as the type 'null'.
  v_deck := p_state -> 'deckId';
  v_pair := p_state -> 'languagePair';
  if v_deck is null or v_pair is null then
    return false;
  end if;

  if jsonb_typeof(v_deck) = 'null' then
    -- The root: a pair of positive whole language ids. The casts run only after the type checks
    -- (a separate statement: OR does not promise to stop at the first true).
    if jsonb_typeof(v_pair) <> 'object'
       or not public.fc_common_check_non_negative_integer(v_pair -> 'firstLanguageId')
       or not public.fc_common_check_non_negative_integer(v_pair -> 'secondLanguageId') then
      return false;
    end if;
    if (v_pair ->> 'firstLanguageId')::numeric = 0 or (v_pair ->> 'secondLanguageId')::numeric = 0 then
      return false;
    end if;
  elsif jsonb_typeof(v_deck) <> 'string' or jsonb_typeof(v_pair) <> 'null' then
    -- A deck has no pair of its own in the snapshot; a deckId that is not a uuid fails in the v2 check below.
    return false;
  end if;

  -- Everything else is v2. The root has no deck id, so the v2 check gets the nil uuid in its place.
  return public.fc_study_validate_new_learning_state_v2(
    case
      when jsonb_typeof(v_deck) = 'null'
        then jsonb_set(p_state, '{deckId}', '"00000000-0000-0000-0000-000000000000"'::jsonb)
      else p_state
    end
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_study_validate_new_learning_state_v3(p_state jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_study_validate_new_learning_state_v3(p_state jsonb) is '
domain: study
primary_entity: new_learning_state_v3
purpose: Validate new learning state v3
reads: none
writes: none
access: internal
sync_impact: none
';
