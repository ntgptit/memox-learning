-- Rename an organization: the admin any, the owner their own while it is active (edu-platform.md ORG-05, admin-platform.md ADM-ORG-01).
-- Run by scripts/test-db.sh.   ...f1 admin   ...f2 owner of O   ...f3 teacher of O   ...f4 owner of O2   ...f5 outsider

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
create table t.ids (name text primary key, id uuid);
grant all on table t.ids to public;
create function t.id(p text) returns uuid language sql stable as $$ select id from t.ids where name = p $$;
grant execute on function t.id(text) to public;
create function t.as_user(p uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', p::text, true) $$;
grant execute on function t.as_user(uuid) to public;
create function t.org_name(p uuid) returns text language sql security definer as $$ select name from public.organizations where id = p $$;
grant execute on function t.org_name(uuid) to public;
create function t.renames(p uuid) returns bigint language sql security definer as $$
  select count(*) from public.admin_audit_logs where action = 'org.renamed' and target_id = p::text
$$;
grant execute on function t.renames(uuid) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000f1', 'admin@example.test'), ('00000000-0000-4000-8000-0000000000f2', 'owner@example.test'),
  ('00000000-0000-4000-8000-0000000000f3', 'teacher@example.test'), ('00000000-0000-4000-8000-0000000000f4', 'owner2@example.test'),
  ('00000000-0000-4000-8000-0000000000f5', 'outsider@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000f1', 'admin');
insert into t.ids (name) values ('o'), ('o2');

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
update t.ids set id = public.fc_organizations_create_organization('Trung tâm A', '00000000-0000-4000-8000-0000000000f2') where name = 'o';
update t.ids set id = public.fc_organizations_create_organization('Trung tâm B', '00000000-0000-4000-8000-0000000000f4') where name = 'o2';
reset role;
insert into public.org_members (org_id, user_id, role) values (t.id('o'), '00000000-0000-4000-8000-0000000000f3', 'teacher');
set local role authenticated;

-- 1. Bad names are refused, whoever asks; the stored name is trimmed (ORG-05).
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select t.expect_error(format('select public.fc_organizations_rename_organization(%L, %L)', t.id('o'), '   '), '22023');
select t.expect_error(format('select public.fc_organizations_rename_organization(%L, %L)', t.id('o'), repeat('x', 121)), '22023');
select t.expect_error(format('select public.fc_organizations_rename_organization(%L, null)', t.id('o')), '22023');
select t.expect_error($q$select public.fc_organizations_rename_organization('00000000-0000-4000-8000-0000000000ff', 'X')$q$, '22023');
select public.fc_organizations_rename_organization(t.id('o'), '  Trung tâm A1  ');
do $$ begin
  assert t.org_name(t.id('o')) = 'Trung tâm A1', 'trimmed name stored';
  assert t.renames(t.id('o')) = 1, 'one audit row';
  assert (select before ->> 'name' from public.fc_admin_list_audit_logs(p_action => 'org.renamed') limit 1) = 'Trung tâm A', 'old name in the audit';
  assert (select after ->> 'name' from public.fc_admin_list_audit_logs(p_action => 'org.renamed') limit 1) = 'Trung tâm A1', 'new name in the audit';
end $$;
-- The same name again writes nothing.
select public.fc_organizations_rename_organization(t.id('o'), 'Trung tâm A1 ');
do $$ begin assert t.renames(t.id('o')) = 1, 'an unchanged name is not audited'; end $$;
-- 120 characters is the limit, inclusive.
select public.fc_organizations_rename_organization(t.id('o2'), repeat('b', 120));

-- 2. The owner renames their own organization; nobody else in or out of it can.
select t.as_user('00000000-0000-4000-8000-0000000000f2');
select public.fc_organizations_rename_organization(t.id('o'), 'Trung tâm A2');
do $$ begin
  assert t.org_name(t.id('o')) = 'Trung tâm A2', 'renamed by the owner';
  assert t.renames(t.id('o')) = 2, 'the owner''s rename is audited too';
end $$;
select t.expect_error(format('select public.fc_organizations_rename_organization(%L, %L)', t.id('o2'), 'X'), '42501');
select t.as_user('00000000-0000-4000-8000-0000000000f3');
select t.expect_error(format('select public.fc_organizations_rename_organization(%L, %L)', t.id('o'), 'X'), '42501');
select t.as_user('00000000-0000-4000-8000-0000000000f5');
select t.expect_error(format('select public.fc_organizations_rename_organization(%L, %L)', t.id('o'), 'X'), '42501');
select t.expect_error($q$select public.fc_organizations_rename_organization('00000000-0000-4000-8000-0000000000ff', 'X')$q$, '42501');

-- 3. Suspended: the owner can no longer rename (E24); the admin still can.
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select public.fc_organizations_set_org_status(t.id('o'), 'suspended');
select t.as_user('00000000-0000-4000-8000-0000000000f2');
select t.expect_error(format('select public.fc_organizations_rename_organization(%L, %L)', t.id('o'), 'Trung tâm A3'), '23514');
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select public.fc_organizations_rename_organization(t.id('o'), 'Trung tâm A3');
do $$ begin assert t.org_name(t.id('o')) = 'Trung tâm A3', 'the admin renames a suspended organization'; end $$;

rollback;
