CREATE OR REPLACE FUNCTION public.fc_exams_build_snapshot(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_base jsonb := public.fc_exams_build_snapshot_base(p_id);
  v_groups jsonb;
begin
  select coalesce(jsonb_agg(g.grp || jsonb_build_object(
      'instruction', gr.instruction,
      'example', gr.example,
      'show_together', gr.show_together,
      'format', jsonb_build_object(
        'code', 'exam', 'option_style', case gr.option_kind when 'text' then 'text' else 'image' end,
        'prompt_mode', gr.prompt_mode, 'option_kind', gr.option_kind),
      'questions', coalesce((
        select jsonb_agg(q.question || jsonb_build_object(
            'stem_boxes', to_jsonb(que.stem_boxes), 'option_columns', gr.option_columns, 'points', que.points) order by q.ord)
        from jsonb_array_elements(g.grp -> 'questions') with ordinality as q(question, ord)
        join public.questions que on que.id = (v_base -> 'keys' -> (q.question ->> 'ref') ->> 'question_id')::uuid), '[]'::jsonb)
    ) order by g.ord), '[]'::jsonb)
  into v_groups
  from jsonb_array_elements(v_base -> 'snapshot' -> 'groups') with ordinality as g(grp, ord)
  join public.exam_items i on i.exam_id = p_id and i.position = (g.grp ->> 'position')::integer
  join public.question_groups gr on gr.id = i.group_id;
  return v_base || jsonb_build_object('snapshot', (v_base -> 'snapshot') || jsonb_build_object('groups', v_groups));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_build_snapshot(p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_build_snapshot(p_id uuid) is '
domain: exams
primary_entity: snapshot
purpose: Build snapshot
reads: questions, exam_items, question_groups
writes: none
access: internal
sync_impact: none
';
