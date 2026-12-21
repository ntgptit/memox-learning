-- Adversarial review round 1 of the exam mastery features (WBS-EXM-P3-03, P4-01, P4-03):
-- FR1C-01/20 the coach access stays within the section of a single-section attempt, keeps the transcript null while its
--   listening group is still locked and says whether the learner's answer is right;
-- FR1C-03/FR1L-16 the Edge Function exam-coach reserves a weekly use atomically (fc_exams_reserve_coach_usage, under an advisory
--   lock per learner and feature) before calling the model and gives it back when the model fails (fc_exams_release_coach_usage);
-- FR1C-04/05, FR1L-01/11 an arena entry is the first full-paper mock started during the event, submitted at most 5 minutes after
--   it ends, and is scored again on the server from the saved answers (the device-graded exam_results stays the learner's own);
-- FR1C-12/16/22, FR1L-04/19 the class heatmap reads numbers and skills from the version index, survives a malformed result detail,
--   lists every exam version of the class; drills only on a live version; teachers do not see drills as learners.
-- Rollback plan: drop function public.fc_exams_reserve_coach_usage(uuid, text, text), public.fc_exams_release_coach_usage(uuid);
-- alter table public.exam_coach_usage drop column ref_id; then re-run the bodies of fc_exams_check_coach_access,
-- fc_exams_submit_arena_entry, fc_exams_get_class_weak_spots, fc_exams_assign_class_remediation and fc_exams_list_my_remediations
-- from migrations 20261216180000 and 20261216190000.

ALTER TABLE public.exam_coach_usage ADD COLUMN ref_id text;
ALTER TABLE public.exam_coach_usage ADD CONSTRAINT exam_coach_usage_ref_id_check CHECK (ref_id IS NULL OR char_length(ref_id) <= 128);

COMMENT ON COLUMN public.exam_coach_usage.ref_id IS 'What the use was for (attempt:question of a coach explanation, the submission of a writing feedback), set by fc_exams_reserve_coach_usage.';

CREATE OR REPLACE FUNCTION public.fc_exams_check_coach_access(p_attempt_id uuid, p_question_ref text) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts;
  v_answer public.exam_attempt_answers;
  v_question record;
  v_transcript text;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_attempt from public.exam_attempts a where a.id = p_attempt_id and a.user_id = (select auth.uid());
  if not found then
    raise exception 'unknown attempt' using errcode = '22023';
  end if;
  select q.ref, q.group_ref, q.type, q.skill, k.keys -> q.ref -> 'correct' as correct, coalesce(k.keys -> q.ref ->> 'explanation', '') as explanation
  into v_question
  from public.exam_version_index q join public.exam_version_keys k on k.version_id = q.version_id
  where q.version_id = v_attempt.version_id and q.ref = p_question_ref
    and (v_attempt.skill is null or q.skill = v_attempt.skill);
  if v_question.ref is null then
    raise exception 'unknown question' using errcode = '22023';
  end if;
  select * into v_answer from public.exam_attempt_answers a where a.attempt_id = v_attempt.id and a.question_ref = p_question_ref;
  if v_attempt.status = 'in_progress' and v_answer.checked_at is null then
    return jsonb_build_object('allowed', false, 'reason', 'not_revealed');
  end if;
  if v_attempt.status <> 'in_progress' or not exists (
    select 1 from public.exam_version_index q2
    where q2.version_id = v_attempt.version_id and q2.group_ref = v_question.group_ref
      and not exists (
        select 1 from public.exam_attempt_answers a2
        where a2.attempt_id = v_attempt.id and a2.question_ref = q2.ref and a2.checked_at is not null
      )
  ) then
    v_transcript := public.fc_exams_get_transcript(v_attempt.version_id, v_question.group_ref);
  end if;
  return jsonb_build_object(
    'allowed', true,
    'versionId', v_attempt.version_id,
    'questionRef', v_question.ref,
    'skill', v_question.skill,
    'type', v_question.type,
    'rightAnswer', v_question.correct,
    'explanation', v_question.explanation,
    'transcript', v_transcript,
    'userAnswer', v_answer.answer,
    'isCorrect', public.fc_exams_check_answer_is_correct(v_question.type, v_question.correct, v_answer.answer),
    'question', (
      select jsonb_build_object('prompt', coalesce(q.item ->> 'prompt', ''), 'options', coalesce(q.item -> 'options', '[]'::jsonb),
        'passage', coalesce(g.item ->> 'body', ''), 'instruction', coalesce(g.item ->> 'instruction', ''))
      from public.exam_versions v
      cross join lateral jsonb_array_elements(v.snapshot -> 'groups') as g(item)
      cross join lateral jsonb_array_elements(g.item -> 'questions') as q(item)
      where v.id = v_attempt.version_id and q.item ->> 'ref' = p_question_ref
      limit 1
    )
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_coach_access(p_attempt_id uuid, p_question_ref text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_check_coach_access(p_attempt_id uuid, p_question_ref text) TO authenticated;

comment on function public.fc_exams_check_coach_access(p_attempt_id uuid, p_question_ref text) is '
domain: exams
primary_entity: coach_access
purpose: Check that the signed-in learner may see the AI coach for a question of the section of their attempt (own attempt, submitted or the question already checked) and return its key, explanation, transcript (null while its listening group still has an unchecked question), answer and whether the answer is right
reads: exam_attempts, exam_attempt_answers, exam_version_index, exam_version_keys, exam_version_transcripts, exam_versions
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_reserve_coach_usage(p_user_id uuid, p_feature text, p_ref_id text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_limit integer;
  v_premium boolean;
  v_used integer;
  v_usage_id uuid;
begin
  if p_user_id is null then
    raise exception 'unknown user' using errcode = '22023';
  end if;
  v_limit := case p_feature when 'coach' then 3 when 'writing' then 1 end;
  if v_limit is null then
    raise exception 'the feature is coach or writing' using errcode = '22023';
  end if;
  if p_ref_id is not null and char_length(p_ref_id) > 128 then
    raise exception 'the reference holds at most 128 characters' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('exam_coach:' || p_user_id::text || ':' || p_feature));
  select coalesce(p.is_premium, false) into v_premium from public.fc_wallet_get_premium_state(p_user_id) p;
  v_premium := coalesce(v_premium, false);
  select count(*) into v_used
  from public.exam_coach_usage u
  where u.user_id = p_user_id and u.feature = p_feature and u.created_at > now() - interval '7 days';
  if not v_premium and v_used >= v_limit then
    return jsonb_build_object('allowed', false, 'usageId', null, 'remaining', 0, 'limit', v_limit, 'isPremium', false);
  end if;
  insert into public.exam_coach_usage (user_id, feature, ref_id)
  values (p_user_id, p_feature, p_ref_id)
  returning id into v_usage_id;
  return jsonb_build_object(
    'allowed', true,
    'usageId', v_usage_id,
    'remaining', case when v_premium then null else greatest(0, v_limit - (v_used + 1)) end,
    'limit', case when v_premium then null else v_limit end,
    'isPremium', v_premium
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_reserve_coach_usage(p_user_id uuid, p_feature text, p_ref_id text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_reserve_coach_usage(p_user_id uuid, p_feature text, p_ref_id text) TO service_role;

comment on function public.fc_exams_reserve_coach_usage(p_user_id uuid, p_feature text, p_ref_id text) is '
domain: exams
primary_entity: coach_usage
purpose: Reserve one AI coach explanation or AI writing feedback of a learner against the free weekly limit, under a lock per learner and feature, before the model is called
reads: coin_wallets, premium_entitlements, exam_coach_usage
writes: exam_coach_usage
access: service_role
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_release_coach_usage(p_usage_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  delete from public.exam_coach_usage u where u.id = p_usage_id;
  return found;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_release_coach_usage(p_usage_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_release_coach_usage(p_usage_id uuid) TO service_role;

comment on function public.fc_exams_release_coach_usage(p_usage_id uuid) is '
domain: exams
primary_entity: coach_usage
purpose: Give back a reserved AI coach or writing feedback use when the model failed, so a provider error costs the learner no quota
reads: exam_coach_usage
writes: exam_coach_usage
access: service_role
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_submit_arena_entry(p_event_id uuid, p_attempt_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_event public.exam_arena_events;
  v_attempt public.exam_attempts;
  v_entry public.exam_arena_entries;
  v_score integer;
  v_max_score integer;
  v_duration bigint;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_event from public.exam_arena_events e where e.id = p_event_id and e.published;
  if not found then
    raise exception 'unknown arena event' using errcode = '22023';
  end if;
  if now() > v_event.ends_at + interval '5 minutes' then
    raise exception 'arena_closed' using errcode = '22023';
  end if;
  select * into v_attempt from public.exam_attempts a where a.id = p_attempt_id and a.user_id = v_user;
  if not found or v_attempt.trial then
    raise exception 'unknown attempt' using errcode = '22023';
  end if;
  if v_attempt.status not in ('submitted', 'expired') or v_attempt.mode <> 'mock' or v_attempt.version_id <> v_event.version_id then
    raise exception 'the attempt is not a finished mock of this arena event' using errcode = '22023';
  end if;
  if v_attempt.skill is not null then
    raise exception 'arena_partial_mock' using errcode = '22023';
  end if;
  if v_attempt.started_at < v_event.starts_at or v_attempt.started_at >= v_event.ends_at
     or v_attempt.received_at is null or v_attempt.received_at < v_event.starts_at - interval '1 minute' then
    raise exception 'the attempt was not started during the arena event' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.exam_attempts o
    where o.user_id = v_user and o.version_id = v_event.version_id and o.mode = 'mock' and o.skill is null and not o.trial and o.id <> v_attempt.id
      and o.started_at >= v_event.starts_at
      and (o.started_at < v_attempt.started_at or (o.started_at = v_attempt.started_at and o.received_at < v_attempt.received_at))
  ) then
    raise exception 'arena_not_first_attempt' using errcode = '22023';
  end if;
  if not exists (select 1 from public.exam_results r where r.attempt_id = v_attempt.id) then
    raise exception 'the attempt has no result yet' using errcode = '55000';
  end if;
  select coalesce(sum(q.points) filter (where public.fc_exams_check_answer_is_correct(q.type, q.correct, a.answer)), 0), coalesce(sum(q.points), 0)
  into v_score, v_max_score
  from public.fc_exams_list_version_questions(v_event.version_id) q
  left join public.exam_attempt_answers a on a.attempt_id = v_attempt.id and a.question_ref = q.ref;
  if v_max_score <= 0 then
    raise exception 'the arena exam version has no points' using errcode = '55000';
  end if;
  v_duration := (extract(epoch from (least(v_attempt.submitted_at, v_attempt.deadline_at) - v_attempt.started_at)) * 1000)::bigint;
  insert into public.exam_arena_entries (event_id, user_id)
  values (v_event.id, v_user)
  on conflict (event_id, user_id) do nothing;
  select * into v_entry from public.exam_arena_entries e where e.event_id = v_event.id and e.user_id = v_user for update;
  if v_entry.attempt_id is not null and v_entry.attempt_id <> v_attempt.id then
    raise exception 'an attempt was already submitted to this arena event' using errcode = '55000';
  end if;
  if v_entry.joined_at > v_event.ends_at then
    raise exception 'arena_closed' using errcode = '22023';
  end if;
  update public.exam_arena_entries e set
    attempt_id = v_attempt.id, total_score = v_score, max_score = v_max_score,
    duration_ms = greatest(v_duration, 0), submitted_at = coalesce(e.submitted_at, now())
  where e.id = v_entry.id
  returning * into v_entry;
  return jsonb_build_object(
    'entry', public.fc_exams_get_arena_entry_json(v_entry),
    'rank', 1 + (select count(*) from public.exam_arena_entries o where o.event_id = v_event.id and o.submitted_at is not null and o.total_score > v_entry.total_score),
    'percentile', public.fc_exams_get_arena_percentile(v_event.id, v_entry.total_score)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_submit_arena_entry(p_event_id uuid, p_attempt_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_submit_arena_entry(p_event_id uuid, p_attempt_id uuid) TO authenticated;

comment on function public.fc_exams_submit_arena_entry(p_event_id uuid, p_attempt_id uuid) is '
domain: exams
primary_entity: arena_entry
purpose: Submit the first finished full-paper mock attempt of the signed-in learner started during a live mock arena event, until 5 minutes after it ends, scored again on the server from the saved answers, and return its rank and percentile
reads: exam_arena_events, exam_attempts, exam_results, exam_version_index, exam_version_keys, exam_attempt_answers, exam_arena_entries
writes: exam_arena_entries
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_get_class_weak_spots(p_class_id uuid, p_version_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  if p_class_id is null or not public.fc_classes_check_class_teacher(p_class_id) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  return (
    with class_attempts as (
      select a.id, a.user_id, a.version_id, r.total_score, r.max_score, r.detail
      from public.class_assignments ca
      join public.exam_attempts a on a.assignment_id = ca.id
      join public.exam_results r on r.attempt_id = a.id
      join public.class_members m on m.class_id = ca.class_id and m.user_id = a.user_id and m.role = 'student' and m.left_at is null
      where ca.class_id = p_class_id and not a.trial and a.status in ('submitted', 'expired') and a.assignment_status = 'counted'
    ),
    attempts as (
      select x.* from class_attempts x where p_version_id is null or x.version_id = p_version_id
    ),
    details as (
      select distinct on (x.id, d.item ->> 'ref') x.id as attempt_id, x.user_id, x.version_id, d.item ->> 'ref' as ref,
        case when jsonb_typeof(d.item -> 'answered') = 'boolean' then (d.item ->> 'answered')::boolean else false end as answered,
        (d.item ->> 'correct')::boolean as correct
      from attempts x
      cross join lateral jsonb_array_elements(case when jsonb_typeof(x.detail) = 'array' then x.detail else '[]'::jsonb end) as d(item)
      where jsonb_typeof(d.item) = 'object' and jsonb_typeof(d.item -> 'ref') = 'string' and jsonb_typeof(d.item -> 'correct') = 'boolean'
      order by x.id, d.item ->> 'ref'
    ),
    answers as (
      select d.attempt_id, d.user_id, d.version_id, d.ref, q.number, q.skill, d.answered, d.correct
      from details d
      cross join lateral (select vq.number, vq.skill from public.fc_exams_list_version_questions(d.version_id) vq where vq.ref = d.ref) q
    ),
    questions as (
      select q.version_id, q.ref, min(q.number) as number, min(q.skill) as skill, count(*) as attempt_count,
        count(*) filter (where q.answered and not q.correct) as wrong_count, count(*) filter (where not q.answered) as blank_count,
        round(count(*) filter (where not q.correct)::numeric / count(*), 4) as wrong_rate
      from answers q
      group by q.version_id, q.ref
    ),
    skills as (
      select s.user_id, s.skill, count(*) filter (where s.correct)::numeric / count(*) as share
      from answers s
      group by s.user_id, s.skill
    ),
    students as (
      select x.user_id, count(*) as attempt_count, round(avg(100.0 * x.total_score / nullif(x.max_score, 0)), 1) as average_percent
      from attempts x
      group by x.user_id
    ),
    versions as (
      select v.id as version_id, v.exam_id, x.title as exam_title, v.version as version_number, v.unpublished_at is null as available
      from public.exam_versions v
      join public.exams x on x.id = v.exam_id
      where v.id in (select c.version_id from class_attempts c union select dr.version_id from public.class_remediation_drills dr where dr.class_id = p_class_id)
    )
    select jsonb_build_object(
      'classId', p_class_id,
      'versionId', p_version_id,
      'attemptCount', (select count(*) from attempts),
      'versions', coalesce((
        select jsonb_agg(jsonb_build_object(
          'versionId', t.version_id, 'examId', t.exam_id, 'examTitle', t.exam_title, 'versionNumber', t.version_number, 'available', t.available
        ) order by t.available desc, t.exam_title, t.version_number desc, t.version_id)
        from versions t
      ), '[]'::jsonb),
      'questions', coalesce((
        select jsonb_agg(jsonb_build_object(
          'versionId', t.version_id, 'ref', t.ref, 'number', t.number, 'skill', t.skill, 'attemptCount', t.attempt_count,
          'wrongCount', t.wrong_count, 'blankCount', t.blank_count, 'wrongRate', t.wrong_rate
        ) order by t.wrong_rate desc, t.attempt_count desc, t.number, t.version_id)
        from (select * from questions q order by q.wrong_rate desc, q.attempt_count desc, q.number, q.version_id limit 50) t
      ), '[]'::jsonb),
      'studentsNeedingHelp', coalesce((
        select jsonb_agg(jsonb_build_object(
          'userId', t.user_id, 'displayName', t.display_name, 'attemptCount', t.attempt_count,
          'averagePercent', t.average_percent, 'weakestSkill', t.weakest_skill
        ) order by t.average_percent nulls last, t.user_id)
        from (
          select s.user_id, p.display_name, s.attempt_count, s.average_percent,
            (select k.skill from skills k where k.user_id = s.user_id order by k.share, k.skill limit 1) as weakest_skill
          from students s
          left join public.user_profiles p on p.user_id = s.user_id
          order by s.average_percent nulls last, s.user_id
          limit 20
        ) t
      ), '[]'::jsonb),
      'remediations', coalesce((
        select jsonb_agg(public.fc_exams_get_remediation_json(d) order by d.created_at desc, d.id)
        from public.class_remediation_drills d
        where d.class_id = p_class_id and (p_version_id is null or d.version_id = p_version_id)
      ), '[]'::jsonb)
    )
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_class_weak_spots(p_class_id uuid, p_version_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_class_weak_spots(p_class_id uuid, p_version_id uuid) TO authenticated;

comment on function public.fc_exams_get_class_weak_spots(p_class_id uuid, p_version_id uuid) is '
domain: exams
primary_entity: class_weak_spot
purpose: Get the weak spots of a class for its teacher from the counted assignment attempts of its students (numbers and skills from the version index, each question of an attempt once): the most missed questions, the students needing help, the remediation drills already set and every exam version of the class to filter by
reads: classes, class_members, org_members, class_assignments, exam_attempts, exam_results, exam_version_index, exam_version_keys, user_profiles, class_remediation_drills, exam_versions, exams
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_assign_class_remediation(p_class_id uuid, p_version_id uuid, p_title text, p_question_refs text[], p_due_at timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_title text := btrim(coalesce(p_title, ''));
  v_count integer := coalesce(cardinality(p_question_refs), 0);
  v_id uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_class_id is null or not public.fc_classes_check_class_teacher(p_class_id) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  if char_length(v_title) not between 1 and 160 then
    raise exception 'the title holds 1 to 160 characters' using errcode = '22023';
  end if;
  if not exists (select 1 from public.exam_versions v where v.id = p_version_id and not v.trial and v.unpublished_at is null) then
    raise exception 'unknown exam version' using errcode = '22023';
  end if;
  if v_count not between 1 and 50 or array_position(p_question_refs, null) is not null
     or (select count(distinct r) from unnest(p_question_refs) as r) <> v_count then
    raise exception 'a remediation drill holds 1 to 50 different questions' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(p_question_refs) as r(ref)
    where not exists (select 1 from public.exam_version_index q where q.version_id = p_version_id and q.ref = r.ref)
  ) then
    raise exception 'unknown question' using errcode = '22023';
  end if;
  if p_due_at is not null and p_due_at <= now() then
    raise exception 'the due time is in the past' using errcode = '22023';
  end if;
  insert into public.class_remediation_drills (class_id, version_id, created_by, title, question_refs, due_at)
  values (p_class_id, p_version_id, (select auth.uid()), v_title, p_question_refs, p_due_at)
  returning id into v_id;
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assign_class_remediation(p_class_id uuid, p_version_id uuid, p_title text, p_question_refs text[], p_due_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_assign_class_remediation(p_class_id uuid, p_version_id uuid, p_title text, p_question_refs text[], p_due_at timestamp with time zone) TO authenticated;

comment on function public.fc_exams_assign_class_remediation(p_class_id uuid, p_version_id uuid, p_title text, p_question_refs text[], p_due_at timestamp with time zone) is '
domain: exams
primary_entity: class_remediation
purpose: Set a remediation drill of 1 to 50 questions of a live (not unpublished) exam version for a class, as its teacher
reads: classes, class_members, org_members, exam_versions, exam_version_index
writes: class_remediation_drills
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_list_my_remediations() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return coalesce((
    select jsonb_agg(public.fc_exams_get_remediation_json(d) || jsonb_build_object('className', c.name)
      order by d.due_at nulls last, d.created_at desc, d.id)
    from public.class_remediation_drills d
    join public.classes c on c.id = d.class_id and c.archived_at is null
    join public.class_members m on m.class_id = d.class_id and m.user_id = (select auth.uid()) and m.role = 'student' and m.left_at is null
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_my_remediations() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_my_remediations() TO authenticated;

comment on function public.fc_exams_list_my_remediations() is '
domain: exams
primary_entity: class_remediation
purpose: List the remediation drills of the classes the signed-in user is an active student of
reads: class_remediation_drills, classes, class_members, exam_versions, exams, exam_version_index
writes: none
access: authenticated
sync_impact: none
';
