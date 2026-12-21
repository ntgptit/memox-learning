-- The teacher role (WBS-EDU-BE-001; docs/product/features/edu-platform.md E15, E21, E30), run by scripts/test-db.sh with every migration applied.
--   ...e1  an admin   ...e2  a future teacher   ...e3  a learner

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

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000000e1', 'admin@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000e2', 'teacher@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000e3', 'learner@example.test', '{}');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'admin');

-- 1. The role exists and is a system role (it cannot be deleted or renamed).
do $$ begin
  if not exists (select 1 from public.roles where code = 'teacher' and is_system) then
    raise exception 'teacher is not a system role';
  end if;
end $$;

-- 2. A learner cannot grant it, not even to themself.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e3', true);
select t.expect_error($$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000e3', 'teacher')$$, '42501');
do $$ begin
  if public.fc_accounts_check_teacher() then raise exception 'a learner is a teacher'; end if;
end $$;
reset role;

-- 3. An admin grants it: public.fc_accounts_list_my_roles() and public.fc_accounts_check_teacher() see it, and the grant is audited.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);
select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000e2', 'teacher');
reset role;
do $$ begin
  if not exists (select 1 from public.admin_audit_logs where action = 'role.granted' and target_id = '00000000-0000-4000-8000-0000000000e2' and after ->> 'role' = 'teacher') then
    raise exception 'grant not audited';
  end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e2', true);
do $$ begin
  if not public.fc_accounts_check_teacher() then raise exception 'the granted teacher is not a teacher'; end if;
  if not ('teacher' = any(public.fc_accounts_list_my_roles())) then raise exception 'my_roles misses teacher'; end if;
end $$;
reset role;

-- 4. The admin revokes it; the teacher is a learner again.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);
select public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000e2', 'teacher');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e2', true);
do $$ begin
  if public.fc_accounts_check_teacher() then raise exception 'revoked teacher is still a teacher'; end if;
end $$;
reset role;

-- 5. The system role cannot be deleted.
select t.expect_error($$delete from public.roles where code = 'teacher'$$, '23514');

rollback;
select 'edu-roles: ok';
