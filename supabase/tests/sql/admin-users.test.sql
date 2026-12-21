-- Server-side rules of admin user management (WBS 7.4), run by scripts/test-db.sh.
--   ...c1 the app owner  ...c2 another admin  ...c3 learner A (has data)  ...c4 learner B  ...c5 an admin to be managed  ...c6 unconfirmed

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

insert into public.languages (id, code, name, native_name, sort_group, importance, text_direction, kind)
values (1, 'en', 'English', 'English', 1, 1, 'ltr', 'language'), (2, 'vi', 'Vietnamese', 'Tiếng Việt', 1, 1, 'ltr', 'language') on conflict (id) do nothing;
insert into auth.users (id, email, email_confirmed_at, last_sign_in_at) values
  ('00000000-0000-4000-8000-0000000000c1', 'owner@example.test', now(), now()),
  ('00000000-0000-4000-8000-0000000000c2', 'admin2@example.test', now(), now()),
  ('00000000-0000-4000-8000-0000000000c3', 'alice@example.test', now(), now() - interval '2 days'),
  ('00000000-0000-4000-8000-0000000000c4', 'bob_b@example.test', now(), null),
  ('00000000-0000-4000-8000-0000000000c5', 'admin3@example.test', now(), now()),
  ('00000000-0000-4000-8000-0000000000c6', 'new@example.test', null, null);
select public.fc_accounts_grant_super_admin('owner@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000c2', 'admin'), ('00000000-0000-4000-8000-0000000000c5', 'admin'), ('00000000-0000-4000-8000-0000000000c3', 'editor');
insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name)
values ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c3', 1, 2, 'Secret deck name');
insert into public.cards (id, owner_id, deck_id) values ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000d1');
insert into auth.sessions (user_id) values ('00000000-0000-4000-8000-0000000000c3'), ('00000000-0000-4000-8000-0000000000c3');

-- 1. A learner cannot use any of it.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c4', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_accounts_list_users()$q$, '42501');
  perform t.expect_error($q$select * from public.fc_accounts_get_user('00000000-0000-4000-8000-0000000000c3')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000000c3', 'x')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_delete_user('00000000-0000-4000-8000-0000000000c3', 'alice@example.test', 'x')$q$, '42501');
  perform t.expect_error($q$select * from public.deactivated_accounts$q$, '42501');
end $$;

-- 2. List, search, filters, paging; the details hold counts, never names or content.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
do $$ begin
  assert (select count(*) from public.fc_accounts_list_users()) = 6, 'six accounts';
  assert (select max(total) from public.fc_accounts_list_users(p_limit => 2)) = 6 and (select count(*) from public.fc_accounts_list_users(p_limit => 2)) = 2, 'paging keeps the total';
  assert (select email from public.fc_accounts_list_users(p_search => 'ALICE')) = 'alice@example.test', 'search ignores case';
  assert (select count(*) from public.fc_accounts_list_users(p_search => '_b@')) = 1, 'an underscore in the search is literal, not a wildcard';
  assert (select count(*) from public.fc_accounts_list_users(p_search => '%')) = 0, 'a percent sign is literal too';
  assert (select count(*) from public.fc_accounts_list_users(p_status => 'unconfirmed')) = 1, 'filter by status';
  assert (select count(*) from public.fc_accounts_list_users(p_role => 'admin')) = 3, 'filter by role';
  assert (select is_super_admin from public.fc_accounts_list_users(p_search => 'owner@')), 'the super admin is marked';
  assert (select deck_count from public.fc_accounts_get_user('00000000-0000-4000-8000-0000000000c3')) = 1, 'deck count';
  assert (select card_count from public.fc_accounts_get_user('00000000-0000-4000-8000-0000000000c3')) = 1, 'card count';
  assert (select roles from public.fc_accounts_get_user('00000000-0000-4000-8000-0000000000c3')) = array['editor'], 'roles shown';
end $$;

-- 3. Deactivate: reason needed, sign-in blocked, sessions dropped, data kept, audited; repeating is harmless.
do $$ begin
  perform t.expect_error($q$select public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000000c3', '  ')$q$, '22023');
  perform public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000000c3', 'spam');
  perform public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000000c3', 'spam');
  assert (select status from public.fc_accounts_get_user('00000000-0000-4000-8000-0000000000c3')) = 'deactivated', 'status is deactivated';
  assert (select deactivation_reason from public.fc_accounts_get_user('00000000-0000-4000-8000-0000000000c3')) = 'spam', 'the reason is kept';
  assert (select count(*) from public.fc_accounts_list_users(p_status => 'deactivated')) = 1, 'listed as deactivated';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'user.deactivated')) = 1, 'one audit row, not two';
end $$;
reset role;
do $$ begin
  assert (select banned_until from auth.users where id = '00000000-0000-4000-8000-0000000000c3') = 'infinity', 'sign-in is blocked';
  assert (select count(*) from auth.sessions where user_id = '00000000-0000-4000-8000-0000000000c3') = 0, 'sessions are dropped';
  assert exists (select 1 from public.decks where owner_id = '00000000-0000-4000-8000-0000000000c3'), 'the data is kept';
end $$;

-- 4. Reactivate restores sign-in.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
do $$ begin
  perform public.fc_accounts_reactivate_user('00000000-0000-4000-8000-0000000000c3');
  assert (select status from public.fc_accounts_get_user('00000000-0000-4000-8000-0000000000c3')) = 'active', 'active again';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'user.reactivated')) = 1, 'audited';
end $$;
reset role;
do $$ begin
  assert (select banned_until from auth.users where id = '00000000-0000-4000-8000-0000000000c3') is null, 'the ban is lifted';
end $$;

-- 5. Who may be touched: not oneself, never a super admin, an admin account only by a super admin.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
do $$ begin
  perform t.expect_error($q$select public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000000c2', 'x')$q$, '23514');
  perform t.expect_error($q$select public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000000c1', 'x')$q$, '23514');
  perform t.expect_error($q$select public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000000c5', 'x')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_delete_user('00000000-0000-4000-8000-0000000000c5', 'admin3@example.test', 'x')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000000ff', 'x')$q$, '23503');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c1', true);
do $$ begin
  assert public.fc_accounts_check_super_admin(), 'the super admin';
  perform t.expect_error($q$select public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000000c1', 'x')$q$, '23514');
  perform public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000000c5', 'left the team');
  assert (select status from public.fc_accounts_get_user('00000000-0000-4000-8000-0000000000c5')) = 'deactivated', 'a super admin deactivated an admin';
end $$;

-- 6. Hard delete of an active account (no deactivation needed, A2 2026-11-11): e-mail retyped, reason given; then everything
-- goes and the audit stays.
do $$ begin
  assert (select status from public.fc_accounts_get_user('00000000-0000-4000-8000-0000000000c3')) = 'active', 'alice is still active';
  perform t.expect_error($q$select public.fc_accounts_delete_user('00000000-0000-4000-8000-0000000000c3', 'wrong@example.test', 'gdpr request')$q$, '22023');
  perform t.expect_error($q$select public.fc_accounts_delete_user('00000000-0000-4000-8000-0000000000c3', 'alice@example.test', ' ')$q$, '22023');
  perform public.fc_accounts_delete_user('00000000-0000-4000-8000-0000000000c3', ' ALICE@example.test ', 'gdpr request');
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from auth.users where id = '00000000-0000-4000-8000-0000000000c3'), 'the account is gone';
  assert not exists (select 1 from public.decks where owner_id = '00000000-0000-4000-8000-0000000000c3'), 'its decks are gone';
  assert not exists (select 1 from public.cards where owner_id = '00000000-0000-4000-8000-0000000000c3'), 'its cards are gone';
  assert not exists (select 1 from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000c3'), 'its roles are gone';
  assert (select before ->> 'email' from public.admin_audit_logs where action = 'user.deleted') = 'a***@example.test', 'the audit keeps a masked e-mail';
  assert (select target_id from public.admin_audit_logs where action = 'user.deleted') = '00000000-0000-4000-8000-0000000000c3', 'and the id';
end $$;

rollback;
select 'admin-users: ok' as result;
