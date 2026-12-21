-- Classmates list (WBS-EDU-BE-029; docs/product/features/edu-platform.md E36, AC-25), run by scripts/test-db.sh with every migration applied.
--   ...d1 teacher A   ...d2 teacher B   ...d3 learner L   ...d4 learner M   ...d5 learner N (leaves)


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

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000000d1', 'a@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d2', 'b@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d3', 'l@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d4', 'm@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d5', 'n@example.test', '{}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000d1', 'teacher'),
  ('00000000-0000-4000-8000-0000000000d2', 'teacher');
insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-4000-8000-0000000000d1', 'Cô An'),
  ('00000000-0000-4000-8000-0000000000d2', 'Thầy Bình'),
  ('00000000-0000-4000-8000-0000000000d3', 'Lan'),
  ('00000000-0000-4000-8000-0000000000d4', 'Minh'),
  ('00000000-0000-4000-8000-0000000000d5', 'Nam');
insert into t.ids values ('c', null);

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$
declare v jsonb := public.fc_classes_create_class('Lớp tối');
begin
  if (v ->> 'show_student_list')::boolean then raise exception 'the list is off by default: %', v; end if;
  update t.ids set id = (v ->> 'id')::uuid where name = 'c';
end $$;
reset role;
create table t.code as select join_code as code from public.classes where id = t.id('c');
grant select on t.code to public;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d3');
select public.fc_classes_join_class_by_code((select code from t.code));
select t.as_user('00000000-0000-4000-8000-0000000000d4');
select public.fc_classes_join_class_by_code((select code from t.code));
select t.as_user('00000000-0000-4000-8000-0000000000d5');
select public.fc_classes_join_class_by_code((select code from t.code));

-- 1. Off: learners cannot read the list; the teacher can, with names only.
select t.as_user('00000000-0000-4000-8000-0000000000d3');
select t.expect_error($q$select public.fc_classes_list_class_roster(t.id('c'))$q$, '42501');
do $$ begin
  if (public.fc_classes_list_my_classes() -> 0 ->> 'show_student_list')::boolean then raise exception 'learner sees the list as on'; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$
declare v jsonb := public.fc_classes_list_class_roster(t.id('c'));
begin
  if jsonb_array_length(v) <> 3 then raise exception 'teacher roster: %', v; end if;
  if exists (select 1 from jsonb_array_elements(v) x where (select count(*) from jsonb_object_keys(x)) <> 2) then raise exception 'only id and name: %', v; end if;
end $$;
-- Teacher B (not of the class) can neither read nor change it.
select t.as_user('00000000-0000-4000-8000-0000000000d2');
select t.expect_error($q$select public.fc_classes_list_class_roster(t.id('c'))$q$, '42501');
select t.expect_error($q$select public.fc_classes_set_class_show_student_list(t.id('c'), true)$q$, '42501');
-- A learner cannot turn it on.
select t.as_user('00000000-0000-4000-8000-0000000000d3');
select t.expect_error($q$select public.fc_classes_set_class_show_student_list(t.id('c'), true)$q$, '42501');

-- 2. On: learners in the class get the display names of the learners in it now, nothing else.
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$ begin
  if not (public.fc_classes_set_class_show_student_list(t.id('c'), true) ->> 'show_student_list')::boolean then raise exception 'not turned on'; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d5');
select public.fc_classes_leave_class(t.id('c'));
select t.expect_error($q$select public.fc_classes_list_class_roster(t.id('c'))$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000d3');
do $$
declare v jsonb := public.fc_classes_list_class_roster(t.id('c'));
begin
  if v <> jsonb_build_array(
      jsonb_build_object('user_id', '00000000-0000-4000-8000-0000000000d3', 'display_name', 'Lan'),
      jsonb_build_object('user_id', '00000000-0000-4000-8000-0000000000d4', 'display_name', 'Minh')) then
    raise exception 'learner roster: %', v;
  end if;
  if not (public.fc_classes_list_my_classes() -> 0 ->> 'show_student_list')::boolean then raise exception 'learner sees the list as off'; end if;
end $$;

-- 3. Off again: refused again.
select t.as_user('00000000-0000-4000-8000-0000000000d1');
select public.fc_classes_set_class_show_student_list(t.id('c'), false);
select t.as_user('00000000-0000-4000-8000-0000000000d4');
select t.expect_error($q$select public.fc_classes_list_class_roster(t.id('c'))$q$, '42501');
select t.expect_error($q$select public.fc_classes_check_view_class_roster(t.id('c'))$q$, '42501');
reset role;

rollback;
select 'class-roster: ok';
