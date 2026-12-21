-- Admin makes, edits (draft) or versions (active) a frame (TPK-BPR-02, P4 design §6.2). Rollback: drop function public.fc_exams_save_frame(uuid, jsonb).

CREATE OR REPLACE FUNCTION public.fc_exams_save_frame(p_id uuid, p_frame jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old public.exam_blueprints;
  v_old_section public.exam_blueprint_sections;
  v_format uuid;
  v_skill text;
  v_id uuid;
  v_section uuid;
  v_scale uuid;
  v_before jsonb;
  v_points integer[];
begin
  perform public.fc_accounts_assert_admin_role();
  perform public.fc_exams_assert_frame_payload(p_frame);
  if jsonb_typeof(p_frame -> 'points') = 'array' then
    v_points := array(select x::text::integer from jsonb_array_elements(p_frame -> 'points') x);
  end if;

  if p_id is null then
    if coalesce(p_frame ->> 'format_id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'a new frame names its format' using errcode = '23503';
    end if;
    v_format := (p_frame ->> 'format_id')::uuid;
    v_skill := p_frame ->> 'skill';
    if v_skill is null or v_skill not in ('listening', 'reading') then
      raise exception 'a frame is for listening or reading (no authoring yet for writing or speaking)' using errcode = '22023';
    end if;
  else
    select * into v_old from public.exam_blueprints where id = p_id for update;
    if not found then
      raise exception 'unknown frame' using errcode = '22023';
    end if;
    if v_old.status = 'retired' then
      raise exception 'a retired frame is not edited' using errcode = '23514';
    end if;
    select * into v_old_section from public.exam_blueprint_sections where blueprint_id = p_id and position = 1;
    v_format := v_old.format_id;
    v_skill := v_old_section.skill;
    v_before := public.fc_exams_get_frame_snapshot(p_id);
  end if;

  -- The format row is locked so that two frames made at the same time take two versions.
  perform 1 from public.exam_formats where id = v_format for update;
  if not found then
    raise exception 'unknown format' using errcode = '23503';
  end if;

  if p_id is not null and v_old.status = 'draft' then
    -- The same sheet saved again changes nothing and writes no history (nor churns the synced bands).
    if v_before = v_before || jsonb_build_object(
        'edition', nullif(btrim(p_frame ->> 'edition'), ''), 'effective_from', to_jsonb((p_frame ->> 'effective_from')::date),
        'regulation_note', btrim(coalesce(p_frame ->> 'regulation_note', '')), 'question_count', (p_frame ->> 'question_count')::integer,
        'duration_seconds', (p_frame ->> 'duration_seconds')::integer, 'max_score', (p_frame ->> 'max_score')::integer,
        'first_number', (p_frame ->> 'first_number')::integer, 'points', to_jsonb(v_points),
        'bands', (select jsonb_agg(jsonb_build_object('level', (x ->> 'level')::integer, 'min_total', (x ->> 'min_total')::integer) order by (x ->> 'level')::integer)
          from jsonb_array_elements(p_frame -> 'bands') x)) then
      return p_id;
    end if;
    update public.exam_blueprints set edition = nullif(btrim(p_frame ->> 'edition'), ''), effective_from = (p_frame ->> 'effective_from')::date,
      regulation_note = btrim(coalesce(p_frame ->> 'regulation_note', '')), updated_at = now()
    where id = p_id;
    update public.exam_blueprint_sections set question_count = (p_frame ->> 'question_count')::integer, duration_seconds = (p_frame ->> 'duration_seconds')::integer,
      max_score = (p_frame ->> 'max_score')::integer, first_number = (p_frame ->> 'first_number')::integer, points = v_points
    where id = v_old_section.id;
    select id into v_scale from public.exam_scoring_scales where blueprint_id = p_id and version = 1;
    if v_scale is null then
      insert into public.exam_scoring_scales (blueprint_id) values (p_id) returning id into v_scale;
    end if;
    delete from public.exam_scoring_bands where scale_id = v_scale;
    insert into public.exam_scoring_bands (scale_id, level, min_total)
    select v_scale, (x ->> 'level')::integer, (x ->> 'min_total')::integer from jsonb_array_elements(p_frame -> 'bands') x;
    perform public.fc_admin_write_audit('exam.frame_updated', 'exam_blueprint', p_id::text, v_before, public.fc_exams_get_frame_snapshot(p_id));
    return p_id;
  end if;

  -- A new frame, or a new version of an active one (TPK-BPR-02: an active frame never changes; its draft exams keep it).
  insert into public.exam_blueprints (format_id, version, status, edition, effective_from, regulation_note, created_by)
  values (v_format, coalesce((select max(version) from public.exam_blueprints where format_id = v_format), 0) + 1, 'draft',
    nullif(btrim(p_frame ->> 'edition'), ''), (p_frame ->> 'effective_from')::date, btrim(coalesce(p_frame ->> 'regulation_note', '')), (select auth.uid()))
  returning id into v_id;
  insert into public.exam_blueprint_sections (blueprint_id, skill, position, question_count, duration_seconds, max_score, first_number, points)
  values (v_id, v_skill, 1, (p_frame ->> 'question_count')::integer, (p_frame ->> 'duration_seconds')::integer, (p_frame ->> 'max_score')::integer,
    (p_frame ->> 'first_number')::integer, v_points)
  returning id into v_section;
  insert into public.exam_scoring_scales (blueprint_id) values (v_id) returning id into v_scale;
  insert into public.exam_scoring_bands (scale_id, level, min_total)
  select v_scale, (x ->> 'level')::integer, (x ->> 'min_total')::integer from jsonb_array_elements(p_frame -> 'bands') x;
  if p_id is null then
    perform public.fc_admin_write_audit('exam.frame_created', 'exam_blueprint', v_id::text, null, public.fc_exams_get_frame_snapshot(v_id));
    return v_id;
  end if;
  insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, has_example, has_passage,
    has_passage_image, has_transcript, question_content, question_contents, option_kind, option_columns, prompt_mode)
  select v_section, g.position, g.label, g.first_question, g.question_count, g.instruction, g.has_example, g.has_passage,
    g.has_passage_image, g.has_transcript, g.question_content, g.question_contents, g.option_kind, g.option_columns, g.prompt_mode
  from public.exam_blueprint_groups g where g.section_id = v_old_section.id and g.active;
  perform public.fc_admin_write_audit('exam.frame_versioned', 'exam_blueprint', v_id::text, v_before,
    public.fc_exams_get_frame_snapshot(v_id) || jsonb_build_object('from', p_id));
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_frame(p_id uuid, p_frame jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_frame(p_id uuid, p_frame jsonb) TO authenticated;

comment on function public.fc_exams_save_frame(p_id uuid, p_frame jsonb) is '
domain: exams
primary_entity: frame
purpose: Admin makes a draft frame, edits a draft in place, or saves an active frame as a draft of its next version with its template groups (TPK-BPR-02/03)
reads: exam_blueprints, exam_blueprint_sections, exam_formats, exam_blueprint_groups, exam_scoring_scales
writes: exam_blueprints, exam_blueprint_sections, exam_blueprint_groups, exam_scoring_scales, exam_scoring_bands, admin_audit_logs
access: authenticated
sync_impact: exam_scoring_scales and exam_scoring_bands rows of the global_exam_catalogue stream (new frames only)
';
