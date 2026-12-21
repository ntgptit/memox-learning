CREATE OR REPLACE FUNCTION public.fc_exams_list_scope_sections(p_snapshot jsonb, p_skill text) RETURNS jsonb
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_agg(i.item order by i.ordinality), '[]'::jsonb)
  from jsonb_array_elements(p_snapshot -> 'sections') with ordinality as i(item, ordinality)
  where p_skill is null or i.item ->> 'skill' = p_skill
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_scope_sections(p_snapshot jsonb, p_skill text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_list_scope_sections(p_snapshot jsonb, p_skill text) is '
domain: exams
primary_entity: scope_sections
purpose: List scope sections
reads: none
writes: none
access: internal
sync_impact: none
';
