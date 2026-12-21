-- Notifications for assignment events (WBS-NTF-BE-003, migration 20261123040000_notification_assignment_events.sql;
-- docs/product/features/notifications.md section 4.1, AC-N03, AC-N07). Run by scripts/test-db.sh with every migration applied.
--   ...f1 teacher A   ...f3 learner L (in the class)   ...f4 learner M (in the class)   ...f5 learner N (joins later)
--   ...f6 outsider (not in the class)

begin;

create schema t;
-- TPK-KIND (2026-12-08): data made before an exam had one kind (a practice assignment or attempt on what is now a test) is
-- set up by switching the exam's kind around its creation; t.kind takes the exam or one of its versions.
create function t.kind(p_version uuid, p_kind text) returns void language sql security definer set search_path = '' as $$
  update public.exams set kind = p_kind where id = p_version or id = (select exam_id from public.exam_versions where id = p_version)
$$;
grant execute on function t.kind(uuid, text) to public;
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
create function t.as_user(p uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', p::text, true) $$;
grant execute on function t.as_user(uuid) to public;
-- How many notifications of a kind a person has (as the person, through the policy).
create function t.n(p_user uuid, p_kind text) returns bigint language sql as $$
  select count(*) from public.notifications where recipient_id = p_user and kind = p_kind
$$;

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

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000000f1', 'a@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000f3', 'l@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000f4', 'm@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000f5', 'n@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000f6', 'o@example.test', '{}');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000f1', 'teacher');
insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-4000-8000-0000000000f1', 'Cô An'), ('00000000-0000-4000-8000-0000000000f3', 'Lan'),
  ('00000000-0000-4000-8000-0000000000f4', 'Minh'), ('00000000-0000-4000-8000-0000000000f5', 'Nam'),
  ('00000000-0000-4000-8000-0000000000f6', 'Oanh');

insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000e001', 'topik-test', 'pbt', 'TOPIK test');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000e002', '00000000-0000-4000-8000-00000000e001', 1, 'active');
insert into public.exam_scoring_scales (id, blueprint_id) values ('00000000-0000-4000-8000-00000000e003', '00000000-0000-4000-8000-00000000e002');
insert into public.exams (id, code, title, blueprint_id, status) values ('00000000-0000-4000-8000-00000000e004', 'de-1', 'Đề 1', '00000000-0000-4000-8000-00000000e002', 'published');
insert into public.exam_versions (id, exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds, unpublished_at, trial) values
  ('00000000-0000-4000-8000-00000000e012', '00000000-0000-4000-8000-00000000e004', 2, '00000000-0000-4000-8000-00000000e002',
   '00000000-0000-4000-8000-00000000e003', '{"exam": {"code": "de-1", "title": "Đề 1"}, "groups": []}', '{}', '{}', 1, 1, 60, null, false);
insert into t.ids values ('live', '00000000-0000-4000-8000-00000000e012'), ('class', null), ('open', null), ('targeted', null), ('whole', null);

set local role authenticated;

-- A class of teacher A with learners L and M.
select t.as_user('00000000-0000-4000-8000-0000000000f1');
do $$ begin update t.ids set id = (public.fc_classes_create_class('Lớp sáng') ->> 'id')::uuid where name = 'class'; end $$;
reset role;
create table t.code as select join_code as code from public.classes where id = t.id('class');
grant select on t.code to public;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f3');
select public.fc_classes_join_class_by_code((select code from t.code));
select t.as_user('00000000-0000-4000-8000-0000000000f4');
select public.fc_classes_join_class_by_code((select code from t.code));
reset role;
-- Every call in one transaction sees the same now(): the learners joined 20 days ago, as in life.
update public.class_member_periods set joined_at = now() - interval '20 days' where class_id = t.id('class') and role = 'student';
update public.class_members set joined_at = now() - interval '20 days' where class_id = t.id('class') and role = 'student';
-- Joining a class with nothing assigned tells no learner anything; the teacher only hears that learners joined (class.member_joined).
select t.expect_count($q$select count(*) from public.notifications where kind <> 'class.member_joined'$q$, 0);
delete from public.notifications;
-- Assignments below are practice ones, so the exam is a practice exam (TPK-KIND-04); the one mock assignment switches it around.
select t.kind(t.id('live'), 'practice');
set local role authenticated;

-- 1. A whole-class assignment: one row for each learner of the class, none for the teacher or an outsider (AC-N03).
select t.as_user('00000000-0000-4000-8000-0000000000f1');
do $$ begin update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'practice') ->> 'id')::uuid where name = 'open'; end $$;
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_new'$q$, 2);
select t.expect_count($q$select t.n('00000000-0000-4000-8000-0000000000f3', 'class.assignment_new')$q$, 1);
select t.expect_count($q$select t.n('00000000-0000-4000-8000-0000000000f4', 'class.assignment_new')$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where recipient_id in ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f6')$q$, 0);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_new' and category = 'class' and counts_badge and not actionable
  and ref_kind = 'class' and ref_id = t.id('class') and payload ->> 'class_name' = 'Lớp sáng' and payload ->> 'exam_title' = 'Đề 1' and payload ->> 'mode' = 'practice'
  and (payload ->> 'assignment_id')::uuid = t.id('open')$q$, 2);
-- No e-mail and no names of people in the payload.
select t.expect_count($q$select count(*) from public.notifications where payload::text like '%example.test%' or payload::text like '%Lan%'$q$, 0);

-- 2. A second assignment of the same class merges into the unread row (N5): the count grows, the payload shows the latest.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select t.kind(t.id('live'), 'test');
do $$ begin update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock', jsonb_build_object('due_at', now() + interval '7 days')) ->> 'id')::uuid where name = 'whole'; end $$;
reset role;
select t.kind(t.id('live'), 'practice');
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_new'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_new' and count = 2 and payload ->> 'mode' = 'mock'$q$, 2);
-- Once L has read it, the next assignment starts a new row for L only.
update public.notifications set read_at = now() where recipient_id = '00000000-0000-4000-8000-0000000000f3';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'practice');
reset role;
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000f3' and kind = 'class.assignment_new'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000f4' and kind = 'class.assignment_new' and count = 3$q$, 1);

-- 3. An assignment to some learners: only the targets are told, and one taken out later is told too.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
do $$ begin
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'practice',
    jsonb_build_object('scope', 'targets', 'targets', jsonb_build_array('00000000-0000-4000-8000-0000000000f4'))) ->> 'id')::uuid where name = 'targeted';
end $$;
reset role;
delete from public.notifications;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
do $$ begin
  perform public.fc_classes_set_class_assignment_targets(t.id('targeted'), array['00000000-0000-4000-8000-0000000000f3'::uuid]);
end $$;
reset role;
select t.expect_count($q$select t.n('00000000-0000-4000-8000-0000000000f3', 'class.assignment_new')$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000f4' and kind = 'class.assignment_changed' and payload ->> 'change' = 'removed'$q$, 1);
select t.expect_count($q$select t.n('00000000-0000-4000-8000-0000000000f4', 'class.assignment_new')$q$, 0);

-- 4. Revoking tells everyone it was for, once; revoking twice does not repeat it.
delete from public.notifications;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select public.fc_classes_revoke_class_assignment(t.id('whole'));
select public.fc_classes_revoke_class_assignment(t.id('whole'));
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_changed' and payload ->> 'change' = 'revoked'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where recipient_id in ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f6')$q$, 0);
-- Taking a learner out of the targets of a revoked assignment says nothing more.
delete from public.notifications;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select public.fc_classes_revoke_class_assignment(t.id('targeted'));
reset role;
delete from public.notifications;
update public.class_assignment_targets set removed_at = now() where assignment_id = t.id('targeted') and removed_at is null;
select t.expect_count($q$select count(*) from public.notifications$q$, 0);

-- 5. A learner who joins later is told about the whole-class assignments still open (E22): not the revoked one, not a past due one.
update public.class_assignments set due_at = now() - interval '1 day', created_at = now() - interval '9 days' where id = t.id('open');
delete from public.notifications;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f5');
select public.fc_classes_join_class_by_code((select code from t.code));
reset role;
-- 'open' is past due now; 'whole' is revoked; the practice assignment created in step 2 is the one left open.
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000f5' and kind = 'class.assignment_new'$q$, 1);
select t.expect_count($q$select count from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000f5' and kind = 'class.assignment_new'$q$, 1);

-- 6. Switching the Lớp group off silences these notifications (class.assignment_*); nothing else changes.
insert into public.user_preferences (id, owner_id, key, value) values (gen_random_uuid(), '00000000-0000-4000-8000-0000000000f4', 'notifications.categories', '{"class": false}');
delete from public.notifications;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'practice');
reset role;
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000f4'$q$, 0);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000f3'$q$, 1);

-- 7. The notification and the event are one transaction: an assignment that fails leaves nothing.
delete from public.notifications;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select t.expect_error($q$select public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'practice', jsonb_build_object('due_at', now() - interval '1 day'))$q$, '23514');
reset role;
select t.expect_count($q$select count(*) from public.notifications$q$, 0);

rollback;
