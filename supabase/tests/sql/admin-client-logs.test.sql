-- The admin log page reads device logs by account (docs/runbooks/client-logging.md), run by scripts/test-db.sh.
--   ...c1 an admin   ...c2 a learner with a phone (app and Chrome) and a PC   ...c3 a learner with an old row only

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
  ('00000000-0000-4000-8000-0000000000c1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'an_nguyen@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'old.device@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000c1', 'admin');

-- Rows as the client writes them (submit_client_logs stamps owner_id from the caller; here they are inserted directly).
insert into public.client_logs (id, owner_id, device_id, session_id, occurred_at, received_at, level, logger, message, context, app_version) values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000c2', '20000000-0000-4000-8000-000000000001', gen_random_uuid(), now(), now() - interval '5 minutes', 'warn', 'sync-indicator', 'sync failed while connected', '{"os":"Android","browser":"Chrome","installedApp":true}', 'aaa1111'),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000c2', '20000000-0000-4000-8000-000000000001', gen_random_uuid(), now(), now() - interval '4 minutes', 'warn', 'sync-indicator', 'sync connection failed', '{"os":"Android","browser":"Chrome","installedApp":false}', 'aaa1111'),
  ('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000c2', '20000000-0000-4000-8000-000000000002', gen_random_uuid(), now(), now() - interval '3 minutes', 'error', 'app-sync', 'PowerSync connect failed', '{"os":"Windows","browser":"Edge","installedApp":false}', 'bbb2222'),
  ('10000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000000c2', '20000000-0000-4000-8000-000000000002', gen_random_uuid(), now(), now() - interval '2 minutes', 'info', 'device-logging', 'device logging started', '{"os":"Windows","browser":"Edge","installedApp":false}', 'bbb2222'),
  ('10000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-0000000000c3', '20000000-0000-4000-8000-000000000003', gen_random_uuid(), now(), now() - interval '10 minutes', 'warn', 'sync-indicator', 'sync connection failed', '{"installedApp":true}', 'ccc3333'),
  ('10000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-0000000000c3', '20000000-0000-4000-8000-000000000003', gen_random_uuid(), now(), now() - interval '3 days', 'error', 'app-sync', 'too old for a day', '{}', 'ccc3333');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c1', true);

-- 1. The account list: one row per account, with its e-mail, count, kinds of device and last time, latest first.
do $$
declare
  day timestamptz := now() - interval '1 day';
  problems text[] := array['warn', 'error'];
begin
  assert (select count(*) from public.fc_admin_list_client_log_accounts(day, problems)) = 2, 'two accounts sent problems in the day';
  assert (select max(total) from public.fc_admin_list_client_log_accounts(day, problems, p_limit => 1)) = 2, 'accounts total';
  assert (select email from public.fc_admin_list_client_log_accounts(day, problems, p_sort => 'email_asc') limit 1) <= (select email from public.fc_admin_list_client_log_accounts(day, problems, p_sort => 'email_desc') limit 1), 'email_asc before email_desc';
  assert (select entries from public.fc_admin_list_client_log_accounts(day, p_sort => 'entries_desc') limit 1) >= (select entries from public.fc_admin_list_client_log_accounts(day, p_sort => 'entries_asc') limit 1), 'entries sort';
  assert (select email from public.fc_admin_list_client_log_accounts(day, problems) limit 1) = 'an_nguyen@example.test', 'the latest account first';
  assert (select entries from public.fc_admin_list_client_log_accounts(day, problems) where email = 'an_nguyen@example.test') = 3, 'info is not a problem';
  assert (select entries from public.fc_admin_list_client_log_accounts(day) where email = 'an_nguyen@example.test') = 4, 'null levels count every level';
  assert (select devices from public.fc_admin_list_client_log_accounts(day, problems) where email = 'an_nguyen@example.test') = array['Android|Chrome', 'Android|app', 'Windows|Edge'],
    'the app and the browser on one phone are two kinds of device, though they share a device id';
  assert (select devices from public.fc_admin_list_client_log_accounts(day, problems) where email = 'old.device@example.test') = array['|app'], 'a row without an OS has an empty OS';
  assert (select last_received_at from public.fc_admin_list_client_log_accounts(day, problems) where email = 'old.device@example.test') < now() - interval '9 minutes', 'the last time is the newest row in the period';
  assert (select count(*) from public.fc_admin_list_client_log_accounts(now() - interval '30 days', array['error']) where email = 'old.device@example.test') = 1, 'a longer period reaches older rows';
end $$;

-- 2. Searching by e-mail matches a part of it, literally: "_" and "%" are not wildcards.
do $$
declare day timestamptz := now() - interval '1 day';
begin
  assert (select count(*) from public.fc_admin_list_client_log_accounts(day, p_search => 'NGUYEN')) = 1, 'case-insensitive part of the e-mail';
  assert (select count(*) from public.fc_admin_list_client_log_accounts(day, p_search => 'an_n')) = 1, 'an underscore matches itself';
  assert (select count(*) from public.fc_admin_list_client_log_accounts(day, p_search => 'a_n')) = 0, 'an underscore is not a wildcard';
  assert (select count(*) from public.fc_admin_list_client_log_accounts(day, p_search => '%')) = 0, 'a percent sign is not a wildcard';
  assert (select count(*) from public.fc_admin_list_client_log_accounts(day, p_search => '')) = 2, 'an empty search is no search';
  assert (select count(*) from public.fc_admin_list_client_log_accounts(day, p_limit => 1, p_offset => 1)) = 1, 'offset pages through the accounts';
  assert (select email from public.fc_admin_list_client_log_accounts(day, p_owner => '00000000-0000-4000-8000-0000000000c3')) = 'old.device@example.test', 'one account by id';
  assert (select count(*) from public.fc_admin_list_client_log_accounts(day, p_owner => '00000000-0000-4000-8000-0000000000c1')) = 0, 'an account without logs has no row';
end $$;

-- 3. One account's logs: newest first, by kind of device and by version, with the device key on each row.
do $$
declare
  day timestamptz := now() - interval '1 day';
  owner uuid := '00000000-0000-4000-8000-0000000000c2';
begin
  assert (select count(*) from public.fc_admin_list_client_logs(owner, day)) = 4, 'every level of one account';
  assert (select id from public.fc_admin_list_client_logs(owner, day) limit 1) = '10000000-0000-4000-8000-000000000004', 'newest first';
  assert (select count(*) from public.fc_admin_list_client_logs(owner, day, array['warn', 'error'])) = 3, 'by level';
  assert (select count(*) from public.fc_admin_list_client_logs(owner, day, p_device => 'Android|app')) = 1, 'only the installed app on the phone';
  assert (select count(*) from public.fc_admin_list_client_logs(owner, day, p_device => 'Android|Chrome')) = 1, 'only Chrome on the phone';
  assert (select count(*) from public.fc_admin_list_client_logs(owner, day, p_app_version => 'bbb2222')) = 2, 'by version';
  assert (select device from public.fc_admin_list_client_logs(owner, day, p_device => 'Windows|Edge') limit 1) = 'Windows|Edge', 'each row carries its kind of device';
  assert (select count(*) from public.fc_admin_list_client_logs('00000000-0000-4000-8000-0000000000c3', day)) = 1, 'another account, its own rows only';
  assert (select count(*) from public.fc_admin_list_client_logs(owner, day, p_limit => 100000)) = 4, 'an oversized limit is capped, not an error';
  -- The totals and the whitelisted sorts (admin tables): the whole filtered set on every row, an unknown sort refused.
  assert (select max(total) from public.fc_admin_list_client_logs(owner, day, p_limit => 1)) = 4 and (select max(total) from public.fc_admin_list_client_logs(owner, day, array['warn', 'error'], p_limit => 1)) = 3, 'entries total';
  assert (select id from public.fc_admin_list_client_logs(owner, day, p_sort => 'received_asc') limit 1) <> (select id from public.fc_admin_list_client_logs(owner, day) limit 1), 'received_asc reverses the order';
  perform t.expect_error($q$select * from public.fc_admin_list_client_logs('00000000-0000-4000-8000-0000000000c3', now() - interval '1 day', p_sort => 'level_asc')$q$, '22023');
  perform t.expect_error($q$select * from public.fc_admin_list_client_log_accounts(now() - interval '1 day', p_sort => 'id_asc')$q$, '22023');
end $$;

-- 3b. One hour of the histogram: p_to (exclusive) narrows the page and its total to the window, so pages and rows agree; without it nothing changes.
do $$
declare
  owner uuid := '00000000-0000-4000-8000-0000000000c2';
  first_at timestamptz := now() - interval '5 minutes';
  third_at timestamptz := now() - interval '3 minutes';
begin
  assert (select count(*) from public.fc_admin_list_client_logs(owner, first_at, p_to => third_at)) = 2, 'p_from is inclusive and p_to exclusive';
  assert (select max(total) from public.fc_admin_list_client_logs(owner, first_at, p_to => third_at, p_limit => 1)) = 2, 'the total follows the window, not the period';
  assert (select count(*) from public.fc_admin_list_client_logs(owner, first_at, p_to => third_at, p_limit => 1, p_offset => 1)) = 1, 'the second page of the window';
  assert (select count(*) from public.fc_admin_list_client_logs(owner, now() - interval '1 day', p_to => null)) = 4, 'a null p_to is no end';
  assert (select count(*) from public.fc_admin_list_client_logs(owner, now() - interval '1 day', array['warn', 'error'], p_to => third_at + interval '1 microsecond')) = 3, 'p_to works with the level filter';
end $$;

-- 3c. The hourly histogram: errors and warnings of one account per UTC hour, across every page, info left out.
-- 120 more problems five hours ago, more than one page of the list (inserted as the test owner, then back to the admin's session).
reset role;
insert into public.client_logs (id, owner_id, device_id, session_id, occurred_at, received_at, level, logger, message, context, app_version)
select gen_random_uuid(), '00000000-0000-4000-8000-0000000000c2', '20000000-0000-4000-8000-000000000002', gen_random_uuid(), now(),
  date_bin(interval '1 hour', now(), timestamptz '1970-01-01 00:00:00+00') - interval '5 hours' + make_interval(secs => n),
  case when n % 3 = 0 then 'warn' else 'error' end, 'bulk', 'more than one page', '{"os":"Windows","browser":"Edge","installedApp":false}', 'bbb2222'
from generate_series(1, 120) as n;
set local role authenticated;
do $$
declare
  owner uuid := '00000000-0000-4000-8000-0000000000c2';
  day timestamptz := now() - interval '24 hours';
  bulk_hour timestamptz := date_bin(interval '1 hour', now(), timestamptz '1970-01-01 00:00:00+00') - interval '5 hours';
begin
  assert (select errors from public.fc_admin_get_client_logs_histogram(owner, day) where hour_start = bulk_hour) = 80, 'every error of the hour, beyond one page of 50';
  assert (select warnings from public.fc_admin_get_client_logs_histogram(owner, day) where hour_start = bulk_hour) = 40, 'every warning of the hour';
  assert (select sum(errors) + sum(warnings) from public.fc_admin_get_client_logs_histogram(owner, day)) = 123, 'info rows are not counted';
  assert (select bool_and(extract(minute from hour_start at time zone 'utc') = 0 and extract(second from hour_start at time zone 'utc') = 0) from public.fc_admin_get_client_logs_histogram(owner, day)),
    'each bucket starts on a whole UTC hour';
  assert (select count(*) from public.fc_admin_get_client_logs_histogram(owner, day))
    = 1 + (select count(distinct date_bin(interval '1 hour', now() - ago, timestamptz '1970-01-01 00:00:00+00')) from unnest(array[interval '5 minutes', interval '4 minutes', interval '3 minutes']) as ago),
    'one row per hour with a problem, empty hours left out';
  assert (select max(total) from public.fc_admin_list_client_logs(owner, bulk_hour, array['warn', 'error'], p_limit => 50, p_to => bulk_hour + interval '1 hour')) = 120,
    'the list of that hour has the same count as its bar';
  assert (select sum(errors) from public.fc_admin_get_client_logs_histogram(owner, day, p_device => 'Android|Chrome')) = 0
    and (select sum(warnings) from public.fc_admin_get_client_logs_histogram(owner, day, p_device => 'Android|Chrome')) = 1, 'by kind of device';
  assert (select sum(errors) from public.fc_admin_get_client_logs_histogram(owner, day, p_app_version => 'aaa1111')) = 0, 'by version';
  assert (select count(*) from public.fc_admin_get_client_logs_histogram(owner, day, p_to => bulk_hour)) = 0, 'p_to is exclusive';
  assert (select count(*) from public.fc_admin_get_client_logs_histogram('00000000-0000-4000-8000-0000000000c3', now() - interval '30 days')) = 2, 'another account, its own hours only';
  assert (select sum(errors) + sum(warnings) from public.fc_admin_get_client_logs_histogram(null, day)) = 124, 'null owner counts errors and warnings across all accounts';
end $$;

-- 4. Only an admin reads, and the helper functions are not callable from the API.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_admin_list_client_log_accounts(now() - interval '1 day')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_admin_list_client_logs('00000000-0000-4000-8000-0000000000c2', now() - interval '1 day')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_admin_get_client_logs_histogram('00000000-0000-4000-8000-0000000000c2', now() - interval '1 day')$q$, '42501');
  perform t.expect_error($q$select public.fc_admin_get_client_log_device('{}')$q$, '42501');
  perform t.expect_error($q$select public.fc_common_build_ilike_contains_pattern('x')$q$, '42501');
end $$;

rollback;
select 'admin-client-logs: ok' as result;
