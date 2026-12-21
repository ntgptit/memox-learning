-- Admin of the media type rules (P3b, docs/plans/2026-12-12-admin-catalogue-media-plan.md, ADM-CAT-06), run by scripts/test-db.sh.
--   ...c1 admin  ...c2 editor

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
create function t.rule(mime text) returns jsonb language sql as $$
  select r from jsonb_array_elements(public.fc_reference_list_catalogue() -> 'media_rules') r where r ->> 'mime_type' = mime
$$;
create function t.audits(act text) returns bigint language sql as $$
  select count(*) from public.fc_admin_list_audit_logs(p_action => act, p_limit => 200)
$$;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000c1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'editor@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000c1', 'admin'),
  ('00000000-0000-4000-8000-0000000000c2', 'editor');
-- A published webp image and a pending wav upload.
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000a001.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());
insert into public.media_uploads (id, upload_key, final_key, mime_type, declared_size, original_name, created_by, expires_at) values
  ('00000000-0000-4000-8000-00000000b001', 'uploads/00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-00000000b001.wav', 'audio/wav', 2000, 'take.wav', '00000000-0000-4000-8000-0000000000c1', now() + interval '5 minutes');

-- 1. An editor reads the rules but changes nothing.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
do $$ begin
  assert jsonb_array_length(public.fc_reference_list_catalogue() -> 'media_rules') = 10, 'an editor reads the ten seeded rules';
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/gif', 'image', 'gif', 1048576, 'png')$q$, '42501');
  perform t.expect_error($q$select public.fc_media_delete_media_rule('audio/ogg')$q$, '42501');
end $$;

-- 2. An admin sees usage, the study games, and the ten seeded rules.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c1', true);
do $$
declare c jsonb := public.fc_reference_list_catalogue();
begin
  assert (t.rule('image/webp') ->> 'usage')::int = 1, 'one asset uses webp';
  assert (t.rule('audio/wav') ->> 'usage')::int = 1, 'one upload uses wav';
  assert (t.rule('audio/mpeg') ->> 'max_bytes')::bigint = 104857600, 'the mp3 limit is listed';
  assert jsonb_array_length(c -> 'study_games') = 5, 'the five study games are listed';
  assert (select g ->> 'code' from jsonb_array_elements(c -> 'study_games') g order by (g ->> 'sort_order')::int limit 1) = 'review', 'games come with their order';
end $$;

-- 3. Adding: a MIME type with a checked format matching its kind; everything else is refused.
do $$ begin
  perform public.fc_media_save_media_rule('audio/x-m4a', 'audio', 'm4a', 20971520, 'mp4');
  assert (t.rule('audio/x-m4a') ->> 'sniff_format') = 'mp4', 'the new type is stored';
  assert t.audits('media.rule_created') = 1, 'adding is audited once';
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/x-doc', 'image', 'pdf', 1048576, 'pdf')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('video/x-raw', 'video', 'raw', 1048576, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/gif', 'image', 'gif', 1048576, 'gif')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('Image/GIF', 'image', 'gif', 1048576, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/gif', 'image', 'g', 1048576, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/gif', 'image', 'gif', 0, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/gif', 'image', 'gif', 524288001, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/gif', 'sticker', 'gif', 1048576, 'png')$q$, '22023');
end $$;

-- 3b. The MIME type must be one the checked format really is, and its top-level type must be the kind: a browser runs what the type says.
do $$ begin
  perform t.expect_error($q$select public.fc_media_save_media_rule('text/html', 'image', 'html', 5242880, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/svg+xml', 'image', 'svg', 5242880, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('application/javascript', 'document', 'js', 5242880, 'pdf')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('audio/x-foo', 'image', 'foo', 5242880, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('application/x-msdownload', 'audio', 'exe', 5242880, 'mp3')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/gif', 'image', 'gif', 5242880, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('audio/mp3', 'audio', 'mp3', 5242880, 'wav')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('audio/webm', 'video', 'weba', 5242880, 'webm')$q$, '22023');
  assert t.audits('media.rule_created') = 1, 'no refused type is audited';
  perform public.fc_media_save_media_rule('audio/x-wav', 'audio', 'wav', 20971520, 'wav');
  assert (t.rule('audio/x-wav') ->> 'kind') = 'audio', 'an alias MIME type of a checked format is added';
end $$;

-- 3c. The table refuses such a row even when written by hand.
reset role;
do $$ begin
  perform t.expect_error($q$insert into public.media_type_rules (mime_type, kind, extension, max_bytes, sniff_format) values ('text/html', 'image', 'html', 1, 'png')$q$, '23514');
  perform t.expect_error($q$insert into public.media_type_rules (mime_type, kind, extension, max_bytes, sniff_format) values ('video/webm', 'audio', 'webm', 1, 'webm')$q$, '23514');
  assert (select count(*) from public.media_type_rules) = 12, 'the ten seeded rules and the two added pass the check';
  perform t.expect_error($q$insert into public.media_type_rules (mime_type, kind, extension, max_bytes, sniff_format) values ('audio/wave', 'audio', 'mp3', 1, 'wav')$q$, '23514');
  perform t.expect_error($q$insert into public.media_type_rules (mime_type, kind, extension, max_bytes, sniff_format) values ('audio/mp3', 'audio', 'html', 1, 'mp3')$q$, '23514');
  perform t.expect_error($q$insert into public.media_type_rules (mime_type, kind, extension, max_bytes, sniff_format) values ('audio/vnd.wave', 'audio', 'exe', 1, 'wav')$q$, '23514');
end $$;

-- 3d. The extension must be one its checked format is saved under: the public file is named <id>.<extension>, so a PNG must not be saved as .html, .js or .exe.
-- The unused seeded png, jpeg and ogg rows are removed by hand first, so each call below reaches the insert and not the "only the limit can change" branch.
delete from public.media_type_rules where mime_type in ('image/png', 'image/jpeg', 'audio/ogg');
set local role authenticated;
do $$ begin
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/png', 'image', 'html', 5242880, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/png', 'image', 'js', 5242880, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/png', 'image', 'exe', 5242880, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/png', 'image', 'svg', 5242880, 'png')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/jpeg', 'image', 'png', 5242880, 'jpeg')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('audio/wave', 'audio', 'mp3', 5242880, 'wav')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('audio/mp3', 'audio', 'html', 5242880, 'mp3')$q$, '22023');
  assert t.audits('media.rule_created') = 2, 'no type with a foreign extension is audited';
  perform public.fc_media_save_media_rule('image/png', 'image', 'png', 5242880, 'png');
  perform public.fc_media_save_media_rule('image/jpeg', 'image', 'jpeg', 5242880, 'jpeg');
  perform public.fc_media_save_media_rule('audio/ogg', 'audio', 'oga', 20971520, 'ogg');
  assert (t.rule('image/jpeg') ->> 'extension') = 'jpeg', 'jpeg is an extension of the jpeg format';
  assert (t.rule('audio/ogg') ->> 'extension') = 'oga', 'oga is an extension of the ogg format';
  assert t.audits('media.rule_created') = 5, 'each added type is audited';
end $$;

-- 4. Editing an existing type changes only its limit; a smaller limit than a stored file is allowed (it applies to the next upload).
do $$ begin
  perform public.fc_media_save_media_rule('image/webp', 'image', 'webp', 512, 'webp');
  assert (t.rule('image/webp') ->> 'max_bytes')::bigint = 512, 'the limit changed below the stored file size';
  assert t.audits('media.rule_updated') = 1, 'the change is audited';
  perform public.fc_media_save_media_rule('image/webp', 'image', 'webp', 512, 'webp');
  assert t.audits('media.rule_updated') = 1, 'an unchanged save is not audited';
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/webp', 'image', 'wbp', 512, 'webp')$q$, '22023');
  perform t.expect_error($q$select public.fc_media_save_media_rule('image/webp', 'video', 'webp', 512, 'webm')$q$, '22023');
end $$;

-- 5. Deleting: refused while a file or an open upload uses the type, allowed otherwise.
do $$ begin
  perform t.expect_error($q$select public.fc_media_delete_media_rule('image/webp')$q$, '23503');
  perform t.expect_error($q$select public.fc_media_delete_media_rule('audio/wav')$q$, '23503');
  perform t.expect_error($q$select public.fc_media_delete_media_rule('image/none')$q$, '22023');
  perform public.fc_media_delete_media_rule('audio/x-m4a');
  assert t.rule('audio/x-m4a') is null, 'the unused type is gone';
  assert t.audits('media.rule_deleted') = 1, 'the delete is audited';
end $$;

rollback;
select 'media-rule-admin: ok' as result;
