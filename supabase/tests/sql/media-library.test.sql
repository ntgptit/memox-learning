-- Server-side rules of the media library on Cloudflare R2 (WBS 8.2, migration 20261111000000), run by scripts/test-db.sh.
-- Only the database side: R2 itself is never touched here (the Edge Function's tests cover its calls).
--   ...a1 admin  ...a2 editor  ...a3 learner  ...a4 super_admin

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

-- Supabase gives service_role every table privilege and bypasses RLS; the stub does not, so the test sets it up the same way.
-- (The browser roles keep none, which section 2 checks.)
alter role service_role bypassrls;
grant all on all tables in schema public to service_role;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'learner@example.test'),
  ('00000000-0000-4000-8000-0000000000a4', 'super@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'), ('00000000-0000-4000-8000-0000000000a2', 'editor'), ('00000000-0000-4000-8000-0000000000a4', 'super_admin');
-- 1. The rules are one table; every allowed type has a limit and a sniff format, and html is not among them.
do $$ begin
  assert (select count(*) from public.media_type_rules) = 10, 'ten allowed types';
  assert (select max_bytes from public.media_type_rules where mime_type = 'video/mp4') = 104857600, 'video 100 MB';
  assert (select max_bytes from public.media_type_rules where mime_type = 'image/png') = 5242880, 'image 5 MB';
  -- A whole listening section is one MP3 (20261115060000_audio_upload_limit.sql); other audio stays at 20 MB.
  assert (select max_bytes from public.media_type_rules where mime_type = 'audio/mpeg') = 104857600, 'mp3 100 MiB: a whole TOPIK listening section in one file';
  assert (select max_bytes from public.media_type_rules where mime_type = 'audio/wav') = 20971520, 'other audio 20 MB';
  assert (select max_bytes from public.media_type_rules where mime_type = 'application/pdf') = 10485760, 'pdf 10 MB';
  assert not exists (select 1 from public.media_type_rules where mime_type in ('text/html', 'image/gif', 'image/svg+xml')), 'no html, gif or svg';
  assert public.fc_media_check_actor_editor('00000000-0000-4000-8000-0000000000a4') and not public.fc_media_check_actor_editor('00000000-0000-4000-8000-0000000000a3') and not public.fc_media_check_actor_editor(null), 'actor roles';
end $$;

-- 2. The browser role has no table and no service function; it only reads (editors only).
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  perform t.expect_error($q$select * from public.media_assets$q$, '42501');
  perform t.expect_error($q$select * from public.media_uploads$q$, '42501');
  perform t.expect_error($q$select * from public.media_cleanup_tasks$q$, '42501');
  perform t.expect_error($q$select * from public.media_type_rules$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_list_media()$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_get_media_rules()$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_get_rules_service()$q$, '42501');
  perform t.expect_error($q$select public.fc_media_check_actor_editor('00000000-0000-4000-8000-0000000000a2')$q$, '42501');
  perform t.expect_error($q$select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'audio/mpeg', 1, 'mp3')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000a2', gen_random_uuid())$q$, '42501');
  perform t.expect_error($q$select public.fc_admin_write_audit_as('00000000-0000-4000-8000-0000000000a2', 'x', 'y', 'z')$q$, '42501');
  -- The old functions that trusted the browser are gone.
  perform t.expect_error($q$select public.editor_register_media(gen_random_uuid(), 'x.mp3', 'x', gen_random_uuid())$q$, '42883');
  perform t.expect_error($q$select public.editor_set_media_status(gen_random_uuid(), true)$q$, '42883');
  perform t.expect_error($q$select public.editor_delete_media(gen_random_uuid())$q$, '42883');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  assert (select count(*) from public.fc_media_get_media_rules()) = 10, 'an editor reads the rules';
  assert (select count(*) from public.fc_media_list_media()) = 0, 'and the (empty) library';
end $$;
reset role;

-- From here the Edge Function (service_role) calls with the verified person as p_actor.
set local role service_role;

do $$ begin
  assert public.fc_media_check_actor_editor('00000000-0000-4000-8000-0000000000a2') and not public.fc_media_check_actor_editor('00000000-0000-4000-8000-0000000000a3'), 'the service can ask whether a person is an editor';
end $$;

-- 3. A learner cannot start an upload, nor can an unknown caller; type, size, name and window are checked.
do $$ begin
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a3', gen_random_uuid(), 'audio/mpeg', 1000, 'a.mp3')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_begin_upload(null, gen_random_uuid(), 'audio/mpeg', 1000, 'a.mp3')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'image/gif', 1000, 'a.gif')$q$, '23514');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'text/html', 1000, 'a.html')$q$, '23514');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'image/png', 5242881, 'big.png')$q$, '23514');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'video/mp4', 104857601, 'big.mp4')$q$, '23514');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'audio/mpeg', 0, 'a.mp3')$q$, '23514');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'audio/mpeg', null, 'a.mp3')$q$, '23514');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'audio/mpeg', 1000, '   ')$q$, '22023');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'audio/mpeg', 1000, 'a.mp3', 5)$q$, '22023');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'audio/mpeg', 1000, 'a.mp3', 3600)$q$, '22023');
  assert (select count(*) from public.media_uploads) = 0, 'a refused request leaves no ticket';
end $$;

-- 4. A good request makes a ticket whose keys the database chose; the same id cannot be used twice.
do $$
declare r record;
begin
  select * into r from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111', 'audio/mpeg', 1000000, '  lesson 1.mp3 ');
  assert r.upload_key = 'uploads/11111111-1111-4111-8111-111111111111', 'quarantine key';
  assert r.final_key = '11111111-1111-4111-8111-111111111111.mp3', 'final key from the type, not from the name';
  assert r.kind = 'audio', 'kind';
  assert r.expires_at between now() + interval '299 seconds' and now() + interval '301 seconds', 'five minutes by default';
  assert (select original_name from public.media_uploads where id = '11111111-1111-4111-8111-111111111111') = 'lesson 1.mp3', 'name trimmed';
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111', 'audio/mpeg', 1000, 'again.mp3')$q$, '23505');
  -- video and the other kinds
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', '22222222-2222-4222-8222-222222222222', 'video/webm', 100000000, 'clip.webm');
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', '33333333-3333-4333-8333-333333333333', 'application/pdf', 2000, 'sheet.pdf');
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', '44444444-4444-4444-8444-444444444444', 'image/png', 6000, 'fake.png');
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', '55555555-5555-4555-8555-555555555555', 'image/jpeg', 6000, 'photo.jpg');
end $$;

-- 5. Only 20 tickets may be open per person.
do $$ begin
  for i in 1..20 loop
    perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a1', gen_random_uuid(), 'audio/mpeg', 1000, 'x.mp3');
  end loop;
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a1', gen_random_uuid(), 'audio/mpeg', 1000, 'x.mp3')$q$, '53400');
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'audio/mpeg', 1000, 'other person is not limited.mp3');
end $$;

-- 6. Completing: what the function read from R2 must match what was declared. Each mismatch fails the ticket and creates no asset.
do $$
declare ok text;
begin
  -- someone else's ticket, an unknown ticket, a learner
  perform t.expect_error($q$select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a1', '11111111-1111-4111-8111-111111111111', 'audio/mpeg', 1000000, 'mp3')$q$, '42501');
  perform t.expect_error($q$select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'audio/mpeg', 1, 'mp3')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a3', '11111111-1111-4111-8111-111111111111', 'audio/mpeg', 1000000, 'mp3')$q$, '42501');

  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '44444444-4444-4444-8444-444444444444', 'image/png', 5000, 'png') = 'rejected:size_mismatch', 'a stored size that differs from the declared one';
  assert (select status || ':' || failure from public.media_uploads where id = '44444444-4444-4444-8444-444444444444') = 'failed:size_mismatch', 'the ticket failed';
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '44444444-4444-4444-8444-444444444444', 'image/png', 6000, 'png') = 'rejected:size_mismatch', 'a failed ticket stays failed even if a later call looks right';
  assert (select count(*) from public.media_assets) = 0, 'nothing registered yet';

  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', '66666666-6666-4666-8666-666666666666', 'image/png', 6000, 'a.png');
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '66666666-6666-4666-8666-666666666666', 'image/jpeg', 6000, 'png') = 'rejected:type_mismatch', 'the type R2 stored differs from the ticket';
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', '77777777-7777-4777-8777-777777777777', 'image/png', 6000, 'html-in-disguise.png');
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '77777777-7777-4777-8777-777777777777', 'image/png', 6000, null) = 'rejected:content_mismatch', 'an unrecognised content';
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', '88888888-8888-4888-8888-888888888888', 'image/png', 6000, 'jpeg-named-png.png');
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '88888888-8888-4888-8888-888888888888', 'image/png', 6000, 'jpeg') = 'rejected:content_mismatch', 'a jpeg declared as png';
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', '99999999-9999-4999-8999-999999999999', 'image/png', 6000, 'big.png');
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '99999999-9999-4999-8999-999999999999', 'image/png', 999999999, 'png') = 'rejected:too_large', 'a stored size over the limit, whatever was declared';
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'image/png', 6000, 'empty.png');
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'image/png', 0, 'png') = 'rejected:empty', 'an empty object';
  assert (select count(*) from public.media_assets) = 0, 'no asset from any rejected upload';

  -- the good ones; repeating a completed ticket is harmless and registers nothing twice
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111', 'audio/mpeg', 1000000, 'mp3') = 'registered', 'audio';
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111', 'audio/mpeg', 1000000, 'mp3') = 'already_registered', 'a repeat';
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '22222222-2222-4222-8222-222222222222', 'video/webm', 100000000, 'webm') = 'registered', 'video';
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '33333333-3333-4333-8333-333333333333', 'application/pdf', 2000, 'pdf') = 'registered', 'pdf';
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '55555555-5555-4555-8555-555555555555', 'image/jpeg', 6000, 'jpeg') = 'registered', 'jpeg';
  assert (select count(*) from public.media_assets) = 4, 'four assets';
  assert (select kind || ':' || size_bytes || ':' || object_path || ':' || original_name || ':' || status from public.media_assets where id = '11111111-1111-4111-8111-111111111111') = 'audio:1000000:11111111-1111-4111-8111-111111111111.mp3:lesson 1.mp3:draft', 'kind, size and path come from the ticket and the stored object';
  assert (select kind from public.media_assets where id = '22222222-2222-4222-8222-222222222222') = 'video', 'a video asset';
end $$;

-- 6b. A ticket can be read only by the person who opened it; the private bucket's expected keys include assets and open tickets.
do $$ begin
  assert (select status || ':' || upload_key || ':' || final_key || ':' || mime_type || ':' || declared_size from public.fc_media_get_upload('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111'))
    = 'completed:uploads/11111111-1111-4111-8111-111111111111:11111111-1111-4111-8111-111111111111.mp3:audio/mpeg:1000000', 'the ticket as the server stored it';
  assert (select failure from public.fc_media_get_upload('00000000-0000-4000-8000-0000000000a2', '44444444-4444-4444-8444-444444444444')) = 'size_mismatch', 'a failed ticket says why';
  perform t.expect_error($q$select * from public.fc_media_get_upload('00000000-0000-4000-8000-0000000000a1', '11111111-1111-4111-8111-111111111111')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_get_upload('00000000-0000-4000-8000-0000000000a3', '11111111-1111-4111-8111-111111111111')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_get_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid())$q$, '22023');
  assert exists (select 1 from public.fc_media_private_keys() k where k = '11111111-1111-4111-8111-111111111111.mp3'), 'an asset key is expected in the private bucket';
  assert not exists (select 1 from public.fc_media_private_keys() k where k = '44444444-4444-4444-8444-444444444444.png'), 'but not that of a rejected one';
end $$;

-- 7. Open tickets are protected from the sweeper; expired ones are failed and returned for deletion.
do $$ begin
  assert (select count(*) from public.fc_media_pending_upload_keys()) > 0, 'pending keys listed';
  assert not exists (select 1 from public.fc_media_pending_upload_keys() k where k = 'uploads/11111111-1111-4111-8111-111111111111'), 'a completed ticket is not pending';
  assert (select count(*) from public.fc_media_expire_uploads()) = 0, 'nothing is past its window yet';
  update public.media_uploads set expires_at = now() - interval '11 minutes' where created_by = '00000000-0000-4000-8000-0000000000a1' and status = 'pending';
  assert (select count(*) from public.fc_media_expire_uploads()) = 20, 'the twenty abandoned tickets expire';
  assert (select count(*) from public.fc_media_expire_uploads()) = 0, 'and only once';
  assert (select count(distinct failure) from public.media_uploads where created_by = '00000000-0000-4000-8000-0000000000a1') = 1, 'with the reason "expired"';
  -- a person may open tickets again once the old ones are no longer pending
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a1', gen_random_uuid(), 'audio/mpeg', 1000, 'x.mp3');
  -- a ticket completed after its grace period is refused
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'audio/mpeg', 1000, 'slow.mp3');
  assert exists (select 1 from public.fc_media_private_keys() k where k = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc.mp3'), 'the final key of an upload in progress is expected in the private bucket';
  update public.media_uploads set expires_at = now() - interval '11 minutes' where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'audio/mpeg', 1000, 'mp3') = 'rejected:expired', 'too late';
end $$;

-- 8. Publishing needs the role and an existing file, and nothing else: no licence gate. The plan changes nothing; committing is idempotent.
do $$
declare p record;
begin
  perform t.expect_error($q$select * from public.fc_media_prepare_publish('00000000-0000-4000-8000-0000000000a3', '11111111-1111-4111-8111-111111111111')$q$, '42501');
  perform t.expect_error($q$select public.fc_media_commit_publish('00000000-0000-4000-8000-0000000000a3', '11111111-1111-4111-8111-111111111111')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_prepare_publish('00000000-0000-4000-8000-0000000000a2', gen_random_uuid())$q$, '22023');
  perform t.expect_error($q$select public.fc_media_commit_publish('00000000-0000-4000-8000-0000000000a2', gen_random_uuid())$q$, '22023');

  select * into p from public.fc_media_prepare_publish('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111');
  assert not p.already_published and p.object_path = '11111111-1111-4111-8111-111111111111.mp3' and p.mime_type = 'audio/mpeg', 'the plan names the object to copy';
  assert (select status from public.media_assets where id = '11111111-1111-4111-8111-111111111111') = 'draft', 'the plan changed nothing';

  perform public.fc_media_commit_publish('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111');
  perform public.fc_media_commit_publish('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111');
  -- publishing looks at no licence and no source: the library holds public resources only
  perform public.fc_media_commit_publish('00000000-0000-4000-8000-0000000000a2', '55555555-5555-4555-8555-555555555555');
  perform public.fc_media_commit_publish('00000000-0000-4000-8000-0000000000a2', '33333333-3333-4333-8333-333333333333');
  assert (select count(*) from public.media_assets where status = 'published') = 3, 'three published';
  assert (select published_at is not null from public.media_assets where id = '33333333-3333-4333-8333-333333333333'), 'with a publication time';
  select * into p from public.fc_media_prepare_publish('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111');
  assert p.already_published, 'a repeat is recognised';
end $$;

-- 9. Who can read what (resolve): a learner only published files; an editor everything; nobody anonymous.
do $$ begin
  assert (select count(*) from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000a3', '11111111-1111-4111-8111-111111111111')) = 1, 'a learner resolves a published file';
  assert (select count(*) from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000a3', '22222222-2222-4222-8222-222222222222')) = 0, 'but not a draft';
  assert (select count(*) from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000a2', '22222222-2222-4222-8222-222222222222')) = 1, 'an editor resolves a draft';
  assert (select is_editor from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000a2', '22222222-2222-4222-8222-222222222222')), 'and is told so';
  assert not (select is_editor from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000a3', '11111111-1111-4111-8111-111111111111')), 'a learner is not';
  perform t.expect_error($q$select * from public.fc_media_resolve_asset(null, '11111111-1111-4111-8111-111111111111')$q$, '42501');
  assert (select count(*) from public.fc_media_public_keys()) = 3, 'the public bucket holds the three published files';
end $$;

-- 10. Unpublishing: the database changes first; the file queues its R2 delete and CDN purge.
do $$ begin
  perform t.expect_error($q$select * from public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000a3', '11111111-1111-4111-8111-111111111111')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000a2', gen_random_uuid())$q$, '22023');
  assert (select count(*) from public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111')) = 2, 'a published file queues two tasks';
  assert (select status from public.media_assets where id = '11111111-1111-4111-8111-111111111111') = 'draft', 'a draft again';
  assert (select published_at is null from public.media_assets where id = '11111111-1111-4111-8111-111111111111'), 'with no publication time';
  assert (select count(*) from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000a3', '11111111-1111-4111-8111-111111111111')) = 0, 'a learner can no longer resolve it';
  assert (select count(*) from public.fc_media_public_keys()) = 2, 'and the public bucket may no longer hold it';
  assert (select count(*) from public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111')) = 0, 'repeating on a draft is a no-op';
  assert (select count(*) from public.media_cleanup_tasks) = 2, 'no duplicate tasks';
end $$;

-- 10b. Publishing again cancels the removal an earlier unpublish queued (it would delete the file now being served).
do $$ begin
  perform public.fc_media_commit_publish('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111');
  assert (select count(*) from public.fc_media_open_tasks(10, '11111111-1111-4111-8111-111111111111.mp3')) = 0, 'the old removal tasks are cancelled';
  assert (select count(*) from public.media_cleanup_tasks where last_error = 'superseded by a new publication') = 2, 'and say why';
  perform public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111');
  assert (select count(*) from public.fc_media_open_tasks(10, '11111111-1111-4111-8111-111111111111.mp3')) = 2, 'a new unpublish queues its own';
end $$;

-- 11. The outbox: open tasks are listed oldest first, retried until done, and a failure is remembered.
do $$
declare v_id bigint;
begin
  assert (select array_agg(kind order by task_id) from public.fc_media_open_tasks()) = array['delete_public_object', 'purge_cdn'], 'two open tasks';
  select min(task_id) into v_id from public.fc_media_open_tasks();
  perform public.fc_media_task_failed(v_id, 'R2 unavailable');
  assert (select attempts || ':' || last_error from public.fc_media_open_tasks() where task_id = v_id) = '1:R2 unavailable', 'a failure is counted and kept';
  perform public.fc_media_task_done(v_id);
  perform public.fc_media_task_done(v_id);
  assert (select count(*) from public.fc_media_open_tasks()) = 1, 'a done task is not listed again';
  assert (select count(*) from public.fc_media_open_tasks(10, '11111111-1111-4111-8111-111111111111.mp3')) = 1, 'filtered by key';
  assert (select count(*) from public.fc_media_open_tasks(10, 'other.mp3')) = 0, 'another key has none';
  perform public.fc_media_enqueue_task('delete_public_object', 'leftover.mp3');
  perform t.expect_error($q$select public.fc_media_enqueue_task('format_disk', 'x')$q$, '23514');
  assert (select count(*) from public.fc_media_open_tasks()) = 2, 'a compensation task is queued';
end $$;

-- 12. Deleting: a published file is refused; a file a question still uses is refused with nothing else changed; a draft goes and queues its objects.
reset role;
create table public.fake_question (id serial primary key, media_id uuid references public.media_assets (id));
insert into public.fake_question (media_id) values ('22222222-2222-4222-8222-222222222222');
set local role service_role;
do $$
declare v_tasks_before bigint;
begin
  perform t.expect_error($q$select * from public.fc_media_delete_asset('00000000-0000-4000-8000-0000000000a3', '22222222-2222-4222-8222-222222222222')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_delete_asset('00000000-0000-4000-8000-0000000000a2', '55555555-5555-4555-8555-555555555555')$q$, '23514');
  select count(*) into v_tasks_before from public.media_cleanup_tasks;
  perform t.expect_error($q$select * from public.fc_media_delete_asset('00000000-0000-4000-8000-0000000000a2', '22222222-2222-4222-8222-222222222222')$q$, '23503');
  assert exists (select 1 from public.media_assets where id = '22222222-2222-4222-8222-222222222222'), 'the referenced asset is still there';
  assert (select count(*) from public.media_cleanup_tasks) = v_tasks_before, 'and no object was queued for deletion';
  perform public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000a2', '33333333-3333-4333-8333-333333333333');
  assert (select count(*) from public.fc_media_delete_asset('00000000-0000-4000-8000-0000000000a2', '33333333-3333-4333-8333-333333333333')) = 5, 'the unpublish tasks still open plus the private object, the public one and a purge';
  assert not exists (select 1 from public.media_assets where id = '33333333-3333-4333-8333-333333333333'), 'the row is gone';
  assert (select count(*) from public.fc_media_delete_asset('00000000-0000-4000-8000-0000000000a2', '33333333-3333-4333-8333-333333333333')) = 0, 'deleting again is a no-op';
  assert (select count(*) from public.fc_media_delete_asset('00000000-0000-4000-8000-0000000000a2', gen_random_uuid())) = 0, 'an unknown id too';
end $$;

-- 13. Constraints the functions rely on cannot be dodged: a published row needs a publication time, a draft has none, types come from the rules.
reset role;
do $$ begin
  perform t.expect_error($q$update public.media_assets set status = 'published' where id = '22222222-2222-4222-8222-222222222222'$q$, '23514');
  perform t.expect_error($q$update public.media_assets set published_at = now() where id = '22222222-2222-4222-8222-222222222222'$q$, '23514');
  perform t.expect_error($q$update public.media_assets set mime_type = 'text/html' where id = '22222222-2222-4222-8222-222222222222'$q$, '23503');
  perform t.expect_error($q$update public.media_assets set kind = 'gif' where id = '22222222-2222-4222-8222-222222222222'$q$, '23514');
  assert not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'media_assets' and column_name = 'delivery'), 'no members-only delivery exists';
end $$;

-- 14. The admin sees each step in the audit log, under the person who did it.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ begin
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.media_added')) = 4, 'four files added';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.media_published')) = 4, 'published four times; a repeat is not logged';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.media_unpublished')) = 3, 'unpublished three times; the no-op repeat is not logged';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.media_deleted')) = 1, 'deleted once';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.media_added') where actor_id = '00000000-0000-4000-8000-0000000000a2') = 4, 'the actor is the editor, not the service';
end $$;

rollback;
select 'media-library: ok' as result;
