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
  v_incoming_activity_at timestamptz := (p_attempt ->> 'last_activity_at')::timestamptz;
  v_last_question_ref text := case
    when jsonb_typeof(p_attempt -> 'last_question_ref') = 'string'
     and octet_length(p_attempt ->> 'last_question_ref') between 1 and 64
    then p_attempt ->> 'last_question_ref'
    else null
  end;
  v_raw_audio_positions jsonb := nullif(p_attempt -> 'audio_positions', 'null'::jsonb);
  v_audio_positions jsonb := null;
begin
  perform public.fc_accounts_assert_signed_in();
  if v_id is null or jsonb_typeof(coalesce(p_attempt -> 'answers', '[]'::jsonb)) <> 'array' then
    raise exception 'an attempt needs an id and a list of answers' using errcode = '22023';
  end if;
  if v_raw_audio_positions is not null
     and jsonb_typeof(v_raw_audio_positions) = 'object'
     and octet_length(v_raw_audio_positions::text) <= 8192
     and (select count(*) from jsonb_object_keys(v_raw_audio_positions)) <= 200
     and not exists (
       select 1 from jsonb_each(v_raw_audio_positions) e(k, v)
       where length(e.k) > 128
          or jsonb_typeof(e.v) <> 'number'
          or (e.v::text)::numeric < 0
          or (e.v::text)::numeric > 86400
     ) then
    v_audio_positions := v_raw_audio_positions;
  end if;

  -- One learner's uploads for one assignment take their slots one after the other (§6.4 item 6), and a second upload of the
  -- same new attempt finds the first one's row below instead of inserting it again.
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
    -- TPK-KIND-02/05: a new attempt fits the exam's kind, except one taken under an eligible assignment of the same version and mode.
    if not exists (
      select 1 from public.class_assignments ca
      join public.class_member_periods p on p.class_id = ca.class_id and p.user_id = v_user
      where ca.id = v_assignment and ca.version_id = v_version.id and ca.mode = p_attempt ->> 'mode'
        and public.fc_classes_get_assignment_period_grants(ca, p)
    ) then
      perform public.fc_exams_assert_attempt_mode(v_version.exam_id, p_attempt ->> 'mode');
    end if;
    if v_assignment is not null then
      -- §6.4.1: only a registration of this very attempt, by this learner, for this assignment counts.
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
      assignment_id, assignment_status, assignment_note, registered_at, started_server_time, last_question_ref, audio_positions)
    values (
      v_id, v_user, v_version.id, p_attempt ->> 'mode', p_attempt ->> 'skill', v_status,
      (p_attempt ->> 'started_at')::timestamptz, (p_attempt ->> 'deadline_at')::timestamptz, (p_attempt ->> 'submitted_at')::timestamptz,
      coalesce((p_attempt ->> 'last_activity_at')::timestamptz, now()),
      v_assignment_id, v_assignment_status, v_assignment_note, v_registered_at, (p_attempt ->> 'started_server_time')::timestamptz,
      case when v_status = 'in_progress' then v_last_question_ref end,
      case when v_status = 'in_progress' then v_audio_positions end
    )
    returning * into v_attempt;
    -- The registration has done its job; the attempt carries registered_at from now on.
    delete from public.exam_attempt_registrations r where r.attempt_id = v_id and r.user_id = v_user;
  else
    -- The assignment and its status were decided when the attempt was first stored: what this upload says is ignored.
    update public.exam_attempts a set
      status = v_status,
      deadline_at = case
        when a.deadline_at is null then null
        else greatest(a.deadline_at, coalesce((p_attempt ->> 'deadline_at')::timestamptz, a.deadline_at))
      end,
      submitted_at = (p_attempt ->> 'submitted_at')::timestamptz,
      last_activity_at = greatest(a.last_activity_at, coalesce((p_attempt ->> 'last_activity_at')::timestamptz, a.last_activity_at)),
      last_question_ref = case
        when v_status <> 'in_progress' then null
        when v_incoming_activity_at is not null and v_incoming_activity_at >= a.last_activity_at then coalesce(v_last_question_ref, a.last_question_ref)
        else a.last_question_ref
      end,
      audio_positions = case
        when v_status <> 'in_progress' then null
        when v_incoming_activity_at is not null and v_incoming_activity_at >= a.last_activity_at then coalesce(v_audio_positions, a.audio_positions)
        else a.audio_positions
      end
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
