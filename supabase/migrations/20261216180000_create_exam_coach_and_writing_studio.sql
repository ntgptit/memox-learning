-- WBS-EXM-P3-03 and WBS-EXM-P3-05: the distractor-aware AI exam coach (answer cache and weekly usage of the Edge Function
-- exam-coach) and the TOPIK II writing studio (prompts 51..54, learner submissions with an AI rubric and a teacher override).
-- None of the four tables is synced to the device. Clients have no privilege on them: learners go through the routines below,
-- the Edge Function exam-coach reads and writes the cache, the usage and the AI rubric with the service role.
-- Rollback plan: drop function public.fc_exams_get_coach_quota(), public.fc_exams_check_coach_access(uuid, text),
-- public.fc_exams_list_writing_prompts(uuid), public.fc_exams_save_writing_submission(jsonb),
-- public.fc_exams_list_my_writing_submissions(uuid), public.fc_exams_teacher_grade_writing(uuid, integer, text),
-- public.fc_exams_get_writing_submission_json(public.exam_writing_submissions);
-- drop table public.exam_writing_submissions, public.exam_writing_prompts, public.exam_coach_usage, public.exam_coach_cache;

CREATE TABLE public.exam_coach_cache (
    version_id uuid NOT NULL REFERENCES public.exam_versions(id) ON DELETE CASCADE,
    question_ref text NOT NULL,
    answer_fingerprint text NOT NULL,
    locale text NOT NULL,
    payload jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_coach_cache_pkey PRIMARY KEY (version_id, question_ref, answer_fingerprint, locale),
    CONSTRAINT exam_coach_cache_locale_check CHECK (locale = ANY (ARRAY['vi'::text, 'en'::text, 'ko'::text])),
    CONSTRAINT exam_coach_cache_question_ref_check CHECK (octet_length(question_ref) BETWEEN 1 AND 64),
    CONSTRAINT exam_coach_cache_fingerprint_check CHECK (octet_length(answer_fingerprint) BETWEEN 1 AND 128),
    CONSTRAINT exam_coach_cache_payload_check CHECK (jsonb_typeof(payload) = 'object')
);

COMMENT ON TABLE public.exam_coach_cache IS 'AI coach explanations of one wrong answer to one exam question, per locale (WBS-EXM-P3-03): payload {whyWrong, keyClue, studyTip, vocabulary[{term, meaning}]}. Read and written only by the Edge Function exam-coach (service role); a hit costs no model call.';

ALTER TABLE public.exam_coach_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.exam_coach_cache FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.exam_coach_cache TO service_role;

CREATE TABLE public.exam_coach_usage (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    feature text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_coach_usage_feature_check CHECK (feature = ANY (ARRAY['coach'::text, 'writing'::text]))
);

CREATE INDEX exam_coach_usage_user_feature_idx ON public.exam_coach_usage USING btree (user_id, feature, created_at DESC);

COMMENT ON TABLE public.exam_coach_usage IS 'One row per AI coach explanation or AI writing feedback generated for a learner (WBS-EXM-P3-03); fc_exams_get_coach_quota counts the last 7 days against the free weekly limits. Written only by the Edge Function exam-coach (service role).';

ALTER TABLE public.exam_coach_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.exam_coach_usage FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.exam_coach_usage TO service_role;

CREATE TABLE public.exam_writing_prompts (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    format_id uuid REFERENCES public.exam_formats(id) ON DELETE SET NULL,
    task_number smallint NOT NULL,
    title text NOT NULL,
    prompt text NOT NULL,
    chart_data jsonb,
    min_chars integer DEFAULT 200 NOT NULL,
    max_chars integer DEFAULT 300 NOT NULL,
    sample_band_5 text DEFAULT ''::text NOT NULL,
    sample_band_6 text DEFAULT ''::text NOT NULL,
    published boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_writing_prompts_task_number_check CHECK (task_number = ANY (ARRAY[51, 52, 53, 54])),
    CONSTRAINT exam_writing_prompts_chars_check CHECK (min_chars >= 0 AND max_chars >= min_chars AND max_chars <= 2000)
);

CREATE INDEX exam_writing_prompts_format_idx ON public.exam_writing_prompts USING btree (format_id);

COMMENT ON TABLE public.exam_writing_prompts IS 'TOPIK II writing tasks 51..54 with their character target and band 5/6 samples (WBS-EXM-P3-05). Learners read the published ones through fc_exams_list_writing_prompts.';

ALTER TABLE public.exam_writing_prompts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.exam_writing_prompts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.exam_writing_prompts TO service_role;

CREATE TABLE public.exam_writing_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    prompt_id uuid NOT NULL REFERENCES public.exam_writing_prompts(id) ON DELETE CASCADE,
    assignment_id uuid REFERENCES public.class_assignments(id) ON DELETE SET NULL,
    body text NOT NULL,
    char_count integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    ai_rubric jsonb,
    teacher_score integer,
    teacher_feedback text,
    teacher_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    submitted_at timestamp with time zone,
    graded_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_writing_submissions_body_check CHECK (char_length(body) <= 2000),
    CONSTRAINT exam_writing_submissions_status_check CHECK (status = ANY (ARRAY['draft'::text, 'submitted'::text, 'graded'::text])),
    CONSTRAINT exam_writing_submissions_teacher_score_check CHECK (teacher_score IS NULL OR teacher_score BETWEEN 0 AND 50),
    CONSTRAINT exam_writing_submissions_char_count_check CHECK (char_count >= 0)
);

CREATE INDEX exam_writing_submissions_user_idx ON public.exam_writing_submissions USING btree (user_id, prompt_id, updated_at DESC);
CREATE INDEX exam_writing_submissions_prompt_idx ON public.exam_writing_submissions USING btree (prompt_id);
CREATE INDEX exam_writing_submissions_assignment_idx ON public.exam_writing_submissions USING btree (assignment_id);
CREATE INDEX exam_writing_submissions_teacher_idx ON public.exam_writing_submissions USING btree (teacher_id);

COMMENT ON TABLE public.exam_writing_submissions IS 'A learner''s TOPIK II writing (WBS-EXM-P3-05): draft, submitted, then graded by a teacher (teacher_score 0..50 overrides the AI rubric). Written by fc_exams_save_writing_submission and fc_exams_teacher_grade_writing; ai_rubric by the Edge Function exam-coach.';
COMMENT ON COLUMN public.exam_writing_submissions.char_count IS 'Characters of body without line breaks, counted by the server (spaces count, as on the TOPIK answer sheet).';

ALTER TABLE public.exam_writing_submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.exam_writing_submissions FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE (ai_rubric) ON TABLE public.exam_writing_submissions TO service_role;

CREATE OR REPLACE FUNCTION public.fc_exams_get_coach_quota() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_premium boolean;
  v_coach integer;
  v_writing integer;
  v_coach_limit constant integer := 3;
  v_writing_limit constant integer := 1;
begin
  perform public.fc_accounts_assert_signed_in();
  select coalesce(p.is_premium, false) into v_premium from public.fc_wallet_get_premium_state(v_user) p;
  select count(*) filter (where u.feature = 'coach'), count(*) filter (where u.feature = 'writing')
  into v_coach, v_writing
  from public.exam_coach_usage u
  where u.user_id = v_user and u.created_at > now() - interval '7 days';
  return jsonb_build_object(
    'isPremium', coalesce(v_premium, false),
    'coachWeeklyLimit', v_coach_limit,
    'writingWeeklyLimit', v_writing_limit,
    'coachUsed', v_coach,
    'writingUsed', v_writing,
    'coachRemaining', case when coalesce(v_premium, false) then null else greatest(v_coach_limit - v_coach, 0) end,
    'writingRemaining', case when coalesce(v_premium, false) then null else greatest(v_writing_limit - v_writing, 0) end
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_coach_quota() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_coach_quota() TO authenticated;

comment on function public.fc_exams_get_coach_quota() is '
domain: exams
primary_entity: coach_quota
purpose: Get the weekly AI coach and writing feedback quota of the signed-in learner
reads: exam_coach_usage, coin_wallets, premium_entitlements
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_check_coach_access(p_attempt_id uuid, p_question_ref text) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts;
  v_answer public.exam_attempt_answers;
  v_question record;
  v_transcript text := '';
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_attempt from public.exam_attempts a where a.id = p_attempt_id and a.user_id = (select auth.uid());
  if not found then
    raise exception 'unknown attempt' using errcode = '22023';
  end if;
  select q.ref, q.group_ref, q.type, q.skill, k.keys -> q.ref -> 'correct' as correct, coalesce(k.keys -> q.ref ->> 'explanation', '') as explanation
  into v_question
  from public.exam_version_index q join public.exam_version_keys k on k.version_id = q.version_id
  where q.version_id = v_attempt.version_id and q.ref = p_question_ref;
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
purpose: Check that the signed-in learner may see the AI coach for a question (own attempt, submitted or the question already checked) and return its key, explanation, transcript and answer
reads: exam_attempts, exam_attempt_answers, exam_version_index, exam_version_keys, exam_version_transcripts, exam_versions
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_list_writing_prompts(p_format_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'formatId', p.format_id, 'taskNumber', p.task_number, 'title', p.title, 'prompt', p.prompt,
      'chartData', p.chart_data, 'minChars', p.min_chars, 'maxChars', p.max_chars,
      'sampleBand5', p.sample_band_5, 'sampleBand6', p.sample_band_6, 'createdAt', p.created_at
    ) order by p.task_number, p.created_at, p.id)
    from public.exam_writing_prompts p
    where p.published and (p_format_id is null or p.format_id = p_format_id)
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_writing_prompts(p_format_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_writing_prompts(p_format_id uuid) TO authenticated;

comment on function public.fc_exams_list_writing_prompts(p_format_id uuid) is '
domain: exams
primary_entity: writing_prompt
purpose: List the published TOPIK II writing prompts, optionally of one exam format
reads: exam_writing_prompts
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_get_writing_submission_json(p_submission public.exam_writing_submissions) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'id', p_submission.id, 'promptId', p_submission.prompt_id, 'assignmentId', p_submission.assignment_id,
    'body', p_submission.body, 'charCount', p_submission.char_count, 'status', p_submission.status,
    'aiRubric', p_submission.ai_rubric, 'teacherScore', p_submission.teacher_score, 'teacherFeedback', p_submission.teacher_feedback,
    'teacherId', p_submission.teacher_id, 'submittedAt', p_submission.submitted_at, 'gradedAt', p_submission.graded_at,
    'updatedAt', p_submission.updated_at
  )
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_writing_submission_json(p_submission public.exam_writing_submissions) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_writing_submission_json(p_submission public.exam_writing_submissions) is '
domain: exams
primary_entity: writing_submission
purpose: Get the JSON of a writing submission
reads: none
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_save_writing_submission(p_submission jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
  v_prompt uuid;
  v_assignment uuid;
  v_body text;
  v_submit boolean;
  v_count integer;
  v_row public.exam_writing_submissions;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_submission is null or jsonb_typeof(p_submission) <> 'object' then
    raise exception 'a writing submission is an object' using errcode = '22023';
  end if;
  v_id := nullif(p_submission->>'id', '')::uuid;
  v_prompt := nullif(p_submission->>'prompt_id', '')::uuid;
  v_assignment := nullif(p_submission->>'assignment_id', '')::uuid;
  v_body := replace(coalesce(p_submission->>'body', ''), E'\r', '');
  v_submit := coalesce((p_submission->>'submit')::boolean, false);
  if char_length(v_body) > 2000 then
    raise exception 'a writing submission holds at most 2000 characters' using errcode = '22023';
  end if;
  if v_prompt is null or not exists (select 1 from public.exam_writing_prompts p where p.id = v_prompt and p.published) then
    raise exception 'unknown writing prompt' using errcode = '22023';
  end if;
  if v_assignment is not null and not exists (
    select 1 from public.class_assignments a
    join public.class_members m on m.class_id = a.class_id and m.user_id = v_user and m.left_at is null
    where a.id = v_assignment
  ) then
    raise exception 'unknown assignment' using errcode = '22023';
  end if;
  if v_submit and btrim(v_body) = '' then
    raise exception 'write something before submitting' using errcode = '22023';
  end if;
  v_count := char_length(replace(v_body, E'\n', ''));
  if v_id is not null then
    select * into v_row from public.exam_writing_submissions s where s.id = v_id for update;
    if v_row.id is not null and v_row.user_id <> v_user then
      raise exception 'unknown writing submission' using errcode = '22023';
    end if;
  end if;
  if v_row.id is null then
    insert into public.exam_writing_submissions (id, user_id, prompt_id, assignment_id, body, char_count, status, submitted_at, updated_at)
    values (coalesce(v_id, gen_random_uuid()), v_user, v_prompt, v_assignment, v_body, v_count,
      case when v_submit then 'submitted' else 'draft' end, case when v_submit then now() end, now())
    returning * into v_row;
  else
    if v_row.status <> 'draft' then
      raise exception 'a submitted writing can no longer change' using errcode = '55000';
    end if;
    update public.exam_writing_submissions s set
      prompt_id = v_prompt, assignment_id = v_assignment, body = v_body, char_count = v_count,
      status = case when v_submit then 'submitted' else 'draft' end,
      submitted_at = case when v_submit then now() end,
      updated_at = now()
    where s.id = v_row.id
    returning * into v_row;
  end if;
  return public.fc_exams_get_writing_submission_json(v_row);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_writing_submission(p_submission jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_writing_submission(p_submission jsonb) TO authenticated;

comment on function public.fc_exams_save_writing_submission(p_submission jsonb) is '
domain: exams
primary_entity: writing_submission
purpose: Save a draft or submit a TOPIK II writing submission of the signed-in learner; the server counts the characters
reads: exam_writing_prompts, class_assignments, class_members, exam_writing_submissions
writes: exam_writing_submissions
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_list_my_writing_submissions(p_prompt_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return coalesce((
    select jsonb_agg(public.fc_exams_get_writing_submission_json(s) order by s.updated_at desc, s.id)
    from public.exam_writing_submissions s
    where s.user_id = (select auth.uid()) and (p_prompt_id is null or s.prompt_id = p_prompt_id)
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_my_writing_submissions(p_prompt_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_my_writing_submissions(p_prompt_id uuid) TO authenticated;

comment on function public.fc_exams_list_my_writing_submissions(p_prompt_id uuid) is '
domain: exams
primary_entity: writing_submission
purpose: List the writing submissions of the signed-in learner, optionally of one prompt
reads: exam_writing_submissions
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_teacher_grade_writing(p_submission_id uuid, p_score integer, p_feedback text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_row public.exam_writing_submissions;
  v_class uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_row from public.exam_writing_submissions s where s.id = p_submission_id for update;
  if not found then
    raise exception 'unknown writing submission' using errcode = '22023';
  end if;
  select a.class_id into v_class from public.class_assignments a where a.id = v_row.assignment_id;
  if not (public.fc_accounts_check_permission('exams.edit') or (v_class is not null and public.fc_classes_check_class_teacher(v_class))) then
    raise exception 'not allowed to grade this writing' using errcode = '42501';
  end if;
  if v_row.status = 'draft' then
    raise exception 'a draft cannot be graded' using errcode = '55000';
  end if;
  if p_score is null or p_score not between 0 and 50 then
    raise exception 'the score is 0 to 50' using errcode = '22023';
  end if;
  if char_length(coalesce(p_feedback, '')) > 2000 then
    raise exception 'the feedback holds at most 2000 characters' using errcode = '22023';
  end if;
  update public.exam_writing_submissions s set
    teacher_score = p_score, teacher_feedback = nullif(btrim(coalesce(p_feedback, '')), ''), teacher_id = (select auth.uid()),
    status = 'graded', graded_at = now(), updated_at = now()
  where s.id = v_row.id
  returning * into v_row;
  return public.fc_exams_get_writing_submission_json(v_row);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_teacher_grade_writing(p_submission_id uuid, p_score integer, p_feedback text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_teacher_grade_writing(p_submission_id uuid, p_score integer, p_feedback text) TO authenticated;

comment on function public.fc_exams_teacher_grade_writing(p_submission_id uuid, p_score integer, p_feedback text) is '
domain: exams
primary_entity: writing_submission
purpose: Grade a submitted writing as the teacher of its assignment class or an exam editor (teacher override of the AI rubric)
reads: exam_writing_submissions, class_assignments, classes, class_members, org_members, permissions, user_roles, role_permissions
writes: exam_writing_submissions
access: authenticated
sync_impact: none
';
