-- Progress figures of assignments (migration 20261114080000_edu_assignment_progress.sql): the teacher's counts, the learner's
-- attempts left and score. Run by scripts/test-db.sh with every migration applied.
--   ...e1 teacher   ...e2 learner L (two counted attempts)   ...e3 learner M (pending)   ...e4 learner N (nothing)   ...e5 stranger

begin;

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000000e1', 't@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000e2', 'l@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000e3', 'm@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000e4', 'n@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000e5', 's@example.test', '{}');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'teacher');

insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000f001', 'topik-progress', 'pbt', 'TOPIK progress');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000f002', '00000000-0000-4000-8000-00000000f001', 1, 'active');
insert into public.exam_scoring_scales (id, blueprint_id) values ('00000000-0000-4000-8000-00000000f003', '00000000-0000-4000-8000-00000000f002');
insert into public.exams (id, code, title, blueprint_id, status) values
  ('00000000-0000-4000-8000-00000000f004', 'de-progress', 'Đề tiến độ', '00000000-0000-4000-8000-00000000f002', 'published');
insert into public.exam_versions (id, exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions,
  total_score, total_seconds, unpublished_at, trial) values
  ('00000000-0000-4000-8000-00000000f005', '00000000-0000-4000-8000-00000000f004', 1, '00000000-0000-4000-8000-00000000f002',
   '00000000-0000-4000-8000-00000000f003', '{"exam": {"code": "de-progress", "title": "Đề tiến độ"}, "groups": []}', '{}', '{}', 1, 100, 60, null, false);

-- A class with three students, and two counted attempts of L plus a pending one of M on a two-attempt practice assignment.
do $$
declare
  v_class uuid := gen_random_uuid();
  v_version uuid := '00000000-0000-4000-8000-00000000f005';
  v_assignment uuid := gen_random_uuid();
  v_scale uuid;
begin
  if v_version is null then raise exception 'the seed has no published exam version'; end if;
  v_scale := (select scale_id from public.exam_versions where id = v_version);
  insert into public.classes (id, owner_user_id, name, join_code) values (v_class, '00000000-0000-4000-8000-0000000000e1', 'Lớp', 'PRGRS234');
  insert into public.class_members (class_id, user_id, role, joined_at) values
    (v_class, '00000000-0000-4000-8000-0000000000e1', 'teacher', now() - interval '2 days'),
    (v_class, '00000000-0000-4000-8000-0000000000e2', 'student', now() - interval '2 days'),
    (v_class, '00000000-0000-4000-8000-0000000000e3', 'student', now() - interval '2 days'),
    (v_class, '00000000-0000-4000-8000-0000000000e4', 'student', now() - interval '2 days');
  insert into public.class_member_periods (class_id, user_id, role, joined_via, joined_at) values
    (v_class, '00000000-0000-4000-8000-0000000000e1', 'teacher', 'creator', now() - interval '2 days'),
    (v_class, '00000000-0000-4000-8000-0000000000e2', 'student', 'code', now() - interval '2 days'),
    (v_class, '00000000-0000-4000-8000-0000000000e3', 'student', 'code', now() - interval '2 days'),
    (v_class, '00000000-0000-4000-8000-0000000000e4', 'student', 'code', now() - interval '2 days');
  insert into public.class_assignments (id, class_id, version_id, mode, max_attempts, grading_policy, created_by, created_at)
    values (v_assignment, v_class, v_version, 'practice', 2, 'highest', '00000000-0000-4000-8000-0000000000e1', now() - interval '1 day');
  create temporary table ids on commit drop as select v_class as class_id, v_assignment as assignment_id;
  grant select on ids to public;
  insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, submitted_at, assignment_id, assignment_status)
  values
    ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000e2', v_version, 'practice', 'reading', 'submitted', now() - interval '20 hours', now() - interval '19 hours', v_assignment, 'counted'),
    ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000e2', v_version, 'practice', 'reading', 'submitted', now() - interval '10 hours', now() - interval '9 hours', v_assignment, 'counted'),
    ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000e3', v_version, 'practice', 'reading', 'submitted', now() - interval '5 hours', now() - interval '4 hours', v_assignment, 'pending_verification');
  insert into public.exam_results (attempt_id, scale_id, total_score, max_score, correct_count, answered_count, question_count, level, duration_ms, section_scores, detail)
  values
    ('00000000-0000-4000-8000-0000000000a1', v_scale, 40, 100, 4, 10, 10, null, 1000, '[]', '[]'),
    ('00000000-0000-4000-8000-0000000000a2', v_scale, 70, 100, 7, 10, 10, null, 1000, '[]', '[]');
end $$;

set local role authenticated;

-- The teacher sees 3 assigned, 1 done (L), 1 pending (M).
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);
do $$
declare v jsonb := public.fc_classes_list_class_assignments((select class_id from ids)) -> 0;
begin
  if (v ->> 'assigned_count')::int <> 3 or (v ->> 'done_count')::int <> 1 or (v ->> 'pending_count')::int <> 1 then
    raise exception 'teacher progress wrong: %', v;
  end if;
end $$;

-- L has no attempt left and the highest score (70); N has two left and no score.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e2', true);
do $$
declare v jsonb := public.fc_classes_list_my_assignments() -> 0;
begin
  if (v ->> 'counted_attempts')::int <> 2 or (v ->> 'attempts_left')::int <> 0 or (v -> 'score' ->> 'total_score')::int <> 70 then
    raise exception 'learner L wrong: %', v;
  end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e4', true);
do $$
declare v jsonb := public.fc_classes_list_my_assignments() -> 0;
begin
  if (v ->> 'attempts_left')::int <> 2 or v -> 'score' <> 'null'::jsonb then raise exception 'learner N wrong: %', v; end if;
end $$;

-- The helpers are not callable by clients, and a stranger sees no assignment.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e5', true);
do $$
begin
  if jsonb_array_length(public.fc_classes_list_my_assignments()) <> 0 then raise exception 'a stranger sees an assignment'; end if;
  begin
    perform public.fc_classes_get_assignment_learner_score(a, '00000000-0000-4000-8000-0000000000e2') from public.class_assignments a limit 1;
    raise exception 'helper reachable';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
rollback;
select 'assignment-progress: ok';
