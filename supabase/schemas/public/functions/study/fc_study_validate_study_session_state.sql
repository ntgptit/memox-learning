CREATE OR REPLACE FUNCTION public.fc_study_validate_study_session_state(p_study_mode text, p_state_schema_version integer, p_state jsonb) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select case
    when p_study_mode = 'new_learning' and p_state_schema_version = 1
      then public.fc_study_validate_new_learning_state_v1(p_state)
    when p_study_mode = 'new_learning' and p_state_schema_version = 2
      then public.fc_study_validate_new_learning_state_v2(p_state)
    when p_study_mode = 'new_learning' and p_state_schema_version = 3
      then public.fc_study_validate_new_learning_state_v3(p_state)
    when p_study_mode = 'new_learning' and p_state_schema_version = 4
      then public.fc_study_validate_new_learning_state_v4(p_state)
    when p_study_mode = 'repeat' and p_state_schema_version = 1
      then public.fc_study_validate_repeat_state_v1(p_state)
    else false -- unknown mode/version: reject until a schema is defined
  end
$$;

REVOKE ALL ON FUNCTION public.fc_study_validate_study_session_state(p_study_mode text, p_state_schema_version integer, p_state jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_study_validate_study_session_state(p_study_mode text, p_state_schema_version integer, p_state jsonb) is '
domain: study
primary_entity: study_session_state
purpose: Validate study session state
reads: none
writes: none
access: internal
sync_impact: none
';
