-- Each exam is one kind, a test or a practice exam (TPK-KIND-01..05, owner 2026-12-08; docs/plans/2026-12-08-exam-kind-split-design.md).
-- Every existing exam becomes a test (the default). The kind is chosen at creation, editable until the first publish, copied into the
-- version snapshot ($.exam.kind, read on the device; a version without it is a test). New attempts, trials and class assignments must fit
-- the kind; attempts and assignments made before stay as they are, and an older assignment keeps its own mode until it closes.
-- Rollback: restore the previous bodies (fc_exams_create_exam / fc_exams_update_exam / fc_exams_list_exams_page /
-- fc_exams_list_published_exams with their old signatures, and the body of fc_exams_get_authoring from 20261123100500, 20261123102700, 20261127010000, 20261120102300), drop fc_exams_assert_attempt_mode, then
-- `alter table public.exams drop column kind`.

alter table public.exams add column kind text not null default 'test';
alter table public.exams add constraint exams_kind_check check (kind in ('test', 'practice'));
comment on column public.exams.kind is 'test (taken as a mock) or practice (taken as practice); locked once the exam has been published (TPK-KIND-03).';

-- New parameters change the signatures: the old ones go first so no overload is left behind.
drop function public.fc_exams_create_exam(text, text, uuid, text, boolean);
drop function public.fc_exams_update_exam(uuid, text, text, text, uuid);
-- The learner list gains a kind column (a new return type).
drop function public.fc_exams_list_published_exams(uuid, integer, integer);
drop function public.fc_exams_list_exams_page(text, text, text, integer, integer);

CREATE OR REPLACE FUNCTION public.fc_exams_assert_attempt_mode(p_exam uuid, p_mode text) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_kind text;
begin
  select kind into v_kind from public.exams where id = p_exam;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  -- TPK-KIND-02: a test is taken as a mock only, a practice exam as practice only.
  if p_mode is distinct from (case v_kind when 'practice' then 'practice' else 'mock' end) then
    raise exception 'this exam is a % exam: no % attempt', v_kind, p_mode using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_attempt_mode(p_exam uuid, p_mode text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_attempt_mode(p_exam uuid, p_mode text) is '
domain: exams
primary_entity: attempt_mode
purpose: Assert that an attempt mode fits the exam kind (test: mock, practice: practice)
reads: exams
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean, p_kind text DEFAULT 'test'::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
  v_skill text;
begin
  perform public.fc_accounts_assert_signed_in();
  if coalesce(p_personal, false) then
    if not public.fc_accounts_check_teacher() then
      raise exception 'teacher role required' using errcode = '42501';
    end if;
  else
    perform public.fc_accounts_assert_content_editor();
  end if;
  if not exists (select 1 from public.exam_blueprints where id = p_blueprint_id) then
    raise exception 'unknown frame' using errcode = '23503';
  end if;
  if not exists (select 1 from public.exam_blueprints where id = p_blueprint_id and status = 'active') then
    raise exception 'an exam follows an active frame' using errcode = '23514';
  end if;
  select skill into v_skill from public.exam_blueprint_sections where blueprint_id = p_blueprint_id order by position limit 1;
  perform public.fc_exams_assert_audio_mode(v_skill, p_audio_mode);
  if coalesce(p_kind, '') not in ('test', 'practice') then
    raise exception 'an exam is a test or a practice exam' using errcode = '23514';
  end if;
  insert into public.exams (code, title, blueprint_id, audio_mode, owner_user_id, created_by, kind)
  values (coalesce(nullif(lower(btrim(p_code)), ''), public.fc_exams_generate_exam_code(p_blueprint_id)), btrim(p_title), p_blueprint_id, p_audio_mode,
          case when coalesce(p_personal, false) then (select auth.uid()) end, (select auth.uid()), p_kind)
  returning id into v_id;
  perform public.fc_exams_write_exam_audit(v_id, 'exam.created', 'exam', v_id);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean, p_kind text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean, p_kind text) TO authenticated;

comment on function public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean, p_kind text) is '
domain: exams
primary_entity: exam
purpose: Create exam of one kind, test or practice (the code is generated when none is given)
reads: exam_blueprints, exam_blueprint_sections, exams
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_update_exam(p_id uuid, p_title text, p_code text, p_audio_mode text, p_audio_media_id uuid, p_kind text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_skill text;
  v_media uuid := case when p_audio_mode = 'single' then p_audio_media_id end;
begin
  perform public.fc_exams_assert_exam_authoring(p_id);
  v_skill := (public.fc_exams_get_section(p_id)).skill;
  perform public.fc_exams_assert_audio_mode(v_skill, p_audio_mode);
  perform public.fc_exams_assert_exam_media(p_id, v_media, 'audio');
  -- TPK-KIND-03: the kind is chosen until the first publish; null keeps it.
  if p_kind is not null then
    if p_kind not in ('test', 'practice') then
      raise exception 'an exam is a test or a practice exam' using errcode = '23514';
    end if;
    if p_kind is distinct from (select kind from public.exams where id = p_id)
       and exists (select 1 from public.exam_versions v where v.exam_id = p_id and not v.trial) then
      raise exception 'the kind of an exam is locked once it has been published' using errcode = '23514';
    end if;
    update public.exams set kind = p_kind where id = p_id;
  end if;
  update public.exams
  set title = btrim(p_title), code = lower(btrim(p_code)), audio_mode = p_audio_mode, audio_media_id = v_media, updated_at = now()
  where id = p_id;
  if p_audio_mode = 'single' then
    update public.question_groups g
    set media_id = v_media, kind = public.fc_exams_get_group_kind(g.skill, v_media, g.body), updated_at = now()
    from public.exam_items i where i.exam_id = p_id and i.group_id = g.id;
  elsif p_audio_mode in ('per_group', 'per_question') then
    update public.question_groups g set audio_start_ms = null, updated_at = now()
    from public.exam_items i where i.exam_id = p_id and i.group_id = g.id and g.audio_start_ms is not null;
  end if;
  -- A file per question belongs to the questions only: the groups' own files are dropped; in any other way of bringing the audio the questions carry no audio.
  if p_audio_mode = 'per_question' then
    update public.question_groups g set media_id = null, kind = public.fc_exams_get_group_kind(g.skill, null, g.body), updated_at = now()
    from public.exam_items i where i.exam_id = p_id and i.group_id = g.id and g.media_id is not null;
  elsif p_audio_mode is not null then
    update public.questions q set media_id = null, updated_at = now()
    from public.exam_items i, public.media_assets m where i.exam_id = p_id and q.group_id = i.group_id and m.id = q.media_id and m.kind = 'audio';
  end if;
  perform public.fc_exams_write_exam_audit(p_id, 'exam.updated', 'exam', p_id);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_update_exam(p_id uuid, p_title text, p_code text, p_audio_mode text, p_audio_media_id uuid, p_kind text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_update_exam(p_id uuid, p_title text, p_code text, p_audio_mode text, p_audio_media_id uuid, p_kind text) TO authenticated;

comment on function public.fc_exams_update_exam(p_id uuid, p_title text, p_code text, p_audio_mode text, p_audio_media_id uuid, p_kind text) is '
domain: exams
primary_entity: exam
purpose: Update exam (its kind only until the first publish)
reads: exam_items, exam_versions
writes: exams, question_groups
access: authenticated
sync_impact: exams
';

CREATE OR REPLACE FUNCTION public.fc_exams_build_snapshot_base(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_blueprint public.exam_blueprints;
  v_format public.exam_formats;
  v_item record;
  v_question record;
  v_groups jsonb := '[]'::jsonb;
  v_questions jsonb;
  v_keys jsonb := '{}'::jsonb;
  v_question_ids uuid[] := '{}';
  v_media_ids uuid[] := '{}';
  v_group_number integer := 0;
  v_question_number integer := 0;
  v_ref text;
begin
  select * into v_exam from public.exams where id = p_id;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  select * into v_blueprint from public.exam_blueprints where id = v_exam.blueprint_id;
  select * into v_format from public.exam_formats where id = v_blueprint.format_id;

  for v_item in
    select i.position, g.id, g.skill, g.kind, g.body, g.media_id, g.audio_start_ms
    from public.exam_items i join public.question_groups g on g.id = i.group_id
    where i.exam_id = p_id
    order by i.position
  loop
    v_group_number := v_group_number + 1;
    v_questions := '[]'::jsonb;
    for v_question in
      select q.id, q.type, q.prompt, q.media_id, q.points, k.correct, k.explanation
      from public.questions q left join public.question_answer_keys k on k.question_id = q.id
      where q.group_id = v_item.id and q.status <> 'retired'
      order by q.position
    loop
      v_question_number := v_question_number + 1;
      v_ref := 'q' || v_question_number;
      v_questions := v_questions || jsonb_build_object(
        'ref', v_ref,
        'type', v_question.type,
        'prompt', v_question.prompt,
        'media', public.fc_exams_get_media_json(v_question.media_id),
        'points', v_question.points,
        'options', coalesce((
          select jsonb_agg(jsonb_build_object('position', o.position, 'body', o.body, 'media', public.fc_exams_get_media_json(o.media_id)) order by o.position)
          from public.question_options o where o.question_id = v_question.id
        ), '[]'::jsonb)
      );
      v_keys := v_keys || jsonb_build_object(v_ref, jsonb_build_object(
        'question_id', v_question.id, 'type', v_question.type, 'correct', v_question.correct,
        'points', v_question.points, 'explanation', coalesce(v_question.explanation, '')
      ));
      v_question_ids := v_question_ids || v_question.id;
      v_media_ids := v_media_ids || v_question.media_id || array(select o.media_id from public.question_options o where o.question_id = v_question.id and o.media_id is not null);
    end loop;
    v_groups := v_groups || (jsonb_build_object(
      'ref', 'g' || v_group_number,
      'position', v_item.position,
      'skill', v_item.skill,
      'kind', v_item.kind,
      'body', v_item.body,
      'media', public.fc_exams_get_media_json(v_item.media_id),
      'questions', v_questions
    ) || case when v_item.audio_start_ms is null then '{}'::jsonb else jsonb_build_object('audio_start_ms', v_item.audio_start_ms) end);
    v_media_ids := v_media_ids || v_item.media_id;
  end loop;

  return jsonb_build_object(
    'snapshot', jsonb_build_object(
      'exam', jsonb_build_object('code', v_exam.code, 'title', v_exam.title, 'audio_mode', v_exam.audio_mode, 'kind', v_exam.kind),
      'format', jsonb_build_object('code', v_format.code, 'delivery', v_format.delivery, 'name', v_format.name),
      'blueprint', jsonb_build_object('id', v_blueprint.id, 'version', v_blueprint.version),
      'sections', coalesce((
        select jsonb_agg(jsonb_build_object('skill', s.skill, 'position', s.position, 'question_count', s.question_count,
          'duration_seconds', s.duration_seconds, 'max_score', s.max_score, 'first_number', s.first_number) order by s.position)
        from public.exam_blueprint_sections s where s.blueprint_id = v_blueprint.id
      ), '[]'::jsonb),
      'groups', v_groups
    ),
    'keys', v_keys,
    'question_ids', to_jsonb(v_question_ids),
    'media_ids', to_jsonb(array(select distinct m from unnest(v_media_ids) as m where m is not null order by m))
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_build_snapshot_base(p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_build_snapshot_base(p_id uuid) is '
domain: exams
primary_entity: snapshot_base
purpose: Build snapshot base
reads: exams, exam_blueprints, exam_formats, exam_items, question_groups, questions, question_answer_keys, question_options, exam_blueprint_sections
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_start_attempt(p_version uuid, p_mode text, p_skill text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_version public.exam_versions;
  v_attempt public.exam_attempts;
  v_seconds integer;
begin
  perform public.fc_accounts_assert_signed_in();
  perform public.fc_exams_close_overdue_attempts();
  if p_mode is null or p_mode not in ('practice', 'mock') or (p_mode = 'mock') <> (p_skill is null) then
    raise exception 'a mock attempt covers the whole exam; a practice attempt covers one section' using errcode = '22023';
  end if;
  select * into v_version from public.exam_versions where id = p_version;
  if not found then
    raise exception 'unknown exam version' using errcode = '22023';
  end if;
  if p_skill is not null and not exists (select 1 from public.exam_version_index q where q.version_id = p_version and q.skill = p_skill) then
    raise exception 'the exam has no such section' using errcode = '22023';
  end if;
  -- Two requests starting the same scope at once wait for each other here, so the second one finds the first one's attempt.
  perform pg_advisory_xact_lock(hashtextextended(concat_ws(':', 'exam_start_attempt', v_user, p_version, p_mode, p_skill), 0));
  select * into v_attempt from public.exam_attempts a
  where a.user_id = v_user and a.version_id = p_version and a.mode = p_mode and coalesce(a.skill, '') = coalesce(p_skill, '') and a.status = 'in_progress' and not a.trial
  order by a.started_at desc, a.id
  limit 1;
  if found then
    return public.fc_exams_get_attempt_payload(v_attempt);
  end if;
  if v_version.unpublished_at is not null or v_version.trial then
    raise exception 'this exam is closed for new attempts' using errcode = '23514';
  end if;
  -- TPK-KIND-02/05: a new attempt fits the exam's kind; a running one of the other mode (from before the split) is returned above.
  perform public.fc_exams_assert_attempt_mode(v_version.exam_id, p_mode);
  v_seconds := v_version.total_seconds;
  insert into public.exam_attempts (user_id, version_id, mode, skill, deadline_at)
  values (v_user, p_version, p_mode, p_skill, case when p_mode = 'mock' then now() + make_interval(secs => v_seconds) end)
  returning * into v_attempt;
  return public.fc_exams_get_attempt_payload(v_attempt);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_start_attempt(p_version uuid, p_mode text, p_skill text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_start_attempt(p_version uuid, p_mode text, p_skill text) TO authenticated;

comment on function public.fc_exams_start_attempt(p_version uuid, p_mode text, p_skill text) is '
domain: exams
primary_entity: attempt
purpose: Start attempt
reads: exam_versions, exams, exam_version_index, exam_attempts
writes: none
access: authenticated
sync_impact: none
';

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
begin
  perform public.fc_exams_assert_exam_writable(p_exam);
  perform public.fc_exams_close_overdue_attempts();
  if p_mode is null or p_mode not in ('practice', 'mock') or (p_mode = 'mock') <> (p_skill is null) then
    raise exception 'a mock attempt covers the whole exam; a practice attempt covers one section' using errcode = '22023';
  end if;
  -- One trial version per draft state, even when two tabs start at once.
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
    -- TPK-KIND-02/05: a new attempt fits the exam's kind, except one taken under an assignment of its own mode (an assignment made
    -- before the split keeps its mode until it closes).
    if not exists (select 1 from public.class_assignments ca where ca.id = v_assignment and ca.mode = p_attempt ->> 'mode') then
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
      assignment_id, assignment_status, assignment_note, registered_at, started_server_time)
    values (
      v_id, v_user, v_version.id, p_attempt ->> 'mode', p_attempt ->> 'skill', v_status,
      (p_attempt ->> 'started_at')::timestamptz, (p_attempt ->> 'deadline_at')::timestamptz, (p_attempt ->> 'submitted_at')::timestamptz,
      coalesce((p_attempt ->> 'last_activity_at')::timestamptz, now()),
      v_assignment_id, v_assignment_status, v_assignment_note, v_registered_at, (p_attempt ->> 'started_server_time')::timestamptz
    )
    returning * into v_attempt;
    -- The registration has done its job; the attempt carries registered_at from now on.
    delete from public.exam_attempt_registrations r where r.attempt_id = v_id and r.user_id = v_user;
  else
    -- The assignment and its status were decided when the attempt was first stored: what this upload says is ignored.
    update public.exam_attempts a set
      status = v_status,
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

REVOKE ALL ON FUNCTION public.fc_exams_save_attempt(p_attempt jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_attempt(p_attempt jsonb) TO authenticated;

comment on function public.fc_exams_save_attempt(p_attempt jsonb) is '
domain: exams
primary_entity: attempt
purpose: Save attempt
reads: exam_attempts, exam_versions, exams, class_assignments, exam_version_index, exam_attempt_registrations
writes: exam_attempt_registrations, exam_attempts
access: authenticated
sync_impact: exam_attempts
';

CREATE OR REPLACE FUNCTION public.fc_classes_create_class_assignment(p_class uuid, p_version uuid, p_mode text, p_settings jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_settings jsonb := coalesce(p_settings, '{}'::jsonb);
  v_scope text;
  v_opens timestamptz;
  v_due timestamptz;
  v_max integer;
  v_policy text;
  v_assignment public.class_assignments;
  v_exam uuid;
begin
  perform public.fc_classes_get_class_for_write(p_class, 'teach');
  if p_mode is null or p_mode not in ('practice', 'mock') then
    raise exception 'the mode is practice or mock' using errcode = '23514';
  end if;
  if jsonb_typeof(v_settings) <> 'object' then
    raise exception 'the settings are an object' using errcode = '23514';
  end if;
  v_scope := coalesce(v_settings ->> 'scope', 'class');
  if v_scope not in ('class', 'targets') then
    raise exception 'the scope is class or targets' using errcode = '23514';
  end if;
  if v_scope = 'targets' and jsonb_typeof(v_settings -> 'targets') is distinct from 'array' then
    raise exception 'an assignment to some learners lists them in targets' using errcode = '23514';
  end if;
  select exam_id into v_exam from public.exam_versions where id = p_version for share;
  if not found then
    raise exception 'no such exam version' using errcode = 'P0002';
  end if;
  if not public.fc_classes_check_assign_exam(p_version, p_class) then
    raise exception 'only a published system exam version can be assigned' using errcode = '23514';
  end if;
  -- TPK-KIND-04: the assignment's mode is the exam's kind.
  perform public.fc_exams_assert_attempt_mode(v_exam, p_mode);

  v_opens := (v_settings ->> 'opens_at')::timestamptz;
  v_due := (v_settings ->> 'due_at')::timestamptz;
  v_max := case when v_settings ? 'max_attempts' then (v_settings ->> 'max_attempts')::integer
                when p_mode = 'mock' then 1 end;
  v_policy := coalesce(v_settings ->> 'grading_policy', case p_mode when 'mock' then 'first' else 'highest' end);
  if v_due is not null and v_due <= now() then
    raise exception 'the due date is in the past' using errcode = '23514';
  end if;
  if v_max is not null and v_max < 1 then
    raise exception 'max_attempts is at least 1, or null for unlimited' using errcode = '23514';
  end if;

  insert into public.class_assignments (class_id, version_id, mode, scope, opens_at, due_at, max_attempts, grading_policy, created_by)
  values (p_class, p_version, p_mode, v_scope, v_opens, v_due, v_max, v_policy, (select auth.uid()))
  returning * into v_assignment;
  if v_scope = 'targets' then
    perform public.fc_classes_apply_assignment_targets(v_assignment,
      array(select (x #>> '{}')::uuid from jsonb_array_elements(v_settings -> 'targets') x));
  end if;
  return public.fc_classes_get_assignment_teacher_payload(v_assignment);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_create_class_assignment(p_class uuid, p_version uuid, p_mode text, p_settings jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_create_class_assignment(p_class uuid, p_version uuid, p_mode text, p_settings jsonb) TO authenticated;

comment on function public.fc_classes_create_class_assignment(p_class uuid, p_version uuid, p_mode text, p_settings jsonb) is '
domain: classes
primary_entity: class_assignment
purpose: Create class assignment
reads: exam_versions, exams
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_list_exams_page(p_search text DEFAULT NULL::text, p_state text DEFAULT NULL::text, p_sort text DEFAULT 'updated_desc'::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0, p_kind text DEFAULT NULL::text) RETURNS TABLE(id uuid, code text, title text, status text, kind text, format_name text, blueprint_id uuid, blueprint_version integer, group_count bigint, live_version integer, version_count bigint, updated_at timestamp with time zone, deleted_at timestamp with time zone, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'updated_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_content_editor();
  if v_sort not in ('updated_asc', 'updated_desc', 'title_asc', 'title_desc', 'groups_asc', 'groups_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_state is not null and p_state not in ('draft', 'live', 'deleted') then
    raise exception 'unknown state' using errcode = '22023';
  end if;
  if p_kind is not null and p_kind not in ('test', 'practice') then
    raise exception 'unknown kind' using errcode = '22023';
  end if;
  return query
  with rows as (
    select e.id, e.code, e.title, e.status, e.kind, f.name as format_name, b.id as blueprint_id, b.version as blueprint_version,
      (select count(*) from public.exam_items i where i.exam_id = e.id) as group_count,
      (select v.version from public.exam_versions v where v.exam_id = e.id and v.unpublished_at is null) as live_version,
      (select count(*) from public.exam_versions v where v.exam_id = e.id and not v.trial) as version_count,
      e.updated_at, e.deleted_at
    from public.exams e
    join public.exam_blueprints b on b.id = e.blueprint_id
    join public.exam_formats f on f.id = b.format_id
    -- System exams only: a teacher's own exams are listed by my_list_exams, to them alone.
    where e.owner_user_id is null and e.owner_org_id is null
  )
  select r.id, r.code, r.title, r.status, r.kind, r.format_name, r.blueprint_id, r.blueprint_version, r.group_count, r.live_version, r.version_count, r.updated_at, r.deleted_at, count(*) over ()
  from rows r
  where (coalesce(p_search, '') = '' or r.title ilike v_like or r.code ilike v_like)
    -- A deleted exam (soft delete) is listed only under the "deleted" state; the other states never show it.
    and ((coalesce(p_state, '') = 'deleted') = (r.deleted_at is not null))
    and (p_state is null or p_state = 'deleted' or (p_state = 'live') = (r.live_version is not null))
    and (p_kind is null or r.kind = p_kind)
  order by
    case when v_sort = 'updated_asc' then r.updated_at end asc,
    case when v_sort = 'title_asc' then lower(r.title) end asc,
    case when v_sort = 'title_desc' then lower(r.title) end desc,
    case when v_sort = 'groups_asc' then r.group_count end asc,
    case when v_sort = 'groups_desc' then r.group_count end desc,
    r.updated_at desc, r.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_exams_page(p_search text, p_state text, p_sort text, p_limit integer, p_offset integer, p_kind text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_exams_page(p_search text, p_state text, p_sort text, p_limit integer, p_offset integer, p_kind text) TO authenticated;

comment on function public.fc_exams_list_exams_page(p_search text, p_state text, p_sort text, p_limit integer, p_offset integer, p_kind text) is '
domain: exams
primary_entity: exams
purpose: List the system exams a page at a time (search by title or code, draft, live or deleted filter, test or practice filter, whitelisted sort), each row with the total of the filtered set
reads: exam_items, exam_versions, exams, exam_blueprints, exam_formats
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_list_published_exams(p_format uuid, p_limit integer DEFAULT 30, p_offset integer DEFAULT 0) RETURNS TABLE(exam_id uuid, version_id uuid, version integer, code text, title text, kind text, published_at timestamp with time zone, sections jsonb, features jsonb, question_count bigint, my_attempts bigint, my_best_score integer, my_best_max integer, my_open_attempts bigint, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return query
  select v.exam_id, v.id, v.version, v.snapshot -> 'exam' ->> 'code', v.snapshot -> 'exam' ->> 'title',
    -- TPK-KIND-01: versions published before the split carry no kind and are tests.
    coalesce(v.snapshot -> 'exam' ->> 'kind', 'test'), v.published_at,
    v.snapshot -> 'sections', public.fc_exams_get_version_features(v.id),
    v.total_questions::bigint,
    mine.attempts, best.total_score, best.max_score, mine.open_attempts,
    count(*) over ()
  from public.exam_versions v
  join public.exam_blueprints b on b.id = v.blueprint_id
  left join lateral (
    select count(*) as attempts, count(*) filter (where a.status = 'in_progress') as open_attempts
    from public.exam_attempts a join public.exam_versions x on x.id = a.version_id
    where a.user_id = (select auth.uid()) and x.exam_id = v.exam_id and not a.trial
  ) mine on true
  left join lateral (
    select r.total_score, r.max_score
    from public.exam_attempts a join public.exam_versions x on x.id = a.version_id join public.exam_results r on r.attempt_id = a.id
    where a.user_id = (select auth.uid()) and x.exam_id = v.exam_id and a.mode = 'mock' and a.skill is null and not a.trial
    order by r.total_score desc, a.submitted_at desc limit 1
  ) best on true
  where v.unpublished_at is null and b.format_id = p_format
  order by v.published_at desc, v.id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_published_exams(p_format uuid, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_published_exams(p_format uuid, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_exams_list_published_exams(p_format uuid, p_limit integer, p_offset integer) is '
domain: exams
primary_entity: published_exams
purpose: List published exams
reads: exam_versions, exam_blueprints, exam_attempts, exam_results
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_get_authoring(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_section public.exam_blueprint_sections;
  v_offset integer;
begin
  perform public.fc_exams_assert_exam_writable(p_id);
  select * into v_exam from public.exams where id = p_id;
  v_section := public.fc_exams_get_section(p_id);
  -- Numbers are the paper's: an exam counts its questions from 1, the paper from the section's first number (TOPIK I reading: 31).
  v_offset := v_section.first_number - 1;
  return jsonb_build_object(
    'exam', jsonb_build_object(
      'id', v_exam.id, 'title', v_exam.title, 'code', v_exam.code, 'status', v_exam.status, 'audio_mode', v_exam.audio_mode,
      'audio_media', public.fc_exams_get_authoring_media(v_exam.audio_media_id),
      'personal', v_exam.owner_user_id is not null or v_exam.owner_org_id is not null,
      -- TPK-KIND-03: the kind, and whether it is locked (a version was published once).
      'kind', v_exam.kind,
      'kind_locked', exists (select 1 from public.exam_versions v where v.exam_id = v_exam.id and not v.trial)),
    'frame', (
      select jsonb_build_object(
        'format_code', f.code, 'format_name', f.name, 'skill', v_section.skill, 'question_count', v_section.question_count,
        'duration_seconds', v_section.duration_seconds, 'max_score', v_section.max_score, 'points', to_jsonb(v_section.points), 'first_number', v_section.first_number)
      from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id where b.id = v_exam.blueprint_id),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', g.id, 'template_group_id', g.template_group_id, 'position', i.position,
          'template', (
            select jsonb_build_object(
              'label', tg.label, 'question_count', tg.question_count, 'has_passage', tg.has_passage, 'has_passage_image', tg.has_passage_image,
              'has_transcript', tg.has_transcript, 'question_content', tg.question_content,
              'question_contents', to_jsonb(tg.question_contents), 'has_example', tg.has_example, 'instruction', tg.instruction)
            from public.exam_blueprint_groups tg where tg.id = g.template_group_id),
          'first_number', v_offset + 1 + coalesce((
            select count(*) from public.exam_items pi join public.questions pq on pq.group_id = pi.group_id
            where pi.exam_id = p_id and pi.position < i.position and pq.status <> 'retired'), 0),
          'instruction', g.instruction, 'example', g.example, 'body', g.body, 'transcript', g.transcript,
          'media', public.fc_exams_get_authoring_media(g.media_id), 'audio_start_ms', g.audio_start_ms,
          'option_kind', g.option_kind, 'option_columns', g.option_columns, 'prompt_mode', g.prompt_mode, 'source_id', g.source_id,
          'questions', coalesce((
            select jsonb_agg(jsonb_build_object(
                'id', q.id, 'number', v_offset + public.fc_exams_get_question_number(p_id, q.id), 'type', q.type, 'prompt', q.prompt,
                'stem_boxes', to_jsonb(q.stem_boxes), 'media', public.fc_exams_get_authoring_media(q.media_id), 'points', q.points,
                'options', coalesce((
                  select jsonb_agg(jsonb_build_object('body', o.body, 'media', public.fc_exams_get_authoring_media(o.media_id)) order by o.position)
                  from public.question_options o where o.question_id = q.id), '[]'::jsonb),
                'correct', case when q.type = 'mcq' then k.correct end,
                'accepted', case when q.type = 'fill' then k.correct end,
                'explanation', coalesce(k.explanation, ''),
                'tag_ids', coalesce((select jsonb_agg(t.tag_id order by t.tag_id) from public.question_tags t where t.question_id = q.id), '[]'::jsonb))
              order by q.position)
            from public.questions q left join public.question_answer_keys k on k.question_id = q.id
            where q.group_id = g.id and q.status <> 'retired'), '[]'::jsonb))
        order by i.position)
      from public.exam_items i join public.question_groups g on g.id = i.group_id
      where i.exam_id = p_id), '[]'::jsonb));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_authoring(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_authoring(p_id uuid) TO authenticated;

comment on function public.fc_exams_get_authoring(p_id uuid) is '
domain: exams
primary_entity: authoring
purpose: Get authoring
reads: exams, exam_blueprints, exam_formats, exam_items, questions, question_options, question_tags, question_answer_keys, question_groups
writes: none
access: authenticated
sync_impact: none
';

