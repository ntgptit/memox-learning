-- Server-side rules of system settings (WBS 7.8), run by scripts/test-db.sh.
--   ...a1 admin  ...a2 learner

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
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000a1', 'admin');

-- 1. A learner reads only the public settings, and changes nothing.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$
declare s jsonb := public.fc_admin_get_public_settings();
begin
  assert s ? 'support.contact_email', 'public settings are readable';
  assert not (s ? 'feature.exam'), 'the exam area has no switch any more (removed 2026-11-12)';
  assert not (s ? 'limits.client_log_retention_days'), 'an internal setting is not public';
  perform t.expect_error($q$select * from public.fc_admin_list_settings()$q$, '42501');
  perform t.expect_error($q$select public.fc_admin_set_setting('support.contact_email', '"x@example.test"')$q$, '42501');
  perform t.expect_error($q$select * from public.app_settings$q$, '42501');
end $$;

-- 2. An admin lists all, sets with the right type, and each real change is audited once.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ begin
  assert (select count(*) from public.fc_admin_list_settings()) = 30, 'an admin lists every setting (support contact, log retention, personal media quota, coins flag, eight ads settings, notification due hours and Premium days, three class-invite limits, six support chat settings, seven story limits)';
  perform public.fc_admin_set_setting('support.contact_email', '"help@example.test"');
  perform public.fc_admin_set_setting('support.contact_email', '"help@example.test"');
  perform public.fc_admin_set_setting('limits.client_log_retention_days', '14');
  assert (select value from public.fc_admin_list_settings() where key = 'support.contact_email') = '"help@example.test"'::jsonb, 'the value changed';
  assert (public.fc_admin_get_public_settings() -> 'support.contact_email') = '"help@example.test"'::jsonb, 'learners see the new public value';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'setting.changed')) = 2, 'one audit row per real change, none for a repeat';
  assert (select before -> 'value' from public.fc_admin_list_audit_logs(p_action => 'setting.changed', p_target_id => 'support.contact_email')) = '""'::jsonb, 'the old value is kept';
end $$;

-- 3. Wrong type and unknown key are refused and leave no trace.
do $$ begin
  perform t.expect_error($q$select public.fc_admin_set_setting('support.contact_email', 'true')$q$, '22023');
  perform t.expect_error($q$select public.fc_admin_set_setting('limits.client_log_retention_days', 'null')$q$, '22023');
  perform t.expect_error($q$select public.fc_admin_set_setting('nope', 'true')$q$, '22023');
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'setting.changed')) = 2, 'refused changes are not logged';
end $$;

-- 4. Description and default value (P3, ADM-CFG-01, ADM-CFG-03): an admin changes them, never the value nor the public flag.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  perform t.expect_error($q$select public.fc_admin_set_setting_details('limits.client_log_retention_days', 'x', '30')$q$, '42501');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare v_before record; v_after record;
begin
  select * into v_before from public.fc_admin_list_settings() where key = 'limits.client_log_retention_days';
  perform public.fc_admin_set_setting_details('limits.client_log_retention_days', '  Số ngày giữ log thiết bị.  ', '30');
  select * into v_after from public.fc_admin_list_settings() where key = 'limits.client_log_retention_days';
  assert v_after.description = 'Số ngày giữ log thiết bị.' and v_after.default_value = '30'::jsonb, 'description (trimmed) and default changed';
  assert v_after.value = v_before.value and v_after.is_public = v_before.is_public, 'the value and the public flag stay';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'setting.details_changed')) = 1, 'one audit row';
  perform public.fc_admin_set_setting_details('limits.client_log_retention_days', 'Số ngày giữ log thiết bị.', '30');
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'setting.details_changed')) = 1, 'a repeat is not audited';
  perform public.fc_admin_set_setting_details('support.contact_email', '', '""');
  assert (select description = '' from public.fc_admin_list_settings() where key = 'support.contact_email'), 'an empty description is allowed';
  perform t.expect_error($q$select public.fc_admin_set_setting_details('limits.client_log_retention_days', 'x', '"30"')$q$, '22023');
  perform t.expect_error($q$select public.fc_admin_set_setting_details('limits.client_log_retention_days', 'x', null)$q$, '22023');
  perform t.expect_error($q$select public.fc_admin_set_setting_details('limits.client_log_retention_days', repeat('x', 301), '30')$q$, '22023');
  perform t.expect_error($q$select public.fc_admin_set_setting_details('nope', 'x', '1')$q$, '22023');
end $$;

rollback;
select 'admin-settings: ok' as result;
