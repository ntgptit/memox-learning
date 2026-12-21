-- Invite links to a class (WBS-EDU-BE-026, migration 20261114190000_edu_class_invite_links.sql; EDU_PLATFORM E10, §5.4, AC-42).
--   ...a1 teacher   ...a2 learner A   ...a3 learner B   ...a4 learner C   ...a5 learner D (no display name)   ...a6 other teacher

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
create table t.kept (class_id uuid, token text, invite uuid, old_token text);
grant all on t.kept to public;
insert into t.kept default values;
create function t.uses(p_user text) returns bigint language sql security definer as $$ select count(*) from public.class_invite_uses where user_id = p_user::uuid $$;
grant execute on function t.uses(text) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 't@example.test'), ('00000000-0000-4000-8000-0000000000a2', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'b@example.test'), ('00000000-0000-4000-8000-0000000000a4', 'c@example.test'),
  ('00000000-0000-4000-8000-0000000000a5', 'd@example.test'), ('00000000-0000-4000-8000-0000000000a6', 'o@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000a1', 'teacher'), ('00000000-0000-4000-8000-0000000000a6', 'teacher');
insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-4000-8000-0000000000a1', 'Cô'), ('00000000-0000-4000-8000-0000000000a2', 'A'), ('00000000-0000-4000-8000-0000000000a3', 'B'), ('00000000-0000-4000-8000-0000000000a4', 'C');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare v_class uuid := (public.fc_classes_create_class('Lớp link') ->> 'id')::uuid; v jsonb;
begin
  perform t.expect_error(format('select public.fc_classes_create_class_invite_link(%L, 0)', v_class), '22023');
  perform t.expect_error(format('select public.fc_classes_create_class_invite_link(%L, 7, 0)', v_class), '23514');
  v := public.fc_classes_create_class_invite_link(v_class, 7, 2);
  assert length(v ->> 'token') = 64 and (v ->> 'used_count')::int = 0, 'a token once';
  update t.kept set class_id = v_class, token = v ->> 'token', invite = (v ->> 'id')::uuid;
  assert not (public.fc_classes_list_class_invite_links(v_class)::text like '%' || (v ->> 'token') || '%'), 'the list never shows a token';
end $$;
reset role;
do $$ begin
  assert (select token_hash from public.class_invites where id = (select invite from t.kept)) <> (select token from t.kept), 'only the hash is stored';
end $$;
set local role authenticated;

-- Another teacher cannot make or list links of the class.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a6', true);
select t.expect_error(format('select public.fc_classes_create_class_invite_link(%L)', (select class_id from t.kept)), '42501');
select t.expect_error(format('select public.fc_classes_list_class_invite_links(%L)', (select class_id from t.kept)), '42501');
select t.expect_error(format('select public.fc_classes_revoke_class_invite(%L)', (select invite from t.kept)), '42501');

-- AC-42: max_uses = 2. A joins, leaves, comes back without using a place; B joins; C is refused. Every join is one row.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  assert not (public.fc_classes_join_class_by_token((select token from t.kept)) ->> 'already_member')::boolean, 'A joins';
  assert (public.fc_classes_join_class_by_token((select token from t.kept)) ->> 'already_member')::boolean, 'again while in: nothing new';
  perform public.fc_classes_leave_class((select class_id from t.kept));
  assert not (public.fc_classes_join_class_by_token((select token from t.kept)) ->> 'already_member')::boolean, 'A comes back';
  assert t.uses('00000000-0000-4000-8000-0000000000a2') = 2, 'one row per join';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
select public.fc_classes_join_class_by_token((select token from t.kept));
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
select t.expect_error(format('select public.fc_classes_join_class_by_token(%L)', (select token from t.kept)), '53400');
do $$ begin assert t.uses('00000000-0000-4000-8000-0000000000a4') = 0, 'C used nothing'; end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ begin
  assert (public.fc_classes_list_class_invite_links((select class_id from t.kept)) -> 0 ->> 'used_count')::int = 2, 'two people';
end $$;
reset role;
do $$ begin
  assert (select joined_via from public.class_member_periods where user_id = '00000000-0000-4000-8000-0000000000a3') = 'link', 'joined via link';
end $$;
set local role authenticated;

-- A display name first; a teacher of the class cannot join as a student; a wrong token is like a wrong code.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a5', true);
select t.expect_error(format('select public.fc_classes_join_class_by_token(%L)', (select token from t.kept)), '23502');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
select t.expect_error(format('select public.fc_classes_join_class_by_token(%L)', (select token from t.kept)), '23514');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
select t.expect_error($q$select public.fc_classes_join_class_by_token('nope')$q$, 'P0002');

-- Revoked or expired: like an unknown link. A former user of a revoked link cannot come back with it either.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
select public.fc_classes_revoke_class_invite((select invite from t.kept));
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
select public.fc_classes_leave_class((select class_id from t.kept));
select t.expect_error(format('select public.fc_classes_join_class_by_token(%L)', (select token from t.kept)), 'P0002');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
update t.kept set old_token = public.fc_classes_create_class_invite_link(class_id) ->> 'token';
reset role;
update public.class_invites set expires_at = now() - interval '1 minute' where revoked_at is null;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
select t.expect_error(format('select public.fc_classes_join_class_by_token(%L)', (select old_token from t.kept)), 'P0002');

-- The tables and helpers stay closed.
select t.expect_error($q$select * from public.class_invites$q$, '42501');
select t.expect_error($q$select * from public.class_invite_uses$q$, '42501');
select t.expect_error($q$select public.fc_classes_hash_invite_token('x')$q$, '42501');

reset role;
rollback;
select 'class-invite-links: ok';
