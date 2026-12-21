-- Adversarial review round 2 of the exam mastery features (WBS-EXM-P3-03, P4-01):
-- R2A-01 the AI coach never opens a question of an unfinished mock attempt, whatever the device marked as checked; an unfinished
--   practice attempt still opens a checked question only;
-- FR1C-03 the weekly reservation returns the used, limit and remaining counts read under its lock, and a second use of the same
--   reference within 60 seconds is refused as a duplicate without spending a second use;
-- FR1C-04/FR2L-02 an arena entry is refused before the event opens, its attempt must reach the server during the event (no early
--   allowance) and be submitted at most one minute after it ends, and the first attempt is the first received by the server.
-- Rollback plan: re-run the bodies of fc_exams_check_coach_access, fc_exams_reserve_coach_usage and fc_exams_submit_arena_entry
-- from migration 20261216200000.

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
  if v_attempt.status not in ('submitted', 'expired') and v_attempt.mode <> 'practice' then
    raise exception 'attempt_in_progress' using errcode = '22023';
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
  if v_attempt.status not in ('submitted', 'expired') and v_answer.checked_at is null then
    return jsonb_build_object('allowed', false, 'reason', 'not_revealed');
  end if;
  if v_attempt.status in ('submitted', 'expired') or not exists (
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
purpose: Check that the signed-in learner may see the AI coach for a question of the section of their attempt (own attempt, submitted or expired, or the question already checked in a practice attempt; never an unfinished mock, whatever the device marked as checked) and return its key, explanation, transcript (null while its listening group still has an unchecked question), answer and whether the answer is right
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
  if p_ref_id is not null and exists (
    select 1 from public.exam_coach_usage u
    where u.user_id = p_user_id and u.feature = p_feature and u.ref_id = p_ref_id and u.created_at > now() - interval '60 seconds'
  ) then
    return jsonb_build_object(
      'allowed', false, 'duplicate', true, 'usageId', null, 'used', v_used, 'limit', v_limit,
      'remaining', case when v_premium then null else greatest(0, v_limit - v_used) end, 'isPremium', v_premium
    );
  end if;
  if not v_premium and v_used >= v_limit then
    return jsonb_build_object('allowed', false, 'duplicate', false, 'usageId', null, 'used', v_used, 'limit', v_limit, 'remaining', 0, 'isPremium', false);
  end if;
  insert into public.exam_coach_usage (user_id, feature, ref_id)
  values (p_user_id, p_feature, p_ref_id)
  returning id into v_usage_id;
  v_used := v_used + 1;
  return jsonb_build_object(
    'allowed', true, 'duplicate', false, 'usageId', v_usage_id, 'used', v_used, 'limit', v_limit,
    'remaining', case when v_premium then null else greatest(0, v_limit - v_used) end, 'isPremium', v_premium
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_reserve_coach_usage(p_user_id uuid, p_feature text, p_ref_id text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_reserve_coach_usage(p_user_id uuid, p_feature text, p_ref_id text) TO service_role;

comment on function public.fc_exams_reserve_coach_usage(p_user_id uuid, p_feature text, p_ref_id text) is '
domain: exams
primary_entity: coach_usage
purpose: Reserve one AI coach explanation or AI writing feedback of a learner against the free weekly limit, under a lock per learner and feature, before the model is called; returns the used, limit and remaining counts read under that lock, and refuses as a duplicate (spending nothing) a second use of the same reference within 60 seconds
reads: coin_wallets, premium_entitlements, exam_coach_usage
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
  if now() < v_event.starts_at then
    raise exception 'arena_not_open' using errcode = '22023';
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
     or v_attempt.received_at is null or v_attempt.received_at < v_event.starts_at or v_attempt.received_at > v_event.ends_at + interval '5 minutes'
     or v_attempt.submitted_at is null or v_attempt.submitted_at > v_event.ends_at + interval '1 minute' then
    raise exception 'the attempt was not started during the arena event' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.exam_attempts o
    where o.user_id = v_user and o.version_id = v_event.version_id and o.mode = 'mock' and o.skill is null and not o.trial and o.id <> v_attempt.id
      and o.received_at >= v_event.starts_at
      and (o.received_at < v_attempt.received_at or (o.received_at = v_attempt.received_at and o.id < v_attempt.id))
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
purpose: Submit the first finished full-paper mock attempt of the signed-in learner received by the server during a live mock arena event (never before it opens; the first by server arrival, not by the device start time), until 5 minutes after it ends, scored again on the server from the saved answers, and return its rank and percentile
reads: exam_arena_events, exam_attempts, exam_results, exam_version_index, exam_version_keys, exam_attempt_answers, exam_arena_entries
writes: exam_arena_entries
access: authenticated
sync_impact: none
';
