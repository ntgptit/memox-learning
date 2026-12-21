CREATE OR REPLACE FUNCTION public.fc_exams_list_scope_groups(p_snapshot jsonb, p_skill text) RETURNS jsonb
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  with numbered as (
    select g.ordinality as group_order, g.item as grp, q.ordinality as question_order, q.item as question,
      public.fc_exams_get_paper_number(p_snapshot, (row_number() over (order by g.ordinality, q.ordinality))::integer) as number
    from jsonb_array_elements(p_snapshot -> 'groups') with ordinality as g(item, ordinality)
    cross join lateral jsonb_array_elements(g.item -> 'questions') with ordinality as q(item, ordinality)
  )
  select coalesce(jsonb_agg(x.body order by x.group_order), '[]'::jsonb)
  from (
    select n.group_order,
      (n.grp - 'questions' - 'position') || jsonb_build_object('questions', jsonb_agg(n.question || jsonb_build_object('number', n.number) order by n.question_order)) as body
    from numbered n
    where p_skill is null or n.grp ->> 'skill' = p_skill
    group by n.group_order, n.grp
  ) x
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_scope_groups(p_snapshot jsonb, p_skill text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_list_scope_groups(p_snapshot jsonb, p_skill text) is '
domain: exams
primary_entity: scope_groups
purpose: List scope groups
reads: none
writes: none
access: internal
sync_impact: none
';
