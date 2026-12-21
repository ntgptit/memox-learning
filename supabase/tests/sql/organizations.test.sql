-- Organisations and their owners (WBS-EDU-BE-019, migration 20261114160000_edu_organizations.sql; EDU_PLATFORM E11, ORG-01,
-- ORG-03, AC-13, AC-45). Run by scripts/test-db.sh with every migration applied.
--   ...71 admin   ...72 owner A   ...73 teacher B   ...74 plain user   ...75 second owner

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
create table t.kept (org uuid);
grant all on t.kept to public;
insert into t.kept default values;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000071', 'admin@example.test'),
  ('00000000-0000-4000-8000-000000000072', 'owner@example.test'),
  ('00000000-0000-4000-8000-000000000073', 'teacher@example.test'),
  ('00000000-0000-4000-8000-000000000074', 'plain@example.test'),
  ('00000000-0000-4000-8000-000000000075', 'owner2@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-000000000071', 'admin');

set local role authenticated;

-- 1. AC-45: a plain account cannot create an organisation; the admin can, with exactly one owner, audited.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000074', true);
select t.expect_error($q$select public.fc_organizations_create_organization('Trung tâm X', '00000000-0000-4000-8000-000000000074')$q$, '42501');
select t.expect_error($q$select * from public.fc_organizations_list_organizations()$q$, '42501');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
select t.expect_error($q$select public.fc_organizations_create_organization('  ', '00000000-0000-4000-8000-000000000072')$q$, '23514');
select t.expect_error($q$select public.fc_organizations_create_organization('Trung tâm X', '00000000-0000-4000-8000-0000000000ff')$q$, '22023');
do $$
declare v_org uuid := public.fc_organizations_create_organization('  Trung tâm Hàn ngữ Cầu Giấy ', '00000000-0000-4000-8000-000000000072');
begin
  update t.kept set org = v_org;
  assert (select name from public.fc_organizations_list_organizations() limit 1) = 'Trung tâm Hàn ngữ Cầu Giấy', 'name trimmed';
  assert (select jsonb_array_length(owners) from public.fc_organizations_list_organizations() limit 1) = 1, 'exactly one owner';
  assert (select has_active_owner from public.fc_organizations_list_organizations() limit 1), 'an active owner';
  -- A page is a slice: the total is the whole filtered set, search looks at the name and the owner, the state and the sort are whitelists.
  assert (select max(total) from public.fc_organizations_list_organizations(p_limit => 1)) = 1, 'the total is the whole set';
  assert (select count(*) from public.fc_organizations_list_organizations(p_search => 'HÀN NGỮ')) = 1, 'search by name';
  assert (select count(*) from public.fc_organizations_list_organizations(p_search => 'owner@example')) = 1, 'search by owner e-mail';
  assert (select count(*) from public.fc_organizations_list_organizations(p_search => '%')) = 0, 'wildcards in the search are literal';
  assert (select count(*) from public.fc_organizations_list_organizations(p_status => 'active')) = 1, 'active filter';
  assert (select count(*) from public.fc_organizations_list_organizations(p_status => 'suspended')) = 0, 'suspended filter';
  assert (select count(*) from public.fc_organizations_list_organizations(p_limit => 1, p_offset => 5)) = 0, 'a page past the end is empty';
  perform t.expect_error($q$select * from public.fc_organizations_list_organizations(p_sort => 'owners_asc')$q$, '22023');
  perform t.expect_error($q$select * from public.fc_organizations_list_organizations(p_status => 'banned')$q$, '22023');
end $$;
reset role;
do $$ begin
  assert exists (select 1 from public.admin_audit_logs where action = 'org.created' and target_id = (select org::text from t.kept)), 'creation audited';
end $$;
set local role authenticated;

-- 2. The owner adds a teacher by e-mail, lists members and sets rights; a teacher or stranger cannot.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000072', true);
do $$
declare v_org uuid := (select org from t.kept);
begin
  perform t.expect_error(format('select public.fc_organizations_add_org_teacher(%L, %L)', v_org, 'nobody@example.test'), '22023');
  perform public.fc_organizations_add_org_teacher(v_org, ' Teacher@Example.test ');
  perform public.fc_organizations_add_org_teacher(v_org, 'teacher@example.test');
  assert jsonb_array_length(public.fc_organizations_list_org_members(v_org)) = 2, 'owner and teacher';
  assert not (public.fc_organizations_list_org_members(v_org)::text like '%@example.test%'), 'no e-mail in the member list';
  perform public.fc_organizations_set_org_member_rights(v_org, '00000000-0000-4000-8000-000000000073', false, true, false, false, true);
  assert (select (m ->> 'library_view')::boolean and (m ->> 'library_create')::boolean and (m ->> 'class_create')::boolean
    from jsonb_array_elements(public.fc_organizations_list_org_members(v_org)) m where m ->> 'user_id' = '00000000-0000-4000-8000-000000000073'), 'create implies view';
  perform t.expect_error(format('select public.fc_organizations_set_org_member_rights(%L, %L, false, false, false, false, false)', v_org, '00000000-0000-4000-8000-000000000072'), '22023');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000073', true);
select t.expect_error(format('select public.fc_organizations_list_org_members(%L)', (select org from t.kept)), '42501');
select t.expect_error(format('select public.fc_organizations_add_org_teacher(%L, %L)', (select org from t.kept), 'plain@example.test'), '42501');
select t.expect_error(format('select public.fc_organizations_remove_org_member(%L, %L)', (select org from t.kept), '00000000-0000-4000-8000-000000000072'), '42501');
do $$ begin
  assert (public.fc_organizations_list_my_organizations() -> 0 ->> 'role') = 'teacher', 'the teacher sees the organisation';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000074', true);
do $$ begin
  assert jsonb_array_length(public.fc_organizations_list_my_organizations()) = 0, 'a stranger sees nothing';
end $$;
select t.expect_error($q$select * from public.organizations$q$, '42501');
select t.expect_error($q$select * from public.org_members$q$, '42501');
select t.expect_error($q$select public.fc_organizations_get_org_role(gen_random_uuid())$q$, '42501');

-- 3. ORG-01 / AC-13: the last owner cannot leave, be removed or demoted; deleting their account says so clearly.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000072', true);
select t.expect_error(format('select public.fc_organizations_remove_org_member(%L, %L)', (select org from t.kept), '00000000-0000-4000-8000-000000000072'), '23514');
reset role;
select t.expect_error(format($q$update public.org_members set role = 'teacher' where org_id = %L and user_id = %L$q$, (select org from t.kept), '00000000-0000-4000-8000-000000000072'), '23514');
-- Even the cascade of a deleted account cannot take the last owner away.
select t.expect_error($q$delete from auth.users where id = '00000000-0000-4000-8000-000000000072'$q$, '23514');
-- The owner cannot be suspended (E38 is for teachers).
select t.expect_error(format($q$update public.org_members set status = 'suspended' where org_id = %L and user_id = %L$q$, (select org from t.kept), '00000000-0000-4000-8000-000000000072'), '23514');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
select t.expect_error($q$select public.fc_accounts_delete_user('00000000-0000-4000-8000-000000000072', 'owner@example.test', 'leaving')$q$, '23514');

-- 4. The admin transfers ownership (audited); the old owner stays as a teacher and can then be deleted.
select public.fc_organizations_transfer_owner((select org from t.kept), '00000000-0000-4000-8000-000000000075');
reset role;
do $$ begin
  assert (select role from public.org_members where org_id = (select org from t.kept) and user_id = '00000000-0000-4000-8000-000000000075') = 'owner', 'new owner';
  assert (select role from public.org_members where org_id = (select org from t.kept) and user_id = '00000000-0000-4000-8000-000000000072') = 'teacher', 'old owner is a teacher';
  assert exists (select 1 from public.admin_audit_logs where action = 'org.owner_transferred'), 'transfer audited';
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
select public.fc_accounts_delete_user('00000000-0000-4000-8000-000000000072', 'owner@example.test', 'leaving');

-- 5. ORG-03: the status changes through the admin only, audited; a banned last owner shows "no active owner".
select public.fc_organizations_set_org_status((select org from t.kept), 'suspended');
select t.expect_error(format('select public.fc_organizations_set_org_status(%L, %L)', (select org from t.kept), 'closed'), '22023');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000075', true);
select t.expect_error(format('select public.fc_organizations_set_org_status(%L, %L)', (select org from t.kept), 'active'), '42501');
reset role;
update auth.users set banned_until = now() + interval '1 year' where id = '00000000-0000-4000-8000-000000000075';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
do $$ begin
  assert (select status from public.fc_organizations_list_organizations() limit 1) = 'suspended', 'suspended';
  assert not (select has_active_owner from public.fc_organizations_list_organizations() limit 1), 'no active owner while the owner is banned';
  assert (select count(*) from public.fc_organizations_list_organizations(p_status => 'suspended')) = 1, 'the suspended filter finds it';
end $$;
reset role;
do $$ begin
  assert exists (select 1 from public.admin_audit_logs where action = 'org.status_changed'), 'status change audited';
end $$;

-- 6. UI-013: the admin names an owner by e-mail; an e-mail with no account is 22023; others cannot.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
do $$
declare v_org uuid := public.fc_organizations_create_organization_by_email('Trung tâm e-mail', ' PLAIN@example.test ');
begin
  perform t.expect_error($q$select public.fc_organizations_create_organization_by_email('X', 'nobody@example.test')$q$, '22023');
  perform public.fc_organizations_transfer_owner_by_email(v_org, 'owner2@example.test');
  if (select name from public.fc_organizations_list_organizations() limit 1) is null then raise exception 'listed'; end if;
  assert (select count(*) from public.fc_organizations_list_organizations(p_sort => 'created_desc')) = 2, 'both organisations are listed';
  assert (select name from public.fc_organizations_list_organizations(p_sort => 'name_desc') limit 1) = 'Trung tâm Hàn ngữ Cầu Giấy', 'name_desc';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000074', true);
select t.expect_error($q$select public.fc_organizations_create_organization_by_email('X', 'plain@example.test')$q$, '42501');
select t.expect_error($q$select public.fc_accounts_get_account_by_email('plain@example.test')$q$, '42501');
reset role;

rollback;
select 'organizations: ok';
