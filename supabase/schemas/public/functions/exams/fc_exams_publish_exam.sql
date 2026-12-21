CREATE OR REPLACE FUNCTION public.fc_exams_publish_exam(p_id uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_check jsonb;
  v_built jsonb;
  v_scale uuid;
  v_version uuid;
  v_number integer;
begin
  if not (select public.fc_accounts_check_permission('exams.publish')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  select * into v_exam from public.exams where id = p_id for update;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  -- A personal exam is not published before 11.4 (the gate on reading exam versions, EDU_PLATFORM §5.7).
  if v_exam.owner_user_id is not null or v_exam.owner_org_id is not null then
    raise exception 'a personal exam cannot be published yet' using errcode = '42501';
  end if;
  if v_exam.deleted_at is not null then
    raise exception 'the exam is deleted; restore it first' using errcode = '23514';
  end if;
  if v_exam.status <> 'draft' then
    raise exception 'the exam is already published; reopen it to publish a new version' using errcode = '23514';
  end if;
  v_check := public.fc_exams_check_exam(p_id);
  if not (v_check ->> 'ready')::boolean then
    raise exception 'the exam cannot be published: %', v_check -> 'issues' -> 0 ->> 'code'
      using errcode = '23514', detail = (v_check -> 'issues')::text;
  end if;
  select id into v_scale from public.exam_scoring_scales where blueprint_id = v_exam.blueprint_id and version = 1;
  v_built := public.fc_exams_build_snapshot(p_id);
  v_number := coalesce((select max(version) from public.exam_versions where exam_id = p_id and not trial), 0) + 1;

  update public.exam_versions set unpublished_at = now() where exam_id = p_id and unpublished_at is null and not trial;
  insert into public.exam_versions (
    exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds, published_by
  ) values (
    p_id, v_number, v_exam.blueprint_id, v_scale, v_built -> 'snapshot',
    array(select jsonb_array_elements_text(v_built -> 'question_ids')::uuid),
    array(select jsonb_array_elements_text(v_built -> 'media_ids')::uuid),
    jsonb_array_length(v_built -> 'question_ids'),
    (select sum((s ->> 'max_score')::integer) from jsonb_array_elements(v_check -> 'sections') s),
    (v_check ->> 'total_seconds')::integer,
    (select auth.uid())
  )
  returning id into v_version;
  insert into public.exam_version_keys (version_id, keys) values (v_version, v_built -> 'keys');
  update public.exams set status = 'published', updated_at = now() where id = p_id;
  perform public.fc_admin_write_audit('exam.published', 'exam', p_id::text, null, jsonb_build_object('version', v_number, 'version_id', v_version));
  return v_version;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_publish_exam(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_publish_exam(p_id uuid) TO authenticated;

comment on function public.fc_exams_publish_exam(p_id uuid) is '
domain: exams
primary_entity: exam
purpose: Publish exam
reads: exams, exam_scoring_scales, exam_versions
writes: exam_versions, exams
access: authenticated
sync_impact: exam_versions, exams
';
