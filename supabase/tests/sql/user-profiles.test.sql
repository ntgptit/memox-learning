-- Server-side rules of user profiles and the extended account list, run by scripts/test-db.sh.
--   ...a1 admin  ...a2 learner A  ...a3 learner B  ...a4 another admin  ...a5 learner C (deactivated)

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
values (1, 'en', 'English', 'English', 1, 1, 'ltr', 'language'), (2, 'vi', 'Vietnamese', 'Tiếng Việt', 1, 1, 'ltr', 'language'),
  (900, 'topic', 'Topic', 'Topic', 9, 9, 'ltr', 'topic')
on conflict (id) do nothing;
insert into auth.users (id, email, email_confirmed_at, last_sign_in_at, created_at) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test', now(), now(), '2026-01-01'),
  ('00000000-0000-4000-8000-0000000000a2', 'alice@example.test', now(), now() - interval '2 days', '2026-02-01'),
  ('00000000-0000-4000-8000-0000000000a3', 'bob@example.test', now(), null, '2026-03-01'),
  ('00000000-0000-4000-8000-0000000000a4', 'admin2@example.test', now(), now(), '2026-01-02'),
  ('00000000-0000-4000-8000-0000000000a5', 'carol@example.test', now(), now(), '2026-04-01');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'), ('00000000-0000-4000-8000-0000000000a4', 'admin');

-- 1. A learner reads and writes only through the two functions; the table itself is closed.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  perform t.expect_error($q$select * from public.user_profiles$q$, '42501');
  assert public.fc_accounts_get_my_profile() is null, 'no row before the first save';
  perform public.fc_accounts_save_my_profile('  Alice Nguyen  ', 2::smallint, 'exam');
  assert public.fc_accounts_get_my_profile() ->> 'display_name' = 'Alice Nguyen', 'the name is trimmed';
  assert (public.fc_accounts_get_my_profile() ->> 'native_language_id')::int = 2, 'language kept';
  assert public.fc_accounts_get_my_profile() ->> 'learning_goal' = 'exam', 'goal kept';
  perform public.fc_accounts_save_my_profile('Alice', null, '');
  assert public.fc_accounts_get_my_profile() ->> 'learning_goal' is null and public.fc_accounts_get_my_profile() ->> 'native_language_id' is null, 'empty values clear the optional fields';
  perform public.fc_accounts_save_my_profile('Alice', 1::smallint, null);
  perform t.expect_error($q$select public.fc_accounts_save_my_profile('', null, null)$q$, '23514');
  perform t.expect_error($q$select public.fc_accounts_save_my_profile(repeat('x', 61), null, null)$q$, '23514');
  perform t.expect_error($q$select public.fc_accounts_save_my_profile(E'a\nb', null, null)$q$, '23514');
  perform t.expect_error($q$select public.fc_accounts_save_my_profile('x', null, 'fame')$q$, '22023');
  perform t.expect_error($q$select public.fc_accounts_save_my_profile('x', 999::smallint, null)$q$, '22023');
  perform t.expect_error($q$select public.fc_accounts_save_my_profile('x', 900::smallint, null)$q$, '22023');
  perform t.expect_error($q$select * from public.fc_accounts_list_users()$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000000a3', 'x', null, null)$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_record_password_reset('00000000-0000-4000-8000-0000000000a3')$q$, '42501');
end $$;
-- Another learner never sees Alice's profile.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  assert public.fc_accounts_get_my_profile() is null, 'a profile is private to its owner';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.user_profiles) = 1, 'one profile row, upserted not duplicated';
end $$;

-- 2. The admin list: names, search by name, sorting, created-date range.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ begin
  assert (select display_name from public.fc_accounts_list_users(p_search => 'alice@')) = 'Alice', 'the list shows the display name';
  assert (select count(*) from public.fc_accounts_list_users(p_search => 'ALI')) = 1, 'search by e-mail or name';
  perform public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000000a3', 'Zed', null, 'work');
  assert (select email from public.fc_accounts_list_users(p_search => 'zed')) = 'bob@example.test', 'search by display name only';
  assert (select array_agg(email order by ord) from (select email, row_number() over () ord from public.fc_accounts_list_users(p_sort => 'created_asc')) x) =
    array['admin@example.test', 'admin2@example.test', 'alice@example.test', 'bob@example.test', 'carol@example.test'], 'created_asc';
  assert (select email from public.fc_accounts_list_users(p_sort => 'created_desc') limit 1) = 'carol@example.test', 'created_desc is the default order';
  assert (select email from public.fc_accounts_list_users(p_sort => 'email_asc') limit 1) = 'admin2@example.test', 'email_asc';
  assert (select email from public.fc_accounts_list_users(p_sort => 'name_asc') limit 1) = 'alice@example.test', 'name_asc puts Alice first, accounts without a name last';
  assert (select email from public.fc_accounts_list_users(p_sort => 'last_sign_in_asc') limit 1) = 'bob@example.test', 'never signed in first when ascending';
  assert (select email from public.fc_accounts_list_users(p_sort => 'last_sign_in_desc') order by last_sign_in_at desc nulls last limit 1) is not null, 'last_sign_in_desc runs';
  assert (select count(*) from public.fc_accounts_list_users(p_created_from => '2026-02-01', p_created_to => '2026-04-01')) = 2, 'from inclusive, to exclusive';
  assert (select max(total) from public.fc_accounts_list_users(p_created_from => '2026-02-01', p_limit => 1)) = 3, 'the total counts the filtered set';
  perform t.expect_error($q$select * from public.fc_accounts_list_users(p_sort => 'password')$q$, '22023');
  -- Both directions of every sortable column (the table's headings), and the profile on each row (the edit dialog's start).
  assert (select email from public.fc_accounts_list_users(p_sort => 'email_desc') limit 1) = 'carol@example.test', 'email_desc';
  assert (select email from public.fc_accounts_list_users(p_sort => 'name_desc') limit 1) = 'bob@example.test', 'name_desc puts Zed first, accounts without a name last';
  assert (select learning_goal from public.fc_accounts_list_users(p_search => 'bob@')) = 'work', 'a row carries the learning goal';
  assert (select native_language_id from public.fc_accounts_list_users(p_search => 'bob@')) is null, 'and the native language (none set)';
  assert (select learning_goal from public.fc_accounts_get_user('00000000-0000-4000-8000-0000000000a3')) = 'work', 'the detail carries the profile';
end $$;

-- 3. Admin edits a profile: audited with before/after, a repeat changes nothing, bad values are refused.
do $$ begin
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'user.profile_updated')) = 1, 'one audit row';
  perform public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000000a3', 'Zed', null, 'work');
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'user.profile_updated')) = 1, 'an unchanged profile leaves no trace';
  perform t.expect_error($q$select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000000a3', repeat('x', 61), null, null)$q$, '23514');
  perform t.expect_error($q$select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000000a1', 'me', null, null)$q$, '23514');
  perform t.expect_error($q$select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000000a4', 'x', null, null)$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000000ff', 'x', null, null)$q$, '23503');
end $$;
reset role;
do $$ begin
  assert (select after ->> 'display_name' from public.admin_audit_logs where action = 'user.profile_updated') = 'Zed', 'after is kept';
  assert (select before ->> 'display_name' from public.admin_audit_logs where action = 'user.profile_updated') is null, 'before was empty';
end $$;

-- 4. Password reset: allowed targets only, deactivated refused, audited.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ begin
  assert public.fc_accounts_record_password_reset('00000000-0000-4000-8000-0000000000a2') = 'alice@example.test', 'returns the address to mail';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'user.password_reset_requested')) = 1, 'audited';
  perform public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000000a5', 'spam');
  perform t.expect_error($q$select public.fc_accounts_record_password_reset('00000000-0000-4000-8000-0000000000a5')$q$, '23514');
  perform t.expect_error($q$select public.fc_accounts_record_password_reset('00000000-0000-4000-8000-0000000000a1')$q$, '23514');
  perform t.expect_error($q$select public.fc_accounts_record_password_reset('00000000-0000-4000-8000-0000000000a4')$q$, '42501');
end $$;
reset role;

-- 5. A hard delete takes the profile with it.
do $$ begin
  delete from auth.users where id = '00000000-0000-4000-8000-0000000000a2';
  assert not exists (select 1 from public.user_profiles where user_id = '00000000-0000-4000-8000-0000000000a2'), 'profile cascades';
end $$;

rollback;
select 'user-profiles: ok' as result;
