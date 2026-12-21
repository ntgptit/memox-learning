-- Preserve offline exam deadlines on upload updates and stop discard/trial RPCs from expiring learner offline attempts.
-- Safe to re-run (CREATE OR REPLACE FUNCTION).

CREATE OR REPLACE FUNCTION public.fc_exams_save_attempt(p_attempt jsonb) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid := (p_attempt ->> 'id')::uuid;
  v_status text := p_attempt ->> 'status';
  v_result jsonb := p_attempt -> 'result';
  v_assignment uuid := (p_attempt ->> 'assignment_id')::uuid;
  v_assignment_id uuid;
  v_assignment_status text;
  v_assignment_note text;
  v_registered_at timestamptz;
  v_registered_note text;
  v_attempt public.exam_attempts;
  v_version public.exam_versions;
  v_answer jsonb;
  v_scope_points integer;
  v_scope_questions integer;
begin
  perform public.fc_accounts_assert_signed_in();
  if v_id is null or jsonb_typeof(coalesce(p_attempt -> 'answers', '[]'::jsonb)) <> 'array' then
    raise exception 'an attempt needs an id and a list of answers' using errcode = '22023';
  end if;

  if v_assignment is not null then
    perform pg_advisory_xact_lock(hashtextextended(concat_ws(':', 'exam_assignment_slot', v_assignment, v_user), 0));
  end if;

  select * into v_attempt from public.exam_attempts where id = v_id for update;
  if found and v_attempt.user_id <> v_user then
    raise exception 'not your attempt' using errcode = '42501';
  end if;
  if found and v_attempt.trial then
    raise exception 'a trial attempt is saved in the admin site only' using errcode = '23514';
  end if;
  if found and v_attempt.status <> 'in_progress' then
    return 'closed';
  end if;

  if not found then
    select * into v_version from public.exam_versions where id = (p_attempt ->> 'version_id')::uuid;
    if not found then
      raise exception 'unknown exam version' using errcode = '22023';
    end if;
    if v_version.trial then
      raise exception 'a trial version is tried in the admin site only' using errcode = '23514';
    end if;
    if p_attempt ->> 'skill' is not null
       and not exists (select 1 from public.exam_version_index q where q.version_id = v_version.id and q.skill = p_attempt ->> 'skill') then
      raise exception 'the exam has no such section' using errcode = '22023';
    end if;
    if not exists (select 1 from public.class_assignments ca where ca.id = v_assignment and ca.mode = p_attempt ->> 'mode') then
      perform public.fc_exams_assert_attempt_mode(v_version.exam_id, p_attempt ->> 'mode');
    end if;
    if v_assignment is not null then
      select r.registered_at, r.note into v_registered_at, v_registered_note
      from public.exam_attempt_registrations r
      where r.attempt_id = v_id and r.user_id = v_user and r.assignment_id = v_assignment;
      select d.assignment_id, d.status, d.note into v_assignment_id, v_assignment_status, v_assignment_note
      from public.fc_exams_decide_attempt_assignment(v_assignment, v_user, v_version.id, p_attempt ->> 'mode', clock_timestamp(),
        v_registered_at, v_registered_note) d;
      if v_assignment_id is null then
        v_registered_at := null;
      end if;
    end if;
    insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at, last_activity_at,
      assignment_id, assignment_status, assignment_note, registered_at, started_server_time)
    values (
      v_id, v_user, v_version.id, p_attempt ->> 'mode', p_attempt ->> 'skill', v_status,
      (p_attempt ->> 'started_at')::timestamptz, (p_attempt ->> 'deadline_at')::timestamptz, (p_attempt ->> 'submitted_at')::timestamptz,
      coalesce((p_attempt ->> 'last_activity_at')::timestamptz, now()),
      v_assignment_id, v_assignment_status, v_assignment_note, v_registered_at, (p_attempt ->> 'started_server_time')::timestamptz
    )
    returning * into v_attempt;
    delete from public.exam_attempt_registrations r where r.attempt_id = v_id and r.user_id = v_user;
  else
    update public.exam_attempts a set
      status = v_status,
      deadline_at = case
        when a.deadline_at is null then null
        else greatest(a.deadline_at, coalesce((p_attempt ->> 'deadline_at')::timestamptz, a.deadline_at))
      end,
      submitted_at = (p_attempt ->> 'submitted_at')::timestamptz,
      last_activity_at = greatest(a.last_activity_at, coalesce((p_attempt ->> 'last_activity_at')::timestamptz, a.last_activity_at))
    where a.id = v_id
    returning * into v_attempt;
  end if;

  for v_answer in select value from jsonb_array_elements(coalesce(p_attempt -> 'answers', '[]'::jsonb)) loop
    perform public.fc_exams_get_answer_type(v_attempt, v_answer ->> 'question_ref', nullif(v_answer -> 'answer', 'null'::jsonb));
    insert into public.exam_attempt_answers (attempt_id, question_ref, answer, time_ms, checked_at, is_correct, saved_at)
    values (
      v_id, v_answer ->> 'question_ref', nullif(v_answer -> 'answer', 'null'::jsonb), coalesce((v_answer ->> 'time_ms')::integer, 0),
      (v_answer ->> 'checked_at')::timestamptz, (v_answer ->> 'is_correct')::boolean, coalesce((v_answer ->> 'saved_at')::timestamptz, now())
    )
    on conflict (attempt_id, question_ref) do update set
      answer = excluded.answer,
      time_ms = greatest(public.exam_attempt_answers.time_ms, excluded.time_ms),
      checked_at = excluded.checked_at,
      is_correct = excluded.is_correct,
      saved_at = excluded.saved_at
    where public.exam_attempt_answers.checked_at is null and excluded.saved_at >= public.exam_attempt_answers.saved_at;
  end loop;

  if v_attempt.status <> 'in_progress' and v_result is not null and jsonb_typeof(v_result) = 'object' then
    select v.* into v_version from public.exam_versions v where v.id = v_attempt.version_id;
    select coalesce(sum(q.points), 0), count(*) into v_scope_points, v_scope_questions
    from public.exam_version_index q
    where q.version_id = v_attempt.version_id and (v_attempt.skill is null or q.skill = v_attempt.skill);
    if (v_result ->> 'max_score')::integer is distinct from v_scope_points
       or (v_result ->> 'question_count')::integer is distinct from v_scope_questions
       or (v_result ->> 'total_score')::integer not between 0 and v_scope_points
       or (v_result ->> 'correct_count')::integer not between 0 and v_scope_questions
       or (v_result ->> 'answered_count')::integer not between 0 and v_scope_questions
       or (v_result ->> 'duration_ms')::bigint < 0
       or (v_attempt.mode = 'practice' and v_result ->> 'level' is not null)
       or ((v_result ->> 'level')::integer not between 0 and 20)
       or jsonb_typeof(v_result -> 'section_scores') <> 'array'
       or jsonb_typeof(v_result -> 'detail') <> 'array' then
      raise exception 'the result does not fit the exam' using errcode = '23514';
    end if;
    insert into public.exam_results (attempt_id, scale_id, total_score, max_score, correct_count, answered_count, question_count, level,
      duration_ms, section_scores, detail, graded_at)
    values (
      v_id, v_version.scale_id, (v_result ->> 'total_score')::integer, (v_result ->> 'max_score')::integer,
      (v_result ->> 'correct_count')::integer, (v_result ->> 'answered_count')::integer, (v_result ->> 'question_count')::integer,
      (v_result ->> 'level')::integer, (v_result ->> 'duration_ms')::bigint, v_result -> 'section_scores', v_result -> 'detail',
      coalesce((v_result ->> 'graded_at')::timestamptz, now())
    )
    on conflict (attempt_id) do nothing;
  end if;

  return 'saved';
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_discard_attempt(p_attempt uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts;
begin
  perform public.fc_accounts_assert_signed_in();
  v_attempt := public.fc_exams_get_own_attempt(p_attempt);
  if v_attempt.trial and v_attempt.status = 'in_progress' and v_attempt.mode = 'mock'
     and v_attempt.deadline_at + public.fc_exams_get_grace() < now() then
    perform public.fc_exams_grade_exam_attempt(p_attempt, 'expired');
    raise exception 'a closed attempt is kept' using errcode = '23514';
  end if;
  if v_attempt.status <> 'in_progress' then
    raise exception 'a closed attempt is kept' using errcode = '23514';
  end if;
  delete from public.exam_attempts where id = p_attempt;
end;
$$;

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
  select * into v_exam from public.exams where id = p_exam for update;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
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

CREATE OR REPLACE FUNCTION public.fc_exams_list_trials(p_exam uuid) RETURNS TABLE(attempt_id uuid, version_id uuid, version integer, on_draft boolean, mode text, skill text, status text, started_at timestamp with time zone, submitted_at timestamp with time zone, total_score integer, max_score integer, correct_count integer, answered_count integer, question_count integer, level integer, duration_ms bigint)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_overdue_id uuid;
begin
  perform public.fc_exams_assert_exam_writable(p_exam);
  for v_overdue_id in
    select a.id from public.exam_attempts a
    where a.user_id = (select auth.uid()) and a.trial and a.status = 'in_progress' and a.mode = 'mock'
      and a.deadline_at + public.fc_exams_get_grace() < now()
  loop
    perform public.fc_exams_grade_exam_attempt(v_overdue_id, 'expired');
  end loop;
  return query
  select a.id, v.id, v.version, v.trial, a.mode, a.skill, a.status, a.started_at, a.submitted_at,
    r.total_score, r.max_score, r.correct_count,
    coalesce(r.answered_count, (select count(*) from public.exam_attempt_answers x where x.attempt_id = a.id and x.answer is not null)::integer),
    coalesce(r.question_count, (select count(*) from public.exam_version_index q where q.version_id = v.id and (a.skill is null or q.skill = a.skill))::integer),
    r.level, r.duration_ms
  from public.exam_attempts a
  join public.exam_versions v on v.id = a.version_id
  left join public.exam_results r on r.attempt_id = a.id
  where a.user_id = (select auth.uid()) and a.trial and v.exam_id = p_exam
  order by a.started_at desc, a.id
  limit 50;
end;
$$;
