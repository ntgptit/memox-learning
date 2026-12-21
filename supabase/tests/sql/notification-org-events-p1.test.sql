-- Organisation notifications of the second rank (WBS-NTF-BE-011, migration 20261123090000_notification_org_events_p1.sql; docs/product/features/notifications.md
-- section 4.2). Run by scripts/test-db.sh with every migration applied.
--   ...71 admin   ...72 owner   ...73 teacher B (teaches a class alone)   ...74 teacher C   ...75 new owner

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
create table t.org (id uuid, class_id uuid);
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
  ('00000000-0000-4000-8000-000000000071', 'admin@example.test'), ('00000000-0000-4000-8000-000000000072', 'owner@example.test'),
  ('00000000-0000-4000-8000-000000000073', 'b@example.test'), ('00000000-0000-4000-8000-000000000074', 'c@example.test'),
  ('00000000-0000-4000-8000-000000000075', 'newowner@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-000000000071', 'admin');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
do $$ begin update t.org set id = public.fc_organizations_create_organization('Trung tâm Hàn ngữ', '00000000-0000-4000-8000-000000000072'); end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000072', true);
select public.fc_organizations_add_org_teacher((select id from t.org), 'b@example.test');
select public.fc_organizations_add_org_teacher((select id from t.org), 'c@example.test');
select public.fc_organizations_set_org_member_rights((select id from t.org), '00000000-0000-4000-8000-000000000073', true, false, false, false, true);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000073', true);
do $$ begin update t.org set class_id = (public.fc_classes_create_class('Lớp A', (select id from t.org)) ->> 'id')::uuid; end $$;
reset role;
-- Creating the organisation did not tell the owner that ownership changed.
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.owner_changed'$q$, 0);
delete from public.notifications;

-- 1. The admin transfers ownership to a person who is not a member: they become owner, the former owner is told too.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
select public.fc_organizations_transfer_owner((select id from t.org), '00000000-0000-4000-8000-000000000075');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.owner_changed' and recipient_id = '00000000-0000-4000-8000-000000000075' and payload ->> 'change' = 'new'
  and payload ->> 'org_name' = 'Trung tâm Hàn ngữ' and counts_badge$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.owner_changed' and recipient_id = '00000000-0000-4000-8000-000000000072' and payload ->> 'change' = 'former'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.owner_changed'$q$, 2);

-- 2. The admin hands it to an existing teacher (C): C is the new owner, the owner of now (the new person) is the former one.
delete from public.notifications;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
select public.fc_organizations_transfer_owner((select id from t.org), '00000000-0000-4000-8000-000000000074');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.owner_changed' and recipient_id = '00000000-0000-4000-8000-000000000074' and payload ->> 'change' = 'new'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.owner_changed' and recipient_id = '00000000-0000-4000-8000-000000000075' and payload ->> 'change' = 'former'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000073'$q$, 0);

-- 3. A teacher who alone teaches a class leaves on their own: the owner (C) is told, with the number of classes, and it waits for an action.
delete from public.notifications;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000073', true);
select public.fc_organizations_leave_org((select id from t.org));
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.teacher_left' and recipient_id = '00000000-0000-4000-8000-000000000074' and actionable and counts_badge
  and (payload ->> 'classes')::int = 1 and ref_kind = 'organization_takeover'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.teacher_left'$q$, 1);

-- 4. Putting a teacher on the class ends the wait (AC-N06): the owner's row is resolved.
insert into public.class_members (class_id, user_id, role) values ((select class_id from t.org), '00000000-0000-4000-8000-000000000074', 'teacher');
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.teacher_left' and not actionable and resolved_at is not null$q$, 1);

-- 5. A teacher with no class of their own leaves: nothing to take over, nobody is told. A teacher the owner removes tells nobody either.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000076', 'd@example.test'), ('00000000-0000-4000-8000-000000000077', 'e@example.test'), ('00000000-0000-4000-8000-000000000078', 'f@example.test');
insert into public.org_members (org_id, user_id, role) values
  ((select id from t.org), '00000000-0000-4000-8000-000000000076', 'teacher'), ((select id from t.org), '00000000-0000-4000-8000-000000000077', 'teacher'),
  ((select id from t.org), '00000000-0000-4000-8000-000000000078', 'teacher');
insert into public.classes (id, owner_org_id, name, join_code) values
  ('00000000-0000-4000-8000-0000000000a2', (select id from t.org), 'Lớp B', 'XYZBBBB2'), ('00000000-0000-4000-8000-0000000000a3', (select id from t.org), 'Lớp C', 'XYZCCCC3');
insert into public.class_members (class_id, user_id, role) values
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-000000000077', 'teacher'), ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-000000000078', 'teacher');
delete from public.notifications;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000076', true);
select public.fc_organizations_leave_org((select id from t.org));
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000074', true);
select public.fc_organizations_remove_org_member((select id from t.org), '00000000-0000-4000-8000-000000000077');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.teacher_left'$q$, 0);

-- 6. F, who alone teaches class C, leaves: the owner is told that two classes (B, now without a teacher, and C) need someone. Archiving B does not end
-- the wait, archiving C does.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000078', true);
select public.fc_organizations_leave_org((select id from t.org));
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.teacher_left' and actionable and (payload ->> 'classes')::int = 2$q$, 1);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000074', true);
select public.fc_classes_set_class_archived('00000000-0000-4000-8000-0000000000a2', true);
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.teacher_left' and actionable$q$, 1);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000074', true);
select public.fc_classes_set_class_archived('00000000-0000-4000-8000-0000000000a3', true);
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.teacher_left' and not actionable and resolved_at is not null$q$, 1);

rollback;
