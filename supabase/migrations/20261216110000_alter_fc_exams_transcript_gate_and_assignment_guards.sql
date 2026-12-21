-- Gate practice group transcripts until all questions in the group are checked, tighten assignment mode/discard guards, and validate result.detail bounds/refs.
-- Safe to re-run (CREATE OR REPLACE FUNCTION).

CREATE OR REPLACE FUNCTION public.fc_exams_check_answer(p_attempt uuid, p_question_ref text, p_answer jsonb, p_time_ms integer DEFAULT 0) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts := public.fc_exams_get_own_attempt(p_attempt);
  v_answer jsonb := nullif(p_answer, 'null'::jsonb);
  v_type text;
  v_question record;
  v_row public.exam_attempt_answers;
begin
  if v_attempt.mode <> 'practice' then
    raise exception 'answers of a mock attempt are graded when it is submitted' using errcode = '23514';
  end if;
  if v_attempt.status <> 'in_progress' then
    return jsonb_build_object('status', 'closed');
  end if;
  v_type := public.fc_exams_get_answer_type(v_attempt, p_question_ref, v_answer);
  select k.keys -> q.ref -> 'correct' as correct, coalesce(k.keys -> q.ref ->> 'explanation', '') as explanation, q.group_ref into v_question
  from public.exam_version_index q join public.exam_version_keys k on k.version_id = q.version_id
  where q.version_id = v_attempt.version_id and q.ref = p_question_ref;
  select * into v_row from public.exam_attempt_answers a where a.attempt_id = p_attempt and a.question_ref = p_question_ref;
  if v_row.checked_at is null then
    if v_answer is null then
      raise exception 'choose an answer before checking it' using errcode = '22023';
    end if;
    insert into public.exam_attempt_answers (attempt_id, question_ref, answer, time_ms, checked_at, is_correct)
    values (p_attempt, p_question_ref, v_answer, least(greatest(coalesce(p_time_ms, 0), 0), 86400000), now(), public.fc_exams_check_answer_is_correct(v_type, v_question.correct, v_answer))
    on conflict (attempt_id, question_ref) do update
      set answer = excluded.answer, time_ms = greatest(public.exam_attempt_answers.time_ms, excluded.time_ms), checked_at = excluded.checked_at,
          is_correct = excluded.is_correct, saved_at = now()
    returning * into v_row;
    update public.exam_attempts set last_activity_at = now() where id = p_attempt;
  end if;
  return jsonb_build_object(
    'status', 'checked', 'answer', v_row.answer, 'is_correct', v_row.is_correct,
    'correct', v_question.correct, 'explanation', v_question.explanation,
    'transcript', case
      when not exists (
        select 1 from public.exam_version_index q2
        where q2.version_id = v_attempt.version_id and q2.group_ref = v_question.group_ref
          and not exists (
            select 1 from public.exam_attempt_answers a2
            where a2.attempt_id = v_attempt.id and a2.question_ref = q2.ref and a2.checked_at is not null
          )
      ) then public.fc_exams_get_transcript(v_attempt.version_id, v_question.group_ref)
      else ''
    end
  );
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_get_attempt_payload(p_attempt public.exam_attempts) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'attempt', public.fc_exams_get_attempt_json(p_attempt, v.exam_id),
    'server_now', now(),
    'exam', v.snapshot -> 'exam',
    'format', v.snapshot -> 'format',
    'version', v.version,
    'sections', public.fc_exams_list_scope_sections(v.snapshot, p_attempt.skill),
    'groups', public.fc_exams_list_scope_groups(v.snapshot, p_attempt.skill),
    'answers', coalesce((
      select jsonb_agg(
        jsonb_build_object('ref', a.question_ref, 'answer', a.answer, 'time_ms', a.time_ms, 'checked', a.checked_at is not null, 'is_correct', a.is_correct)
        || case when a.checked_at is null then '{}'::jsonb else jsonb_build_object(
          'correct', q.correct, 'explanation', q.explanation,
          'transcript', case
            when p_attempt.status <> 'in_progress' or not exists (
              select 1 from public.exam_version_index q2
              where q2.version_id = v.id and q2.group_ref = q.group_ref
                and not exists (
                  select 1 from public.exam_attempt_answers a2
                  where a2.attempt_id = p_attempt.id and a2.question_ref = q2.ref and a2.checked_at is not null
                )
            ) then public.fc_exams_get_transcript(v.id, q.group_ref)
            else ''
          end
        ) end
      )
      from public.exam_attempt_answers a join public.fc_exams_list_version_questions(v.id) q on q.ref = a.question_ref
      where a.attempt_id = p_attempt.id
    ), '[]'::jsonb),
    'marks', public.fc_exams_get_marks_json(v.id)
  )
  from public.exam_versions v
  where v.id = p_attempt.version_id
$$;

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
    if not exists (
      select 1 from public.class_assignments ca
      join public.class_member_periods p on p.class_id = ca.class_id and p.user_id = v_user
      where ca.id = v_assignment and ca.version_id = v_version.id and ca.mode = p_attempt ->> 'mode'
        and public.fc_classes_get_assignment_period_grants(ca, p)
    ) then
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
       or jsonb_typeof(v_result -> 'detail') <> 'array'
       or jsonb_array_length(v_result -> 'detail') > v_scope_questions
       or exists (
         select 1 from jsonb_array_elements(v_result -> 'detail') d
         where not exists (
           select 1 from public.exam_version_index q
           where q.version_id = v_attempt.version_id
             and (v_attempt.skill is null or q.skill = v_attempt.skill)
             and q.ref = d ->> 'ref'
         )
       ) then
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
  if v_attempt.assignment_status = 'counted' then
    raise exception 'a counted assignment attempt is kept' using errcode = '23514';
  end if;
  delete from public.exam_attempts where id = p_attempt;
end;
$$;
