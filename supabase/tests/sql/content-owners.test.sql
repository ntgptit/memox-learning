-- Owners of exams, question groups and media (WBS-EDU-BE-010, migration 20261114090000_edu_content_owners.sql; EDU_PLATFORM
-- §5.3, E18, E33, E35, AC-48). Run by scripts/test-db.sh with every migration applied.

begin;

create schema t;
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
grant usage on schema t to public;
grant execute on function t.expect_error(text, text) to public;

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000000f1', 'a@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000f2', 'b@example.test', '{}');
insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000fa01', 'topik-owners', 'pbt', 'TOPIK owners');
-- An organisation to own content (its table and foreign key come with BE-019).
insert into public.organizations (id, name) values ('00000000-0000-4000-8000-00000000fb01', 'Trung tâm');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000fa02', '00000000-0000-4000-8000-00000000fa01', 1, 'active');

-- Rows written as before are system content (no owner), and a system code stays unique among system exams.
insert into public.exams (code, title, blueprint_id) values ('de-chung', 'Đề hệ thống', '00000000-0000-4000-8000-00000000fa02');
select t.expect_error($$insert into public.exams (code, title, blueprint_id) values ('de-chung', 'Trùng', '00000000-0000-4000-8000-00000000fa02')$$, '23505');

-- E18: two owners may use the same code, and a teacher may reuse a system code; one owner may not use a code twice.
insert into public.exams (code, title, blueprint_id, owner_user_id) values ('de-chung', 'Của A', '00000000-0000-4000-8000-00000000fa02', '00000000-0000-4000-8000-0000000000f1');
insert into public.exams (code, title, blueprint_id, owner_user_id) values ('de-chung', 'Của B', '00000000-0000-4000-8000-00000000fa02', '00000000-0000-4000-8000-0000000000f2');
select t.expect_error($$insert into public.exams (code, title, blueprint_id, owner_user_id) values ('de-chung', 'A lần hai', '00000000-0000-4000-8000-00000000fa02', '00000000-0000-4000-8000-0000000000f1')$$, '23505');
insert into public.exams (code, title, blueprint_id, owner_org_id) values ('de-chung', 'Của trung tâm', '00000000-0000-4000-8000-00000000fa02', '00000000-0000-4000-8000-00000000fb01');
select t.expect_error($$insert into public.exams (code, title, blueprint_id, owner_org_id) values ('de-chung', 'Trung tâm lần hai', '00000000-0000-4000-8000-00000000fa02', '00000000-0000-4000-8000-00000000fb01')$$, '23505');

-- One owner at most, on every table that has one.
select t.expect_error($$insert into public.exams (code, title, blueprint_id, owner_user_id, owner_org_id) values ('hai-chu', 'x', '00000000-0000-4000-8000-00000000fa02', '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-00000000fb01')$$, '23514');

-- One owner at most on question groups and media (checked on the constraints themselves, the test database has no group or
-- media row to update). Groups are no longer offered to teachers (20261116010000: a group belongs to its exam).
do $$
begin
  if (select count(*) from pg_constraint where conname in ('question_groups_one_owner', 'media_assets_one_owner') and contype = 'c') <> 2 then
    raise exception 'owner checks missing';
  end if;
end $$;

-- The default source of self-written content exists once, and only the owner of the schema reads its id.
do $$ begin
  if (select count(*) from public.content_sources where is_self_default and license = 'self_authored') <> 1 then raise exception 'no single self-authored default source'; end if;
  if public.fc_content_get_self_authored_source_id() is null then raise exception 'public.fc_content_get_self_authored_source_id() returned null'; end if;
end $$;
select t.expect_error($$insert into public.content_sources (name, license, is_self_default) values ('Thêm', 'self_authored', true)$$, '23505');
-- Nobody archives, renames or deletes it (the editor RPCs reach it only by id, and it is not in their list).
select t.expect_error($$update public.content_sources set archived_at = now() where is_self_default$$, '23514');
select t.expect_error($$delete from public.content_sources where is_self_default$$, '23514');
set local role authenticated;
select t.expect_error($$select public.fc_content_get_self_authored_source_id()$$, '42501');
reset role;

rollback;
select 'content-owners: ok';
