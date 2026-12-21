-- Database side of inviting accounts, run by scripts/test-db.sh. The Auth call itself belongs to the Edge Function.
--   ...e1 admin  ...e2 super admin  ...e3 editor  ...e4 learner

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

alter role service_role bypassrls;
grant all on all tables in schema public to service_role;

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-4000-8000-0000000000e1', 'admin@example.test', now()),
  ('00000000-0000-4000-8000-0000000000e2', 'root@example.test', now()),
  ('00000000-0000-4000-8000-0000000000e3', 'editor@example.test', now()),
  ('00000000-0000-4000-8000-0000000000e4', 'learner@example.test', now());
select public.fc_accounts_grant_super_admin('root@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000e1', 'admin'), ('00000000-0000-4000-8000-0000000000e3', 'editor');

-- 1. Only the service role calls them; only an admin or super admin passes the check.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);
do $$ begin
  perform t.expect_error($q$select public.fc_accounts_check_admin_invite('00000000-0000-4000-8000-0000000000e1')$q$, '42501');
end $$;
reset role;
set local role service_role;
do $$ begin
  perform public.fc_accounts_check_admin_invite('00000000-0000-4000-8000-0000000000e1');
  perform public.fc_accounts_check_admin_invite('00000000-0000-4000-8000-0000000000e2');
  perform t.expect_error($q$select public.fc_accounts_check_admin_invite('00000000-0000-4000-8000-0000000000e3')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_check_admin_invite('00000000-0000-4000-8000-0000000000e4')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_check_admin_invite(null)$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_record_admin_invite('00000000-0000-4000-8000-0000000000e3', gen_random_uuid(), 'x@example.test')$q$, '42501');
end $$;

-- 2. The record is audited with a masked e-mail and names the actor.
do $$ begin
  perform public.fc_accounts_record_admin_invite('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-000000000999', 'newbie@example.test');
  assert (select count(*) from public.admin_audit_logs where action = 'user.invited') = 1, 'one audit row';
  assert (select actor_id from public.admin_audit_logs where action = 'user.invited') = '00000000-0000-4000-8000-0000000000e1', 'by the admin';
  assert (select after ->> 'email' from public.admin_audit_logs where action = 'user.invited') = 'n***@example.test', 'e-mail is masked';
end $$;

-- 3. A ceiling of 30 an hour per admin, not per everybody.
do $$ begin
  for i in 1..29 loop
    perform public.fc_accounts_record_admin_invite('00000000-0000-4000-8000-0000000000e1', gen_random_uuid(), 'n' || i || '@example.test');
  end loop;
  perform t.expect_error($q$select public.fc_accounts_record_admin_invite('00000000-0000-4000-8000-0000000000e1', gen_random_uuid(), 'over@example.test')$q$, '53400');
  perform public.fc_accounts_record_admin_invite('00000000-0000-4000-8000-0000000000e2', gen_random_uuid(), 'other@example.test');
end $$;

rollback;
select 'admin-invite: ok' as result;
