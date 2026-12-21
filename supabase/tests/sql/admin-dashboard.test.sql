-- Server-side rules of the admin dashboard numbers (WBS 7.5), run by scripts/test-db.sh.
--   ...f1 admin  ...f2 learner who studies  ...f3 deactivated learner who studied  ...f4 learner who never studied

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

insert into public.languages (id, code, name, native_name, sort_group, importance, text_direction, kind)
values (1, 'en', 'English', 'English', 1, 1, 'ltr', 'language'), (2, 'vi', 'Vietnamese', 'Tiếng Việt', 1, 1, 'ltr', 'language') on conflict (id) do nothing;
insert into auth.users (id, email, created_at) values
  ('00000000-0000-4000-8000-0000000000f1', 'admin@example.test', now() - interval '40 days'),
  ('00000000-0000-4000-8000-0000000000f2', 'learner@example.test', now() - interval '2 days'),
  ('00000000-0000-4000-8000-0000000000f3', 'gone@example.test', now() - interval '20 days'),
  ('00000000-0000-4000-8000-0000000000f4', 'idle@example.test', now() - interval '1 day');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000f1', 'admin');
insert into public.deactivated_accounts (user_id, reason) values ('00000000-0000-4000-8000-0000000000f3', 'spam');
insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name) values
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000f2', 1, 2, 'Private deck'),
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000f3', 1, 2, 'Other deck');
insert into public.cards (id, owner_id, deck_id) values
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000d2'),
  ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-0000000000d3');
insert into public.study_sessions (id, owner_id, study_mode, started_at, state) values
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000f2', 'learn', now(), '{}'::jsonb),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000f2', 'review', now(), '{}'::jsonb),
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000f3', 'learn', now(), '{}'::jsonb);

-- The queue: system questions in review and system exams in draft count; a learner's own draft exam and a personal question
-- in review do not (they are not the admin's work).
insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-0000000000a1', 'queue-fmt', 'pbt', 'Queue format');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000a1', 1, 'active');
insert into public.exams (code, title, blueprint_id, status, owner_user_id) values
  ('queue-draft-1', 'Draft 1', '00000000-0000-4000-8000-0000000000a2', 'draft', null),
  ('queue-draft-2', 'Draft 2', '00000000-0000-4000-8000-0000000000a2', 'draft', null),
  ('queue-live', 'Live', '00000000-0000-4000-8000-0000000000a2', 'published', null),
  ('queue-own', 'Own draft', '00000000-0000-4000-8000-0000000000a2', 'draft', '00000000-0000-4000-8000-0000000000f2');
insert into public.question_groups (id, skill, kind, body, source_id, owner_user_id) values
  ('00000000-0000-4000-8000-0000000000b1', 'reading', 'none', '', (select id from public.content_sources limit 1), null),
  ('00000000-0000-4000-8000-0000000000b2', 'reading', 'none', '', (select id from public.content_sources limit 1), '00000000-0000-4000-8000-0000000000f2');
insert into public.questions (group_id, position, skill, type, prompt, status) values
  ('00000000-0000-4000-8000-0000000000b1', 1, 'reading', 'mcq', 'Q1', 'review'),
  ('00000000-0000-4000-8000-0000000000b1', 2, 'reading', 'mcq', 'Q2', 'review'),
  ('00000000-0000-4000-8000-0000000000b1', 3, 'reading', 'mcq', 'Q3', 'draft'),
  ('00000000-0000-4000-8000-0000000000b2', 1, 'reading', 'mcq', 'Q4', 'review');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f2', true);
do $$ begin
  perform t.expect_error($q$select public.fc_admin_get_dashboard_stats()$q$, '42501');
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f1', true);
do $$
declare s jsonb := public.fc_admin_get_dashboard_stats();
begin
  assert (s ->> 'accounts_total')::int = 4, 'four accounts';
  assert (s ->> 'accounts_new_7d')::int = 2, 'two accounts are new in 7 days';
  assert (s ->> 'accounts_new_30d')::int = 3, 'three accounts are new in 30 days';
  assert (s ->> 'accounts_deactivated')::int = 1, 'one deactivated';
  assert (s ->> 'learners_active_7d')::int = 1, 'the deactivated learner does not count as active';
  assert (s ->> 'learners_active_today')::int = 1, 'one active today';
  assert (s ->> 'decks_total')::int = 2 and (s ->> 'cards_total')::int = 2, 'deck and card totals';
  assert (s ->> 'sessions_30d')::int = 3, 'sessions count every learner';
  assert (s ->> 'questions_in_review')::int = 2, 'two system questions wait for review; the personal one does not count';
  assert (s ->> 'exams_draft')::int = 2, 'two system exams are drafts; the published one and the personal draft do not count';
  assert jsonb_array_length(s -> 'daily') = 30, 'thirty daily points';
  assert (s -> 'daily' -> 29 ->> 'sessions')::int = 3 and (s -> 'daily' -> 29 ->> 'active_learners')::int = 2, 'today is the last point';
  assert (s -> 'daily' -> 0 ->> 'sessions')::int = 0, 'a quiet day is zero, not missing';
  assert s ->> 'computed_at' is not null, 'the time of computing is returned';
  assert position('Private deck' in s::text) = 0 and position('00000000-0000-4000-8000-0000000000f2' in s::text) = 0, 'no name or id of a learner appears';
end $$;

rollback;
select 'admin-dashboard: ok' as result;
