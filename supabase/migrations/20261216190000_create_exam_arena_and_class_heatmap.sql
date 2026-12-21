-- WBS-EXM-P4-01 and WBS-EXM-P4-03: the live mock arena (scheduled events on one published exam version, learner entries with
-- an opt-in public name, standings with a percentile and a score histogram) and the class weak-spot autopilot (most missed
-- questions and students needing help from the counted assignment attempts of a class, remediation drills set by its teacher).
-- None of the three tables is synced to the device. Clients have no privilege on them and go through the routines below;
-- arena events are created by the service role until an admin screen exists.
-- Rollback plan: drop function public.fc_exams_list_arena_events(), public.fc_exams_join_arena_event(uuid, boolean, text),
-- public.fc_exams_submit_arena_entry(uuid, uuid), public.fc_exams_get_arena_standings(uuid),
-- public.fc_exams_get_arena_status(public.exam_arena_events), public.fc_exams_get_arena_entry_json(public.exam_arena_entries),
-- public.fc_exams_get_arena_percentile(uuid, integer), public.fc_exams_get_class_weak_spots(uuid, uuid),
-- public.fc_exams_assign_class_remediation(uuid, uuid, text, text[], timestamp with time zone), public.fc_exams_list_my_remediations(),
-- public.fc_exams_get_remediation_json(public.class_remediation_drills);
-- drop table public.class_remediation_drills, public.exam_arena_entries, public.exam_arena_events;

CREATE TABLE public.exam_arena_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    version_id uuid NOT NULL REFERENCES public.exam_versions(id) ON DELETE CASCADE,
    title text NOT NULL,
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone NOT NULL,
    published boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_arena_events_title_check CHECK (char_length(title) BETWEEN 1 AND 160),
    CONSTRAINT exam_arena_events_window_check CHECK (ends_at > starts_at)
);

CREATE INDEX exam_arena_events_exam_idx ON public.exam_arena_events USING btree (exam_id);
CREATE INDEX exam_arena_events_version_idx ON public.exam_arena_events USING btree (version_id);
CREATE INDEX exam_arena_events_published_idx ON public.exam_arena_events USING btree (starts_at DESC) WHERE published;

COMMENT ON TABLE public.exam_arena_events IS 'A live mock arena event (WBS-EXM-P4-01): every learner sits the same published exam version between starts_at and ends_at and is ranked against the others. Learners read the published ones through fc_exams_list_arena_events.';

ALTER TABLE public.exam_arena_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.exam_arena_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.exam_arena_events TO service_role;

CREATE TABLE public.exam_arena_entries (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    event_id uuid NOT NULL REFERENCES public.exam_arena_events(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    attempt_id uuid REFERENCES public.exam_attempts(id) ON DELETE SET NULL,
    total_score integer,
    max_score integer,
    duration_ms bigint,
    public_opt_in boolean DEFAULT false NOT NULL,
    display_name text DEFAULT ''::text NOT NULL,
    joined_at timestamp with time zone DEFAULT now() NOT NULL,
    submitted_at timestamp with time zone,
    CONSTRAINT exam_arena_entries_event_user_key UNIQUE (event_id, user_id),
    CONSTRAINT exam_arena_entries_display_name_check CHECK (char_length(display_name) <= 60)
);

CREATE INDEX exam_arena_entries_standing_idx ON public.exam_arena_entries USING btree (event_id, total_score DESC) WHERE submitted_at IS NOT NULL;
CREATE INDEX exam_arena_entries_user_idx ON public.exam_arena_entries USING btree (user_id);
CREATE INDEX exam_arena_entries_attempt_idx ON public.exam_arena_entries USING btree (attempt_id);

COMMENT ON TABLE public.exam_arena_entries IS 'A learner in a live mock arena event (WBS-EXM-P4-01) and the score of the mock attempt they submitted. Anonymous unless public_opt_in: others see display_name only then. Written by fc_exams_join_arena_event and fc_exams_submit_arena_entry.';

ALTER TABLE public.exam_arena_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.exam_arena_entries FROM PUBLIC, anon, authenticated;

CREATE TABLE public.class_remediation_drills (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    version_id uuid NOT NULL REFERENCES public.exam_versions(id) ON DELETE CASCADE,
    created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title text NOT NULL,
    question_refs text[] NOT NULL,
    due_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT class_remediation_drills_title_check CHECK (char_length(title) BETWEEN 1 AND 160),
    CONSTRAINT class_remediation_drills_question_refs_check CHECK (cardinality(question_refs) BETWEEN 1 AND 50)
);

CREATE INDEX class_remediation_drills_class_idx ON public.class_remediation_drills USING btree (class_id, created_at DESC);
CREATE INDEX class_remediation_drills_version_idx ON public.class_remediation_drills USING btree (version_id);
CREATE INDEX class_remediation_drills_created_by_idx ON public.class_remediation_drills USING btree (created_by);

COMMENT ON TABLE public.class_remediation_drills IS 'A drill of the most missed questions of an exam version that a teacher sets for a class (WBS-EXM-P4-03). Written by fc_exams_assign_class_remediation; members read it through fc_exams_list_my_remediations.';

ALTER TABLE public.class_remediation_drills ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.class_remediation_drills FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fc_exams_get_arena_status(p_event public.exam_arena_events) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select case when now() < p_event.starts_at then 'scheduled' when now() < p_event.ends_at then 'live' else 'closed' end
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_arena_status(p_event public.exam_arena_events) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_arena_status(p_event public.exam_arena_events) is '
domain: exams
primary_entity: arena_event
purpose: Get the status of a live mock arena event at the current time (scheduled, live or closed)
reads: none
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_get_arena_entry_json(p_entry public.exam_arena_entries) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'id', p_entry.id, 'eventId', p_entry.event_id, 'attemptId', p_entry.attempt_id, 'totalScore', p_entry.total_score,
    'maxScore', p_entry.max_score, 'durationMs', p_entry.duration_ms, 'publicOptIn', p_entry.public_opt_in,
    'displayName', p_entry.display_name, 'joinedAt', p_entry.joined_at, 'submittedAt', p_entry.submitted_at
  )
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_arena_entry_json(p_entry public.exam_arena_entries) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_arena_entry_json(p_entry public.exam_arena_entries) is '
domain: exams
primary_entity: arena_entry
purpose: Get the JSON of a live mock arena entry, for its owner only
reads: none
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_get_arena_percentile(p_event_id uuid, p_score integer) RETURNS numeric
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select case when p_score is null then null else round(100.0 * count(*) filter (where e.total_score <= p_score) / nullif(count(*), 0), 1) end
  from public.exam_arena_entries e
  where e.event_id = p_event_id and e.submitted_at is not null and e.total_score is not null
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_arena_percentile(p_event_id uuid, p_score integer) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_arena_percentile(p_event_id uuid, p_score integer) is '
domain: exams
primary_entity: arena_standing
purpose: Get the share (0..100) of the submitted entries of a live mock arena event that scored at most a given score
reads: exam_arena_entries
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_list_arena_events() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
begin
  perform public.fc_accounts_assert_signed_in();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id, 'examId', e.exam_id, 'examTitle', x.title, 'versionId', e.version_id, 'title', e.title,
      'startsAt', e.starts_at, 'endsAt', e.ends_at, 'status', public.fc_exams_get_arena_status(e),
      'participantCount', (select count(*) from public.exam_arena_entries n where n.event_id = e.id),
      'submittedCount', (select count(*) from public.exam_arena_entries n where n.event_id = e.id and n.submitted_at is not null),
      'myEntry', (select public.fc_exams_get_arena_entry_json(m) from public.exam_arena_entries m where m.event_id = e.id and m.user_id = v_user)
    ) order by e.starts_at desc, e.id)
    from public.exam_arena_events e
    join public.exams x on x.id = e.exam_id
    where e.published
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_arena_events() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_arena_events() TO authenticated;

comment on function public.fc_exams_list_arena_events() is '
domain: exams
primary_entity: arena_event
purpose: List the published live mock arena events with their status, participant counts and the entry of the signed-in learner
reads: exam_arena_events, exam_arena_entries, exams
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_join_arena_event(p_event_id uuid, p_public_opt_in boolean DEFAULT false, p_display_name text DEFAULT ''::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_event public.exam_arena_events;
  v_public boolean := coalesce(p_public_opt_in, false);
  v_name text := btrim(coalesce(p_display_name, ''));
  v_entry public.exam_arena_entries;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_event from public.exam_arena_events e where e.id = p_event_id and e.published;
  if not found then
    raise exception 'unknown arena event' using errcode = '22023';
  end if;
  if now() >= v_event.ends_at then
    raise exception 'the arena event is closed' using errcode = '55000';
  end if;
  if char_length(v_name) > 60 then
    raise exception 'the display name holds at most 60 characters' using errcode = '22023';
  end if;
  if v_public and v_name = '' then
    select left(btrim(coalesce(p.display_name, '')), 60) into v_name from public.user_profiles p where p.user_id = v_user;
    v_name := coalesce(v_name, '');
  end if;
  if v_public and v_name = '' then
    raise exception 'a public entry needs a display name' using errcode = '22023';
  end if;
  if not v_public then
    v_name := '';
  end if;
  insert into public.exam_arena_entries (event_id, user_id, public_opt_in, display_name)
  values (v_event.id, v_user, v_public, v_name)
  on conflict (event_id, user_id) do update set public_opt_in = excluded.public_opt_in, display_name = excluded.display_name
  returning * into v_entry;
  return public.fc_exams_get_arena_entry_json(v_entry) || jsonb_build_object('status', public.fc_exams_get_arena_status(v_event));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_join_arena_event(p_event_id uuid, p_public_opt_in boolean, p_display_name text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_join_arena_event(p_event_id uuid, p_public_opt_in boolean, p_display_name text) TO authenticated;

comment on function public.fc_exams_join_arena_event(p_event_id uuid, p_public_opt_in boolean, p_display_name text) is '
domain: exams
primary_entity: arena_entry
purpose: Join a published live mock arena event that has not closed, anonymous unless the learner opts in to show a display name
reads: exam_arena_events, user_profiles, exam_arena_entries
writes: exam_arena_entries
access: authenticated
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
  v_result public.exam_results;
  v_entry public.exam_arena_entries;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_event from public.exam_arena_events e where e.id = p_event_id and e.published;
  if not found then
    raise exception 'unknown arena event' using errcode = '22023';
  end if;
  select * into v_attempt from public.exam_attempts a where a.id = p_attempt_id and a.user_id = v_user;
  if not found or v_attempt.trial then
    raise exception 'unknown attempt' using errcode = '22023';
  end if;
  if v_attempt.status not in ('submitted', 'expired') or v_attempt.mode <> 'mock' or v_attempt.version_id <> v_event.version_id then
    raise exception 'the attempt is not a finished mock of this arena event' using errcode = '22023';
  end if;
  if v_attempt.started_at < v_event.starts_at or v_attempt.started_at >= v_event.ends_at then
    raise exception 'the attempt was not started during the arena event' using errcode = '22023';
  end if;
  select * into v_result from public.exam_results r where r.attempt_id = v_attempt.id;
  if not found then
    raise exception 'the attempt has no result yet' using errcode = '55000';
  end if;
  insert into public.exam_arena_entries (event_id, user_id)
  values (v_event.id, v_user)
  on conflict (event_id, user_id) do nothing;
  select * into v_entry from public.exam_arena_entries e where e.event_id = v_event.id and e.user_id = v_user for update;
  if v_entry.attempt_id is not null and v_entry.attempt_id <> v_attempt.id then
    raise exception 'an attempt was already submitted to this arena event' using errcode = '55000';
  end if;
  update public.exam_arena_entries e set
    attempt_id = v_attempt.id, total_score = v_result.total_score, max_score = v_result.max_score,
    duration_ms = v_result.duration_ms, submitted_at = coalesce(v_attempt.submitted_at, now())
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
purpose: Submit the finished mock attempt of the signed-in learner to a live mock arena event (started during the event, once) and return its rank and percentile
reads: exam_arena_events, exam_attempts, exam_results, exam_arena_entries
writes: exam_arena_entries
access: authenticated
sync_impact: none
';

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

CREATE OR REPLACE FUNCTION public.fc_exams_get_remediation_json(p_drill public.class_remediation_drills) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'id', p_drill.id, 'classId', p_drill.class_id, 'versionId', p_drill.version_id, 'examId', v.exam_id, 'examTitle', x.title,
    'title', p_drill.title, 'questionRefs', to_jsonb(p_drill.question_refs),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object('ref', q.ref, 'number', q.number, 'skill', q.skill) order by r.position)
      from unnest(p_drill.question_refs) with ordinality as r(ref, position)
      join public.exam_version_index q on q.version_id = p_drill.version_id and q.ref = r.ref
    ), '[]'::jsonb),
    'dueAt', p_drill.due_at, 'createdBy', p_drill.created_by, 'createdAt', p_drill.created_at
  )
  from public.exam_versions v
  join public.exams x on x.id = v.exam_id
  where v.id = p_drill.version_id
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_remediation_json(p_drill public.class_remediation_drills) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_remediation_json(p_drill public.class_remediation_drills) is '
domain: exams
primary_entity: class_remediation
purpose: Get the JSON of a class remediation drill with the number and skill of each of its questions
reads: exam_versions, exams, exam_version_index
writes: none
access: internal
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
    with attempts as (
      select a.id, a.user_id, a.version_id, r.total_score, r.max_score, r.detail
      from public.class_assignments ca
      join public.exam_attempts a on a.assignment_id = ca.id
      join public.exam_results r on r.attempt_id = a.id
      join public.class_members m on m.class_id = ca.class_id and m.user_id = a.user_id and m.role = 'student' and m.left_at is null
      where ca.class_id = p_class_id and not a.trial and a.status in ('submitted', 'expired') and a.assignment_status = 'counted'
        and (p_version_id is null or a.version_id = p_version_id)
    ),
    answers as (
      select x.user_id, x.version_id, d.item ->> 'ref' as ref, (d.item ->> 'number')::integer as number, d.item ->> 'skill' as skill,
        coalesce((d.item ->> 'answered')::boolean, false) as answered, coalesce((d.item ->> 'correct')::boolean, false) as correct
      from attempts x
      cross join lateral jsonb_array_elements(x.detail) as d(item)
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
    )
    select jsonb_build_object(
      'classId', p_class_id,
      'versionId', p_version_id,
      'attemptCount', (select count(*) from attempts),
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
purpose: Get the weak spots of a class for its teacher from the counted assignment attempts of its students: the most missed questions, the students needing help and the remediation drills already set
reads: classes, class_members, org_members, class_assignments, exam_attempts, exam_results, user_profiles, class_remediation_drills, exam_versions, exams, exam_version_index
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
  if not exists (select 1 from public.exam_versions v where v.id = p_version_id and not v.trial) then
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
purpose: Set a remediation drill of 1 to 50 questions of a published exam version for a class, as its teacher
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
    join public.class_members m on m.class_id = d.class_id and m.user_id = (select auth.uid()) and m.left_at is null
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_my_remediations() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_my_remediations() TO authenticated;

comment on function public.fc_exams_list_my_remediations() is '
domain: exams
primary_entity: class_remediation
purpose: List the remediation drills of the classes the signed-in user is an active member of
reads: class_remediation_drills, classes, class_members, exam_versions, exams, exam_version_index
writes: none
access: authenticated
sync_impact: none
';
