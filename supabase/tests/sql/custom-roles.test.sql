-- Custom roles (P5 5c, design sections 12 and 13), run by scripts/test-db.sh.
--   ...08e1 super admin   ...08e2 admin   ...08e3 editor   ...08e4 teacher   ...08e5, ...08e6 learners
--   ...08e7 a manager whose custom role holds roles.manage, roles.assign, users.view, users.edit and taxonomy.manage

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
create table t.made (name text primary key, code text not null);
grant select, insert on t.made to public;

insert into auth.users (id, email, created_at) values
  ('00000000-0000-4000-8000-0000000008e1', 'super@roles.test', now() - interval '30 days'),
  ('00000000-0000-4000-8000-0000000008e2', 'admin@roles.test', now() - interval '30 days'),
  ('00000000-0000-4000-8000-0000000008e3', 'editor@roles.test', now() - interval '30 days'),
  ('00000000-0000-4000-8000-0000000008e4', 'teacher@roles.test', now() - interval '30 days'),
  ('00000000-0000-4000-8000-0000000008e5', 'learner@roles.test', now() - interval '30 days'),
  ('00000000-0000-4000-8000-0000000008e6', 'learner2@roles.test', now() - interval '30 days'),
  ('00000000-0000-4000-8000-0000000008e7', 'manager@roles.test', now() - interval '30 days');
select public.fc_accounts_grant_super_admin('super@roles.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000008e2', 'admin'),
  ('00000000-0000-4000-8000-0000000008e3', 'editor'),
  ('00000000-0000-4000-8000-0000000008e4', 'teacher');
insert into public.roles (code, name, is_system) values ('probe_manager', 'Probe manager', false);
insert into public.role_permissions (role_code, permission_code)
  select 'probe_manager', unnest(array['roles.manage', 'roles.assign', 'users.view', 'users.edit', 'taxonomy.manage']);
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000008e7', 'probe_manager');

-- 1. roles.manage is held by admin and super admin (Q1) and is no longer super only.
do $$ begin
  assert not (select super_only from public.permissions where code = 'roles.manage'), 'roles.manage is not super only (Q1)';
  assert (select array_agg(role_code order by role_code) from public.role_permissions where permission_code = 'roles.manage' and role_code in (select code from public.roles where is_system))
    = array['admin', 'super_admin'], 'admin and super admin hold roles.manage';
end $$;

set local role authenticated;

-- 2. An admin makes a role of permissions they hold; the code is made by the server and fixed.
select t.as_user('00000000-0000-4000-8000-0000000008e2');
insert into t.made values ('Tag editors', public.fc_accounts_save_role(null, 'Tag editors', 'Tags and sources', array['taxonomy.manage', 'media.manage']));
do $$
declare v_code text := (select code from t.made where name = 'Tag editors');
begin
  assert v_code ~ '^custom_[0-9a-f]{8}$', format('a made code: %s', v_code);
  assert (select r.name from public.fc_accounts_list_roles() r where r.code = v_code) = 'Tag editors', 'the role is listed with its name';
  assert not (select r.is_system from public.fc_accounts_list_roles() r where r.code = v_code), 'a custom role';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'role.created')) = 1, 'one role.created audit row';
end $$;

-- 3. What a role may hold and who may make it.
select t.expect_error($q$select public.fc_accounts_save_role(null, 'Money', null, array['premium.grant'])$q$, '42501');
select t.expect_error($q$select public.fc_accounts_save_role(null, 'Teachers too', null, array['teach.personal'])$q$, '23514');
select t.expect_error($q$select public.fc_accounts_save_role(null, 'Unknown', null, array['no.such_permission'])$q$, '22023');
select t.expect_error($q$select public.fc_accounts_save_role(null, 'Empty', null, array[]::text[])$q$, '22023');
select t.expect_error($q$select public.fc_accounts_save_role(null, 'Null', null, null)$q$, '22023');
select t.expect_error($q$select public.fc_accounts_save_role(null, '  ', null, array['taxonomy.manage'])$q$, '22023');
select t.expect_error(format('select public.fc_accounts_save_role(null, %L, null, array[%L])', repeat('n', 65), 'taxonomy.manage'), '22023');
select t.expect_error(format('select public.fc_accounts_save_role(null, %L, %L, array[%L])', 'Long', repeat('d', 501), 'taxonomy.manage'), '22023');
select t.expect_error($q$select public.fc_accounts_save_role(null, 'TAG EDITORS', null, array['taxonomy.manage'])$q$, '23505');
select t.expect_error($q$select public.fc_accounts_save_role(null, 'administrator', null, array['taxonomy.manage'])$q$, '23505');
select t.expect_error($q$select public.fc_accounts_save_role('admin', 'Admin', null, array['taxonomy.manage'])$q$, '23514');
select t.expect_error($q$select public.fc_accounts_save_role('custom_00000000', 'Nobody', null, array['taxonomy.manage'])$q$, '22023');
select t.as_user('00000000-0000-4000-8000-0000000008e3');
select t.expect_error($q$select public.fc_accounts_save_role(null, 'Editors own', null, array['taxonomy.manage'])$q$, '42501');

-- 4. Editing: name, description and permissions in one write; the same sheet again writes nothing.
select t.as_user('00000000-0000-4000-8000-0000000008e2');
do $$
declare v_code text := (select code from t.made where name = 'Tag editors');
begin
  assert public.fc_accounts_save_role(v_code, 'Tag keepers', 'Tags only', array['taxonomy.manage']) = v_code, 'the code stays';
  perform public.fc_accounts_save_role(v_code, 'Tag keepers', 'Tags only', array['taxonomy.manage']);
  assert (select array_agg(p) from jsonb_array_elements(public.fc_accounts_list_role_permissions() -> 'roles') r, jsonb_array_elements_text(r -> 'permissions') p where r ->> 'code' = v_code)
    = array['taxonomy.manage'], 'the permissions are replaced';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'role.updated')) = 1, 'one role.updated row, none for the repeat';
end $$;

-- 5. A role holding a permission the actor lacks: only the super admin edits, grants, revokes or deletes it.
select t.as_user('00000000-0000-4000-8000-0000000008e1');
insert into t.made values ('Money', public.fc_accounts_save_role(null, 'Money', null, array['premium.grant', 'users.view']));
select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000008e6', (select code from t.made where name = 'Money'));
select t.as_user('00000000-0000-4000-8000-0000000008e2');
select t.expect_error(format('select public.fc_accounts_save_role(%L, %L, null, array[%L])', (select code from t.made where name = 'Money'), 'Money', 'users.view'), '42501');
select t.expect_error(format('select public.fc_accounts_delete_role(%L)', (select code from t.made where name = 'Money')), '42501');
select t.expect_error(format('select public.fc_accounts_grant_role(%L, %L)', '00000000-0000-4000-8000-0000000008e5', (select code from t.made where name = 'Money')), '42501');
select t.expect_error(format('select public.fc_accounts_grant_role_by_email(%L, %L)', 'learner@roles.test', (select code from t.made where name = 'Money')), '42501');
select t.expect_error(format('select public.fc_accounts_revoke_role(%L, %L)', '00000000-0000-4000-8000-0000000008e6', (select code from t.made where name = 'Money')), '42501');

-- 6. Granting needs every admin permission of the role (Q2); teach.personal is not one, so the teacher role stays grantable.
select t.as_user('00000000-0000-4000-8000-0000000008e2');
select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000008e5', (select code from t.made where name = 'Tag editors'));
select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000008e6', (select code from t.made where name = 'Tag editors'));
select t.as_user('00000000-0000-4000-8000-0000000008e5');
do $$ begin
  assert public.fc_accounts_check_permission('taxonomy.manage'), 'the holder of the custom role holds its permission';
  assert not public.fc_accounts_check_permission('media.manage'), 'and no other';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000008e7');
select t.expect_error($q$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000008e5', 'editor')$q$, '42501');
select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000008e5', 'teacher');
select public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000008e5', 'teacher');

-- 7. Acting on an account needs every admin permission it holds; an admin still acts on editors and teachers.
select t.as_user('00000000-0000-4000-8000-0000000008e7');
select t.expect_error($q$select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000008e3', 'Editor', null, null)$q$, '42501');
select t.expect_error($q$select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000008e6', 'Learner two', null, null)$q$, '42501');
select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000008e4', 'Teacher', null, null);
select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000008e5', 'Learner', null, null);
select t.as_user('00000000-0000-4000-8000-0000000008e2');
select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000008e3', 'Editor', null, null);
select t.expect_error($q$select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000008e6', 'Learner two', null, null)$q$, '42501');

-- 8. Q4: an account with any admin permission sees no ads, a custom role too; a teacher still does.
select t.as_user('00000000-0000-4000-8000-0000000008e6');
do $$ begin assert not (public.fc_ads_get_ad_config('web') ->> 'audience')::boolean, 'a holder of a custom role sees no ads'; end $$;
select t.as_user('00000000-0000-4000-8000-0000000008e4');
do $$ begin assert (public.fc_ads_get_ad_config('web') ->> 'audience')::boolean, 'a teacher still sees ads'; end $$;
select t.as_user('00000000-0000-4000-8000-0000000008e3');
do $$ begin assert not (public.fc_ads_get_ad_config('web') ->> 'audience')::boolean, 'an editor sees no ads'; end $$;

-- 9. Custom roles are listed after the system roles, by name.
select t.as_user('00000000-0000-4000-8000-0000000008e2');
do $$ begin
  assert (select array_agg(r.code) from (select code from public.fc_accounts_list_roles() limit 4) r) = array['super_admin', 'admin', 'editor', 'teacher'], 'system roles first';
  assert (select array_agg(r.name) from (select name from public.fc_accounts_list_roles() offset 4) r) = array['Money', 'Probe manager', 'Tag keepers'], 'then custom roles by name';
end $$;

-- 10. Deleting a custom role takes it from every holder after the confirmation (Q6); system roles stay.
select t.expect_error($q$select public.fc_accounts_delete_role('teacher')$q$, '23514');
select t.expect_error($q$select public.fc_accounts_delete_role('custom_00000000')$q$, '22023');
select t.as_user('00000000-0000-4000-8000-0000000008e3');
select t.expect_error(format('select public.fc_accounts_delete_role(%L)', (select code from t.made where name = 'Tag editors')), '42501');
select t.as_user('00000000-0000-4000-8000-0000000008e2');
do $$
declare v_code text := (select code from t.made where name = 'Tag editors');
begin
  assert public.fc_accounts_delete_role(v_code) = 2, 'two holders lose the role';
  assert not exists (select 1 from public.fc_accounts_list_roles() r where r.code = v_code), 'the role is gone';
  assert not exists (select 1 from jsonb_array_elements(public.fc_accounts_list_role_permissions() -> 'roles') r where r ->> 'code' = v_code), 'with its permissions';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'role.deleted')) = 1, 'one role.deleted audit row';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000008e5');
do $$ begin assert not public.fc_accounts_check_permission('taxonomy.manage'), 'a former holder holds nothing'; end $$;

rollback;
select 'custom-roles: ok' as result;
