-- The permissions of the editor and teacher system roles change through fc_accounts_save_role (owner 2026-12-15), run by scripts/test-db.sh.
-- Their name, description and code stay; teacher always keeps teach.personal; super_admin and admin stay changed by migration only.
--   ...09a1 admin   ...09a2 editor   ...09a3 teacher   ...09a4 a manager whose custom role holds roles.manage and taxonomy.manage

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
create function t.as_user(p uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', p::text, true) $$;
grant execute on function t.as_user(uuid) to public;
create function t.permissions_of(p_role text) returns text[] language sql security definer as $$
  select coalesce(array_agg(permission_code order by permission_code), '{}') from public.role_permissions where role_code = p_role
$$;
grant execute on function t.permissions_of(text) to public;
create function t.identity_of(p_role text) returns text language sql security definer as $$
  select format('%s|%s|%s', name, description, is_system) from public.roles where code = p_role
$$;
grant execute on function t.identity_of(text) to public;

insert into auth.users (id, email, created_at) values
  ('00000000-0000-4000-8000-0000000009a1', 'admin@system-roles.test', now()),
  ('00000000-0000-4000-8000-0000000009a2', 'editor@system-roles.test', now()),
  ('00000000-0000-4000-8000-0000000009a3', 'teacher@system-roles.test', now()),
  ('00000000-0000-4000-8000-0000000009a4', 'manager@system-roles.test', now());
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000009a1', 'admin'),
  ('00000000-0000-4000-8000-0000000009a2', 'editor'),
  ('00000000-0000-4000-8000-0000000009a3', 'teacher');
insert into public.roles (code, name, is_system) values ('probe_tag_manager', 'Probe tag manager', false);
insert into public.role_permissions (role_code, permission_code) values ('probe_tag_manager', 'roles.manage'), ('probe_tag_manager', 'taxonomy.manage');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000009a4', 'probe_tag_manager');

create table t.before_identity as select t.identity_of('editor') as editor;
grant select on t.before_identity to public;

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000009a1');

-- 1. An admin changes the permissions of editor; the name and description sent are ignored, so a name another role has is no clash.
do $$ begin
  assert public.fc_accounts_save_role('editor', 'Probe tag manager', 'ignored', array['taxonomy.manage', 'support.answer']) = 'editor', 'the code comes back';
  assert t.permissions_of('editor') = array['support.answer', 'taxonomy.manage'], format('editor holds the new set: %s', t.permissions_of('editor'));
  assert t.identity_of('editor') = (select editor from t.before_identity), format('name, description and is_system stay: %s', t.identity_of('editor'));
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'role.updated')) = 1, 'one role.updated audit row';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000009a2');
do $$ begin
  assert public.fc_accounts_check_permission('support.answer'), 'an editor now answers support';
  assert not public.fc_accounts_check_permission('stories.edit'), 'and no longer edits stories';
end $$;

-- 2. Teacher keeps teach.personal; admin permissions can be added to it; teach.personal stays out of every other role.
select t.as_user('00000000-0000-4000-8000-0000000009a1');
do $$ begin
  assert public.fc_accounts_save_role('teacher', 'Teacher', '', array['teach.personal', 'support.answer']) = 'teacher', 'teacher saved';
  assert t.permissions_of('teacher') = array['support.answer', 'teach.personal'], format('teacher holds the new set: %s', t.permissions_of('teacher'));
end $$;
select t.expect_error($q$select public.fc_accounts_save_role('teacher', 'Teacher', '', array['support.answer'])$q$, '23514');
select t.expect_error($q$select public.fc_accounts_save_role('editor', 'Editor', '', array['teach.personal', 'taxonomy.manage'])$q$, '23514');
select t.as_user('00000000-0000-4000-8000-0000000009a3');
do $$ begin assert public.fc_accounts_check_permission('support.answer') and public.fc_accounts_check_permission('teach.personal'), 'a teacher holds both'; end $$;

-- 3. super_admin and admin stay changed by migration only.
select t.as_user('00000000-0000-4000-8000-0000000009a1');
select t.expect_error($q$select public.fc_accounts_save_role('admin', 'Admin', '', array['taxonomy.manage'])$q$, '23514');
select t.expect_error($q$select public.fc_accounts_save_role('super_admin', 'Super admin', '', array['taxonomy.manage'])$q$, '23514');

-- 4. The covering rule holds for system roles: a manager without support.answer changes neither editor nor teacher, nor adds what they lack.
select t.as_user('00000000-0000-4000-8000-0000000009a4');
select t.expect_error($q$select public.fc_accounts_save_role('editor', 'Editor', '', array['taxonomy.manage'])$q$, '42501');
select t.expect_error($q$select public.fc_accounts_save_role('teacher', 'Teacher', '', array['teach.personal'])$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000009a2');
select t.expect_error($q$select public.fc_accounts_save_role('editor', 'Editor', '', array['taxonomy.manage'])$q$, '42501');

-- 5. A system role still cannot be deleted.
select t.as_user('00000000-0000-4000-8000-0000000009a1');
select t.expect_error($q$select public.fc_accounts_delete_role('editor')$q$, '23514');

rollback;
select 'system-role-permissions: ok' as result;
