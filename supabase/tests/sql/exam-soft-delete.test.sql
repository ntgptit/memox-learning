-- Soft delete of system exams (admin exam table: delete, bulk delete, restore), run by scripts/test-db.sh.
--   ...a1 admin  ...a2 editor  ...a3 learner
--   Exams: draft_a, draft_b (drafts), live (published, one live version), mine (a teacher's own exam, never touched by the admin table).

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

create table t.kept (blueprint uuid, draft_a uuid, draft_b uuid, live uuid, mine uuid);
grant all on t.kept to public;
insert into t.kept default values;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'), ('00000000-0000-4000-8000-0000000000a2', 'editor');

update t.kept set
  blueprint = t.test_frame('[{"skill":"reading","question_count":1,"duration_seconds":600,"max_score":2}]', '[{"level":0,"min_total":0}]');
update t.kept set
  draft_a = t.test_exam('draft-a', 'Draft A', blueprint, '[]'),
  draft_b = t.test_exam('draft-b', 'Draft B', blueprint, '[]'),
  live = t.test_exam('live', 'Live', blueprint, '[]'),
  mine = t.test_exam('mine', 'Mine', blueprint, '[]', '00000000-0000-4000-8000-0000000000a2');
-- The live exam has a published version no one has closed.
insert into public.exam_versions (exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds)
select k.live, 1, k.blueprint, (select id from public.exam_scoring_scales where blueprint_id = k.blueprint), '{}', '{}', '{}', 1, 2, 600 from t.kept k;
update public.exams set status = 'published' where id = (select live from t.kept);

grant select on public.exams to authenticated;
create policy t_read on public.exams for select to authenticated using (true);

-- 1. Only an admin deletes or restores; an editor and a learner are refused, and nothing is deleted.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  perform t.expect_error(format($q$select public.fc_exams_soft_delete_exams(array[%L]::uuid[])$q$, (select draft_a from t.kept)), '42501');
  perform t.expect_error(format($q$select public.fc_exams_restore_exams(array[%L]::uuid[])$q$, (select draft_a from t.kept)), '42501');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  perform t.expect_error(format($q$select public.fc_exams_soft_delete_exams(array[%L]::uuid[])$q$, (select draft_a from t.kept)), '42501');
end $$;

-- 2. The admin deletes in bulk: drafts go, the live exam and a personal exam are skipped; the count says how many changed.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  k t.kept;
begin
  select * into k from t.kept;
  perform t.expect_error($q$select public.fc_exams_soft_delete_exams('{}')$q$, '22023');
  perform t.expect_error($q$select public.fc_exams_soft_delete_exams(null)$q$, '22023');
  assert public.fc_exams_soft_delete_exams(array[k.draft_a, k.draft_b, k.live, k.mine, gen_random_uuid()]) = 2, 'two drafts deleted; live, personal and unknown skipped';
  assert (select deleted_at from public.exams where id = k.draft_a) is not null, 'the row is marked, not removed';
  assert (select deleted_at from public.exams where id = k.live) is null and (select deleted_at from public.exams where id = k.mine) is null, 'live and personal exams are untouched';
  assert public.fc_exams_soft_delete_exams(array[k.draft_a]) = 0, 'a deleted exam is not deleted twice';
end $$;

-- 3. The list hides deleted exams, shows them under the "deleted" state, and says when they were deleted.
do $$
declare
  k t.kept;
begin
  select * into k from t.kept;
  assert (select count(*) from public.fc_exams_list_exams_page()) = 1, 'the default list shows only the live exam';
  assert (select count(*) from public.fc_exams_list_exams_page(p_state => 'draft')) = 0, 'draft hides deleted';
  assert (select count(*) from public.fc_exams_list_exams_page(p_state => 'live')) = 1, 'live shows the live exam';
  assert (select count(*) from public.fc_exams_list_exams_page(p_state => 'deleted')) = 2, 'deleted shows the two';
  assert (select bool_and(deleted_at is not null) from public.fc_exams_list_exams_page(p_state => 'deleted')), 'each row carries deleted_at';
  assert (select (public.fc_admin_get_dashboard_stats() ->> 'exams_draft')::integer) = 0, 'the dashboard does not count deleted drafts';
  -- A deleted exam cannot be published (it has to be restored first).
  perform t.expect_error(format($q$select public.fc_exams_publish_exam(%L)$q$, k.draft_a), '23514');
end $$;

-- 4. Restore brings them back; a live or never-deleted exam is skipped.
do $$
declare
  k t.kept;
begin
  select * into k from t.kept;
  assert public.fc_exams_restore_exams(array[k.draft_a, k.draft_b, k.live]) = 2, 'two restored, the live one was never deleted';
  assert (select count(*) from public.fc_exams_list_exams_page(p_state => 'draft')) = 2, 'restored drafts are back in the list';
  assert (select count(*) from public.fc_exams_list_exams_page(p_state => 'deleted')) = 0, 'nothing is left in "deleted"';
  perform t.expect_error($q$select public.fc_exams_restore_exams(array(select gen_random_uuid() from generate_series(1, 101)))$q$, '22023');
end $$;

reset role;
do $$ begin
  assert (select count(*) from public.admin_audit_logs where action = 'exam.soft_deleted') = 2, 'each deletion is audited';
  assert (select count(*) from public.admin_audit_logs where action = 'exam.restored') = 2, 'each restore is audited';
end $$;
rollback;
select 'exam-soft-delete: ok' as result;
