-- Device logs grouped into issues by fingerprint, with a status per issue (docs/runbooks/log-triage.md), run by scripts/test-db.sh.
--   ...d1 an admin   ...d2 a learner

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
  ('00000000-0000-4000-8000-0000000000d1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000d2', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000d1', 'admin');

insert into public.client_logs (id, owner_id, device_id, session_id, occurred_at, received_at, level, logger, message, details, context, app_version) values
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', now(), now() - interval '1 hour', 'error', 'study-session',
    'Study session 4f1c2a9e-8d7b-4c3a-9e2f-1a2b3c4d5e6f is already completed', 'Error: rejected at 12' || E'\n' || '    at save (index-abc.js:10:5)', '{"env":"production"}', 'a1b2c3d'),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', now(), now() - interval '2 hours', 'error', 'study-session',
    'Study session 9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d is already completed', 'Error: rejected at 47', '{"env":"production"}', 'a1b2c3d'),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', now(), now() - interval '3 hours', 'warn', 'sync-indicator',
    'sync connection failed', null, '{}', 'dev'),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', now(), now() - interval '3 hours', 'warn', 'sync-indicator',
    'sync failed while connected', null, '{"env":"local"}', 'dev'),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000004', now(), now() - interval '20 minutes', 'error', 'exam-read',
    'reading the exams failed', null, '{"env":"preview","automated":true,"run":"verify-site:main:1"}', 'e5f6a7b'),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000005', now(), now() - interval '5 days', 'error', 'app-sync',
    'PowerSync connect failed', null, '{"env":"production"}', 'a1b2c3d'),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000006', now(), now() - interval '30 minutes', 'error', 'app-sync',
    'PowerSync connect failed', null, '{"env":"production"}', 'a1b2c3d'),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000006', now(), now() - interval '10 minutes', 'info', 'device-logging',
    'device logging started', null, '{"env":"production"}', 'a1b2c3d');

-- 1. The fingerprint: ids, hex, numbers and quoted parts are masked; different words stay apart.
do $$
begin
  assert (select pattern from public.fc_admin_get_client_log_fingerprint('study-session', 'Study session 4f1c2a9e-8d7b-4c3a-9e2f-1a2b3c4d5e6f is already completed', 'Error: rejected at 12' || E'\n' || 'at x'))
    = 'study-session · Study session <id> is already completed · Error: rejected at <n>', 'the id and the number are masked, the stack is left out';
  assert (select fingerprint from public.fc_admin_get_client_log_fingerprint('a', 'Study session 4f1c2a9e-8d7b-4c3a-9e2f-1a2b3c4d5e6f is already completed', null))
    = (select fingerprint from public.fc_admin_get_client_log_fingerprint('a', 'Study session 9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d is already completed', null)), 'two sessions, one fingerprint';
  assert (select fingerprint from public.fc_admin_get_client_log_fingerprint('a', 'sync connection failed', null))
    <> (select fingerprint from public.fc_admin_get_client_log_fingerprint('a', 'sync failed while connected', null)), 'different words, different fingerprints';
  assert (select pattern from public.fc_admin_get_client_log_fingerprint('a', 'build 3f9e2a1c of "My deck" defaced', null)) = 'a · build <hex> of <s> defaced · ',
    'hex with a digit and a quoted part are masked, a hex-looking word is not';
  assert (select fingerprint ~ '^[0-9a-f]{32}$' from public.fc_admin_get_client_log_fingerprint('a', 'm', null)), 'an md5 fingerprint';
end $$;

-- 2. Grouping as postgres (the daily triage): by fingerprint, source filters, the week of counts, new issues.
do $$
declare day timestamptz := now() - interval '1 day';
begin
  assert (select count(*) from public.fc_admin_aggregate_client_log_issues(day, null, null)) = 5, 'five issues of warn and error in the day';
  assert (select lines from public.fc_admin_aggregate_client_log_issues(day) where logger = 'study-session') = 2, 'two lines of one issue';
  assert (select sessions from public.fc_admin_aggregate_client_log_issues(day) where logger = 'study-session') = 2, 'in two sessions';
  assert (select devices from public.fc_admin_aggregate_client_log_issues(day) where logger = 'study-session') = 2, 'on two devices';
  assert (select sample_message from public.fc_admin_aggregate_client_log_issues(day) where logger = 'study-session') = 'Study session 4f1c2a9e-8d7b-4c3a-9e2f-1a2b3c4d5e6f is already completed', 'the newest line is the sample';
  assert not exists (select 1 from public.fc_admin_aggregate_client_log_issues(day) where logger = 'exam-read'), 'automated runs are left out by default';
  assert exists (select 1 from public.fc_admin_aggregate_client_log_issues(day, null, true) where logger = 'exam-read' and envs = array['preview']), 'automated runs on their own';
  assert (select count(*) from public.fc_admin_aggregate_client_log_issues(day, array['local'])) = 2, 'an old line of a dev build without env counts as local';
  assert (select count(*) from public.fc_admin_aggregate_client_log_issues(day, array['production'])) = 2, 'production only';
  assert not exists (select 1 from public.fc_admin_aggregate_client_log_issues(day, null, null) where logger = 'device-logging'), 'info is left out by default';
  assert exists (select 1 from public.fc_admin_aggregate_client_log_issues(day, null, null, array['info'])) , 'info when asked';
  assert (select bool_and(array_length(daily, 1) = 7) from public.fc_admin_aggregate_client_log_issues(day, null, null)), 'seven days of counts';
  assert (select daily[7] from public.fc_admin_aggregate_client_log_issues(day) where logger = 'app-sync') = 1
    and (select (select sum(n) from unnest(daily) as n) from public.fc_admin_aggregate_client_log_issues(day) where logger = 'app-sync') = 2, 'today last, the older line in the week';
  assert (select first_seen < day from public.fc_admin_aggregate_client_log_issues(day) where logger = 'app-sync'), 'first seen before the period';
  assert not (select is_new from public.fc_admin_aggregate_client_log_issues(day) where logger = 'app-sync'), 'an older issue is not new';
  assert (select is_new from public.fc_admin_aggregate_client_log_issues(day) where logger = 'study-session'), 'an issue first seen in the period is new';
  assert (select status from public.fc_admin_aggregate_client_log_issues(day) where logger = 'study-session') = 'open', 'open without a status row';
end $$;

-- 3. The admin page: the list needs logs.view, the aggregate is not callable from the app.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d1', true);
do $$
declare
  day timestamptz := now() - interval '1 day';
  fp text := (select fingerprint from public.fc_admin_list_client_log_issues(day) where logger = 'app-sync');
begin
  assert (select count(*) from public.fc_admin_list_client_log_issues(day)) = 4, 'the list has the issues of the aggregate';
  perform t.expect_error($q$select * from public.fc_admin_aggregate_client_log_issues(now() - interval '1 day')$q$, '42501');
  perform t.expect_error($q$select public.fc_admin_set_client_log_issue_status(md5('x'), 'fixed')$q$, '22023');
  perform t.expect_error($q$select public.fc_admin_set_client_log_issue_status('not a fingerprint', 'open')$q$, '22023');
  perform public.fc_admin_set_client_log_issue_status(fp, 'acknowledged', 'looking', '2026-12-18-sync-failure');
  assert (select status from public.fc_admin_list_client_log_issues(day) where fingerprint = fp) = 'acknowledged', 'acknowledged';
  assert (select defect_id from public.fc_admin_list_client_log_issues(day) where fingerprint = fp) = '2026-12-18-sync-failure', 'with its defect';
  perform public.fc_admin_set_client_log_issue_status(fp, 'resolved', p_resolved_in_version => 'b2c3d4e');
  assert not (select is_regressed from public.fc_admin_list_client_log_issues(day) where fingerprint = fp), 'resolved after the last line';
end $$;

-- 4. A line after the fix brings the issue back as regressed, first in the list.
reset role;
do $$
begin
  assert (select count(*) from public.admin_audit_logs where action = 'client_log_issue.set_status') = 2, 'each change is audited';
  assert (select after ->> 'status' from public.admin_audit_logs where action = 'client_log_issue.set_status' and before is not null and after ->> 'status' = 'resolved') = 'resolved', 'the audit keeps the new status';
end $$;
update public.client_log_issues set resolved_at = now() - interval '15 minutes';
insert into public.client_logs (id, owner_id, device_id, session_id, occurred_at, received_at, level, logger, message, context, app_version) values
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-000000000001', gen_random_uuid(), now(), now() - interval '1 minute', 'error', 'app-sync', 'PowerSync connect failed', '{"env":"production"}', 'b2c3d4e');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d1', true);
do $$
begin
  assert (select logger from public.fc_admin_list_client_log_issues(now() - interval '1 day') limit 1) = 'app-sync', 'the regressed issue comes first';
  assert (select is_regressed from public.fc_admin_list_client_log_issues(now() - interval '1 day') limit 1), 'regressed';
  perform t.expect_error($q$select count(*) from public.client_log_issues$q$, '42501');
end $$;

-- 5. A learner without logs.view.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d2', true);
do $$
begin
  perform t.expect_error($q$select * from public.fc_admin_list_client_log_issues(now() - interval '1 day')$q$, '42501');
  perform t.expect_error($q$select public.fc_admin_set_client_log_issue_status(md5('x'), 'open')$q$, '42501');
end $$;

rollback;
