-- A suspended organization is read-only and the owner suspends one teacher's teaching (WBS-EDU-BE-022, migration 20261125010000_add_org_suspension_guards.sql;
-- docs/product/features/edu-platform.md E24, E38, ORG-04, EDU-ROLE-05, AC-15, AC-27, AC-29). Run by scripts/test-db.sh with every migration applied.
--   ...91 admin   ...92 owner of O   ...93 teacher T1 (teaches the class C, also has a personal class P)   ...94 teacher T2   ...95 learner L   ...96 learner K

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
create table t.ids (name text primary key, id uuid, token text);
grant all on table t.ids to public;
create function t.id(p text) returns uuid language sql stable as $$ select id from t.ids where name = p $$;
grant execute on function t.id(text) to public;
create function t.as_user(p uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', p::text, true) $$;
grant execute on function t.as_user(uuid) to public;
create function t.mock(p_attempt uuid, p_assignment uuid, p_started timestamptz default '2026-11-14T08:00:00Z') returns jsonb language sql as $$
  select jsonb_build_object('id', p_attempt, 'version_id', '00000000-0000-4000-8000-00000000f012', 'mode', 'mock', 'skill', null,
    'status', 'in_progress', 'started_at', p_started, 'deadline_at', p_started + interval '1 hour', 'submitted_at', null,
    'last_activity_at', p_started, 'answers', '[]'::jsonb, 'assignment_id', p_assignment)
$$;
grant execute on function t.mock(uuid, uuid, timestamptz) to public;
create function t.decided(p_attempt uuid) returns text language sql security definer as $$
  select concat_ws('|', a.assignment_status, a.assignment_note) from public.exam_attempts a where a.id = p_attempt
$$;
grant execute on function t.decided(uuid) to public;
create function t.a(p text) returns uuid language sql immutable as $$ select md5('suspension-attempt:' || p)::uuid $$;
grant execute on function t.a(text) to public;
create function t.audits(p_action text, p_user uuid) returns bigint language sql security definer as $$
  select count(*) from public.admin_audit_logs where action = p_action and target_id = p_user::text
$$;
grant execute on function t.audits(text, uuid) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000091', 'admin@example.test'), ('00000000-0000-4000-8000-000000000092', 'owner@example.test'),
  ('00000000-0000-4000-8000-000000000093', 't1@example.test'), ('00000000-0000-4000-8000-000000000094', 't2@example.test'),
  ('00000000-0000-4000-8000-000000000095', 'l@example.test'), ('00000000-0000-4000-8000-000000000096', 'k@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-000000000091', 'admin'), ('00000000-0000-4000-8000-000000000093', 'teacher');
insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-4000-8000-000000000095', 'Lan'), ('00000000-0000-4000-8000-000000000096', 'Khoa');

insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000f001', 'topik-suspension', 'pbt', 'TOPIK suspension');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000f002', '00000000-0000-4000-8000-00000000f001', 1, 'active');
insert into public.exam_scoring_scales (id, blueprint_id) values ('00000000-0000-4000-8000-00000000f003', '00000000-0000-4000-8000-00000000f002');
insert into public.exams (id, code, title, blueprint_id, status) values
  ('00000000-0000-4000-8000-00000000f004', 'de-suspension', 'Đề đình chỉ', '00000000-0000-4000-8000-00000000f002', 'published');
insert into public.exam_versions (id, exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions,
  total_score, total_seconds, unpublished_at, trial) values
  ('00000000-0000-4000-8000-00000000f012', '00000000-0000-4000-8000-00000000f004', 1, '00000000-0000-4000-8000-00000000f002',
   '00000000-0000-4000-8000-00000000f003', '{"exam": {"code": "de-suspension", "title": "Đề đình chỉ"}, "groups": []}', '{}', '{}', 1, 1, 60, null, false);
insert into t.ids (name) values ('org'), ('class'), ('personal'), ('assignment');

-- 1. The organization, its two teachers, the class C (T1), the personal class P (T1), a learner L who joined long ago, an invite link, an assignment.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-000000000091');
update t.ids set id = public.fc_organizations_create_organization('Trung tâm Hàn ngữ', '00000000-0000-4000-8000-000000000092') where name = 'org';
select t.as_user('00000000-0000-4000-8000-000000000092');
select public.fc_organizations_add_org_teacher(t.id('org'), 't1@example.test');
select public.fc_organizations_add_org_teacher(t.id('org'), 't2@example.test');
select public.fc_organizations_set_org_member_rights(t.id('org'), '00000000-0000-4000-8000-000000000093', true, true, false, false, true);
select t.as_user('00000000-0000-4000-8000-000000000093');
do $$ begin
  update t.ids set id = (public.fc_classes_create_class('Lớp TOPIK I', t.id('org')) ->> 'id')::uuid where name = 'class';
  update t.ids set id = (public.fc_classes_create_class('Lớp riêng của T1') ->> 'id')::uuid where name = 'personal';
  update t.ids set token = public.fc_classes_create_class_invite_link(t.id('class')) ->> 'token' where name = 'class';
end $$;
reset role;
create table t.code as select join_code as code from public.classes where id = t.id('class');
grant select on t.code to public;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-000000000095');
select public.fc_classes_join_class_by_code((select code from t.code));
reset role;
update public.class_member_periods set joined_at = now() - interval '20 days' where class_id = t.id('class') and user_id = '00000000-0000-4000-8000-000000000095';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-000000000093');
update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), '00000000-0000-4000-8000-00000000f012', 'mock', '{"max_attempts": null}') ->> 'id')::uuid where name = 'assignment';
select t.as_user('00000000-0000-4000-8000-000000000095');
do $$ begin
  assert public.fc_classes_register_assignment_attempt(t.a('before'), t.id('assignment')) ->> 'note' is null, 'registered while the organization is active';
end $$;

-- 2. E38, AC-27: only the owner suspends a teacher's teaching; only a teacher of the organization can be suspended; the status is a known one.
select t.as_user('00000000-0000-4000-8000-000000000094');
select t.expect_error(format('select public.fc_organizations_set_org_member_status(%L, %L, %L)', t.id('org'), '00000000-0000-4000-8000-000000000093', 'suspended'), '42501');
select t.as_user('00000000-0000-4000-8000-000000000092');
select t.expect_error(format('select public.fc_organizations_set_org_member_status(%L, %L, %L)', t.id('org'), '00000000-0000-4000-8000-000000000092', 'suspended'), '22023');
select t.expect_error(format('select public.fc_organizations_set_org_member_status(%L, %L, %L)', t.id('org'), '00000000-0000-4000-8000-000000000095', 'suspended'), '22023');
select t.expect_error(format('select public.fc_organizations_set_org_member_status(%L, %L, %L)', t.id('org'), '00000000-0000-4000-8000-000000000093', 'banned'), '22023');
select t.expect_error(format('select public.fc_organizations_set_org_member_status(%L, %L, %L)', t.id('org'), '00000000-0000-4000-8000-000000000093', null), '22023');
select t.as_user('00000000-0000-4000-8000-000000000093');
do $$ begin
  assert public.fc_classes_create_class_invite_link(t.id('class')) ->> 'token' is not null, 'T1 teaches the class before the suspension';
end $$;

-- 3. AC-27: suspended, T1 loses the class and the assignments of the organization, keeps the personal space and the class membership; learners go on.
select t.as_user('00000000-0000-4000-8000-000000000092');
select public.fc_organizations_set_org_member_status(t.id('org'), '00000000-0000-4000-8000-000000000093', 'suspended');
select public.fc_organizations_set_org_member_status(t.id('org'), '00000000-0000-4000-8000-000000000093', 'suspended');
-- Changing the rights stays possible during the suspension (ORG-04) and is what the restore finds.
select public.fc_organizations_set_org_member_rights(t.id('org'), '00000000-0000-4000-8000-000000000093', true, true, true, false, true);
do $$ begin
  assert t.audits('org.teaching_suspended', '00000000-0000-4000-8000-000000000093') = 1, 'one audit row, the second call changed nothing';
end $$;
select t.as_user('00000000-0000-4000-8000-000000000093');
select t.expect_error(format('select public.fc_classes_create_class_invite_link(%L)', t.id('class')), '42501');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L)', t.id('class'), '00000000-0000-4000-8000-00000000f012', 'mock'), '42501');
select t.expect_error(format('select public.fc_classes_create_class(%L, %L)', 'Lớp C', t.id('org')), '42501');
do $$ begin
  assert (public.fc_classes_update_class(t.id('personal'), 'Lớp riêng (sửa)') ->> 'name') = 'Lớp riêng (sửa)', 'the personal space is untouched';
end $$;
reset role;
do $$ begin
  assert (select status from public.org_members where org_id = t.id('org') and user_id = '00000000-0000-4000-8000-000000000093') = 'suspended', 'status suspended';
  assert (select suspended_by from public.org_members where org_id = t.id('org') and user_id = '00000000-0000-4000-8000-000000000093') = '00000000-0000-4000-8000-000000000092', 'who suspended';
  assert (select suspended_at from public.org_members where org_id = t.id('org') and user_id = '00000000-0000-4000-8000-000000000093') is not null, 'when suspended';
  assert exists (select 1 from public.class_members where class_id = t.id('class') and user_id = '00000000-0000-4000-8000-000000000093' and role = 'teacher' and left_at is null), 'class_members untouched';
end $$;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-000000000095');
do $$ begin
  assert public.fc_classes_register_assignment_attempt(t.a('during-teacher-suspension'), t.id('assignment')) ->> 'note' is null, 'learners run as usual';
end $$;

-- 4. AC-27: restored, T1 has the rights now on org_members and the class again. A restore of a restored teacher changes nothing.
select t.as_user('00000000-0000-4000-8000-000000000092');
select public.fc_organizations_set_org_member_status(t.id('org'), '00000000-0000-4000-8000-000000000093', 'active');
select public.fc_organizations_set_org_member_status(t.id('org'), '00000000-0000-4000-8000-000000000093', 'active');
do $$ begin
  assert t.audits('org.teaching_restored', '00000000-0000-4000-8000-000000000093') = 1, 'one restore audit row';
end $$;
select t.as_user('00000000-0000-4000-8000-000000000093');
do $$ begin
  assert public.fc_classes_create_class_invite_link(t.id('class')) ->> 'token' is not null, 'T1 teaches the class again';
end $$;
reset role;
do $$ begin
  assert (select suspended_at is null and suspended_by is null from public.org_members where org_id = t.id('org') and user_id = '00000000-0000-4000-8000-000000000093'), 'suspension marks cleared';
  assert (select library_edit and class_create from public.org_members where org_id = t.id('org') and user_id = '00000000-0000-4000-8000-000000000093'), 'rights as the owner set them during the suspension';
end $$;
set local role authenticated;

-- 5. AC-15: the organization is suspended by the admin. Every write of it is refused, reads still work.
select t.as_user('00000000-0000-4000-8000-000000000091');
select public.fc_organizations_set_org_status(t.id('org'), 'suspended');
select t.as_user('00000000-0000-4000-8000-000000000092');
select t.expect_error(format('select public.fc_organizations_add_org_teacher(%L, %L)', t.id('org'), 'k@example.test'), '23514');
select t.expect_error(format('select public.fc_organizations_set_org_member_rights(%L, %L, true, false, false, false, false)', t.id('org'), '00000000-0000-4000-8000-000000000094'), '23514');
select t.expect_error(format('select public.fc_organizations_remove_org_member(%L, %L)', t.id('org'), '00000000-0000-4000-8000-000000000094'), '23514');
select t.expect_error(format('select public.fc_organizations_set_org_member_status(%L, %L, %L)', t.id('org'), '00000000-0000-4000-8000-000000000094', 'suspended'), '23514');
select t.expect_error(format('select public.fc_organizations_rename_organization(%L, %L)', t.id('org'), 'Tên mới'), '23514');
select t.expect_error(format('select public.fc_classes_update_class(%L, %L)', t.id('class'), 'Lớp mới'), '23514');
select t.expect_error(format('select public.fc_classes_set_class_archived(%L, true)', t.id('class')), '23514');
select t.expect_error(format('select public.fc_classes_set_class_illustration(%L, 3::smallint)', t.id('class')), '23514');
select t.as_user('00000000-0000-4000-8000-000000000093');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L)', t.id('class'), '00000000-0000-4000-8000-00000000f012', 'mock'), '23514');
select t.expect_error(format('select public.fc_classes_revoke_class_assignment(%L)', t.id('assignment')), '23514');
select t.expect_error(format('select public.fc_classes_create_class_invite_link(%L)', t.id('class')), '23514');
select t.expect_error(format('select public.fc_classes_create_class(%L, %L)', 'Lớp C', t.id('org')), '42501');
-- New learners cannot join, by code or by link; the personal class of T1 is not the organization's.
select t.as_user('00000000-0000-4000-8000-000000000096');
select t.expect_error(format('select public.fc_classes_join_class_by_code(%L)', (select code from t.code)), '23514');
select t.expect_error(format('select public.fc_classes_join_class_by_token(%L)', (select token from t.ids where name = 'class')), '23514');
select t.as_user('00000000-0000-4000-8000-000000000093');
do $$ begin
  assert (public.fc_classes_update_class(t.id('personal'), 'Lớp riêng') ->> 'name') = 'Lớp riêng', 'the personal space is untouched by the suspension of the organization';
end $$;
-- Reads: the owner sees the members and the organization; the teacher sees the class and its history.
select t.as_user('00000000-0000-4000-8000-000000000092');
do $$ begin
  assert (select o ->> 'status' from jsonb_array_elements(public.fc_organizations_list_my_organizations()) o where (o ->> 'id')::uuid = t.id('org')) = 'suspended', 'the owner reads the organization';
  assert jsonb_array_length(public.fc_organizations_list_org_members(t.id('org'))) = 3, 'the owner reads the members';
end $$;
select t.as_user('00000000-0000-4000-8000-000000000093');
do $$ begin
  assert public.fc_classes_get_class(t.id('class')) is not null, 'the teacher reads the class';
end $$;

-- 6. AC-29: an attempt registered before the suspension counts; one registered after it is personal; one never registered waits for a teacher.
select t.as_user('00000000-0000-4000-8000-000000000095');
do $$ begin
  assert public.fc_classes_register_assignment_attempt(t.a('after'), t.id('assignment')) ->> 'note' = 'org_suspended', 'registered after the suspension';
  assert public.fc_exams_save_attempt(t.mock(t.a('before'), t.id('assignment'))) = 'saved', 'the attempt under way is saved';
  assert t.decided(t.a('before')) = 'counted', format('AC-29 registered before the suspension, got %s', t.decided(t.a('before')));
  perform public.fc_exams_save_attempt(t.mock(t.a('after'), t.id('assignment')));
  assert t.decided(t.a('after')) = 'personal|org_suspended', format('AC-29 registered after, got %s', t.decided(t.a('after')));
  perform public.fc_exams_save_attempt(t.mock(t.a('offline'), t.id('assignment'), now() - interval '2 hours'));
  assert t.decided(t.a('offline')) = 'pending_verification|org_suspended', format('AC-29 never registered, got %s', t.decided(t.a('offline')));
end $$;
-- A teacher's decision on a pending attempt is a write of the organization: refused now, accepted once it is open again.
select t.as_user('00000000-0000-4000-8000-000000000093');
select t.expect_error(format('select public.fc_exams_decide_pending_attempt(%L, %L)', t.a('offline'), 'count'), '23514');

-- 7. Opened again: the organization goes on with the configuration it had.
select t.as_user('00000000-0000-4000-8000-000000000091');
select public.fc_organizations_set_org_status(t.id('org'), 'active');
select t.as_user('00000000-0000-4000-8000-000000000093');
do $$ begin
  assert (public.fc_exams_decide_pending_attempt(t.a('offline'), 'count') ->> 'assignment_status') = 'counted', 'the teacher decides once it is open';
  assert public.fc_classes_create_class_invite_link(t.id('class')) ->> 'token' is not null, 'T1 teaches the class again';
end $$;
select t.as_user('00000000-0000-4000-8000-000000000092');
do $$ begin
  assert (public.fc_classes_update_class(t.id('class'), 'Lớp TOPIK I (mới)') ->> 'name') = 'Lớp TOPIK I (mới)', 'the owner manages the class again';
  -- The picture of a class (ADR 0009) comes back in the organization's view through the teacher payload.
  assert (public.fc_classes_set_class_illustration(t.id('class'), 7::smallint) ->> 'illustration_key')::int = 7, 'the owner sets the picture once open';
end $$;
select t.as_user('00000000-0000-4000-8000-000000000091');
do $$ begin
  assert (select (c ->> 'illustration_key')::int from jsonb_array_elements(public.fc_organizations_get_org(t.id('org')) -> 'classes') c
          where (c ->> 'id')::uuid = t.id('class')) = 7, 'fc_organizations_get_org (admin) carries the picture of the class';
end $$;
select t.as_user('00000000-0000-4000-8000-000000000092');
select public.fc_organizations_add_org_teacher(t.id('org'), 'k@example.test');
select t.as_user('00000000-0000-4000-8000-000000000096');
select public.fc_classes_join_class_by_code((select code from t.code));

-- 8. The routines stay internal or authenticated-only, never anon.
reset role;
do $$ begin
  assert not has_function_privilege('anon', 'public.fc_organizations_set_org_member_status(uuid, uuid, text)', 'execute'), 'anon cannot suspend';
  assert has_function_privilege('authenticated', 'public.fc_organizations_set_org_member_status(uuid, uuid, text)', 'execute'), 'authenticated may call the owner RPC';
  assert not has_function_privilege('authenticated', 'public.fc_organizations_assert_org_active(uuid)', 'execute'), 'the guard is internal';
  assert not has_function_privilege('authenticated', 'public.fc_organizations_check_org_active(uuid)', 'execute'), 'the check is internal';
end $$;

rollback;
select 'org-suspension: ok';
