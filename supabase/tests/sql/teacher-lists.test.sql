-- The teacher's exam list of §6i.2 (WBS-EDU-UI-010; migration 20261114140000_edu_teacher_lists.sql). The question bank it
-- also covered is gone (20261116010000_exam_authoring_simple.sql). Run by scripts/test-db.sh with every migration applied.
--   ...b1 admin (editor rights)   ...b2 teacher A   ...b3 teacher B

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
grant execute on function t.expect_error(text, text) to public;
create table t.kept (blueprint uuid, a_exam uuid);
grant all on t.kept to public;
insert into t.kept default values;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000b1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b3', 'b@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000b1', 'admin'),
  ('00000000-0000-4000-8000-0000000000b2', 'teacher'),
  ('00000000-0000-4000-8000-0000000000b3', 'teacher');
insert into public.content_sources (id, name, license) values ('00000000-0000-4000-8000-00000000c001', 'Our team', 'self_authored');

-- An active frame: reading 3 questions in 10 minutes.
reset role;
update t.kept set blueprint = t.test_frame('[{"skill":"reading","question_count":3,"duration_seconds":600,"max_score":6}]', '[{"level":0,"min_total":0}]');
set local role authenticated;

-- Teacher A writes an exam with one group of two questions, one deleted afterwards; B writes one exam.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b2', true);
do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Đề của A', 'a-1', (select blueprint from t.kept), null, true);
  v_group uuid := public.fc_exams_save_group(v_exam, null, '{"body":"Đoạn văn của A"}');
  v_hidden uuid;
begin
  perform public.fc_exams_save_question(v_exam, v_group, null, '{"type":"fill","prompt":"Thủ đô?","points":2,"accepted":["Seoul"]}');
  v_hidden := public.fc_exams_save_question(v_exam, v_group, null, '{"type":"fill","prompt":"Sông?","points":2,"accepted":["Hàn"]}');
  perform public.fc_exams_delete_question(v_exam, v_hidden);
  update t.kept set a_exam = v_exam;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b3', true);
select public.fc_exams_create_exam('Đề của B', 'b-1', (select blueprint from t.kept), null, true);

-- my_list_exams: the caller's exams only, counting the questions held against the frame (1 of 3).
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b2', true);
do $$
declare v_exam jsonb := public.fc_exams_list_my_exams() -> 0;
begin
  if jsonb_array_length(public.fc_exams_list_my_exams()) <> 1 then raise exception 'A lists only A''s exam: %', public.fc_exams_list_my_exams(); end if;
  if (v_exam ->> 'question_count')::int <> 1 or (v_exam ->> 'total_questions')::int <> 3 then raise exception 'exam counts: %', v_exam; end if;
end $$;

reset role;
rollback;
select 'teacher-lists: ok';
