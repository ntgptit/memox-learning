-- WBS-EXM-P2-03: the learner's Mistake Vault (spaced review of exam questions answered wrong or left blank) and exam targets
-- (target level or score, exam date, daily minutes per exam format). Both tables are synced to the device in stream user_exams and
-- written only through the four routines below (the PowerSync connector uploads local edits through them); clients have no
-- privilege on the tables. The server derives exam_id and skill of a vault entry from the version and its question index.
-- Rollback plan: alter publication powersync drop table public.exam_mistake_vault, public.exam_targets (after the sync config stops
-- selecting them), drop function public.fc_exams_upsert_mistake_vault(jsonb), public.fc_exams_delete_mistake_vault(uuid),
-- public.fc_exams_save_target(jsonb), public.fc_exams_delete_target(uuid); drop table public.exam_mistake_vault, public.exam_targets;

CREATE TABLE public.exam_mistake_vault (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    version_id uuid NOT NULL REFERENCES public.exam_versions(id) ON DELETE CASCADE,
    question_ref text NOT NULL,
    skill text NOT NULL,
    box smallint DEFAULT 1 NOT NULL,
    wrong_count integer DEFAULT 1 NOT NULL,
    streak integer DEFAULT 0 NOT NULL,
    next_review_at timestamp with time zone DEFAULT now() NOT NULL,
    last_wrong_at timestamp with time zone DEFAULT now() NOT NULL,
    last_reviewed_at timestamp with time zone,
    mastered_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_mistake_vault_question_ref_check CHECK (octet_length(question_ref) BETWEEN 1 AND 64),
    CONSTRAINT exam_mistake_vault_skill_check CHECK (skill = ANY (ARRAY['listening'::text, 'reading'::text])),
    CONSTRAINT exam_mistake_vault_box_check CHECK (box BETWEEN 1 AND 5),
    CONSTRAINT exam_mistake_vault_wrong_count_check CHECK (wrong_count >= 0),
    CONSTRAINT exam_mistake_vault_streak_check CHECK (streak >= 0)
);

CREATE UNIQUE INDEX exam_mistake_vault_user_question_idx ON public.exam_mistake_vault USING btree (user_id, version_id, question_ref);
CREATE INDEX exam_mistake_vault_exam_idx ON public.exam_mistake_vault USING btree (exam_id);
CREATE INDEX exam_mistake_vault_version_idx ON public.exam_mistake_vault USING btree (version_id);

COMMENT ON TABLE public.exam_mistake_vault IS 'Exam questions a learner answered wrong or left blank, reviewed on a 5-box schedule (WBS-EXM-P2-03). Written only by fc_exams_upsert_mistake_vault and fc_exams_delete_mistake_vault; the newest updated_at wins.';
COMMENT ON COLUMN public.exam_mistake_vault.box IS 'Review box 1..5; the device sets the next review 1, 3, 7, 14 or 30 days ahead.';
COMMENT ON COLUMN public.exam_mistake_vault.mastered_at IS 'When the learner mastered the question (box 4 or more and 3 right answers in a row); null while still active.';

ALTER TABLE public.exam_mistake_vault ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.exam_mistake_vault FROM PUBLIC, anon, authenticated;

CREATE TABLE public.exam_targets (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    format_id uuid NOT NULL REFERENCES public.exam_formats(id) ON DELETE CASCADE,
    target_level integer NOT NULL,
    target_score integer,
    exam_date date,
    daily_minutes integer DEFAULT 15 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_targets_target_level_check CHECK (target_level BETWEEN 1 AND 20),
    CONSTRAINT exam_targets_target_score_check CHECK (target_score IS NULL OR target_score >= 0),
    CONSTRAINT exam_targets_daily_minutes_check CHECK (daily_minutes BETWEEN 5 AND 180)
);

CREATE UNIQUE INDEX exam_targets_user_format_idx ON public.exam_targets USING btree (user_id, format_id);
CREATE INDEX exam_targets_format_idx ON public.exam_targets USING btree (format_id);

COMMENT ON TABLE public.exam_targets IS 'A learner''s goal for one exam format: target level or score, exam date and daily study minutes (WBS-EXM-P2-03). Written only by fc_exams_save_target and fc_exams_delete_target; the newest updated_at wins.';

ALTER TABLE public.exam_targets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.exam_targets FROM PUBLIC, anon, authenticated;

alter publication powersync add table public.exam_mistake_vault, public.exam_targets;

-- The PowerSync replication role reads every table of the publication (see 20261207160000_add_powersync_select_grants.sql).
do $$
declare
  v_role name;
begin
  for v_role in select r.rolname from pg_roles r where r.rolname like 'powersync\_%' loop
    execute format('grant select on table public.exam_mistake_vault to %I', v_role);
    execute format('grant select on table public.exam_targets to %I', v_role);
  end loop;
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_upsert_mistake_vault(p_entry jsonb) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
  v_version uuid;
  v_ref text;
  v_exam uuid;
  v_skill text;
  v_box integer;
  v_wrong integer;
  v_streak integer;
  v_updated timestamptz;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_entry is null or jsonb_typeof(p_entry) <> 'object' then
    raise exception 'a mistake entry is an object' using errcode = '22023';
  end if;
  v_id := nullif(p_entry->>'id', '')::uuid;
  v_version := nullif(p_entry->>'version_id', '')::uuid;
  v_ref := p_entry->>'question_ref';
  if v_id is null or v_version is null or v_ref is null then
    raise exception 'a mistake entry names its id, version and question' using errcode = '22023';
  end if;
  select v.exam_id into v_exam from public.exam_versions v where v.id = v_version and not v.trial;
  select q.skill into v_skill from public.exam_version_index q where q.version_id = v_version and q.ref = v_ref;
  if v_exam is null or v_skill is null then
    raise exception 'unknown question' using errcode = '22023';
  end if;
  v_box := coalesce((p_entry->>'box')::integer, 1);
  v_wrong := coalesce((p_entry->>'wrong_count')::integer, 1);
  v_streak := coalesce((p_entry->>'streak')::integer, 0);
  if v_box not between 1 and 5 or v_wrong < 0 or v_streak < 0 then
    raise exception 'the box is 1 to 5 and the counters are never negative' using errcode = '22023';
  end if;
  v_updated := least(coalesce((p_entry->>'updated_at')::timestamptz, now()), now());
  insert into public.exam_mistake_vault as m (id, user_id, exam_id, version_id, question_ref, skill, box, wrong_count, streak, next_review_at, last_wrong_at, last_reviewed_at, mastered_at, created_at, updated_at)
  values (
    v_id, v_user, v_exam, v_version, v_ref, v_skill, v_box, v_wrong, v_streak,
    coalesce((p_entry->>'next_review_at')::timestamptz, now()),
    coalesce((p_entry->>'last_wrong_at')::timestamptz, now()),
    (p_entry->>'last_reviewed_at')::timestamptz,
    (p_entry->>'mastered_at')::timestamptz,
    least(coalesce((p_entry->>'created_at')::timestamptz, now()), now()),
    v_updated)
  on conflict (user_id, version_id, question_ref) do update set
    box = excluded.box,
    wrong_count = excluded.wrong_count,
    streak = excluded.streak,
    next_review_at = excluded.next_review_at,
    last_wrong_at = excluded.last_wrong_at,
    last_reviewed_at = excluded.last_reviewed_at,
    mastered_at = excluded.mastered_at,
    updated_at = excluded.updated_at
  where m.updated_at <= excluded.updated_at;
  return 'saved';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_upsert_mistake_vault(p_entry jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_upsert_mistake_vault(p_entry jsonb) TO authenticated;

comment on function public.fc_exams_upsert_mistake_vault(p_entry jsonb) is '
domain: exams
primary_entity: mistake_vault
purpose: Upsert mistake vault entry
reads: exam_versions, exam_version_index, exam_mistake_vault
writes: exam_mistake_vault
access: authenticated
sync_impact: exam_mistake_vault
';

CREATE OR REPLACE FUNCTION public.fc_exams_delete_mistake_vault(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  delete from public.exam_mistake_vault m where m.id = p_id and m.user_id = (select auth.uid());
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_delete_mistake_vault(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_delete_mistake_vault(p_id uuid) TO authenticated;

comment on function public.fc_exams_delete_mistake_vault(p_id uuid) is '
domain: exams
primary_entity: mistake_vault
purpose: Delete mistake vault entry
reads: exam_mistake_vault
writes: exam_mistake_vault
access: authenticated
sync_impact: exam_mistake_vault
';

CREATE OR REPLACE FUNCTION public.fc_exams_save_target(p_target jsonb) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
  v_format uuid;
  v_level integer;
  v_score integer;
  v_minutes integer;
  v_updated timestamptz;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_target is null or jsonb_typeof(p_target) <> 'object' then
    raise exception 'an exam target is an object' using errcode = '22023';
  end if;
  v_id := nullif(p_target->>'id', '')::uuid;
  v_format := nullif(p_target->>'format_id', '')::uuid;
  if v_id is null or v_format is null or not exists (select 1 from public.exam_formats f where f.id = v_format) then
    raise exception 'unknown exam format' using errcode = '22023';
  end if;
  v_level := (p_target->>'target_level')::integer;
  v_score := (p_target->>'target_score')::integer;
  v_minutes := coalesce((p_target->>'daily_minutes')::integer, 15);
  if v_level is null or v_level not between 1 and 20 then
    raise exception 'the target level is 1 to 20' using errcode = '22023';
  end if;
  if v_score is not null and v_score < 0 then
    raise exception 'the target score is never negative' using errcode = '22023';
  end if;
  if v_minutes not between 5 and 180 then
    raise exception 'the daily minutes are 5 to 180' using errcode = '22023';
  end if;
  v_updated := least(coalesce((p_target->>'updated_at')::timestamptz, now()), now());
  insert into public.exam_targets as t (id, user_id, format_id, target_level, target_score, exam_date, daily_minutes, updated_at)
  values (v_id, v_user, v_format, v_level, v_score, (p_target->>'exam_date')::date, v_minutes, v_updated)
  on conflict (user_id, format_id) do update set
    target_level = excluded.target_level,
    target_score = excluded.target_score,
    exam_date = excluded.exam_date,
    daily_minutes = excluded.daily_minutes,
    updated_at = excluded.updated_at
  where t.updated_at <= excluded.updated_at;
  return 'saved';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_target(p_target jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_target(p_target jsonb) TO authenticated;

comment on function public.fc_exams_save_target(p_target jsonb) is '
domain: exams
primary_entity: target
purpose: Save exam target
reads: exam_formats, exam_targets
writes: exam_targets
access: authenticated
sync_impact: exam_targets
';

CREATE OR REPLACE FUNCTION public.fc_exams_delete_target(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  delete from public.exam_targets t where t.id = p_id and t.user_id = (select auth.uid());
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_delete_target(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_delete_target(p_id uuid) TO authenticated;

comment on function public.fc_exams_delete_target(p_id uuid) is '
domain: exams
primary_entity: target
purpose: Delete exam target
reads: exam_targets
writes: exam_targets
access: authenticated
sync_impact: exam_targets
';
