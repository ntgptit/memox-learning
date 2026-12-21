-- Roles directory of the admin site, run by scripts/test-db.sh.
--   ...b1 super admin  ...b2 admin  ...b3 learner  ...b4 editor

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

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-4000-8000-0000000000b1', 'root@example.test', now()),
  ('00000000-0000-4000-8000-0000000000b2', 'admin@example.test', now()),
  ('00000000-0000-4000-8000-0000000000b3', 'learner@example.test', now()),
  ('00000000-0000-4000-8000-0000000000b4', 'editor@example.test', now());
select public.fc_accounts_grant_super_admin('root@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000b2', 'admin'), ('00000000-0000-4000-8000-0000000000b4', 'editor');

-- 1. A learner and an editor cannot read the directory.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b3', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_accounts_list_roles()$q$, '42501');
  perform t.expect_error($q$select * from public.fc_accounts_list_role_holders('admin')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_grant_role_by_email('learner@example.test', 'editor')$q$, '42501');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b4', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_accounts_list_roles()$q$, '42501');
end $$;

-- 2. An admin reads roles with their holder counts, in a fixed order.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b2', true);
do $$ begin
  assert (select array_agg(code order by ord) from (select code, row_number() over () ord from public.fc_accounts_list_roles()) x) = array['super_admin', 'admin', 'editor', 'teacher'], 'role order';
  assert (select holder_count from public.fc_accounts_list_roles() where code = 'admin') = 2, 'the super admin also holds admin';
  assert (select holder_count from public.fc_accounts_list_roles() where code = 'editor') = 1, 'one editor';
  assert (select holder_count from public.fc_accounts_list_roles() where code = 'teacher') = 0, 'no teacher yet';
  assert (select count(*) from public.fc_accounts_list_role_holders('admin')) = 2 and (select max(total) from public.fc_accounts_list_role_holders('admin', p_limit => 1)) = 2, 'holders and total';
  assert (select email from public.fc_accounts_list_role_holders('editor')) = 'editor@example.test', 'holder e-mail';
  assert (select count(*) from public.fc_accounts_list_role_holders('nope')) = 0, 'an unknown role has no holders';
  -- Search and sort: a page is a slice of the filtered set, the sort is a whitelist, wildcards are literal.
  assert (select count(*) from public.fc_accounts_list_role_holders('admin', p_search => 'EDITOR@')) = 0, 'search is within the role';
  assert (select count(*) from public.fc_accounts_list_role_holders('editor', p_search => 'EDITOR@')) = 1, 'search by e-mail';
  assert (select count(*) from public.fc_accounts_list_role_holders('admin', p_search => '%')) = 0, 'wildcards in the search are literal';
  assert (select email from public.fc_accounts_list_role_holders('admin', p_sort => 'email_asc') limit 1)
       <= (select email from public.fc_accounts_list_role_holders('admin', p_sort => 'email_desc') limit 1), 'email_asc before email_desc';
  assert (select count(*) from public.fc_accounts_list_role_holders('admin', p_limit => 1, p_offset => 5)) = 0, 'a page past the end is empty';
  perform t.expect_error($q$select * from public.fc_accounts_list_role_holders('admin', p_sort => 'role_asc')$q$, '22023');
end $$;

-- 3. Granting by e-mail follows the rules of admin_grant_role, ignores case and audits once.
do $$ begin
  assert public.fc_accounts_grant_role_by_email('  LEARNER@example.test ', 'teacher') = '00000000-0000-4000-8000-0000000000b3', 'returns the id';
  perform public.fc_accounts_grant_role_by_email('learner@example.test', 'teacher');
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'role.granted')) = 1, 'a repeat leaves no second trace';
  assert (select holder_count from public.fc_accounts_list_roles() where code = 'teacher') = 1, 'count follows';
  perform t.expect_error($q$select public.fc_accounts_grant_role_by_email('missing@example.test', 'editor')$q$, '23503');
  perform t.expect_error($q$select public.fc_accounts_grant_role_by_email('learner@example.test', 'ghost')$q$, '22023');
  perform t.expect_error($q$select public.fc_accounts_grant_role_by_email('learner@example.test', 'admin')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_grant_role_by_email('learner@example.test', 'super_admin')$q$, '23514');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', true);
do $$ begin
  perform public.fc_accounts_grant_role_by_email('learner@example.test', 'admin');
  assert (select holder_count from public.fc_accounts_list_roles() where code = 'admin') = 3, 'the super admin may grant admin';
end $$;

rollback;
select 'admin-role-directory: ok' as result;
