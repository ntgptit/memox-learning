-- Server-side rules of the admin audit log (WBS 7.3, ADM-AUD-01..05), run by scripts/test-db.sh.
--   ...b1 the app owner   ...b2 a second admin   ...b3 a learner   ...b4 a user whose roles change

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
  ('00000000-0000-4000-8000-0000000000b1', 'owner@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'admin2@example.test'),
  ('00000000-0000-4000-8000-0000000000b3', 'learner@example.test'),
  ('00000000-0000-4000-8000-0000000000b4', 'target@example.test');
select public.fc_accounts_grant_super_admin('owner@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000b2', 'admin');

-- 1. A role change is recorded with the actor, target and values; a no-op change is not.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b2', true);
do $$ begin
  perform public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000b4', 'editor');
  perform public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000b4', 'editor');
  perform public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000b4', 'editor');
  perform public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000b4', 'editor');
  assert (select count(*) from public.fc_admin_list_audit_logs()) = 2, 'one grant and one revoke are logged, repeats are not';
  assert (select action from public.fc_admin_list_audit_logs() order by id limit 1) = 'role.granted', 'oldest is the grant';
  assert (select action from public.fc_admin_list_audit_logs(p_limit => 1)) = 'role.revoked', 'newest first';
  assert (select actor_email from public.fc_admin_list_audit_logs(p_limit => 1)) = 'admin2@example.test', 'the actor is shown by e-mail';
  assert (select after ->> 'role' from public.fc_admin_list_audit_logs() where action = 'role.granted') = 'editor', 'the granted role is kept';
  assert (select before ->> 'role' from public.fc_admin_list_audit_logs() where action = 'role.revoked') = 'editor', 'the revoked role is kept';
  -- A page is a slice: the total counts the filtered set, search looks at the actor's e-mail and the target id, the sort is a whitelist.
  assert (select max(total) from public.fc_admin_list_audit_logs(p_limit => 1)) = 2, 'the total is the whole filtered set, not the page';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_search => 'ADMIN2@')) = 2, 'search by the actor e-mail';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_search => '0000b4')) = 2, 'search by the target id';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_search => 'nobody')) = 0, 'a search with no match is empty';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_search => '%')) = 0, 'wildcards in the search are literal';
  assert (select action from public.fc_admin_list_audit_logs(p_sort => 'occurred_asc') limit 1) = 'role.granted', 'occurred_asc: oldest first';
  assert (select action from public.fc_admin_list_audit_logs(p_sort => 'action_asc') limit 1) = 'role.granted', 'action_asc';
  assert (select action from public.fc_admin_list_audit_logs(p_sort => 'action_desc') limit 1) = 'role.revoked', 'action_desc';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_sort => 'actor_desc', p_limit => 1, p_offset => 1)) = 1, 'the offset moves through the sorted set';
  perform t.expect_error($q$select * from public.fc_admin_list_audit_logs(p_sort => 'reason_asc')$q$, '22023');
end $$;

-- 2. A refused action leaves no trace.
do $$ begin
  perform t.expect_error($q$select public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000b2', 'admin')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000b4', 'nope')$q$, '22023');
  assert (select count(*) from public.fc_admin_list_audit_logs()) = 2, 'refused actions are not logged';
end $$;

-- 3. Filters and paging.
do $$ begin
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'role.granted')) = 1, 'filter by action';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_actor => '00000000-0000-4000-8000-0000000000b1')) = 0, 'filter by actor';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_target_type => 'user', p_target_id => '00000000-0000-4000-8000-0000000000b4')) = 2, 'filter by target';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_from => now() + interval '1 day')) = 0, 'filter by time';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_limit => 1, p_offset => 1)) = 1, 'offset pages through the rows';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_limit => 100000)) = 2, 'an oversized limit is capped, not an error';
end $$;

-- 4. Only an admin reads the log, and nobody reaches the table or the writer.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b3', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_admin_list_audit_logs()$q$, '42501');
  perform t.expect_error($q$select * from public.admin_audit_logs$q$, '42501');
  perform t.expect_error($q$insert into public.admin_audit_logs (action, target_type) values ('a.b', 'user')$q$, '42501');
  perform t.expect_error($q$select public.fc_admin_write_audit('a.b', 'user', null)$q$, '42501');
end $$;

-- 5. Append-only, even for the table owner; and the log outlives the actor's account.
reset role;
do $$ begin
  perform t.expect_error($q$update public.admin_audit_logs set reason = 'x'$q$, '23514');
  perform t.expect_error($q$delete from public.admin_audit_logs$q$, '23514');
  perform t.expect_error($q$truncate public.admin_audit_logs$q$, '23514');
end $$;
delete from auth.users where id = '00000000-0000-4000-8000-0000000000b2';
do $$ begin
  assert (select count(*) from public.admin_audit_logs where actor_id = '00000000-0000-4000-8000-0000000000b2') = 2, 'the rows stay after the actor is deleted';
end $$;

rollback;
select 'admin-audit: ok' as result;
