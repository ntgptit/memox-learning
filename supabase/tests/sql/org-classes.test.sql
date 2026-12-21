-- Classes of an organisation (WBS-EDU-BE-020, migration 20261114170000_edu_org_classes.sql; EDU_PLATFORM E4, E15, E16,
-- EDU-ROLE-05, E38, ORG-02, AC-01, AC-16). Run by scripts/test-db.sh with every migration applied.
--   ...81 admin   ...82 owner of O1   ...83 teacher T1 (class_create)   ...84 teacher T2   ...85 owner of O2   ...86 personal teacher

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
create table t.kept (o1 uuid, o2 uuid, c1 uuid);
grant all on t.kept to public;
insert into t.kept default values;
create function t.as_user(p_user text) returns void language sql as $$ select set_config('request.jwt.claim.sub', p_user, true) $$;
grant execute on function t.as_user(text) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000081', 'admin@example.test'),
  ('00000000-0000-4000-8000-000000000082', 'o1@example.test'),
  ('00000000-0000-4000-8000-000000000083', 't1@example.test'),
  ('00000000-0000-4000-8000-000000000084', 't2@example.test'),
  ('00000000-0000-4000-8000-000000000085', 'o2@example.test'),
  ('00000000-0000-4000-8000-000000000086', 'p@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-000000000081', 'admin'), ('00000000-0000-4000-8000-000000000086', 'teacher');

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-000000000081');
update t.kept set o1 = public.fc_organizations_create_organization('Trung tâm 1', '00000000-0000-4000-8000-000000000082'),
                  o2 = public.fc_organizations_create_organization('Trung tâm 2', '00000000-0000-4000-8000-000000000085');
select t.as_user('00000000-0000-4000-8000-000000000082');
select public.fc_organizations_add_org_teacher((select o1 from t.kept), 't1@example.test');
select public.fc_organizations_add_org_teacher((select o1 from t.kept), 't2@example.test');
select public.fc_organizations_set_org_member_rights((select o1 from t.kept), '00000000-0000-4000-8000-000000000083', true, false, false, false, true);

-- 1. E15: a teacher with class_create creates a class of the organisation; one without cannot; a stranger cannot.
select t.as_user('00000000-0000-4000-8000-000000000084');
select t.expect_error(format('select public.fc_classes_create_class(%L, %L)', 'Lớp B', (select o1 from t.kept)), '42501');
select t.as_user('00000000-0000-4000-8000-000000000085');
select t.expect_error(format('select public.fc_classes_create_class(%L, %L)', 'Lớp B', (select o1 from t.kept)), '42501');
select t.as_user('00000000-0000-4000-8000-000000000083');
do $$
declare v jsonb := public.fc_classes_create_class('Lớp TOPIK I', (select o1 from t.kept));
begin
  update t.kept set c1 = (v ->> 'id')::uuid;
  assert v ->> 'org_name' = 'Trung tâm 1', 'the class names its organisation';
  assert exists (select 1 from jsonb_array_elements(public.fc_accounts_get_my_capabilities()) c where c ->> 'scope_kind' = 'organization' and c ->> 'capability' = 'class.create'), 'organisation scope';
  assert not (public.fc_classes_get_class((select c1 from t.kept)) ->> 'can_manage')::boolean, 'a teacher does not manage an organisation class';
end $$;
-- A personal class still works with one argument (the teacher role).
select t.as_user('00000000-0000-4000-8000-000000000086');
select public.fc_classes_create_class('Lớp riêng');

-- 2. E4/E16: the owner sees and manages every class of the organisation; another teacher and another organisation's owner do not.
select t.as_user('00000000-0000-4000-8000-000000000082');
do $$ begin
  assert jsonb_array_length(public.fc_classes_list_my_teaching_classes()) = 1, 'the owner sees the class';
  assert (public.fc_classes_get_class((select c1 from t.kept)) ->> 'can_manage')::boolean, 'the owner manages it';
  assert jsonb_array_length(public.fc_classes_list_class_assignments((select c1 from t.kept))) = 0, 'the owner reads its assignments';
end $$;
select t.as_user('00000000-0000-4000-8000-000000000084');
do $$ begin assert jsonb_array_length(public.fc_classes_list_my_teaching_classes()) = 0, 'T2 does not teach it'; end $$;
select t.expect_error(format('select public.fc_classes_get_class(%L)', (select c1 from t.kept)), '42501');
select t.as_user('00000000-0000-4000-8000-000000000085');
select t.expect_error(format('select public.fc_classes_get_class(%L)', (select c1 from t.kept)), '42501');

-- 3. AC-01/EDU-ROLE-05: with the class row left behind but no organisation membership, T1 reads nothing; suspended (E38) neither.
reset role;
delete from public.org_members where org_id = (select o1 from t.kept) and user_id = '00000000-0000-4000-8000-000000000083';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-000000000083');
select t.expect_error(format('select public.fc_classes_get_class(%L)', (select c1 from t.kept)), '42501');
do $$ begin assert jsonb_array_length(public.fc_classes_list_my_teaching_classes()) = 0, 'no class without membership'; end $$;
reset role;
insert into public.org_members (org_id, user_id, role, status, suspended_at) values ((select o1 from t.kept), '00000000-0000-4000-8000-000000000083', 'teacher', 'suspended', now());
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-000000000083');
select t.expect_error(format('select public.fc_classes_get_class(%L)', (select c1 from t.kept)), '42501');
reset role;
update public.org_members set status = 'active', suspended_at = null where user_id = '00000000-0000-4000-8000-000000000083';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-000000000083');
select public.fc_classes_get_class((select c1 from t.kept));

-- 4. ORG-02/AC-16: removed by the owner, T1 loses the class at once; their teacher place and period are closed; audited.
select t.as_user('00000000-0000-4000-8000-000000000082');
select public.fc_organizations_remove_org_member((select o1 from t.kept), '00000000-0000-4000-8000-000000000083');
select t.as_user('00000000-0000-4000-8000-000000000083');
select t.expect_error(format('select public.fc_classes_get_class(%L)', (select c1 from t.kept)), '42501');
reset role;
do $$ begin
  assert (select left_at is not null from public.class_members where class_id = (select c1 from t.kept) and user_id = '00000000-0000-4000-8000-000000000083'), 'teacher row closed';
  assert not exists (select 1 from public.class_member_periods where class_id = (select c1 from t.kept) and user_id = '00000000-0000-4000-8000-000000000083' and left_at is null), 'period closed';
  assert exists (select 1 from public.admin_audit_logs where action = 'org.member_left' and target_id = (select o1::text from t.kept)), 'audited';
end $$;
set local role authenticated;

-- 5. Leaving on one's own; the last owner cannot (ORG-01); the class stays with the organisation.
select t.as_user('00000000-0000-4000-8000-000000000084');
select public.fc_organizations_leave_org((select o1 from t.kept));
select t.expect_error(format('select public.fc_organizations_leave_org(%L)', (select o1 from t.kept)), '22023');
select t.as_user('00000000-0000-4000-8000-000000000082');
select t.expect_error(format('select public.fc_organizations_leave_org(%L)', (select o1 from t.kept)), '23514');
do $$ begin assert jsonb_array_length(public.fc_classes_list_my_teaching_classes()) = 1, 'the class stays'; end $$;
select t.expect_error($q$select public.fc_organizations_check_create_org_class(gen_random_uuid())$q$, '42501');

-- 6. A class has exactly one owner.
reset role;
select t.expect_error(format($q$insert into public.classes (owner_user_id, owner_org_id, name, join_code) values (%L, %L, 'x', 'ABCDEFGH')$q$, '00000000-0000-4000-8000-000000000086', (select o1 from t.kept)), '23514');
select t.expect_error($q$insert into public.classes (name, join_code) values ('x', 'ABCDEFGJ')$q$, '23514');

rollback;
select 'org-classes: ok';
