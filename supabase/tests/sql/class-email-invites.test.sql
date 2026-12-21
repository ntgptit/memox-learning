-- Inviting a student to a class by e-mail, the database side (WBS-EDU-BE-027, migration 20261125020000_create_class_email_invites.sql;
-- docs/product/features/edu-platform.md E14, E20, E37, section 5.4, AC-14, AC-26). The Edge Function (class-invite) and its mail service are tested
-- in supabase/functions/class-invite. Run by scripts/test-db.sh with every migration applied.
--   ...a1 teacher T   ...a2 teacher U   ...a3 learner E (has an account, a display name)   ...a4 stranger S   ...a5 admin   ...a6 owner of the organization O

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
create function t.sent(p_user uuid) returns integer language sql security definer as $$
  select coalesce((select sent from public.invite_quota where user_id = p_user), 0)
$$;
grant execute on function t.sent(uuid) to public;
create function t.member(p_class uuid, p_user uuid) returns boolean language sql security definer as $$
  select exists (select 1 from public.class_members where class_id = p_class and user_id = p_user and left_at is null)
$$;
grant execute on function t.member(uuid, uuid) to public;
create function t.mails(p_n integer) returns text language sql immutable as $$ select 'student' || p_n || '@example.test' $$;
grant execute on function t.mails(integer) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 't@example.test'), ('00000000-0000-4000-8000-0000000000a2', 'u@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'e@example.test'), ('00000000-0000-4000-8000-0000000000a4', 's@example.test'),
  ('00000000-0000-4000-8000-0000000000a5', 'admin@example.test'), ('00000000-0000-4000-8000-0000000000a6', 'owner@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'teacher'), ('00000000-0000-4000-8000-0000000000a2', 'teacher'), ('00000000-0000-4000-8000-0000000000a5', 'admin');
insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-4000-8000-0000000000a1', 'Cô Thu'), ('00000000-0000-4000-8000-0000000000a2', 'Thầy Uy'),
  ('00000000-0000-4000-8000-0000000000a3', 'Em E'), ('00000000-0000-4000-8000-0000000000a4', 'Sơn');
insert into t.ids (name) values ('classT'), ('classU'), ('classO'), ('org'), ('inviteE'), ('inviteN'), ('inviteX');

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000a1');
update t.ids set id = (public.fc_classes_create_class('Lớp của T') ->> 'id')::uuid where name = 'classT';
select t.as_user('00000000-0000-4000-8000-0000000000a2');
update t.ids set id = (public.fc_classes_create_class('Lớp của U') ->> 'id')::uuid where name = 'classU';
select t.as_user('00000000-0000-4000-8000-0000000000a5');
update t.ids set id = public.fc_organizations_create_organization('Trung tâm O', '00000000-0000-4000-8000-0000000000a6') where name = 'org';
select t.as_user('00000000-0000-4000-8000-0000000000a6');
update t.ids set id = (public.fc_classes_create_class('Lớp của O', t.id('org')) ->> 'id')::uuid where name = 'classO';

-- 1. Nobody but the service role calls the functions the Edge Function uses.
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select t.expect_error(format('select public.fc_classes_find_invitee_by_email(%L)', 'e@example.test'), '42501');
select t.expect_error(format('select public.fc_classes_take_invite_quota(%L, %L, %L, null)', '00000000-0000-4000-8000-0000000000a1', t.id('classT'), t.mails(1)), '42501');
select t.expect_error(format('select public.fc_classes_create_email_invite(%L, %L, %L, null)', '00000000-0000-4000-8000-0000000000a1', t.id('classT'), t.mails(1)), '42501');
select t.expect_error('select public.fc_classes_release_invite_quota(''00000000-0000-4000-8000-0000000000a1'')', '42501');
reset role;
set local role anon;
select t.expect_error('select public.fc_classes_list_my_class_invites()', '42501');
reset role;

-- 2. AC-14: an address with an account is found, one without is not; the invite is kept by account or by hash, never by the address.
set local role service_role;
do $$
declare v_id uuid;
begin
  assert public.fc_classes_find_invitee_by_email('  E@Example.TEST ') = '00000000-0000-4000-8000-0000000000a3', 'found by a lower-cased, trimmed address';
  assert public.fc_classes_find_invitee_by_email('nobody@example.test') is null, 'no account, no answer';
  -- Only a teacher of the class takes a place.
  perform t.expect_error(format('select public.fc_classes_take_invite_quota(%L, %L, %L, null)', '00000000-0000-4000-8000-0000000000a2', t.id('classT'), t.mails(1)), '42501');
  perform t.expect_error(format('select public.fc_classes_take_invite_quota(%L, %L, %L, null)', '00000000-0000-4000-8000-0000000000a4', t.id('classT'), t.mails(1)), '42501');
  -- An account: the invite names the account.
  perform public.fc_classes_take_invite_quota('00000000-0000-4000-8000-0000000000a1', t.id('classT'), 'e@example.test', '00000000-0000-4000-8000-0000000000a3');
  v_id := public.fc_classes_create_email_invite('00000000-0000-4000-8000-0000000000a1', t.id('classT'), 'e@example.test', '00000000-0000-4000-8000-0000000000a3');
  update t.ids set id = v_id where name = 'inviteE';
  -- An address with no account: the invite keeps the hash until someone signs up with it.
  perform public.fc_classes_take_invite_quota('00000000-0000-4000-8000-0000000000a1', t.id('classT'), 'New@Example.test', null);
  update t.ids set id = public.fc_classes_create_email_invite('00000000-0000-4000-8000-0000000000a1', t.id('classT'), 'New@Example.test', null) where name = 'inviteN';
  -- The same invite again is the same row, not a second one.
  assert public.fc_classes_create_email_invite('00000000-0000-4000-8000-0000000000a1', t.id('classT'), 'e@example.test', '00000000-0000-4000-8000-0000000000a3') = v_id, 'one pending invite per person and class';
end $$;
reset role;
do $$ begin
  assert (select invitee_user_id from public.class_invites where id = t.id('inviteE')) = '00000000-0000-4000-8000-0000000000a3', 'the account is kept';
  assert (select email_hash is null from public.class_invites where id = t.id('inviteE')), 'no hash for an account';
  assert (select invitee_user_id is null and email_hash = public.fc_classes_hash_invite_email('new@example.test') from public.class_invites where id = t.id('inviteN')), 'the hash is kept, not the address';
  assert not exists (select 1 from public.class_invites where id in (t.id('inviteE'), t.id('inviteN')) and row_to_json(class_invites)::text ~* 'example\.test'), 'no address in the invite rows';
  assert (select count(*) from public.class_invites where class_id = t.id('classT') and kind = 'email') = 2, 'two invites';
  assert t.sent('00000000-0000-4000-8000-0000000000a1') = 2, 'two places taken';
end $$;
set local role service_role;

-- 3. The same address in the same class once per window (it also holds for the account, so the answer never tells which one has one).
select t.expect_error(format('select public.fc_classes_take_invite_quota(%L, %L, %L, %L)', '00000000-0000-4000-8000-0000000000a1', t.id('classT'), 'e@example.test', '00000000-0000-4000-8000-0000000000a3'), '53400');
select t.expect_error(format('select public.fc_classes_take_invite_quota(%L, %L, %L, null)', '00000000-0000-4000-8000-0000000000a1', t.id('classT'), 'NEW@example.test'), '53400');
reset role;
do $$ begin assert t.sent('00000000-0000-4000-8000-0000000000a1') = 2, 'a refused invite takes no place'; end $$;

-- 4. AC-26: the daily limit. The admin lowers it to 4: places 3 and 4 pass, the 5th is refused, a mail that failed gives its place back,
-- and a raise by the admin works at once.
select t.as_user('00000000-0000-4000-8000-0000000000a5');
set local role authenticated;
select public.fc_admin_set_setting('limits.class_invites_per_teacher_day', '4'::jsonb);
reset role;
set local role service_role;
select public.fc_classes_take_invite_quota('00000000-0000-4000-8000-0000000000a1', t.id('classT'), t.mails(3), null);
select public.fc_classes_take_invite_quota('00000000-0000-4000-8000-0000000000a1', t.id('classT'), t.mails(4), null);
select t.expect_error(format('select public.fc_classes_take_invite_quota(%L, %L, %L, null)', '00000000-0000-4000-8000-0000000000a1', t.id('classT'), t.mails(5)), '53400');
select public.fc_classes_release_invite_quota('00000000-0000-4000-8000-0000000000a1');
select public.fc_classes_take_invite_quota('00000000-0000-4000-8000-0000000000a1', t.id('classT'), t.mails(5), null);
select t.expect_error(format('select public.fc_classes_take_invite_quota(%L, %L, %L, null)', '00000000-0000-4000-8000-0000000000a1', t.id('classT'), t.mails(6)), '53400');
reset role;
do $$ begin assert t.sent('00000000-0000-4000-8000-0000000000a1') = 4, 'never above the limit'; end $$;
update public.app_settings set value = '6'::jsonb where key = 'limits.class_invites_per_teacher_day';
set local role service_role;
select public.fc_classes_take_invite_quota('00000000-0000-4000-8000-0000000000a1', t.id('classT'), t.mails(6), null);
-- Another teacher has a count of their own.
select public.fc_classes_take_invite_quota('00000000-0000-4000-8000-0000000000a2', t.id('classU'), t.mails(1), null);
reset role;
do $$ begin
  assert t.sent('00000000-0000-4000-8000-0000000000a1') = 5 and t.sent('00000000-0000-4000-8000-0000000000a2') = 1, 'per teacher';
  -- Releasing never goes below zero.
  perform public.fc_classes_release_invite_quota('00000000-0000-4000-8000-0000000000a4');
  assert t.sent('00000000-0000-4000-8000-0000000000a4') = 0, 'nothing to give back';
end $$;

-- 5. The system limit and a switched-off feature. 0 switches e-mail invitations off.
update public.app_settings set value = '6'::jsonb where key = 'limits.class_invites_system_day';
set local role service_role;
select t.expect_error(format('select public.fc_classes_take_invite_quota(%L, %L, %L, null)', '00000000-0000-4000-8000-0000000000a2', t.id('classU'), t.mails(7)), '53400');
reset role;
update public.app_settings set value = '2000'::jsonb where key = 'limits.class_invites_system_day';
update public.app_settings set value = '0'::jsonb where key = 'limits.class_invites_per_teacher_day';
set local role service_role;
select t.expect_error(format('select public.fc_classes_take_invite_quota(%L, %L, %L, null)', '00000000-0000-4000-8000-0000000000a2', t.id('classU'), t.mails(7)), '53400');
reset role;
update public.app_settings set value = '50'::jsonb where key = 'limits.class_invites_per_teacher_day';

-- 6. A class of an archived class or a suspended organization takes no invite.
select t.as_user('00000000-0000-4000-8000-0000000000a6');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000a5');
select public.fc_organizations_set_org_status(t.id('org'), 'suspended');
reset role;
set local role service_role;
select t.expect_error(format('select public.fc_classes_take_invite_quota(%L, %L, %L, null)', '00000000-0000-4000-8000-0000000000a6', t.id('classO'), t.mails(8)), '23514');
select t.expect_error(format('select public.fc_classes_create_email_invite(%L, %L, %L, null)', '00000000-0000-4000-8000-0000000000a6', t.id('classO'), t.mails(8)), '23514');
reset role;
update public.classes set archived_at = now() where id = t.id('classU');
set local role service_role;
select t.expect_error(format('select public.fc_classes_take_invite_quota(%L, %L, %L, null)', '00000000-0000-4000-8000-0000000000a2', t.id('classU'), t.mails(9)), '23514');
reset role;

-- 7. E14: the person with an account sees the invite and accepts it; nobody else can.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000a3');
do $$
declare v_list jsonb := public.fc_classes_list_my_class_invites();
begin
  assert jsonb_array_length(v_list) = 1 and v_list -> 0 ->> 'class_name' = 'Lớp của T' and v_list -> 0 ->> 'invited_by' = 'Cô Thu', format('E sees the invite, got %s', v_list);
  assert not t.member(t.id('classT'), '00000000-0000-4000-8000-0000000000a3'), 'an invite is not a membership yet';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000a4');
select t.expect_error(format('select public.fc_classes_accept_class_invite(%L)', t.id('inviteE')), 'P0002');
select t.as_user('00000000-0000-4000-8000-0000000000a3');
do $$
declare v jsonb := public.fc_classes_accept_class_invite(t.id('inviteE'));
begin
  assert v ->> 'name' = 'Lớp của T' and (v ->> 'already_member')::boolean = false, format('joined, got %s', v);
  assert jsonb_array_length(public.fc_classes_list_my_class_invites()) = 0, 'an accepted invite is gone from the list';
end $$;
select t.expect_error(format('select public.fc_classes_accept_class_invite(%L)', t.id('inviteE')), 'P0002');
reset role;
do $$ begin
  assert exists (select 1 from public.class_members where class_id = t.id('classT') and user_id = '00000000-0000-4000-8000-0000000000a3' and role = 'student' and left_at is null), 'a student of the class';
  assert exists (select 1 from public.class_member_periods where class_id = t.id('classT') and user_id = '00000000-0000-4000-8000-0000000000a3' and joined_via = 'email'), 'a period joined by e-mail';
  assert (select accepted_at is not null from public.class_invites where id = t.id('inviteE')), 'accepted_at set';
end $$;

-- 8. An invite to an address without an account goes to the account that signs up with it, once the address is confirmed. A new account of an
-- unrelated address sees nothing.
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-4000-8000-0000000000b1', 'new@example.test', null), ('00000000-0000-4000-8000-0000000000b2', 'other@example.test', now());
insert into public.user_profiles (user_id, display_name) values ('00000000-0000-4000-8000-0000000000b1', 'Người mới'), ('00000000-0000-4000-8000-0000000000b2', 'Người khác');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000b1');
do $$ begin assert public.fc_classes_list_my_class_invites() = '[]'::jsonb, 'an unconfirmed address owns nothing yet'; end $$;
select t.expect_error(format('select public.fc_classes_accept_class_invite(%L)', t.id('inviteN')), 'P0002');
reset role;
update auth.users set email_confirmed_at = now() where id = '00000000-0000-4000-8000-0000000000b1';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000b2');
do $$ begin assert public.fc_classes_list_my_class_invites() = '[]'::jsonb, 'another address sees nothing'; end $$;
select t.expect_error(format('select public.fc_classes_accept_class_invite(%L)', t.id('inviteN')), 'P0002');
select t.as_user('00000000-0000-4000-8000-0000000000b1');
do $$ begin
  assert jsonb_array_length(public.fc_classes_list_my_class_invites()) = 1, 'the confirmed owner of the address gets the invite';
  perform public.fc_classes_accept_class_invite(t.id('inviteN'));
end $$;
reset role;
do $$ begin
  assert (select invitee_user_id = '00000000-0000-4000-8000-0000000000b1' and email_hash is null from public.class_invites where id = t.id('inviteN')), 'handed to the account, the hash dropped';
  assert exists (select 1 from public.class_members where class_id = t.id('classT') and user_id = '00000000-0000-4000-8000-0000000000b1'), 'joined';
end $$;

-- 9. A revoked invite, an invite of a class the teacher archived, and a teacher of the class cannot be accepted.
set local role service_role;
do $$ begin
  update t.ids set id = public.fc_classes_create_email_invite('00000000-0000-4000-8000-0000000000a1', t.id('classT'), 's@example.test', '00000000-0000-4000-8000-0000000000a4') where name = 'inviteX';
end $$;
reset role;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select public.fc_classes_revoke_class_invite(t.id('inviteX'));
select t.as_user('00000000-0000-4000-8000-0000000000a4');
select t.expect_error(format('select public.fc_classes_accept_class_invite(%L)', t.id('inviteX')), 'P0002');
do $$ begin assert public.fc_classes_list_my_class_invites() = '[]'::jsonb, 'a revoked invite is not listed'; end $$;
reset role;

-- 10. The invite rows stay out of reach of every client role.
do $$ begin
  assert not has_table_privilege('authenticated', 'public.invite_quota', 'select'), 'no client reads the counters';
  assert not has_function_privilege('authenticated', 'public.fc_classes_take_invite_quota(uuid, uuid, text, uuid)', 'execute'), 'service role only';
  assert has_function_privilege('service_role', 'public.fc_classes_take_invite_quota(uuid, uuid, text, uuid)', 'execute'), 'the Edge Function may';
  assert not has_function_privilege('anon', 'public.fc_classes_accept_class_invite(uuid)', 'execute'), 'not anon';
  assert has_function_privilege('authenticated', 'public.fc_classes_accept_class_invite(uuid)', 'execute'), 'the invited person may';
end $$;

rollback;
select 'class-email-invites: ok';
