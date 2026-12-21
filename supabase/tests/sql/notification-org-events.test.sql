-- Notifications for organisation events (WBS-NTF-BE-005, migration 20261123060000_notification_org_events.sql; docs/product/features/notifications.md
-- section 4.2, N12, AC-N07). Run by scripts/test-db.sh with every migration applied.
--   ...71 admin   ...72 owner   ...73 teacher B   ...74 teacher C   ...75 plain user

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
create table t.org (id uuid);
grant all on t.org to public;
insert into t.org default values;

-- AC-N11: whatever an event writes, a payload never holds an e-mail address, a phone number or a score (the trigger fails the event).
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
  ('00000000-0000-4000-8000-000000000071', 'admin@example.test'),
  ('00000000-0000-4000-8000-000000000072', 'owner@example.test'),
  ('00000000-0000-4000-8000-000000000073', 'b@example.test'),
  ('00000000-0000-4000-8000-000000000074', 'c@example.test'),
  ('00000000-0000-4000-8000-000000000075', 'plain@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-000000000071', 'admin');

set local role authenticated;

-- 1. An admin creates an organisation: the owner is not told "added" (that is for teachers), nobody else is.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
do $$ begin update t.org set id = public.fc_organizations_create_organization('Trung tâm Hàn ngữ', '00000000-0000-4000-8000-000000000072'); end $$;
reset role;
select t.expect_count($q$select count(*) from public.notifications$q$, 0);

-- 2. The owner adds a teacher: the teacher is told (org.added), nobody else.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000072', true);
select public.fc_organizations_add_org_teacher((select id from t.org), 'b@example.test');
select public.fc_organizations_add_org_teacher((select id from t.org), 'c@example.test');
-- Adding someone already in the organisation (on conflict do nothing) says nothing more.
select public.fc_organizations_add_org_teacher((select id from t.org), 'b@example.test');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.added'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.added' and recipient_id = '00000000-0000-4000-8000-000000000073'
  and category = 'org' and counts_badge and payload ->> 'org_name' = 'Trung tâm Hàn ngữ' and ref_kind = 'organization' and ref_id = (select id from t.org)$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where recipient_id in ('00000000-0000-4000-8000-000000000071', '00000000-0000-4000-8000-000000000072', '00000000-0000-4000-8000-000000000075')$q$, 0);

-- 3. Changing a teacher's rights tells that teacher, with what they have now; setting the same rights again says nothing.
delete from public.notifications;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000072', true);
select public.fc_organizations_set_org_member_rights((select id from t.org), '00000000-0000-4000-8000-000000000073', true, true, false, false, true);
select public.fc_organizations_set_org_member_rights((select id from t.org), '00000000-0000-4000-8000-000000000073', true, true, false, false, true);
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.rights_changed' and recipient_id = '00000000-0000-4000-8000-000000000073'
  and (payload ->> 'library_create')::boolean and (payload ->> 'class_create')::boolean and not (payload ->> 'library_edit')::boolean$q$, 1);
select t.expect_count($q$select count(*) from public.notifications$q$, 1);
-- A mandatory kind: it still arrives when the person switched the Trung tâm group off.
insert into public.user_preferences (id, owner_id, key, value) values (gen_random_uuid(), '00000000-0000-4000-8000-000000000073', 'notifications.categories', '{"org": false}');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000072', true);
select public.fc_organizations_set_org_member_rights((select id from t.org), '00000000-0000-4000-8000-000000000073', true, true, true, false, true);
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.rights_changed'$q$, 2);

-- 4. The admin suspends the organisation and opens it again: every member is told each time, the status is in the payload.
delete from public.notifications;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
select public.fc_organizations_set_org_status((select id from t.org), 'suspended');
select public.fc_organizations_set_org_status((select id from t.org), 'suspended');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.status_changed' and payload ->> 'status' = 'suspended'$q$, 3);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000075'$q$, 0);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
select public.fc_organizations_set_org_status((select id from t.org), 'active');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.status_changed' and payload ->> 'status' = 'active'$q$, 3);

-- 5. The owner removes a teacher: the teacher is told; a teacher who leaves on their own is not.
delete from public.notifications;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000072', true);
select public.fc_organizations_remove_org_member((select id from t.org), '00000000-0000-4000-8000-000000000073');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.removed' and recipient_id = '00000000-0000-4000-8000-000000000073' and payload ->> 'org_name' = 'Trung tâm Hàn ngữ'$q$, 1);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000074', true);
select public.fc_organizations_leave_org((select id from t.org));
reset role;
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000074' and kind = 'org.removed'$q$, 0);

-- 6. Deleting an account that is a member (a cascade) still works and tells nobody; so does deleting the organisation.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000072', true);
select public.fc_organizations_add_org_teacher((select id from t.org), 'b@example.test');
reset role;
delete from public.notifications;
delete from auth.users where id = '00000000-0000-4000-8000-000000000073';
select t.expect_count($q$select count(*) from public.notifications$q$, 0);
select t.expect_count($q$select count(*) from public.org_members where user_id = '00000000-0000-4000-8000-000000000073'$q$, 0);
delete from public.class_members where true;
delete from public.organizations where id = (select id from t.org);
select t.expect_count($q$select count(*) from public.notifications$q$, 0);

rollback;
