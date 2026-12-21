-- Google sign-in fills the display name and the profile picture only when the account has none (docs/product/features/2026-12-17-google-sign-in-design.md, GSI-03, GSI-04).
--   ...f2 Google, full_name with spaces and a picture  ...f3 email only  ...f4 Google, a 61-character name  ...f5 Google, a blank name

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
  ('00000000-0000-4000-8000-0000000000f2', 'a@example.test', now()),
  ('00000000-0000-4000-8000-0000000000f3', 'b@example.test', now()),
  ('00000000-0000-4000-8000-0000000000f4', 'c@example.test', now()),
  ('00000000-0000-4000-8000-0000000000f5', 'd@example.test', now());
insert into auth.identities (user_id, provider, provider_id, identity_data) values
  ('00000000-0000-4000-8000-0000000000f2', 'email', '00000000-0000-4000-8000-0000000000f2', '{"email":"a@example.test"}'),
  ('00000000-0000-4000-8000-0000000000f2', 'google', 'g-1', '{"full_name":"  Nguyễn Văn A  ","avatar_url":"https://lh3.googleusercontent.com/a/x=s96-c"}'),
  ('00000000-0000-4000-8000-0000000000f3', 'email', '00000000-0000-4000-8000-0000000000f3', '{"email":"b@example.test","full_name":"Not From Google"}'),
  ('00000000-0000-4000-8000-0000000000f4', 'google', 'g-2', jsonb_build_object('name', repeat('x', 61), 'picture', 'https://lh3.googleusercontent.com/a/y')),
  ('00000000-0000-4000-8000-0000000000f5', 'google', 'g-3', '{"full_name":"   "}');

-- 1. The name: filled when there is none, never overwritten.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f2', true);
do $$ declare r jsonb; begin
  r := public.fc_accounts_fill_my_profile_from_provider();
  assert (r->>'filled')::boolean, 'filled when empty';
  assert r->>'display_name' = 'Nguyễn Văn A', 'trimmed';
  perform public.fc_accounts_set_my_display_name('Tên tự đặt');
  r := public.fc_accounts_fill_my_profile_from_provider();
  assert not (r->>'filled')::boolean, 'not overwritten';
  assert r->>'display_name' = 'Tên tự đặt', 'the current name is returned';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f3', true);
do $$ declare r jsonb; begin
  r := public.fc_accounts_fill_my_profile_from_provider();
  assert not (r->>'filled')::boolean, 'an email-only account gets nothing';
  assert r->'display_name' = 'null'::jsonb, 'and has no name';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f4', true);
do $$ declare r jsonb; begin
  r := public.fc_accounts_fill_my_profile_from_provider();
  assert (r->>'filled')::boolean, 'name falls back to "name"';
  assert char_length(r->>'display_name') = 60, 'cut to 60 characters';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f5', true);
do $$ declare r jsonb; begin
  r := public.fc_accounts_fill_my_profile_from_provider();
  assert not (r->>'filled')::boolean, 'a blank Google name fills nothing';
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.user_profiles where user_id in ('00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-0000000000f5')), 'no rows for f3 and f5';
end $$;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  perform t.expect_error($q$select public.fc_accounts_fill_my_profile_from_provider()$q$, '42501');
end $$;
reset role;

-- 2. The picture URL, for the media function only.
set local role service_role;
do $$ begin
  assert public.fc_accounts_get_provider_avatar_service('00000000-0000-4000-8000-0000000000f2') = 'https://lh3.googleusercontent.com/a/x=s96-c', 'avatar_url';
  assert public.fc_accounts_get_provider_avatar_service('00000000-0000-4000-8000-0000000000f4') = 'https://lh3.googleusercontent.com/a/y', 'falls back to picture';
  assert public.fc_accounts_get_provider_avatar_service('00000000-0000-4000-8000-0000000000f3') is null, 'no Google identity';
  assert public.fc_accounts_get_provider_avatar_service('00000000-0000-4000-8000-0000000000f5') is null, 'no picture';
end $$;
reset role;

-- 3. Attaching: only when there is no picture yet; a loser of the race is dropped.
set local role service_role;
select public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000011', 'image/png', 4000, 'google-avatar', 300, 'avatar');
select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000011', 'image/png', 4000, 'png');
select public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000012', 'image/png', 4000, 'google-avatar', 300, 'avatar');
select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000012', 'image/png', 4000, 'png');
select public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000f4', 'ffffffff-0000-4000-8000-000000000013', 'image/png', 4000, 'google-avatar', 300, 'avatar');
select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000f4', 'ffffffff-0000-4000-8000-000000000013', 'image/png', 4000, 'png');
do $$ begin
  assert public.fc_accounts_attach_provider_avatar_service('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000011'), 'attached';
  assert public.fc_accounts_get_provider_avatar_service('00000000-0000-4000-8000-0000000000f2') is null, 'no URL once a picture exists';
  assert not public.fc_accounts_attach_provider_avatar_service('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000012'), 'kept';
  perform t.expect_error($q$select public.fc_accounts_attach_provider_avatar_service('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000013')$q$, '42501');
end $$;
reset role;
do $$ begin
  assert (select asset_id from public.user_avatars where user_id = '00000000-0000-4000-8000-0000000000f2') = 'ffffffff-0000-4000-8000-000000000011', 'the first picture stays';
  assert not exists (select 1 from public.media_assets where id = 'ffffffff-0000-4000-8000-000000000012'), 'the loser is dropped';
  assert exists (select 1 from public.media_cleanup_tasks where object_key = 'ffffffff-0000-4000-8000-000000000012.png' and done_at is null), 'its object is queued';
  assert exists (select 1 from public.media_assets where id = 'ffffffff-0000-4000-8000-000000000013'), 'another user''s asset is untouched';
end $$;

-- 4. Signed-in users cannot call the service routines.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f2', true);
do $$ begin
  perform t.expect_error($q$select public.fc_accounts_get_provider_avatar_service('00000000-0000-4000-8000-0000000000f2')$q$, '42501');
  perform t.expect_error($q$select public.fc_accounts_attach_provider_avatar_service('00000000-0000-4000-8000-0000000000f2', 'ffffffff-0000-4000-8000-000000000011')$q$, '42501');
end $$;
reset role;

rollback;
select 'provider-profile: ok' as result;
