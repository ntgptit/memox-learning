-- Permissions and the permissions of the system roles (P5 5a-1, docs/plans/2026-12-12-admin-permissions-design.md sections 5 and 6), run by scripts/test-db.sh.
--   ...6a0 no role  ...6a1 teacher  ...6a2 editor  ...6a3 editor + teacher  ...6a4 admin  ...6a5 super admin  ...6a6 deactivated admin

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

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000006a0', 'none@permissions.test'),
  ('00000000-0000-4000-8000-0000000006a1', 'teacher@permissions.test'),
  ('00000000-0000-4000-8000-0000000006a2', 'editor@permissions.test'),
  ('00000000-0000-4000-8000-0000000006a3', 'editor-teacher@permissions.test'),
  ('00000000-0000-4000-8000-0000000006a4', 'admin@permissions.test'),
  ('00000000-0000-4000-8000-0000000006a5', 'super@permissions.test'),
  ('00000000-0000-4000-8000-0000000006a6', 'deactivated@permissions.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000006a1', 'teacher'),
  ('00000000-0000-4000-8000-0000000006a2', 'editor'),
  ('00000000-0000-4000-8000-0000000006a3', 'editor'),
  ('00000000-0000-4000-8000-0000000006a3', 'teacher'),
  ('00000000-0000-4000-8000-0000000006a4', 'admin'),
  ('00000000-0000-4000-8000-0000000006a5', 'admin'),
  ('00000000-0000-4000-8000-0000000006a5', 'super_admin'),
  ('00000000-0000-4000-8000-0000000006a6', 'admin');
insert into public.deactivated_accounts (user_id, deactivated_by, reason) values
  ('00000000-0000-4000-8000-0000000006a6', '00000000-0000-4000-8000-0000000006a5', 'test');
update auth.users set banned_until = 'infinity' where id = '00000000-0000-4000-8000-0000000006a6';

-- The old role check each permission replaces (design section 5 and the inventory).
create table t.replaces (permission_code text primary key, old_check text not null);
insert into t.replaces values
  ('dashboard.view', 'admin'), ('audit.view', 'admin'), ('logs.view', 'admin'), ('settings.manage', 'admin'),
  ('catalogue.view', 'content_editor'), ('catalogue.manage', 'admin'), ('users.view', 'admin'), ('users.edit', 'admin'), ('users.deactivate', 'admin'), ('users.delete', 'admin'), ('users.invite', 'admin'),
  ('roles.assign', 'admin'), ('roles.manage', 'admin'), ('admins.manage', 'super_admin'), ('orgs.manage', 'admin'),
  ('support.answer', 'admin'), ('taxonomy.manage', 'content_editor'), ('media.manage', 'content_editor'), ('media.view_personal', 'admin'),
  ('stories.edit', 'content_editor'), ('stories.moderate', 'admin'), ('curated.manage', 'admin'), ('exams.edit', 'content_editor'),
  ('exams.publish', 'admin'), ('exams.delete', 'admin'), ('exams.reports.view', 'admin'), ('exams.templates.manage', 'admin'), ('exams.catalogue.manage', 'admin'), ('plans.manage', 'admin'), ('wallet.view', 'admin'),
  ('wallet.coins.adjust', 'super_admin'), ('premium.grant', 'super_admin'), ('ads.manage', 'admin'), ('ads.accounts.manage', 'super_admin'), ('teach.personal', 'teacher');

-- What the old check answers for a holder of each system role: a role gets a permission exactly when the check it replaces lets that holder through.
create table t.expected_grants (role_code text, permission_code text);
do $$
declare
  r record;
  c record;
  v_passes boolean;
begin
  for r in select * from (values ('teacher', '00000000-0000-4000-8000-0000000006a1'), ('editor', '00000000-0000-4000-8000-0000000006a2'),
                                 ('admin', '00000000-0000-4000-8000-0000000006a4'), ('super_admin', '00000000-0000-4000-8000-0000000006a5')) as v(role_code, holder) loop
    perform set_config('request.jwt.claim.sub', r.holder, true);
    for c in select * from t.replaces loop
      execute format('select public.fc_accounts_check_%s()', c.old_check) into v_passes;
      if v_passes then
        insert into t.expected_grants values (r.role_code, c.permission_code);
      end if;
    end loop;
  end loop;
  perform set_config('request.jwt.claim.sub', '', true);
end $$;

-- 1. The 35 permissions (28 of 5a-1, with users.manage, exams.publish, wallet.adjust, exams.templates.manage split on design section 12), the four only a super admin may hold, and exactly the grants of design section 5 (roles.manage moved to admin by Q1, section 12).
do $$
declare
  v_missing text;
  v_extra text;
begin
  assert (select count(*) from public.permissions) = 35, format('35 permissions, found %s', (select count(*) from public.permissions));
  assert (select count(*) from t.replaces r join public.permissions p on p.code = r.permission_code) = 35, 'each permission names the old check it replaces';
  assert (select count(*) from t.expected_grants) = 70, format('the old checks give 70 grants, found %s', (select count(*) from t.expected_grants));
  assert (select array_agg(code order by code) from public.permissions where super_only)
    = array['admins.manage', 'ads.accounts.manage', 'premium.grant', 'wallet.coins.adjust'], 'the super-only permissions';
  assert not exists (select 1 from public.permissions where module <> split_part(code, '.', 1)), 'the module is the first part of the code';
  assert not exists (select 1 from public.permissions where char_length(description) = 0), 'every permission is described';
  select string_agg(role_code || ':' || permission_code, ', ') into v_missing
  from (select role_code, permission_code from t.expected_grants except select role_code, permission_code from public.role_permissions) m;
  select string_agg(role_code || ':' || permission_code, ', ') into v_extra
  from (select role_code, permission_code from public.role_permissions where role_code in ('super_admin', 'admin', 'editor', 'teacher')
        except select role_code, permission_code from t.expected_grants) x;
  assert v_missing is null, format('missing grants: %s', v_missing);
  assert v_extra is null, format('grants beyond design section 5: %s', v_extra);
end $$;

select t.expect_error($q$insert into public.permissions (code, module, super_only, description) values ('Bad.Code', 'bad', false, 'x')$q$, '23514');
select t.expect_error($q$insert into public.permissions (code, module, super_only, description) values ('probe.view', 'other', false, 'x')$q$, '23514');
select t.expect_error($q$insert into public.role_permissions (role_code, permission_code) values ('admin', 'no.such')$q$, '23503');
select t.expect_error($q$insert into public.role_permissions (role_code, permission_code) values ('no_such_role', 'audit.view')$q$, '23503');

-- 2. No client reads or writes the two tables directly.
set local role authenticated;
select t.expect_error($q$select * from public.permissions$q$, '42501');
select t.expect_error($q$select * from public.role_permissions$q$, '42501');
select t.expect_error($q$insert into public.role_permissions (role_code, permission_code) values ('editor', 'wallet.coins.adjust')$q$, '42501');
reset role;

-- 3. The permission checks: an account holds the union of the permissions of its roles; a deactivated account holds none (design section 12).
create table t.accounts (holder uuid, roles text[], active boolean not null default true);
insert into t.accounts values
  ('00000000-0000-4000-8000-0000000006a0', '{}', true), ('00000000-0000-4000-8000-0000000006a1', '{teacher}', true),
  ('00000000-0000-4000-8000-0000000006a2', '{editor}', true), ('00000000-0000-4000-8000-0000000006a3', '{editor,teacher}', true),
  ('00000000-0000-4000-8000-0000000006a4', '{admin}', true), ('00000000-0000-4000-8000-0000000006a5', '{admin,super_admin}', true),
  ('00000000-0000-4000-8000-0000000006a6', '{admin}', false);
grant select on t.accounts, t.expected_grants to public;
create function t.expected(p_holder uuid) returns text[] language sql as $$
  select coalesce(array_agg(distinct g.permission_code order by g.permission_code), '{}')
  from t.accounts a cross join unnest(a.roles) as r(role_code) join t.expected_grants g on g.role_code = r.role_code
  where a.holder = p_holder and a.active
$$;

do $$
declare
  a record;
  v_code text;
  v_codes text[] := array(select code from public.permissions order by code);
  v_has boolean;
begin
  for a in select * from t.accounts loop
    perform set_config('request.jwt.claim.sub', a.holder::text, true);
    perform set_config('role', 'authenticated', true);
    assert public.fc_accounts_list_my_permissions() = t.expected(a.holder),
      format('%s lists %s, expected %s', a.roles, public.fc_accounts_list_my_permissions(), t.expected(a.holder));
    foreach v_code in array v_codes loop
      v_has := public.fc_accounts_check_permission(v_code);
      assert v_has = (v_code = any (t.expected(a.holder))), format('%s check %s gave %s', a.roles, v_code, v_has);
    end loop;
    perform t.expect_error($q$select public.fc_accounts_check_permission('no.such')$q$, '22023');
    perform t.expect_error($q$select public.fc_accounts_check_permission(null)$q$, '22023');
    perform t.expect_error($q$select public.fc_accounts_assert_permission('audit.view')$q$, '42501');
    perform t.expect_error(format('select public.fc_accounts_check_actor_permission(%L, %L)', a.holder, 'audit.view'), '42501');
    perform set_config('role', 'postgres', true);
    foreach v_code in array v_codes loop
      if v_code = any (t.expected(a.holder)) then
        perform public.fc_accounts_assert_permission(v_code);
      else
        perform t.expect_error(format('select public.fc_accounts_assert_permission(%L)', v_code), '42501');
      end if;
    end loop;
    perform set_config('role', 'service_role', true);
    perform set_config('request.jwt.claim.sub', '', true);
    foreach v_code in array v_codes loop
      v_has := public.fc_accounts_check_actor_permission(a.holder, v_code);
      assert v_has = (v_code = any (t.expected(a.holder))), format('actor %s check %s gave %s', a.roles, v_code, v_has);
    end loop;
    assert not public.fc_accounts_check_actor_permission(null, 'audit.view'), 'no actor holds nothing';
    perform t.expect_error(format('select public.fc_accounts_check_actor_permission(%L, %L)', a.holder, 'no.such'), '22023');
    perform set_config('role', 'postgres', true);
  end loop;
end $$;

select set_config('request.jwt.claim.sub', '', true);
set local role anon;
select t.expect_error($q$select public.fc_accounts_check_permission('audit.view')$q$, '42501');
select t.expect_error($q$select public.fc_accounts_list_my_permissions()$q$, '42501');
reset role;
set local role authenticated;
do $$ begin
  assert not public.fc_accounts_check_permission('audit.view'), 'no signed-in account holds nothing';
  assert public.fc_accounts_list_my_permissions() = '{}', 'no signed-in account lists nothing';
end $$;
reset role;

-- 3b. Reactivating the account gives its permissions back: the role was kept.
delete from public.deactivated_accounts where user_id = '00000000-0000-4000-8000-0000000006a6';
select set_config('t.admin_permissions', (select count(*)::text from public.role_permissions where role_code = 'admin'), true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000006a6', true);
do $$ begin
  assert public.fc_accounts_check_permission('audit.view'), 'a reactivated admin holds audit.view again';
  assert cardinality(public.fc_accounts_list_my_permissions()) = current_setting('t.admin_permissions')::int, 'a reactivated admin lists the admin permissions';
end $$;
reset role;
insert into public.deactivated_accounts (user_id, deactivated_by, reason) values
  ('00000000-0000-4000-8000-0000000006a6', '00000000-0000-4000-8000-0000000006a5', 'test');

-- 4. The permissions of every role for the Roles page (P5 5b): users.view only; each role lists exactly its role_permissions rows.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000006a2', true);
select t.expect_error($q$select public.fc_accounts_list_role_permissions()$q$, '42501');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000006a4', true);
do $$
declare
  v jsonb := public.fc_accounts_list_role_permissions();
begin
  assert jsonb_array_length(v -> 'permissions') = 35, 'the 35 permissions';
  assert (v -> 'permissions' -> 0) = '{"code": "admins.manage", "module": "admins", "super_only": true}'::jsonb, format('sorted by code with module and super_only: %s', v -> 'permissions' -> 0);
  assert (select array_agg(r ->> 'code' order by r ->> 'code') from jsonb_array_elements(v -> 'roles') r) = array['admin', 'editor', 'super_admin', 'teacher'], 'every role is listed';
  assert (select jsonb_array_length(r -> 'permissions') from jsonb_array_elements(v -> 'roles') r where r ->> 'code' = 'editor') = 5, 'editor holds five permissions';
  assert (select r -> 'permissions' from jsonb_array_elements(v -> 'roles') r where r ->> 'code' = 'teacher') = '["teach.personal"]'::jsonb, 'teacher holds teach.personal';
end $$;
reset role;

rollback;
select 'permissions: ok' as result;
