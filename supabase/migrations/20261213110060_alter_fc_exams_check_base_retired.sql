-- Exams on a retired (replaced) frame can be published; only a draft frame is reported (P4 decision 1). Rollback: the previous body (status <> 'active') is in 20261120102300_create_exams_functions.sql.

CREATE OR REPLACE FUNCTION public.fc_exams_check_base(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_blueprint public.exam_blueprints;
  v_issues jsonb := '[]'::jsonb;
  v_items jsonb;
  v_sections jsonb;
  v_media_ids uuid[];
begin
  select * into v_exam from public.exams where id = p_id;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  select * into v_blueprint from public.exam_blueprints where id = v_exam.blueprint_id;

  -- A retired frame was replaced by a newer version; exams made on it keep it and can still be published (TPK-BPR-02, P4 decision 1).
  if v_blueprint.status = 'draft' then
    v_issues := v_issues || jsonb_build_object('code', 'blueprint_not_active', 'status', v_blueprint.status);
  end if;
  if exists (select 1 from public.exam_blueprint_sections b where b.blueprint_id = v_blueprint.id and b.skill = 'writing') then
    v_issues := v_issues || jsonb_build_object('code', 'writing_section');
  end if;
  if not exists (select 1 from public.fc_exams_check_rows(p_id)) then
    v_issues := v_issues || jsonb_build_object('code', 'no_items');
  end if;
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'skill_not_in_blueprint', 'position', c.item_position, 'skill', c.skill) order by c.item_position)
    from public.fc_exams_check_rows(p_id) c where c.section_position is null
  ), '[]'::jsonb);
  -- Groups follow the blueprint's sections: all listening before all reading when listening comes first.
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'out_of_order', 'position', c.item_position, 'skill', c.skill) order by c.item_position)
    from public.fc_exams_check_rows(p_id) c
    where exists (select 1 from public.fc_exams_check_rows(p_id) p where p.item_position < c.item_position and p.section_position > c.section_position)
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'empty_group', 'position', c.item_position) order by c.item_position)
    from public.fc_exams_check_rows(p_id) c where c.question_count = 0
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'question_not_approved', 'position', c.item_position, 'count', c.not_approved) order by c.item_position)
    from public.fc_exams_check_rows(p_id) c where c.not_approved > 0
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'unknown_licence', 'position', c.item_position) order by c.item_position)
    from public.fc_exams_check_rows(p_id) c where c.source_license = 'unknown'
  ), '[]'::jsonb);

  select coalesce(jsonb_agg(jsonb_build_object(
      'skill', b.skill, 'position', b.position, 'question_count', b.question_count, 'max_score', b.max_score,
      'duration_seconds', b.duration_seconds,
      'actual_count', coalesce((select sum(c.question_count) from public.fc_exams_check_rows(p_id) c where c.skill = b.skill), 0),
      'actual_score', coalesce((select sum(c.score) from public.fc_exams_check_rows(p_id) c where c.skill = b.skill), 0)
    ) order by b.position), '[]'::jsonb)
  into v_sections
  from public.exam_blueprint_sections b where b.blueprint_id = v_blueprint.id;

  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'count_mismatch', 'skill', s ->> 'skill',
      'expected', (s ->> 'question_count')::integer, 'actual', (s ->> 'actual_count')::integer) order by (s ->> 'position')::integer)
    from jsonb_array_elements(v_sections) s where (s ->> 'question_count')::integer <> (s ->> 'actual_count')::integer
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'score_mismatch', 'skill', s ->> 'skill',
      'expected', (s ->> 'max_score')::integer, 'actual', (s ->> 'actual_score')::integer) order by (s ->> 'position')::integer)
    from jsonb_array_elements(v_sections) s where (s ->> 'max_score')::integer <> (s ->> 'actual_score')::integer
  ), '[]'::jsonb);

  select array(select jsonb_array_elements_text(public.fc_exams_build_snapshot(p_id) -> 'media_ids')::uuid) into v_media_ids;
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'media_not_published', 'media_id', m.id, 'name', m.original_name) order by m.original_name)
    from public.media_assets m where m.id = any (v_media_ids) and m.status <> 'published'
  ), '[]'::jsonb);

  select coalesce(jsonb_agg(jsonb_build_object(
      'position', c.item_position, 'group_id', c.group_id, 'skill', c.skill, 'kind', c.kind,
      'excerpt', left(regexp_replace(c.body, '\s+', ' ', 'g'), 120), 'media_id', c.media_id,
      'question_count', c.question_count, 'score', c.score, 'not_approved', c.not_approved, 'retired', c.retired
    ) order by c.item_position), '[]'::jsonb)
  into v_items
  from public.fc_exams_check_rows(p_id) c;

  return jsonb_build_object(
    'ready', jsonb_array_length(v_issues) = 0,
    'issues', v_issues,
    'sections', v_sections,
    'items', v_items,
    'total_seconds', coalesce((select sum(b.duration_seconds) from public.exam_blueprint_sections b where b.blueprint_id = v_blueprint.id), 0)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_base(p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_check_base(p_id uuid) is '
domain: exams
primary_entity: base
purpose: Check base
reads: exams, exam_blueprints, exam_blueprint_sections, media_assets
writes: none
access: internal
sync_impact: none
';
