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
