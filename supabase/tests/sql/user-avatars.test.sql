-- Profile pictures, database side (migration 20261118231326_user_avatars.sql), run by scripts/test-db.sh. R2 is never touched.
--   ...f1 admin  ...f2 learner A  ...f3 learner B  ...f4 teacher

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

alter role service_role bypassrls;
grant all on all tables in schema public to service_role;

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-4000-8000-0000000000f1', 'admin@example.test', now()),
  ('00000000-0000-4000-8000-0000000000f2', 'a@example.test', now()),
  ('00000000-0000-4000-8000-0000000000f3', 'b@example.test', now()),
  ('00000000-0000-4000-8000-0000000000f4', 'teacher@example.test', now());
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000f1', 'admin'), ('00000000-0000-4000-8000-0000000000f4', 'teacher');

-- 1. Any signed-in account uploads a picture: an image, at most 1 MiB, no teacher role, no quota.
set local role service_role;
do $$ begin
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000001', 'image/png', 5000, 'me.png', 300, 'avatar');
  assert (select owner_user_id from public.media_uploads where id = 'ffffffff-0000-4000-8000-000000000001') = '00000000-0000-4000-8000-0000000000f2', 'owned by the caller';
  assert (select purpose from public.media_uploads where id = 'ffffffff-0000-4000-8000-000000000001') = 'avatar', 'marked as a picture';
  assert (select reserved_bytes from public.media_uploads where id = 'ffffffff-0000-4000-8000-000000000001') = 0, 'nothing reserved';
  assert not exists (select 1 from public.media_quota_usage where owner_user_id = '00000000-0000-4000-8000-0000000000f2'), 'no quota row';
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000f2', gen_random_uuid(), 'image/png', 1048577, 'big.png', 300, 'avatar')$q$, '23514');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000f2', gen_random_uuid(), 'audio/mpeg', 1000, 'a.mp3', 300, 'avatar')$q$, '23514');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000ff', gen_random_uuid(), 'image/png', 1000, 'a.png', 300, 'avatar')$q$, '42501');
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000001', 'image/png', 5000, 'png') = 'registered', 'registered';
  assert (select purpose from public.media_assets where id = 'ffffffff-0000-4000-8000-000000000001') = 'avatar', 'the asset carries the purpose';
  assert not exists (select 1 from public.media_quota_usage where owner_user_id = '00000000-0000-4000-8000-0000000000f2' and used_bytes > 0), 'a picture is outside the quota';
  assert public.fc_media_reconcile_quota() = 0, 'reconcile leaves it out too';
end $$;

-- 2. Attaching: only one's own uploaded picture; replacing deletes the old asset and queues its object.
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f2', true);
do $$ begin
  assert public.fc_accounts_get_my_avatar() is null, 'none yet';
  perform t.expect_error($q$select public.fc_accounts_set_my_avatar(gen_random_uuid())$q$, '42501');
  assert public.fc_accounts_set_my_avatar('ffffffff-0000-4000-8000-000000000001') = 'ffffffff-0000-4000-8000-000000000001', 'attached';
  assert public.fc_accounts_get_my_avatar() = 'ffffffff-0000-4000-8000-000000000001', 'read back';
  assert public.fc_accounts_set_my_avatar('ffffffff-0000-4000-8000-000000000001') is not null, 'attaching the same one twice is harmless';
end $$;
reset role;
set local role service_role;
select public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000002', 'image/webp', 4000, 'new.webp', 300, 'avatar');
select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000002', 'image/webp', 4000, 'webp');
select public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000f3', 'ffffffff-0000-4000-8000-000000000003', 'image/png', 4000, 'b.png', 300, 'avatar');
select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000f3', 'ffffffff-0000-4000-8000-000000000003', 'image/png', 4000, 'png');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f2', true);
do $$ begin
  perform t.expect_error($q$select public.fc_accounts_set_my_avatar('ffffffff-0000-4000-8000-000000000003')$q$, '42501');
  perform public.fc_accounts_set_my_avatar('ffffffff-0000-4000-8000-000000000002');
  assert public.fc_accounts_get_my_avatar() = 'ffffffff-0000-4000-8000-000000000002', 'replaced';
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.media_assets where id = 'ffffffff-0000-4000-8000-000000000001'), 'the old asset is gone';
  assert exists (select 1 from public.media_cleanup_tasks where kind = 'delete_private_object' and object_key = 'ffffffff-0000-4000-8000-000000000001.png' and done_at is null), 'its object is queued for deletion';
end $$;

-- 3. Who may read it: the owner and an admin; not another learner, not a teacher, not an editor.
set local role service_role;
do $$ begin
  assert (select count(*) from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000002')) = 1, 'owner reads';
  assert (select count(*) from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000f1', 'ffffffff-0000-4000-8000-000000000002')) = 1, 'admin reads';
  assert (select count(*) from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000f3', 'ffffffff-0000-4000-8000-000000000002')) = 0, 'another learner does not';
  assert (select count(*) from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000f4', 'ffffffff-0000-4000-8000-000000000002')) = 0, 'a teacher does not';
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f1', true);
do $$ begin
  assert public.fc_accounts_get_user_avatar('00000000-0000-4000-8000-0000000000f2') = 'ffffffff-0000-4000-8000-000000000002', 'admin finds the id';
  assert public.fc_accounts_get_user_avatar('00000000-0000-4000-8000-0000000000f3') is null, 'none for B';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f3', true);
do $$ begin
  perform t.expect_error($q$select public.fc_accounts_get_user_avatar('00000000-0000-4000-8000-0000000000f2')$q$, '42501');
  assert (select jsonb_array_length(public.fc_media_list_my_media())) = 0, 'a picture is not in the media list';
end $$;

-- 4. Remove; an unattached picture is swept after an hour; a hard delete works for an account with a picture.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f2', true);
do $$ begin
  perform public.fc_accounts_remove_my_avatar();
  assert public.fc_accounts_get_my_avatar() is null, 'removed';
  perform public.fc_accounts_remove_my_avatar();
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.media_assets where id = 'ffffffff-0000-4000-8000-000000000002'), 'asset gone';
  update public.media_assets set created_at = now() - interval '2 hours' where id = 'ffffffff-0000-4000-8000-000000000003';
end $$;
set local role service_role;
do $$ begin
  perform public.fc_media_expire_uploads();
  assert not exists (select 1 from public.media_assets where id = 'ffffffff-0000-4000-8000-000000000003'), 'the unattached picture is swept';
end $$;
reset role;
set local role service_role;
select public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000f3', 'ffffffff-0000-4000-8000-000000000004', 'image/png', 4000, 'b2.png', 300, 'avatar');
select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000f3', 'ffffffff-0000-4000-8000-000000000004', 'image/png', 4000, 'png');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f3', true);
select public.fc_accounts_set_my_avatar('ffffffff-0000-4000-8000-000000000004');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f1', true);
do $$ begin
  perform public.fc_accounts_delete_user('00000000-0000-4000-8000-0000000000f3', 'b@example.test', 'gdpr');
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from auth.users where id = '00000000-0000-4000-8000-0000000000f3'), 'the account is gone';
  assert not exists (select 1 from public.media_assets where owner_user_id = '00000000-0000-4000-8000-0000000000f3'), 'and its picture rows';
  assert exists (select 1 from public.media_cleanup_tasks where object_key = 'ffffffff-0000-4000-8000-000000000004.png' and done_at is null), 'its object is queued';
end $$;

rollback;
select 'user-avatars: ok' as result;
