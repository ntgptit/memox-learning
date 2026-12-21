-- Permission probe matrix (P5, docs/plans/2026-12-12-admin-permissions-design.md section 7.1), run by scripts/test-db.sh.
-- Calls every routine of schema public that authenticated may execute, with every argument null, as each of seven accounts;
-- every service_role routine with a p_actor argument, as service_role with each account as the actor (once with nulls when it has none);
-- a few calls whose gate depends on the target (an admin target, the admin role, a personal media asset, a system or personal exam);
-- the value four checks return (capabilities, create class, support agent, media editor); and the five RLS policies.
-- Each call runs in a subtransaction that is always rolled back (a success raises the sentinel PMOK0), so nothing a call writes stays.
-- Output: one line per cell, probe|account|result, where result is the SQLSTATE (00000 for success), a row count or a returned value.
-- The lines are compared with supabase/tests/sql/support/permission-matrix.expected, recorded on the code before P5 changed any gate.
--   ...5a0 no role  ...5a1 teacher  ...5a2 editor  ...5a3 editor + teacher  ...5a4 admin  ...5a5 super admin  ...5a6 deactivated admin

\set ON_ERROR_STOP on
set client_min_messages = warning;
begin;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000005a0', 'none@probe.test'),
  ('00000000-0000-4000-8000-0000000005a1', 'teacher@probe.test'),
  ('00000000-0000-4000-8000-0000000005a2', 'editor@probe.test'),
  ('00000000-0000-4000-8000-0000000005a3', 'editor-teacher@probe.test'),
  ('00000000-0000-4000-8000-0000000005a4', 'admin@probe.test'),
  ('00000000-0000-4000-8000-0000000005a5', 'super@probe.test'),
  ('00000000-0000-4000-8000-0000000005a6', 'deactivated@probe.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000005a1', 'teacher'),
  ('00000000-0000-4000-8000-0000000005a2', 'editor'),
  ('00000000-0000-4000-8000-0000000005a3', 'editor'),
  ('00000000-0000-4000-8000-0000000005a3', 'teacher'),
  ('00000000-0000-4000-8000-0000000005a4', 'admin'),
  ('00000000-0000-4000-8000-0000000005a5', 'admin'),
  ('00000000-0000-4000-8000-0000000005a5', 'super_admin'),
  ('00000000-0000-4000-8000-0000000005a6', 'admin');
insert into public.deactivated_accounts (user_id, deactivated_by, reason) values
  ('00000000-0000-4000-8000-0000000005a6', '00000000-0000-4000-8000-0000000005a5', 'probe');
update auth.users set banned_until = 'infinity' where id = '00000000-0000-4000-8000-0000000005a6';

insert into public.client_logs (id, owner_id, device_id, session_id, occurred_at, level, logger, message) values
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000005a0', gen_random_uuid(), gen_random_uuid(), now(), 'error', 'probe', 'probe');
insert into realtime.messages (topic, payload, event, private) values ('support:inbox', '{}', 'probe', true);
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, owner_user_id, purpose) values
  ('00000000-0000-4000-8000-0000000005b1', '00000000-0000-4000-8000-0000000005b1.png', 'image', 'image/png', 1, 'avatar.png', 'draft', '00000000-0000-4000-8000-0000000005a0', 'avatar'),
  ('00000000-0000-4000-8000-0000000005b2', '00000000-0000-4000-8000-0000000005b2.png', 'image', 'image/png', 1, 'draft.png', 'draft', null, null),
  ('00000000-0000-4000-8000-0000000005b3', '00000000-0000-4000-8000-0000000005b3.png', 'image', 'image/png', 1, 'personal.png', 'draft', '00000000-0000-4000-8000-0000000005a1', null);

insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-0000000005c1', 'probe-format', 'pbt', 'Probe');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-0000000005c2', '00000000-0000-4000-8000-0000000005c1', 1, 'active');
insert into public.exams (id, code, title, blueprint_id, status) values
  ('00000000-0000-4000-8000-0000000005c3', 'probe-system', 'Probe system exam', '00000000-0000-4000-8000-0000000005c2', 'draft');
insert into public.exams (id, code, title, blueprint_id, status, owner_user_id) values
  ('00000000-0000-4000-8000-0000000005c4', 'probe-personal', 'Probe personal exam', '00000000-0000-4000-8000-0000000005c2', 'draft', '00000000-0000-4000-8000-0000000005a1');

create temp table probe_accounts (account text primary key, id uuid not null);
insert into probe_accounts values
  ('none', '00000000-0000-4000-8000-0000000005a0'), ('teacher', '00000000-0000-4000-8000-0000000005a1'),
  ('editor', '00000000-0000-4000-8000-0000000005a2'), ('editor+teacher', '00000000-0000-4000-8000-0000000005a3'),
  ('admin', '00000000-0000-4000-8000-0000000005a4'), ('super_admin', '00000000-0000-4000-8000-0000000005a5'),
  ('deactivated_admin', '00000000-0000-4000-8000-0000000005a6');
create temp table probe_results (probe text not null, account text not null, result text not null);
grant all on probe_accounts, probe_results to public;

create function pg_temp.probe(p_probe text, p_account text, p_role text, p_sub uuid, p_sql text, p_topic text default null) returns void language plpgsql as $$
declare
  v_state text;
begin
  begin
    perform set_config('request.jwt.claim.sub', coalesce(p_sub::text, ''), true);
    perform set_config('realtime.topic', coalesce(p_topic, ''), true);
    perform set_config('role', p_role, true);
    execute p_sql;
    raise exception 'probe passed' using errcode = 'PMOK0';
  exception when others then
    v_state := sqlstate;
  end;
  insert into probe_results values (p_probe, p_account, case v_state when 'PMOK0' then '00000' else v_state end);
end;
$$;

create function pg_temp.probe_count(p_probe text, p_account text, p_role text, p_sub uuid, p_topic text, p_sql text) returns void language plpgsql as $$
declare
  v_count bigint;
  v_result text;
begin
  begin
    perform set_config('request.jwt.claim.sub', coalesce(p_sub::text, ''), true);
    perform set_config('realtime.topic', coalesce(p_topic, ''), true);
    perform set_config('role', p_role, true);
    execute p_sql into v_count;
    raise exception 'counted' using errcode = 'PMOK0', detail = v_count::text;
  exception when others then
    get stacked diagnostics v_result = pg_exception_detail;
    v_result := case sqlstate when 'PMOK0' then 'rows ' || v_result else sqlstate end;
  end;
  insert into probe_results values (p_probe, p_account, v_result);
end;
$$;

create function pg_temp.probe_value(p_probe text, p_account text, p_role text, p_sub uuid, p_sql text) returns void language plpgsql as $$
declare
  v_value text;
  v_result text;
begin
  begin
    perform set_config('request.jwt.claim.sub', coalesce(p_sub::text, ''), true);
    perform set_config('role', p_role, true);
    execute p_sql into v_value;
    raise exception 'valued' using errcode = 'PMOK0', detail = coalesce(v_value, 'null');
  exception when others then
    get stacked diagnostics v_result = pg_exception_detail;
    v_result := case sqlstate when 'PMOK0' then 'value ' || v_result else sqlstate end;
  end;
  insert into probe_results values (p_probe, p_account, v_result);
end;
$$;

do $$
declare
  r record;
  a record;
  v_args text;
  v_call text;
begin
  for r in
    select p.oid, p.proname, pg_get_function_identity_arguments(p.oid) as signature,
           has_function_privilege('authenticated', p.oid, 'execute') as for_users,
           'p_actor' = any (coalesce(p.proargnames, '{}')) as has_actor
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype
      and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('service_role', p.oid, 'execute'))
    order by p.proname, 2
  loop
    for a in select * from probe_accounts order by account loop
      select coalesce(string_agg(
               case when r.has_actor and not r.for_users and p.proargnames[o] = 'p_actor' then format('%L::uuid', a.id)
                    else format('null::%s', format_type(t, null)) end, ', ' order by o), '')
        into v_args
      from unnest((select proargtypes::oid[] from pg_proc where oid = r.oid)) with ordinality as u(t, o)
      cross join (select proargnames from pg_proc where oid = r.oid) as p;
      v_call := format('select public.%I(%s)', r.proname, v_args);
      if r.for_users then
        perform pg_temp.probe(format('%s(%s)', r.proname, r.signature), a.account, 'authenticated', a.id, v_call);
      elsif r.has_actor then
        perform pg_temp.probe(format('%s(%s) as service_role', r.proname, r.signature), a.account, 'service_role', null, v_call);
      elsif a.account = 'admin' then
        perform pg_temp.probe(format('%s(%s) as service_role', r.proname, r.signature), '-', 'service_role', null, v_call);
      end if;
    end loop;
  end loop;
end $$;

do $$
declare
  a record;
  c record;
begin
  for c in select * from (values
    ('grant_role(no role, editor)', $q$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000005a0', 'editor')$q$),
    ('grant_role(no role, admin)', $q$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000005a0', 'admin')$q$),
    ('grant_role(no role, super_admin)', $q$select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000005a0', 'super_admin')$q$),
    ('grant_role_by_email(no role, editor)', $q$select public.fc_accounts_grant_role_by_email('none@probe.test', 'editor')$q$),
    ('grant_role_by_email(no role, admin)', $q$select public.fc_accounts_grant_role_by_email('none@probe.test', 'admin')$q$),
    ('revoke_role(editor, editor)', $q$select public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000005a2', 'editor')$q$),
    ('revoke_role(admin, admin)', $q$select public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000005a4', 'admin')$q$),
    ('deactivate_user(no role)', $q$select public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000005a0', 'probe')$q$),
    ('deactivate_user(admin)', $q$select public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000005a4', 'probe')$q$),
    ('reactivate_user(deactivated admin)', $q$select public.fc_accounts_reactivate_user('00000000-0000-4000-8000-0000000005a6')$q$),
    ('delete_user(no role)', $q$select public.fc_accounts_delete_user('00000000-0000-4000-8000-0000000005a0', 'none@probe.test', 'probe')$q$),
    ('delete_user(admin)', $q$select public.fc_accounts_delete_user('00000000-0000-4000-8000-0000000005a4', 'admin@probe.test', 'probe')$q$),
    ('update_user_profile(no role)', $q$select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000005a0', 'Probe', null, null)$q$),
    ('update_user_profile(admin)', $q$select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000005a4', 'Probe', null, null)$q$),
    ('record_password_reset(no role)', $q$select public.fc_accounts_record_password_reset('00000000-0000-4000-8000-0000000005a0')$q$),
    ('record_password_reset(admin)', $q$select public.fc_accounts_record_password_reset('00000000-0000-4000-8000-0000000005a4')$q$),
    ('create_exam(system)', $q$select public.fc_exams_create_exam('Probe', 'probe-system', null, null, false, null)$q$),
    ('create_exam(personal)', $q$select public.fc_exams_create_exam('Probe', 'probe-personal', null, null, true, null)$q$)
  ) as v(probe, sql) loop
    for a in select * from probe_accounts order by account loop
      perform pg_temp.probe(c.probe, a.account, 'authenticated', a.id, c.sql);
    end loop;
  end loop;

  for a in select * from probe_accounts order by account loop
    perform pg_temp.probe_count('policy client_logs_admin_select', a.account, 'authenticated', a.id, null, 'select count(*) from public.client_logs');
    perform pg_temp.probe_count('policy roles_admin_select', a.account, 'authenticated', a.id, null, 'select count(*) from public.roles');
    perform pg_temp.probe_count('policy user_roles_select', a.account, 'authenticated', a.id, null, 'select count(*) from public.user_roles');
    perform pg_temp.probe_count('policy support_channels__select__agent', a.account, 'authenticated', a.id, 'support:inbox', 'select count(*) from realtime.messages');
    perform pg_temp.probe('policy support_channels__insert__agent', a.account, 'authenticated', a.id,
      $q$insert into realtime.messages (topic, payload, event, private) values ('support:inbox', '{}', 'probe', true)$q$, 'support:inbox');
    perform pg_temp.probe_count('resolve_asset(avatar of another account) as service_role', a.account, 'service_role', null, null,
      format('select count(*) from public.fc_media_resolve_asset(%L, %L)', a.id, '00000000-0000-4000-8000-0000000005b1'));
    perform pg_temp.probe_count('resolve_asset(system draft) as service_role', a.account, 'service_role', null, null,
      format('select count(*) from public.fc_media_resolve_asset(%L, %L)', a.id, '00000000-0000-4000-8000-0000000005b2'));
    perform pg_temp.probe_count('resolve_asset(personal asset of the teacher) as service_role', a.account, 'service_role', null, null,
      format('select count(*) from public.fc_media_resolve_asset(%L, %L)', a.id, '00000000-0000-4000-8000-0000000005b3'));
  end loop;
end $$;

do $$
declare
  a record;
begin
  for a in select * from probe_accounts order by account loop
    perform pg_temp.probe_value('value fc_accounts_get_my_capabilities()', a.account, 'authenticated', a.id, 'select public.fc_accounts_get_my_capabilities()::text');
    perform pg_temp.probe_value('value fc_classes_check_create_class()', a.account, 'authenticated', a.id, 'select public.fc_classes_check_create_class()::text');
    perform pg_temp.probe_value('value fc_support_check_agent()', a.account, 'authenticated', a.id, 'select public.fc_support_check_agent()::text');
    perform pg_temp.probe_value('value fc_media_check_actor_editor(actor) as service_role', a.account, 'service_role', null,
      format('select public.fc_media_check_actor_editor(%L)::text', a.id));
    perform pg_temp.probe('fc_exams_assert_exam_writable(system exam)', a.account, 'postgres', a.id,
      $q$select public.fc_exams_assert_exam_writable('00000000-0000-4000-8000-0000000005c3')$q$);
    perform pg_temp.probe('fc_exams_assert_exam_writable(personal exam of the teacher)', a.account, 'postgres', a.id,
      $q$select public.fc_exams_assert_exam_writable('00000000-0000-4000-8000-0000000005c4')$q$);
  end loop;
end $$;

select probe || '|' || account || '|' || result from probe_results order by probe, account;
rollback;
