-- Admin support view of an organisation (WBS-EDU-BE-024, migration 20261114180000_edu_admin_org_view.sql; EDU_PLATFORM E17,
-- EDU-ROLE-04). Run by scripts/test-db.sh with every migration applied.
--   ...91 admin   ...92 owner   ...93 learner   ...94 plain user   ...95 personal teacher

begin;

create schema t;
grant usage on schema t to public;
create function t.expect_error(stmt text, state text) returns void language plpgsql as $$
declare got text;
begin
  begin
    execute stmt;
  exception when others then
    got := sqlstate;
  end;
  if got is distinct from state then
    raise exception 'expected SQLSTATE % but got % for: %', state, coalesce(got, 'success'), stmt;
  end if;
end;
$$;
grant execute on function t.expect_error(text, text) to public;
create function t.views() returns bigint language sql security definer as $$ select count(*) from public.admin_audit_logs where action = 'org.viewed' $$;
grant execute on function t.views() to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000091', 'admin@example.test'), ('00000000-0000-4000-8000-000000000092', 'owner@example.test'),
  ('00000000-0000-4000-8000-000000000093', 'learner@example.test'), ('00000000-0000-4000-8000-000000000094', 'plain@example.test'),
  ('00000000-0000-4000-8000-000000000095', 'teacher@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-000000000091', 'admin'), ('00000000-0000-4000-8000-000000000095', 'teacher');

-- An organisation with one class, a learner and an assignment; a personal class with one too.
insert into public.organizations (id, name) values ('00000000-0000-4000-8000-00000000b001', 'Trung tâm');
insert into public.org_members (org_id, user_id, role) values ('00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-000000000092', 'owner');
insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000f001', 'topik-view', 'pbt', 'TOPIK view');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000f002', '00000000-0000-4000-8000-00000000f001', 1, 'active');
insert into public.exam_scoring_scales (id, blueprint_id) values ('00000000-0000-4000-8000-00000000f003', '00000000-0000-4000-8000-00000000f002');
insert into public.exams (id, code, title, blueprint_id, status, owner_org_id) values
  ('00000000-0000-4000-8000-00000000f004', 'de-tt', 'Đề của trung tâm', '00000000-0000-4000-8000-00000000f002', 'published', '00000000-0000-4000-8000-00000000b001');
insert into public.exam_versions (id, exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds)
values ('00000000-0000-4000-8000-00000000f012', '00000000-0000-4000-8000-00000000f004', 1, '00000000-0000-4000-8000-00000000f002',
  '00000000-0000-4000-8000-00000000f003', '{"exam": {"code": "de-tt", "title": "Đề"}, "groups": []}', '{}', '{}', 1, 1, 60);
insert into public.classes (id, owner_org_id, name, join_code) values ('00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-00000000b001', 'Lớp TT', 'ABCDEFGH');
insert into public.classes (id, owner_user_id, name, join_code) values ('00000000-0000-4000-8000-00000000c002', '00000000-0000-4000-8000-000000000095', 'Lớp riêng', 'ABCDEFGJ');
insert into public.class_members (class_id, user_id, role) values ('00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-000000000093', 'student');
insert into public.class_member_periods (class_id, user_id, role, joined_via, joined_at)
values ('00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-000000000093', 'student', 'code', now() - interval '1 day');
insert into public.class_assignments (id, class_id, version_id, mode, max_attempts, grading_policy, created_by) values
  ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-00000000f012', 'mock', 1, 'first', '00000000-0000-4000-8000-000000000092'),
  ('00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-00000000c002', '00000000-0000-4000-8000-00000000f012', 'mock', 1, 'first', '00000000-0000-4000-8000-000000000095');

set local role authenticated;

-- 1. A plain user, the owner and a teacher cannot use the admin views.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000094', true);
select t.expect_error($q$select public.fc_organizations_get_org('00000000-0000-4000-8000-00000000b001')$q$, '42501');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000092', true);
select t.expect_error($q$select public.fc_organizations_get_org_assignment_results('00000000-0000-4000-8000-00000000a001')$q$, '42501');

-- 2. The admin reads the organisation: members, classes with their assignments, exams; exactly one audit row per call.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000091', true);
do $$
declare v jsonb; v_before bigint := t.views();
begin
  v := public.fc_organizations_get_org('00000000-0000-4000-8000-00000000b001');
  assert t.views() = v_before + 1, 'one audit row';
  assert jsonb_array_length(v -> 'members') = 1 and v -> 'members' -> 0 ->> 'role' = 'owner', 'members';
  assert jsonb_array_length(v -> 'classes') = 1 and jsonb_array_length(v -> 'classes' -> 0 -> 'assignments') = 1, 'classes and assignments';
  assert v -> 'exams' -> 0 ->> 'title' = 'Đề của trung tâm', 'exams';
  perform public.fc_organizations_get_org('00000000-0000-4000-8000-00000000b001');
  assert t.views() = v_before + 2, 'every call is audited';
  v := public.fc_organizations_get_org_assignment_results('00000000-0000-4000-8000-00000000a001');
  assert t.views() = v_before + 3, 'results audited';
  assert jsonb_array_length(v -> 'learners') = 1 and v -> 'learners' -> 0 ->> 'status' = 'not_started', 'the learner of the class';
end $$;
select t.expect_error($q$select public.fc_organizations_get_org(gen_random_uuid())$q$, '22023');
-- A personal class is not organisation data.
select t.expect_error($q$select public.fc_organizations_get_org_assignment_results('00000000-0000-4000-8000-00000000a002')$q$, '22023');

-- 3. E17/EDU-ROLE-04: being an admin gives no right through the teacher functions.
select t.expect_error($q$select public.fc_classes_get_class('00000000-0000-4000-8000-00000000c001')$q$, '42501');
select t.expect_error($q$select public.fc_classes_list_assignment_results('00000000-0000-4000-8000-00000000a001')$q$, '42501');
select t.expect_error($q$select public.fc_classes_get_assignment_results('00000000-0000-4000-8000-00000000a001')$q$, '42501');

-- 4. The owner still reads the results as before.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000092', true);
do $$ begin
  assert jsonb_array_length(public.fc_classes_list_assignment_results('00000000-0000-4000-8000-00000000a001') -> 'learners') = 1, 'owner reads the results';
end $$;

reset role;
rollback;
select 'admin-org-view: ok';
