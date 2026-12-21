-- Display names, personal classes and members (WBS-EDU-BE-034, BE-002, BE-003; docs/product/features/edu-platform.md §5.2, §6.1, E10, E12,
-- E15, E29, E30, AC-39, AC-46, AC-49), run by scripts/test-db.sh with every migration applied.
--   ...c1 teacher A   ...c2 teacher B   ...c3 learner L   ...c4 learner M (no display name)   ...c5 not a teacher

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
  ('00000000-0000-4000-8000-0000000000c1', 'a@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c2', 'b@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c3', 'l@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c4', 'm@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c5', 'n@example.test', '{}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000c1', 'teacher'),
  ('00000000-0000-4000-8000-0000000000c2', 'teacher');

set local role authenticated;

-- 1. Display names: 1..60 characters, trimmed; each user sets only their own.
select t.as_user('00000000-0000-4000-8000-0000000000c3');
select t.expect_error($$select public.fc_accounts_set_my_display_name('   ')$$, '23514');
select t.expect_error($$select public.fc_accounts_set_my_display_name(repeat('x', 61))$$, '23514');
select public.fc_accounts_set_my_display_name('  Lan  ');
do $$ begin
  if public.fc_accounts_get_my_profile() ->> 'display_name' <> 'Lan' then raise exception 'name not trimmed or not saved'; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select public.fc_accounts_set_my_display_name('Cô An');
select t.as_user('00000000-0000-4000-8000-0000000000c2');
select public.fc_accounts_set_my_display_name('Thầy Bình');
select t.as_user('00000000-0000-4000-8000-0000000000c5');
select public.fc_accounts_set_my_display_name('Nam');

-- 2. Only a teacher creates a class (E15); the creator is its teacher with a "creator" period.
select t.expect_error($$select public.fc_classes_create_class('Lớp 1')$$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select t.expect_error($$select public.fc_classes_create_class('  ')$$, '23514');
reset role;
insert into t.ids values ('a1', null);
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
do $$
declare v jsonb := public.fc_classes_create_class('  TOPIK I sáng thứ Bảy ');
begin
  if v ->> 'name' <> 'TOPIK I sáng thứ Bảy' or (v ->> 'join_code') !~ '^[A-HJ-NP-Z2-9]{8}$' or (v ->> 'student_count')::int <> 0 then
    raise exception 'unexpected class %', v;
  end if;
  update t.ids set id = (v ->> 'id')::uuid where name = 'a1';
end $$;
reset role;
do $$ begin
  if not exists (select 1 from public.class_member_periods where class_id = t.id('a1') and role = 'teacher' and joined_via = 'creator' and left_at is null) then
    raise exception 'no creator period';
  end if;
end $$;
set local role authenticated;

-- 3. Another teacher cannot read or change it (test âm).
select t.as_user('00000000-0000-4000-8000-0000000000c2');
select t.expect_error(format('select public.fc_classes_get_class(%L)', t.id('a1')), '42501');
select t.expect_error(format('select public.fc_classes_update_class(%L, %L)', t.id('a1'), 'x'), '42501');
select t.expect_error(format('select public.fc_classes_rotate_class_join_code(%L)', t.id('a1')), '42501');
select t.expect_error(format('select public.fc_classes_list_class_members(%L)', t.id('a1')), '42501');
select t.expect_error(format('select public.fc_classes_set_class_archived(%L, true)', t.id('a1')), '42501');
do $$ begin
  if jsonb_array_length(public.fc_classes_list_my_teaching_classes()) <> 0 then raise exception 'teacher B sees a class of A'; end if;
end $$;

-- 4. A learner without a display name is asked for one; a wrong code tells nothing; the right code joins.
reset role;
-- classes is RPC-only, so the test owner reads the code the teacher would show.
create table t.code as select join_code as code from public.classes where id = t.id('a1');
grant select on t.code to public;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c4');
select t.expect_error(format('select public.fc_classes_join_class_by_code(%L)', (select code from t.code)), '23502');
select t.as_user('00000000-0000-4000-8000-0000000000c3');
select t.expect_error($$select public.fc_classes_join_class_by_code('ZZZZZZZZ')$$, 'P0002');
do $$
declare v jsonb := public.fc_classes_join_class_by_code(lower((select code from t.code)));
begin
  if (v ->> 'already_member')::boolean then raise exception 'first join reported as already member'; end if;
  if (public.fc_classes_join_class_by_code((select code from t.code)) ->> 'already_member')::boolean is not true then raise exception 'second join not idempotent'; end if;
  if jsonb_array_length(public.fc_classes_list_my_classes()) <> 1 or public.fc_classes_list_my_classes() -> 0 ->> 'teacher_name' <> 'Cô An' then
    raise exception 'my classes wrong: %', public.fc_classes_list_my_classes();
  end if;
end $$;
-- A learner never reads the member list.
select t.expect_error(format('select public.fc_classes_list_class_members(%L)', t.id('a1')), '42501');

-- 5. The teacher sees the student by display name, never by e-mail.
select t.as_user('00000000-0000-4000-8000-0000000000c1');
do $$
declare v jsonb := public.fc_classes_list_class_members(t.id('a1'));
begin
  if jsonb_array_length(v) <> 1 or v -> 0 ->> 'display_name' <> 'Lan' or v::text like '%@example.test%' then
    raise exception 'members wrong: %', v;
  end if;
  if (public.fc_classes_get_class(t.id('a1')) ->> 'student_count')::int <> 1 then raise exception 'count wrong'; end if;
end $$;
-- A teacher cannot join their own class as a student.
select t.expect_error(format('select public.fc_classes_join_class_by_code(%L)', (select code from t.code)), '23514');

-- 6. Leave, then join again: two periods, the first closed (E12, AC-49).
select t.as_user('00000000-0000-4000-8000-0000000000c3');
select public.fc_classes_leave_class(t.id('a1'));
select t.expect_error(format('select public.fc_classes_leave_class(%L)', t.id('a1')), 'P0002');
do $$ begin
  if jsonb_array_length(public.fc_classes_list_my_classes()) <> 0 then raise exception 'left class still listed'; end if;
end $$;
select public.fc_classes_join_class_by_code((select code from t.code));
reset role;
do $$ begin
  if (select count(*) from public.class_member_periods where class_id = t.id('a1') and user_id = '00000000-0000-4000-8000-0000000000c3') <> 2
     or (select count(*) from public.class_member_periods where class_id = t.id('a1') and user_id = '00000000-0000-4000-8000-0000000000c3' and left_at is null) <> 1 then
    raise exception 'periods wrong';
  end if;
end $$;
set local role authenticated;

-- 7. The teacher removes the student; a disabled code and a rotated code stop joining.
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select public.fc_classes_remove_class_member(t.id('a1'), '00000000-0000-4000-8000-0000000000c3');
select t.expect_error(format('select public.fc_classes_remove_class_member(%L, %L)', t.id('a1'), '00000000-0000-4000-8000-0000000000c1'), 'P0002');
select public.fc_classes_set_class_join_code_enabled(t.id('a1'), false);
select t.as_user('00000000-0000-4000-8000-0000000000c5');
select t.expect_error(format('select public.fc_classes_join_class_by_code(%L)', (select code from t.code)), 'P0002');
select t.as_user('00000000-0000-4000-8000-0000000000c1');
do $$
declare v jsonb := public.fc_classes_rotate_class_join_code(t.id('a1'));
begin
  if v ->> 'join_code' = (select code from t.code) or not (v ->> 'join_code_enabled')::boolean then raise exception 'rotate did not change or enable the code'; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000c5');
select t.expect_error(format('select public.fc_classes_join_class_by_code(%L)', (select code from t.code)), 'P0002');

-- 8. Archived = read-only (AC-39): no rename, no code change, no join, no removal; unarchive restores it.
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select public.fc_classes_set_class_archived(t.id('a1'), true);
select t.expect_error(format('select public.fc_classes_update_class(%L, %L)', t.id('a1'), 'x'), '23514');
select t.expect_error(format('select public.fc_classes_rotate_class_join_code(%L)', t.id('a1')), '23514');
do $$ begin
  if public.fc_classes_get_class(t.id('a1')) ->> 'archived_at' is null then raise exception 'not archived'; end if;
end $$;
select public.fc_classes_set_class_archived(t.id('a1'), false);
select public.fc_classes_update_class(t.id('a1'), 'Lớp mới');

-- 9. Revoking the teacher role stops new classes but keeps the existing one manageable (E30).
reset role;
delete from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000c1' and role_code = 'teacher';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select t.expect_error($$select public.fc_classes_create_class('Lớp khác')$$, '42501');
select public.fc_classes_update_class(t.id('a1'), 'Vẫn sửa được');

-- 9b. public.fc_accounts_get_my_capabilities (E6): the class owner keeps class rights; without the teacher role no personal creation rights.
do $$
declare v jsonb := public.fc_accounts_get_my_capabilities();
begin
  if v @> '[{"capability": "class.create"}]' then raise exception 'revoked teacher can still create: %', v; end if;
  if not v @> jsonb_build_array(jsonb_build_object('scope_kind', 'class', 'scope_id', t.id('a1'), 'capability', 'class.manage')) then
    raise exception 'owner lost class.manage: %', v;
  end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000c2');
do $$ begin
  if not public.fc_accounts_get_my_capabilities() @> '[{"scope_kind": "personal", "capability": "class.create"}, {"scope_kind": "personal", "capability": "exam.create"}]' then
    raise exception 'teacher B lacks personal capabilities';
  end if;
  if public.fc_accounts_get_my_capabilities() @> jsonb_build_array(jsonb_build_object('scope_id', t.id('a1'))) then raise exception 'B has rights on class of A'; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000c3');
do $$ begin
  if jsonb_array_length(public.fc_accounts_get_my_capabilities()) <> 0 then raise exception 'a learner has capabilities'; end if;
end $$;

-- 10. Signed-out callers get nothing; the tables are not readable directly.
select set_config('request.jwt.claim.sub', '', true);
select t.expect_error(format('select public.fc_classes_get_class(%L)', t.id('a1')), '42501');
do $$ begin
  if jsonb_array_length(public.fc_classes_list_my_classes()) <> 0 then raise exception 'signed-out caller sees classes'; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select t.expect_error($$select * from public.classes$$, '42501');
select t.expect_error($$select * from public.class_members$$, '42501');
select t.expect_error($$select * from public.user_profiles$$, '42501');

reset role;
rollback;
select 'classes: ok';
