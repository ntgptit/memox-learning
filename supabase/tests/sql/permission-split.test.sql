-- The four permissions split on the P5 design section 12 decision (Q7, 2026-12-12), run by scripts/test-db.sh:
-- users.manage -> users.edit, users.deactivate, users.delete, users.invite; exams.publish -> exams.publish, exams.delete, exams.reports.view;
-- wallet.adjust -> wallet.coins.adjust, premium.grant; exams.templates.manage -> exams.templates.manage, exams.catalogue.manage.
-- Each gate lets through exactly the account whose one probe role holds its permission and refuses (42501) the others.

begin;

create schema t;
grant usage on schema t to public;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000007f0', 'target@split.test');

insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-0000000007c1', 'split-format', 'pbt', 'Split');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-0000000007c2', '00000000-0000-4000-8000-0000000007c1', 1, 'active');
insert into public.exams (id, code, title, blueprint_id, status) values
  ('00000000-0000-4000-8000-0000000007c3', 'split-system', 'Split system exam', '00000000-0000-4000-8000-0000000007c2', 'draft');

create table t.holders (permission_code text primary key, holder uuid not null);
insert into t.holders values
  ('users.edit', '00000000-0000-4000-8000-0000000007a1'), ('users.deactivate', '00000000-0000-4000-8000-0000000007a2'),
  ('users.delete', '00000000-0000-4000-8000-0000000007a3'), ('users.invite', '00000000-0000-4000-8000-0000000007a4'),
  ('exams.publish', '00000000-0000-4000-8000-0000000007a5'), ('exams.delete', '00000000-0000-4000-8000-0000000007a6'),
  ('exams.reports.view', '00000000-0000-4000-8000-0000000007a7'), ('wallet.coins.adjust', '00000000-0000-4000-8000-0000000007a8'),
  ('premium.grant', '00000000-0000-4000-8000-0000000007a9'), ('exams.templates.manage', '00000000-0000-4000-8000-0000000007aa'),
  ('exams.catalogue.manage', '00000000-0000-4000-8000-0000000007ab');
grant select on t.holders to public;

insert into auth.users (id, email) select holder, replace(permission_code, '.', '-') || '@split.test' from t.holders;
insert into public.roles (code, name, is_system)
  select 'split_' || replace(permission_code, '.', '_'), 'Split probe ' || permission_code, false from t.holders;
insert into public.role_permissions (role_code, permission_code)
  select 'split_' || replace(permission_code, '.', '_'), permission_code from t.holders;
insert into public.user_roles (user_id, role_code)
  select holder, 'split_' || replace(permission_code, '.', '_') from t.holders;

-- 1. The catalogue: the two split codes are gone, the eleven are there, the super-only ones are the money and the admin ones.
do $$ begin
  assert not exists (select 1 from public.permissions where code in ('users.manage', 'wallet.adjust')), 'users.manage and wallet.adjust are split';
  assert (select count(*) from public.permissions p join t.holders h on h.permission_code = p.code) = 11, 'the eleven permissions of the split';
  assert (select array_agg(code order by code) from public.permissions where super_only)
    = array['admins.manage', 'ads.accounts.manage', 'premium.grant', 'wallet.coins.adjust'], 'the super-only permissions (roles.manage moved to admin by Q1)';
end $$;

-- 2. Every system role holds each new permission exactly when it held the permission it was split from.
do $$
declare
  v_wrong text;
begin
  select string_agg(format('%s:%s', x.role_code, x.code), ', ') into v_wrong
  from (
    select r.code as role_code, s.code,
           exists (select 1 from public.role_permissions rp where rp.role_code = r.code and rp.permission_code = s.code) as has_new,
           s.expected_holders @> array[r.code] as should
    from public.roles r
    cross join (values
      ('users.edit', array['super_admin', 'admin']), ('users.deactivate', array['super_admin', 'admin']),
      ('users.delete', array['super_admin', 'admin']), ('users.invite', array['super_admin', 'admin']),
      ('exams.publish', array['super_admin', 'admin']), ('exams.delete', array['super_admin', 'admin']),
      ('exams.reports.view', array['super_admin', 'admin']), ('wallet.coins.adjust', array['super_admin']),
      ('premium.grant', array['super_admin']), ('exams.templates.manage', array['super_admin', 'admin']),
      ('exams.catalogue.manage', array['super_admin', 'admin'])
    ) as s(code, expected_holders)
    where r.is_system
  ) x
  where x.has_new <> x.should;
  assert v_wrong is null, format('system role grants differ from the permission they were split from: %s', v_wrong);
end $$;

-- 3. Each gate answers 42501 to every probe account but the one holding its permission.
create table t.probes (permission_code text not null, call text not null, actor_call boolean not null default false);
insert into t.probes values
  ('users.edit', $q$select public.fc_accounts_update_user_profile('00000000-0000-4000-8000-0000000007ff', 'x', null, null)$q$, false),
  ('users.deactivate', $q$select public.fc_accounts_deactivate_user('00000000-0000-4000-8000-0000000007ff', 'x')$q$, false),
  ('users.deactivate', $q$select public.fc_accounts_reactivate_user('00000000-0000-4000-8000-0000000007ff')$q$, false),
  ('users.delete', $q$select public.fc_accounts_delete_user('00000000-0000-4000-8000-0000000007ff', 'x@split.test', 'x')$q$, false),
  ('users.invite', $q$select public.fc_accounts_record_password_reset('00000000-0000-4000-8000-0000000007ff')$q$, false),
  ('users.invite', $q$select public.fc_accounts_check_admin_invite(%L)$q$, true),
  ('exams.publish', $q$select public.fc_exams_publish_exam('00000000-0000-4000-8000-0000000007ff')$q$, false),
  ('exams.publish', $q$select public.fc_exams_unpublish_exam('00000000-0000-4000-8000-0000000007c3')$q$, false),
  ('exams.delete', $q$select public.fc_exams_delete_exam('00000000-0000-4000-8000-0000000007ff')$q$, false),
  ('exams.delete', $q$select public.fc_exams_soft_delete_exams('{}'::uuid[])$q$, false),
  ('exams.delete', $q$select public.fc_exams_restore_exams('{}'::uuid[])$q$, false),
  ('exams.reports.view', $q$select public.fc_exams_get_exam_report('00000000-0000-4000-8000-0000000007ff')$q$, false),
  ('wallet.coins.adjust', $q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000007ff', 0, 'x', 'split-probe')$q$, false),
  ('premium.grant', $q$select public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000007ff', 0, false, 'x', 'split-probe')$q$, false),
  ('premium.grant', $q$select public.fc_wallet_revoke_premium('00000000-0000-4000-8000-0000000007ff', 'x', 'split-probe')$q$, false),
  ('exams.templates.manage', $q$select public.fc_exams_list_group_templates_manage('00000000-0000-4000-8000-0000000007ff')$q$, false),
  ('exams.templates.manage', $q$select public.fc_exams_update_group_template_text('00000000-0000-4000-8000-0000000007ff', '', '')$q$, false),
  ('exams.templates.manage', $q$select public.fc_exams_save_group_template_as_new('00000000-0000-4000-8000-0000000007ff', '{}'::jsonb)$q$, false),
  ('exams.templates.manage', $q$select public.fc_exams_save_section_templates('00000000-0000-4000-8000-0000000007ff', '[]'::jsonb)$q$, false),
  ('exams.catalogue.manage', $q$select public.fc_exams_save_exam_type(null, '', '', 0, true)$q$, false),
  ('exams.catalogue.manage', $q$select public.fc_exams_save_exam_format(null, null, '', '', 'pbt', '', true)$q$, false),
  ('exams.catalogue.manage', $q$select public.fc_exams_save_frame('00000000-0000-4000-8000-0000000007ff', '{}'::jsonb)$q$, false),
  ('exams.catalogue.manage', $q$select public.fc_exams_set_frame_status('00000000-0000-4000-8000-0000000007ff', 'active')$q$, false),
  ('exams.catalogue.manage', $q$select public.fc_exams_delete_frame('00000000-0000-4000-8000-0000000007ff')$q$, false);
grant select on t.probes to public;

do $$
declare
  p record;
  h record;
  v_state text;
  v_wrong text[] := '{}';
begin
  for p in select * from t.probes loop
    for h in select * from t.holders loop
      v_state := null;
      begin
        if p.actor_call then
          perform set_config('role', 'service_role', true);
          perform set_config('request.jwt.claim.sub', '', true);
          execute format(p.call, h.holder);
        else
          perform set_config('role', 'authenticated', true);
          perform set_config('request.jwt.claim.sub', h.holder::text, true);
          execute p.call;
        end if;
        raise exception 'probe passed' using errcode = 'PSOK0';
      exception when others then
        v_state := sqlstate;
      end;
      perform set_config('role', 'postgres', true);
      if (v_state = '42501') = (h.permission_code = p.permission_code) then
        v_wrong := v_wrong || format('%s by %s gave %s', split_part(split_part(p.call, '(', 1), '.', 2), h.permission_code, v_state);
      end if;
    end loop;
  end loop;
  assert cardinality(v_wrong) = 0, array_to_string(v_wrong, '; ');
end $$;

rollback;
select 'permission-split: ok' as result;
