CREATE OR REPLACE FUNCTION public.fc_exams_start_trial(p_exam uuid, p_mode text, p_skill text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_exam public.exams;
  v_version public.exam_versions;
  v_built jsonb;
  v_transcripts jsonb;
  v_scale uuid;
  v_seconds integer;
  v_score integer;
  v_attempt public.exam_attempts;
  v_overdue_id uuid;
begin
  perform public.fc_exams_assert_exam_writable(p_exam);
  for v_overdue_id in
    select a.id from public.exam_attempts a
    where a.user_id = v_user and a.trial and a.status = 'in_progress' and a.mode = 'mock'
      and a.deadline_at + public.fc_exams_get_grace() < now()
  loop
    perform public.fc_exams_grade_exam_attempt(v_overdue_id, 'expired');
  end loop;
  if p_mode is null or p_mode not in ('practice', 'mock') or (p_mode = 'mock') <> (p_skill is null) then
    raise exception 'a mock attempt covers the whole exam; a practice attempt covers one section' using errcode = '22023';
  end if;
  -- One trial version per draft state, even when two tabs start at once.
  select * into v_exam from public.exams where id = p_exam for update;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  if v_exam.deleted_at is not null then
    raise exception 'restore the deleted exam before trying it' using errcode = '23514';
  end if;

  if v_exam.status = 'published' then
    select * into v_version from public.exam_versions where exam_id = p_exam and unpublished_at is null and not trial;
  else
    v_built := public.fc_exams_build_snapshot(p_exam);
    if jsonb_array_length(v_built -> 'question_ids') = 0 then
      raise exception 'the draft has no question to try' using errcode = '23514';
    end if;
    select id into v_scale from public.exam_scoring_scales where blueprint_id = v_exam.blueprint_id and version = 1;
    v_seconds := (select coalesce(sum((s ->> 'duration_seconds')::integer), 0) from jsonb_array_elements(v_built -> 'snapshot' -> 'sections') s);
    v_score := (select coalesce(sum((k.value ->> 'points')::integer), 0) from jsonb_each(v_built -> 'keys') k);
    if v_scale is null or v_seconds <= 0 or v_score <= 0 then
      raise exception 'the blueprint of the draft has no scale or no duration' using errcode = '23514';
    end if;
    v_transcripts := public.fc_exams_collect_transcripts(p_exam, v_built -> 'snapshot');
    select v.* into v_version
    from public.exam_versions v
    join public.exam_version_keys k on k.version_id = v.id
    left join public.exam_version_transcripts x on x.version_id = v.id
    where v.exam_id = p_exam and v.trial and v.blueprint_id = v_exam.blueprint_id and v.scale_id = v_scale
      and v.snapshot = v_built -> 'snapshot' and k.keys = v_built -> 'keys' and coalesce(x.transcripts, '{}'::jsonb) = v_transcripts
    order by v.published_at desc limit 1;
    if not found then
      insert into public.exam_versions (
        exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds,
        published_by, trial, unpublished_at
      ) values (
        p_exam, coalesce((select max(version) from public.exam_versions where exam_id = p_exam and not trial), 0) + 1,
        v_exam.blueprint_id, v_scale, v_built -> 'snapshot',
        array(select jsonb_array_elements_text(v_built -> 'question_ids')::uuid),
        array(select jsonb_array_elements_text(v_built -> 'media_ids')::uuid),
        jsonb_array_length(v_built -> 'question_ids'), v_score, v_seconds, v_user, true, now()
      )
      returning * into v_version;
      insert into public.exam_version_keys (version_id, keys) values (v_version.id, v_built -> 'keys');
    end if;
  end if;
  if v_version.id is null then
    raise exception 'the exam has no version to try' using errcode = '23514';
  end if;
  if p_skill is not null and not exists (select 1 from public.exam_version_index q where q.version_id = v_version.id and q.skill = p_skill) then
    raise exception 'the exam has no such section' using errcode = '22023';
  end if;

  select * into v_attempt from public.exam_attempts a
  where a.user_id = v_user and a.version_id = v_version.id and a.mode = p_mode and coalesce(a.skill, '') = coalesce(p_skill, '')
    and a.status = 'in_progress' and a.trial;
  if not found then
    perform public.fc_exams_assert_attempt_mode(p_exam, p_mode);
    insert into public.exam_attempts (user_id, version_id, mode, skill, deadline_at, trial)
    values (v_user, v_version.id, p_mode, p_skill, case when p_mode = 'mock' then now() + make_interval(secs => v_version.total_seconds) end, true)
    returning * into v_attempt;
  end if;
  return public.fc_exams_get_attempt_payload(v_attempt);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_start_trial(p_exam uuid, p_mode text, p_skill text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_start_trial(p_exam uuid, p_mode text, p_skill text) TO authenticated;

comment on function public.fc_exams_start_trial(p_exam uuid, p_mode text, p_skill text) is '
domain: exams
primary_entity: trial
purpose: Start trial
reads: exams, exam_versions, exam_scoring_scales, exam_version_keys, exam_version_transcripts, exam_version_index, exam_attempts
writes: none
access: authenticated
sync_impact: none
';
