-- The notification of a suspended or restored teaching (WBS-NTF-BE-009, migration 20261125030000_create_org_teaching_notification.sql;
-- docs/product/features/notifications.md section 4.2, E38). Run by scripts/test-db.sh with every migration applied.
--   ...c1 admin   ...c2 owner of O1   ...c3 teacher T1 of O1   ...c4 teacher T2 of O1   ...c5 owner of O2   ...c6 teacher T3 of O2

begin;

create schema t;
grant usage on schema t to public;
create function t.expect_count(stmt text, want bigint) returns void language plpgsql as $$
declare got bigint;
begin
  execute stmt into got;
  if got is distinct from want then
    raise exception 'expected % but got % for: %', want, got, stmt;
  end if;
end;
$$;
grant execute on function t.expect_count(text, bigint) to public;
create table t.org (o1 uuid, o2 uuid);
grant all on t.org to public;
insert into t.org default values;
create function t.guard_payload() returns trigger language plpgsql as $g$
begin
  if new.payload::text ~ '@' or new.payload ?| array['email', 'phone', 'score', 'total_score', 'level', 'answer', 'answers'] then
    raise exception 'personal data in a notification payload: %', new.payload;
  end if;
  return new;
end;
$g$;
create trigger notifications_guard_payload before insert or update on public.notifications for each row execute function t.guard_payload();

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000c1', 'admin@example.test'), ('00000000-0000-4000-8000-0000000000c2', 'o1@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 't1@example.test'), ('00000000-0000-4000-8000-0000000000c4', 't2@example.test'),
  ('00000000-0000-4000-8000-0000000000c5', 'o2@example.test'), ('00000000-0000-4000-8000-0000000000c6', 't3@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000c1', 'admin');
-- T1 switched the whole organization category off: the kind is mandatory, so it is created all the same.
insert into public.user_preferences (id, owner_id, key, value) values (gen_random_uuid(), '00000000-0000-4000-8000-0000000000c3', 'notifications.categories', '{"org": false}');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c1', true);
do $$ begin
  update t.org set o1 = public.fc_organizations_create_organization('Trung tâm Hàn ngữ', '00000000-0000-4000-8000-0000000000c2'),
                   o2 = public.fc_organizations_create_organization('Trung tâm Nhật ngữ', '00000000-0000-4000-8000-0000000000c5');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
select public.fc_organizations_add_org_teacher((select o1 from t.org), 't1@example.test');
select public.fc_organizations_add_org_teacher((select o1 from t.org), 't2@example.test');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c5', true);
select public.fc_organizations_add_org_teacher((select o2 from t.org), 't3@example.test');
reset role;
delete from public.notifications;

-- 1. The owner suspends T1: T1 is told (mandatory, whatever the category switch says), nobody else is.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
select public.fc_organizations_set_org_member_status((select o1 from t.org), '00000000-0000-4000-8000-0000000000c3', 'suspended');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.teaching_suspended' and recipient_id = '00000000-0000-4000-8000-0000000000c3'
  and category = 'org' and payload ->> 'change' = 'suspended' and payload ->> 'org_name' = 'Trung tâm Hàn ngữ' and ref_kind = 'organization' and ref_id = (select o1 from t.org)$q$, 1);
select t.expect_count($q$select count(*) from public.notifications$q$, 1);

-- 2. The same status again changes nothing and tells nobody.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
select public.fc_organizations_set_org_member_status((select o1 from t.org), '00000000-0000-4000-8000-0000000000c3', 'suspended');
reset role;
select t.expect_count($q$select count(*) from public.notifications$q$, 1);

-- 3. Restored: a new notification (not a change of the first), saying restored.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
select public.fc_organizations_set_org_member_status((select o1 from t.org), '00000000-0000-4000-8000-0000000000c3', 'active');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.teaching_suspended' and recipient_id = '00000000-0000-4000-8000-0000000000c3'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where payload ->> 'change' = 'restored'$q$, 1);

-- 4. Another organization: suspending T3 tells T3 only, not T1 or T2; changing the rights or the organization's own status is another kind.
delete from public.notifications;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c5', true);
select public.fc_organizations_set_org_member_status((select o2 from t.org), '00000000-0000-4000-8000-0000000000c6', 'suspended');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.teaching_suspended' and recipient_id = '00000000-0000-4000-8000-0000000000c6'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where recipient_id in ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-0000000000c2')$q$, 0);
delete from public.notifications;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
select public.fc_organizations_set_org_member_rights((select o1 from t.org), '00000000-0000-4000-8000-0000000000c4', true, true, false, false, false);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c1', true);
select public.fc_organizations_set_org_status((select o1 from t.org), 'suspended');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.teaching_suspended'$q$, 0);
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.rights_changed' and recipient_id = '00000000-0000-4000-8000-0000000000c4'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.status_changed'$q$, 3);

-- 5. The function of the trigger is internal.
do $$ begin
  assert not has_function_privilege('authenticated', 'private.fc_organizations_notify_org_teaching_suspended_trigger()', 'execute'), 'a trigger function is not callable';
end $$;

rollback;
select 'notification-teaching-suspended: ok';
