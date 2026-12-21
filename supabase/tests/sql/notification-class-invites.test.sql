-- The notifications of an e-mail invite to a class (WBS-NTF-BE-007 and class.invite_answered of WBS-NTF-BE-010, migration
-- 20261125040000_create_class_invite_notifications.sql; docs/product/features/notifications.md section 4.1, E14, N2, N6).
-- Run by scripts/test-db.sh with every migration applied.
--   ...d1 teacher T   ...d2 invitee E   ...d3 invitee F   ...d4 invitee G (switched the class category off)   ...d5 invitee H   ...d6 learner S (joins by code)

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
create table t.ids (name text primary key, id uuid);
grant all on table t.ids to public;
create function t.id(p text) returns uuid language sql stable as $$ select id from t.ids where name = p $$;
grant execute on function t.id(text) to public;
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
  ('00000000-0000-4000-8000-0000000000d1', 't@example.test'), ('00000000-0000-4000-8000-0000000000d2', 'e@example.test'),
  ('00000000-0000-4000-8000-0000000000d3', 'f@example.test'), ('00000000-0000-4000-8000-0000000000d4', 'g@example.test'),
  ('00000000-0000-4000-8000-0000000000d5', 'h@example.test'), ('00000000-0000-4000-8000-0000000000d6', 's@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000d1', 'teacher');
insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-4000-8000-0000000000d1', 'Cô Thu'), ('00000000-0000-4000-8000-0000000000d2', 'E'), ('00000000-0000-4000-8000-0000000000d3', 'F'),
  ('00000000-0000-4000-8000-0000000000d4', 'G'), ('00000000-0000-4000-8000-0000000000d5', 'H'), ('00000000-0000-4000-8000-0000000000d6', 'S');
insert into public.user_preferences (id, owner_id, key, value) values (gen_random_uuid(), '00000000-0000-4000-8000-0000000000d4', 'notifications.categories', '{"class": false}');
insert into t.ids (name) values ('class'), ('inviteE'), ('inviteF'), ('inviteG'), ('inviteH'), ('inviteLate');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d1', true);
update t.ids set id = (public.fc_classes_create_class('Lớp TOPIK') ->> 'id')::uuid where name = 'class';
reset role;
create table t.code as select join_code as code from public.classes where id = t.id('class');
grant select on t.code to public;
delete from public.notifications;

-- 1. An invite for an account: the invited person gets one class.invite that waits for an action and counts on the badge; nobody else is told, and
-- the notification ends when the invite does (its expires_at). The switch of the class category is respected (the kind is not mandatory).
set local role service_role;
do $$ begin
  update t.ids set id = public.fc_classes_create_email_invite('00000000-0000-4000-8000-0000000000d1', t.id('class'), 'e@example.test', '00000000-0000-4000-8000-0000000000d2') where name = 'inviteE';
  update t.ids set id = public.fc_classes_create_email_invite('00000000-0000-4000-8000-0000000000d1', t.id('class'), 'f@example.test', '00000000-0000-4000-8000-0000000000d3') where name = 'inviteF';
  update t.ids set id = public.fc_classes_create_email_invite('00000000-0000-4000-8000-0000000000d1', t.id('class'), 'g@example.test', '00000000-0000-4000-8000-0000000000d4') where name = 'inviteG';
  update t.ids set id = public.fc_classes_create_email_invite('00000000-0000-4000-8000-0000000000d1', t.id('class'), 'h@example.test', '00000000-0000-4000-8000-0000000000d5') where name = 'inviteH';
end $$;
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.invite' and recipient_id = '00000000-0000-4000-8000-0000000000d2' and actionable and counts_badge
  and ref_kind = 'class_invite' and ref_id = (select id from t.ids where name = 'inviteE') and payload ->> 'class_name' = 'Lớp TOPIK'
  and expires_at = (select expires_at from public.class_invites where id = (select id from t.ids where name = 'inviteE'))$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.invite'$q$, 3);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000d4'$q$, 0);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000d1'$q$, 0);

-- 2. Accepting: the invited person's notification is handled (no action left); the teacher who invited hears it, and a second acceptance in the same class
-- joins the same line (merged, N4); they are not also told that a learner joined.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d2', true);
select public.fc_classes_accept_class_invite(t.id('inviteE'));
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.invite' and recipient_id = '00000000-0000-4000-8000-0000000000d2' and not actionable and resolved_at is not null$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.invite_answered' and recipient_id = '00000000-0000-4000-8000-0000000000d1' and count = 1$q$, 1);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d3', true);
select public.fc_classes_accept_class_invite(t.id('inviteF'));
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.invite_answered' and recipient_id = '00000000-0000-4000-8000-0000000000d1'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.invite_answered' and count = 2$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.member_joined'$q$, 0);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.invite' and recipient_id = '00000000-0000-4000-8000-0000000000d3' and not actionable$q$, 1);

-- 3. Revoking: the notification of the invited person is handled and the teacher is not told anything.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d1', true);
select public.fc_classes_revoke_class_invite(t.id('inviteH'));
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.invite' and recipient_id = '00000000-0000-4000-8000-0000000000d5' and not actionable and resolved_at is not null$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.invite_answered' and count = 2$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.invite_answered'$q$, 1);

-- 4. A learner who joins by the class code still raises class.member_joined; nobody else is told.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d6', true);
select public.fc_classes_join_class_by_code((select code from t.code));
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.member_joined' and recipient_id = '00000000-0000-4000-8000-0000000000d1'$q$, 1);

-- 5. An invite sent to an address with no account tells nobody; once the confirmed owner of the address opens their invites it is handed to them
-- and they get the notification.
delete from public.notifications;
set local role service_role;
do $$ begin
  update t.ids set id = public.fc_classes_create_email_invite('00000000-0000-4000-8000-0000000000d1', t.id('class'), 'late@example.test', null) where name = 'inviteLate';
end $$;
reset role;
select t.expect_count($q$select count(*) from public.notifications$q$, 0);
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-4000-8000-0000000000e1', 'late@example.test', now());
insert into public.user_profiles (user_id, display_name) values ('00000000-0000-4000-8000-0000000000e1', 'Late');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);
select public.fc_classes_list_my_class_invites();
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.invite' and recipient_id = '00000000-0000-4000-8000-0000000000e1' and actionable
  and ref_id = (select id from t.ids where name = 'inviteLate')$q$, 1);
select t.expect_count($q$select count(*) from public.notifications$q$, 1);

-- 6. The trigger function is internal.
do $$ begin
  assert not has_function_privilege('authenticated', 'private.fc_classes_notify_class_invite_trigger()', 'execute'), 'a trigger function is not callable';
end $$;

rollback;
select 'notification-class-invites: ok';
