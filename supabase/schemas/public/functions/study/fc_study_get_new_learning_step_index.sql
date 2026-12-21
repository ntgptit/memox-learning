CREATE OR REPLACE FUNCTION public.fc_study_get_new_learning_step_index(p_step text) RETURNS integer
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select array_position(array['review', 'match', 'guess', 'recall', 'fill'], p_step)
$$;

REVOKE ALL ON FUNCTION public.fc_study_get_new_learning_step_index(p_step text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_study_get_new_learning_step_index(p_step text) is '
domain: study
primary_entity: new_learning_step_index
purpose: Get new learning step index
reads: none
writes: none
access: internal
sync_impact: none
';
