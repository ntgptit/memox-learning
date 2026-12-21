-- Server-side rules of admin roles (WBS 7.2, ADM-ROLE-01..05), run by scripts/test-db.sh with every migration applied.
-- Ids are literals and the helper lives in schema `t` (rolled back at the end): pg_temp is not visible after switching to `authenticated`.
--   ...a1  the app owner ("administrator")   ...a2  a second admin   ...a3  an editor   ...a4  a learner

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

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000000a1', 'owner@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000a2', 'admin2@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000a3', 'editor@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000a4', 'learner@example.test', '{}');

-- 1. Seed roles exist and are system roles; the super admin role is given only in SQL (grant_super_admin), with admin.
do $$ begin
  assert (select count(*) from public.roles where is_system and code in ('admin', 'editor', 'super_admin')) = 3, 'admin, editor and super_admin are seeded as system roles';
  perform t.expect_error($q$delete from public.roles where code = 'admin'$q$, '23514');
  perform t.expect_error($q$update public.roles set name = 'x' where code = 'editor'$q$, '23514');
  perform t.expect_error($q$select public.fc_accounts_grant_super_admin('nobody@example.test')$q$, '23503');
  perform public.fc_accounts_grant_super_admin('Owner@Example.test');
  perform public.fc_accounts_grant_super_admin('owner@example.test');
  assert exists (select 1 from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000a1' and role_code = 'admin'), 'a super admin is also an admin';
  assert (select count(*) from public.user_roles where role_code = 'super_admin') = 1, 'granting twice keeps one super admin row';
end $$;
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000a2', 'admin');

-- 2. A learner reads no roles table and cannot call the admin functions; my_roles shows only their own roles.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
do $$ begin
  assert (select count(*) from public.user_roles) = 0, 'a learner sees no role rows';
  assert (select count(*) from public.roles) = 0, 'a learner sees no role catalogue';
  assert public.fc_accounts_list_my_roles() = '{}'::text[], 'a learner has no roles';
  assert not public.fc_accounts_check_admin() and not public.fc_accounts_check_super_admin(), 'a learner is neither admin nor super admin';
  perform t.expect_error($q$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000a4', 'admin')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000a2', 'admin')$q$, '42501');
  perform t.expect_error($q$insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000a4', 'admin')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_grant_super_admin('learner@example.test')$q$, '42501');
end $$;

-- 3. An admin grants and revokes editor; granting twice is harmless; bad input is refused.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  assert public.fc_accounts_check_admin() and not public.fc_accounts_check_super_admin(), 'a second admin is an admin, not a super admin';
  perform public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000a3', 'editor');
  perform public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000a3', 'editor');
  assert (select count(*) from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000a3') = 1, 'granting twice keeps one row';
  assert (select granted_by from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000a3') = '00000000-0000-4000-8000-0000000000a2', 'the grant records who granted it';
  perform t.expect_error($q$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000a3', 'nope')$q$, '22023');
  perform t.expect_error($q$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000ff', 'editor')$q$, '23503');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  assert public.fc_accounts_list_my_roles() = array['editor'], 'the editor sees their own role';
  assert public.fc_accounts_check_role('editor') and not public.fc_accounts_check_admin(), 'an editor is not an admin';
  assert (select count(*) from public.user_roles) = 1, 'an editor sees only their own role rows';
  perform t.expect_error($q$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000a3', 'admin')$q$, '42501');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  perform public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000a3', 'editor');
  assert not exists (select 1 from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000a3'), 'revoke removes the role';
end $$;

-- 4. Only a super admin grants or revokes the admin role; the editor role stays open to every admin.
do $$ begin
  perform t.expect_error($q$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000a3', 'admin')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000a1', 'admin')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000a2', 'admin')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000a3', 'super_admin')$q$, '23514');
  perform public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000a3', 'editor');
  perform public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000a3', 'editor');
end $$;

-- 5. A super admin grants and revokes admin; the admin role stays protected: not one's own, not a super admin's; the super admin role is never changed here.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ begin
  perform public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000a3', 'admin');
  assert public.fc_accounts_check_super_admin(), 'a super admin';
  assert exists (select 1 from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000a3' and role_code = 'admin'), 'the super admin granted admin';
  perform public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000a3', 'admin');
  assert not exists (select 1 from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000a3' and role_code = 'admin'), 'and revoked it';
  perform t.expect_error($q$select public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000a1', 'admin')$q$, '23514');
  perform t.expect_error($q$select public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000a1', 'super_admin')$q$, '23514');
  perform t.expect_error($q$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000a3', 'super_admin')$q$, '23514');
  perform public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000a2', 'admin');
  assert (select count(*) from public.user_roles where role_code = 'admin') = 1, 'only the super admin is left as admin';
end $$;

-- 6. A super admin has every power of an admin, even if only the super_admin row were given; the admin row cannot be taken away.
reset role;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000a5', 'super2@example.test'), ('00000000-0000-4000-8000-0000000000a6', 'gone@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000a5', 'super_admin'), ('00000000-0000-4000-8000-0000000000a6', 'super_admin');
do $$ begin
  assert exists (select 1 from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000a5' and role_code = 'admin'), 'giving super_admin adds admin';
  perform t.expect_error($q$delete from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000a5' and role_code = 'admin'$q$, '23514');
  delete from auth.users where id = '00000000-0000-4000-8000-0000000000a6';
  assert not exists (select 1 from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000a6'), 'deleting the account still removes both rows';
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a5', true);
do $$ begin
  assert public.fc_accounts_check_admin() and public.fc_accounts_check_super_admin() and public.fc_accounts_check_content_editor(), 'a super admin is an admin and a content editor';
  assert (select count(*) from public.fc_accounts_list_users()) >= 5, 'it lists accounts';
  assert (select count(*) from public.fc_accounts_list_users(p_role => 'admin')) >= 2, 'and appears under the admin role filter';
  perform public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000a3', 'editor');
  assert (select count(*) from public.fc_admin_list_audit_logs()) >= 1, 'it reads the audit log';
  assert (select count(*) from public.fc_content_list_content_tags()) >= 1, 'it edits content';
  assert (select value from public.fc_admin_list_settings() limit 1) is not null, 'it reads the settings';
  assert public.fc_admin_get_dashboard_stats() is not null, 'and the dashboard';
end $$;

reset role;
rollback;
select 'admin-roles: ok' as result;
