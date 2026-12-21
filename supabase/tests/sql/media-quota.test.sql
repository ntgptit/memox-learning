-- Storage quota of a teacher's own media (WBS-EDU-BE-014, migration 20261114130000_edu_media_quota.sql; EDU_PLATFORM E35,
-- AC-24). Two uploads at the same time are tested by scripts/test-db.sh (quota race).
--   ...c1 editor   ...c2 teacher A   ...c3 teacher B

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
create function t.used(p_owner uuid) returns bigint language sql as $$
  select coalesce((select used_bytes from public.media_quota_usage where owner_user_id = p_owner), 0)
$$;
grant execute on function t.used(uuid) to public;

alter role service_role bypassrls;
grant all on all tables in schema public to service_role;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000c1', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'b@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000c1', 'editor'),
  ('00000000-0000-4000-8000-0000000000c2', 'teacher'),
  ('00000000-0000-4000-8000-0000000000c3', 'teacher');

-- The limit is a setting (500 MB to start); this test lowers it to 10 000 bytes, effective at once.
do $$ begin
  assert (select value from public.app_settings where key = 'limits.personal_media_bytes') = '524288000'::jsonb, '500 MB by default';
end $$;
update public.app_settings set value = '10000' where key = 'limits.personal_media_bytes';

set local role service_role;

-- 1. Under the limit an upload reserves its size; over it the upload is refused (53100) and nothing is reserved.
do $$ begin
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000001', 'image/png', 6000, 'a.png', 300, 'personal');
  assert t.used('00000000-0000-4000-8000-0000000000c2') = 6000, 'reserved on upload-url';
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000c2', gen_random_uuid(), 'image/png', 4001, 'b.png', 300, 'personal')$q$, '53100');
  assert t.used('00000000-0000-4000-8000-0000000000c2') = 6000, 'a refused upload reserves nothing';
  assert not exists (select 1 from public.media_uploads where original_name = 'b.png'), 'and leaves no ticket';
  -- Exactly up to the limit is allowed; each teacher has their own quota; the system library has none.
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'image/png', 4000, 'c.png', 300, 'personal');
  assert t.used('00000000-0000-4000-8000-0000000000c2') = 10000, 'full';
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000c3', 'bbbbbbbb-0000-4000-8000-000000000003', 'image/png', 9000, 'b.png', 300, 'personal');
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000c1', 'bbbbbbbb-0000-4000-8000-000000000004', 'image/png', 5000000, 'system.png');
  assert not exists (select 1 from public.media_quota_usage where owner_user_id = '00000000-0000-4000-8000-0000000000c1'), 'no quota row for system uploads';
end $$;

-- 2. Completing keeps the reservation as the file; a rejected upload gives it back (once, even if completed again).
do $$ begin
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000001', 'image/png', 6000, 'png') = 'registered', 'registered';
  assert t.used('00000000-0000-4000-8000-0000000000c2') = 10000, 'still 6000 + 4000';
  assert (select reserved_bytes from public.media_uploads where id = 'bbbbbbbb-0000-4000-8000-000000000001') = 0, 'the ticket holds nothing now';
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'image/png', 3999, 'png') = 'rejected:size_mismatch', 'rejected';
  assert t.used('00000000-0000-4000-8000-0000000000c2') = 6000, 'the rejected upload gave its 4000 back';
  perform public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'image/png', 4000, 'png');
  assert t.used('00000000-0000-4000-8000-0000000000c2') = 6000, 'not given back twice';
end $$;

-- 3. An expired upload gives its reservation back through the sweeper.
reset role;
update public.media_uploads set expires_at = now() - interval '1 hour' where id = 'bbbbbbbb-0000-4000-8000-000000000003';
set local role service_role;
do $$ begin
  assert exists (select 1 from public.fc_media_expire_uploads() where id = 'bbbbbbbb-0000-4000-8000-000000000003'), 'expired';
  assert t.used('00000000-0000-4000-8000-0000000000c3') = 0, 'B got the 9000 back';
end $$;

-- 4. Deleting a file frees its size; the owner may upload again.
do $$ begin
  perform public.fc_media_delete_asset('00000000-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000001');
  assert t.used('00000000-0000-4000-8000-0000000000c2') = 0, 'freed';
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000c2', gen_random_uuid(), 'image/png', 10000, 'again.png', 300, 'personal');
end $$;

-- 5. Reconciliation corrects drift from the files and open uploads, and touches nothing that is right.
reset role;
update public.media_quota_usage set used_bytes = 123 where owner_user_id = '00000000-0000-4000-8000-0000000000c2';
update public.media_quota_usage set used_bytes = 777 where owner_user_id = '00000000-0000-4000-8000-0000000000c3';
set local role service_role;
do $$ begin
  assert public.fc_media_reconcile_quota() = 2, 'two rows fixed';
  assert t.used('00000000-0000-4000-8000-0000000000c2') = 10000, 'A: the open upload';
  assert t.used('00000000-0000-4000-8000-0000000000c3') = 0, 'B: nothing';
  assert public.fc_media_reconcile_quota() = 0, 'nothing left to fix';
end $$;
reset role;

-- 6. A teacher reads their own usage; the internals and the table stay closed.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
do $$ begin
  assert public.fc_media_get_my_media_quota() = '{"used_bytes": 10000, "limit_bytes": 10000}'::jsonb, format('my quota: %s', public.fc_media_get_my_media_quota());
  perform t.expect_error($q$select * from public.media_quota_usage$q$, '42501');
  perform t.expect_error($q$select public.fc_media_reconcile_quota()$q$, '42501');
  perform t.expect_error($q$select public.fc_media_release_media_reservation(gen_random_uuid())$q$, '42501');
  perform t.expect_error($q$select public.fc_media_get_personal_media_limit_bytes()$q$, '42501');
end $$;
reset role;

rollback;
select 'media-quota: ok';
