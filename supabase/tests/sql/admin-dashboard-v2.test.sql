-- The admin dashboard read v2 (ADM-101, migration 20261216220000_alter_fc_admin_get_dashboard_stats_v2), run by scripts/test-db.sh:
-- the week-before counts, the 7-day exam and book activity, the rest of the queue and the recent items, system content only.
--   ...a1 admin  ...a3 learner  ...a4 another learner  ...a5 deactivated learner  ...a6 editor (no dashboard.view)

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
\ir exam-fixture.psql

create table t.kept (system_exam uuid, system_version uuid, own_exam uuid, own_version uuid);
grant all on t.kept to public;
insert into t.kept default values;

insert into public.languages (id, code, name, native_name, sort_group, importance, text_direction, kind)
values (1, 'en', 'English', 'English', 1, 1, 'ltr', 'language'), (2, 'vi', 'Vietnamese', 'Tiếng Việt', 1, 1, 'ltr', 'language') on conflict (id) do nothing;
insert into auth.users (id, email, created_at) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test', now() - interval '40 days'),
  ('00000000-0000-4000-8000-0000000000a3', 'learner@example.test', now() - interval '2 days'),
  ('00000000-0000-4000-8000-0000000000a4', 'other@example.test', now() - interval '10 days'),
  ('00000000-0000-4000-8000-0000000000a5', 'gone@example.test', now() - interval '12 days'),
  ('00000000-0000-4000-8000-0000000000a6', 'editor@example.test', now() - interval '20 days');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'),
  ('00000000-0000-4000-8000-0000000000a6', 'editor');
insert into public.deactivated_accounts (user_id, reason) values ('00000000-0000-4000-8000-0000000000a5', 'spam');
insert into public.content_sources (id, name, license, license_note) values ('00000000-0000-4000-8000-0000000000b1', 'Our team', 'self_authored', null);
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c1.mp3', 'audio', 'audio/mpeg', 1000, 'clip.mp3', 'published', now());

-- Two published exams: one stays a system exam, the other becomes a learner's own exam below.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  v_format uuid := t.topik_i();
  v_blueprint uuid := t.test_frame(
    '[{"skill":"listening","question_count":1,"duration_seconds":60,"max_score":2},{"skill":"reading","question_count":1,"duration_seconds":90,"max_score":3}]',
    '[{"level":0,"min_total":0},{"level":1,"min_total":2}]');
  v_groups jsonb := $j$[
    {"skill":"listening","body":"Listen and choose.","media_id":"00000000-0000-4000-8000-0000000000c1","transcript":"Man: hello.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"L1?","points":2,"options":["a","b"],"correct":1}]},
    {"skill":"reading","body":"A short text.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"R1?","points":3,"options":["x","y"],"correct":2}]}]$j$;
  v_system uuid;
  v_own uuid;
begin
  v_system := t.test_exam('dash-system', 'System exam', v_blueprint, v_groups);
  v_own := t.test_exam('dash-own', 'Own exam', v_blueprint, v_groups);
  update t.kept set system_exam = v_system, system_version = public.fc_exams_publish_exam(v_system),
                    own_exam = v_own, own_version = public.fc_exams_publish_exam(v_own);
end $$;
reset role;

update public.exams set owner_user_id = '00000000-0000-4000-8000-0000000000a3', updated_at = now() - interval '1 minute'
where id = (select own_exam from t.kept);
update public.exams set updated_at = now() - interval '5 hours' where id = (select system_exam from t.kept);

-- Study sessions: this week (a3, a4), the week before (a4 twice, a5 who is deactivated since), and older (a3).
insert into public.study_sessions (id, owner_id, study_mode, started_at, state) values
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000a3', 'learn', now() - interval '1 day', '{}'::jsonb),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000a4', 'review', now() - interval '2 days', '{}'::jsonb),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000a4', 'learn', now() - interval '8 days', '{}'::jsonb),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000a4', 'review', now() - interval '9 days', '{}'::jsonb),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000a5', 'learn', now() - interval '10 days', '{}'::jsonb),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000a3', 'learn', now() - interval '20 days', '{}'::jsonb);

-- Exam attempts: two this week, one the week before.
insert into public.exam_attempts (user_id, version_id, mode, skill, started_at) values
  ('00000000-0000-4000-8000-0000000000a3', (select system_version from t.kept), 'practice', 'reading', now() - interval '1 day'),
  ('00000000-0000-4000-8000-0000000000a4', (select system_version from t.kept), 'practice', 'listening', now() - interval '3 days'),
  ('00000000-0000-4000-8000-0000000000a4', (select system_version from t.kept), 'practice', 'reading', now() - interval '9 days');

-- Question reports: one open on the system exam counts; a resolved one and an open one on the learner's own exam do not.
insert into public.exam_question_reports (user_id, exam_id, version_id, question_ref, reason, status) values
  ('00000000-0000-4000-8000-0000000000a3', (select system_exam from t.kept), (select system_version from t.kept), 'q1', 'typo', 'open'),
  ('00000000-0000-4000-8000-0000000000a4', (select system_exam from t.kept), (select system_version from t.kept), 'q1', 'wrong_key', 'resolved'),
  ('00000000-0000-4000-8000-0000000000a4', (select own_exam from t.kept), (select own_version from t.kept), 'q1', 'typo', 'open');

-- Comments: shown and auto-hidden with an open report count; one whose reports are resolved, a hidden and a deleted one do not.
insert into public.stories (id, title, text_language_id, status, first_published_at, updated_at) values
  ('00000000-0000-4000-8000-0000000000d1', 'Story one', 1, 'published', now() - interval '30 days', now() - interval '3 hours');
insert into public.story_comments (id, story_id, author_id, body, status) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000a3', 'Shown, reported', 'visible'),
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000a3', 'Auto hidden', 'auto_hidden'),
  ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000a3', 'Reports resolved', 'visible'),
  ('00000000-0000-4000-8000-0000000000e4', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000a3', 'Hidden by admin', 'hidden'),
  ('00000000-0000-4000-8000-0000000000e5', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000a3', 'Deleted', 'deleted');
insert into public.story_comment_reports (comment_id, reporter_id, reason, resolved_at) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000a4', 'spam', null),
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000a6', 'spam', null),
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000a4', 'spam', null),
  ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000a4', 'spam', now()),
  ('00000000-0000-4000-8000-0000000000e4', '00000000-0000-4000-8000-0000000000a4', 'spam', null),
  ('00000000-0000-4000-8000-0000000000e5', '00000000-0000-4000-8000-0000000000a4', 'spam', null);

-- Books: a draft book, a published book with a draft chapter, a published book with nothing to publish, a deleted draft.
insert into public.ebook_series (id, slug, title, language_id) values ('00000000-0000-4000-8000-0000000000f0', 'series', 'Series', 1);
insert into public.ebooks (id, series_id, slug, title, template_key, source_language_id, status, published_at, deleted_at, updated_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f0', 'draft-book', 'Draft book', 'tpl', 1, 'draft', null, null, now() - interval '2 hours'),
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000f0', 'live-book', 'Live book', 'tpl', 1, 'published', now() - interval '20 days', null, now() - interval '4 hours'),
  ('00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-0000000000f0', 'done-book', 'Done book', 'tpl', 1, 'published', now() - interval '20 days', null, now() - interval '6 hours'),
  ('00000000-0000-4000-8000-0000000000f4', '00000000-0000-4000-8000-0000000000f0', 'gone-book', 'Deleted book', 'tpl', 1, 'draft', null, now(), now());
insert into public.ebook_chapters (id, ebook_id, chapter_number, title, status) values
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000f2', 1, 'Chapter one', 'draft'),
  ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000f2', 2, 'Chapter two', 'draft'),
  ('00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-0000000000f1', 1, 'Draft chapter', 'draft');
-- Reads: a3 reads two chapters of one book and a4 one (two book reads this week); a3 read another book the week before.
insert into public.user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, read_at) values
  ('p1', '00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000c2', now() - interval '1 day'),
  ('p2', '00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000c3', now() - interval '2 days'),
  ('p3', '00000000-0000-4000-8000-0000000000a4', '00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000c2', now() - interval '1 day'),
  ('p4', '00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000c4', now() - interval '10 days');

-- Media: one system draft counts; a published system file and a learner's own (never published) file do not.
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at, owner_user_id) values
  ('00000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-0000000000c5.png', 'image', 'image/png', 1000, 'draft.png', 'draft', null, null),
  ('00000000-0000-4000-8000-0000000000c6', '00000000-0000-4000-8000-0000000000c6.png', 'image', 'image/png', 1000, 'own.png', 'draft', null, '00000000-0000-4000-8000-0000000000a3');

-- Curated decks: one edited an hour ago (the most recent system item), one long ago (left out by the limit of six).
insert into public.curated_decks (id, first_language_id, second_language_id, source_id, first_name, second_name, status, updated_at) values
  ('00000000-0000-4000-8000-0000000000b5', 1, 2, '00000000-0000-4000-8000-0000000000b1', ' ', 'Curated recent', 'draft', now() - interval '1 hour'),
  ('00000000-0000-4000-8000-0000000000b6', 1, 2, '00000000-0000-4000-8000-0000000000b1', 'Curated old', '', 'published', now() - interval '90 days');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
select t.expect_error($q$select public.fc_admin_get_dashboard_stats()$q$, '42501');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a6', true);
select t.expect_error($q$select public.fc_admin_get_dashboard_stats()$q$, '42501');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  s jsonb := public.fc_admin_get_dashboard_stats();
  v_recent jsonb := s -> 'recent_items';
begin
  assert (s ->> 'accounts_new_7d')::int = 1, 'one account is new this week';
  assert (s ->> 'accounts_new_prev_7d')::int = 2, 'two accounts are new the week before';
  assert (s ->> 'learners_active_7d')::int = 2, 'two learners studied this week';
  assert (s ->> 'learners_active_prev_7d')::int = 1, 'one learner studied the week before; the deactivated one does not count';
  assert (s ->> 'sessions_7d')::int = 2, 'two sessions this week';
  assert (s ->> 'sessions_prev_7d')::int = 3, 'three sessions the week before, every learner';
  assert (s ->> 'exam_attempts_7d')::int = 2 and (s ->> 'exam_attempts_prev_7d')::int = 1, 'exam attempts per week';
  assert (s ->> 'ebook_reads_7d')::int = 2 and (s ->> 'ebook_reads_prev_7d')::int = 1, 'one read per learner and book per week';
  assert (s ->> 'comments_reported')::int = 2, 'shown and auto-hidden comments with an open report wait for moderation';
  assert (s ->> 'exam_reports_open')::int = 1, 'the open report on the system exam waits; the resolved one and the learner''s own exam do not';
  assert (s ->> 'ebooks_draft')::int = 2, 'the draft book and the book with a draft chapter wait; the deleted and the finished do not';
  assert (s ->> 'media_draft')::int = 1, 'one system media draft; the learner''s own file is not the admin''s work';
  assert (s ->> 'exams_draft')::int = 0 and (s ->> 'support_waiting')::int = 0, 'the earlier keys are still there';

  assert jsonb_typeof(v_recent) = 'array' and jsonb_array_length(v_recent) = 6, 'six recent items';
  assert v_recent -> 0 ->> 'kind' = 'curated_deck' and v_recent -> 0 ->> 'title' = 'Curated recent', 'the most recent first, named by its second name when the first is blank';
  assert v_recent -> 0 ->> 'status' = 'draft' and v_recent -> 0 ->> 'id' = '00000000-0000-4000-8000-0000000000b5', 'an item has its status and id';
  assert v_recent -> 0 ->> 'updated_at' is not null, 'an item has its time of editing';
  assert (select array_agg(x.item ->> 'kind' order by x.n) from jsonb_array_elements(v_recent) with ordinality as x(item, n))
       = array['curated_deck', 'ebook', 'story', 'ebook', 'exam', 'ebook']::text[], 'newest first across kinds';
  assert not exists (select 1 from jsonb_array_elements(v_recent) e where e ->> 'id' in (
    (select own_exam::text from t.kept), '00000000-0000-4000-8000-0000000000f4', '00000000-0000-4000-8000-0000000000b6')),
    'a learner''s own exam, a deleted book and the oldest item are not listed';
  assert position('00000000-0000-4000-8000-0000000000a3' in s::text) = 0, 'no learner id appears';
end $$;

rollback;
select 'admin-dashboard-v2: ok' as result;
