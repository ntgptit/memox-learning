CREATE OR REPLACE FUNCTION public.fc_exams_get_arena_standings(p_event_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_event public.exam_arena_events;
  v_max integer;
  v_mine public.exam_arena_entries;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_event from public.exam_arena_events e where e.id = p_event_id and e.published;
  if not found then
    raise exception 'unknown arena event' using errcode = '22023';
  end if;
  select v.total_score into v_max from public.exam_versions v where v.id = v_event.version_id;
  select * into v_mine from public.exam_arena_entries e where e.event_id = v_event.id and e.user_id = v_user;
  return jsonb_build_object(
    'eventId', v_event.id,
    'status', public.fc_exams_get_arena_status(v_event),
    'participantCount', (select count(*) from public.exam_arena_entries e where e.event_id = v_event.id),
    'submittedCount', (select count(*) from public.exam_arena_entries e where e.event_id = v_event.id and e.submitted_at is not null),
    'averageScore', (select round(avg(e.total_score), 1) from public.exam_arena_entries e where e.event_id = v_event.id and e.submitted_at is not null),
    'topScore', (select max(e.total_score) from public.exam_arena_entries e where e.event_id = v_event.id and e.submitted_at is not null),
    'maxScore', v_max,
    'myEntry', case when v_mine.id is null then null else public.fc_exams_get_arena_entry_json(v_mine) end,
    'myRank', case when v_mine.submitted_at is null then null else 1 + (
      select count(*) from public.exam_arena_entries o where o.event_id = v_event.id and o.submitted_at is not null and o.total_score > v_mine.total_score) end,
    'myPercentile', case when v_mine.submitted_at is null then null else public.fc_exams_get_arena_percentile(v_event.id, v_mine.total_score) end,
    'histogram', (
      select jsonb_agg(jsonb_build_object(
        'from', floor(b.n * coalesce(v_max, 0) / 10.0)::integer,
        'to', floor((b.n + 1) * coalesce(v_max, 0) / 10.0)::integer,
        'count', (
          select count(*) from public.exam_arena_entries e
          where e.event_id = v_event.id and e.submitted_at is not null and e.total_score is not null
            and least(greatest(floor(e.total_score * 10.0 / nullif(v_max, 0)), 0), 9) = b.n)
      ) order by b.n)
      from generate_series(0, 9) as b(n)
    ),
    'leaderboard', coalesce((
      select jsonb_agg(jsonb_build_object(
        'rank', t.rank, 'displayName', case when t.public_opt_in and t.display_name <> '' then t.display_name end,
        'totalScore', t.total_score, 'maxScore', t.max_score, 'durationMs', t.duration_ms, 'isMe', t.user_id = v_user
      ) order by t.position)
      from (
        select e.*, rank() over (order by e.total_score desc) as rank,
          row_number() over (order by e.total_score desc, e.duration_ms nulls last, e.submitted_at, e.id) as position
        from public.exam_arena_entries e
        where e.event_id = v_event.id and e.submitted_at is not null and e.total_score is not null
      ) t
      where t.position <= 20
    ), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_arena_standings(p_event_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_arena_standings(p_event_id uuid) TO authenticated;

comment on function public.fc_exams_get_arena_standings(p_event_id uuid) is '
domain: exams
primary_entity: arena_standing
purpose: Get the standings of a published live mock arena event: counts, average, a 10-bucket score histogram, the rank and percentile of the signed-in learner and the top 20 (names only of learners who opted in)
reads: exam_arena_events, exam_versions, exam_arena_entries
writes: none
access: authenticated
sync_impact: none
';
