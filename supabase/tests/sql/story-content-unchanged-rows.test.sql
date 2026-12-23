-- Saving a chapter writes only the rows that changed, so a device that has the story does not download the whole chapter again
-- (fc_stories_save_chapter_content). A row that is written moves to another ctid, also inside one transaction.
-- Run by scripts/test-db.sh with every migration applied.
--   ...e1 editor

begin;

create schema t;
grant usage on schema t to public;
create table t.ids (name text primary key, id uuid);
create table t.seen (id uuid primary key, place tid);
create function t.id(p_name text) returns uuid language sql as $$ select id from t.ids where name = p_name $$;
create function t.block(n integer) returns uuid language sql as $$ select ('00000000-0000-4000-8000-000000000b' || lpad(n::text, 2, '0'))::uuid $$;
create function t.rows() returns table (id uuid, place tid) language sql as $$
  select p.id, p.ctid from public.story_paragraphs p where p.chapter_id = t.id('ch1')
  union all select g.id, g.ctid from public.story_glossary_terms g where g.chapter_id = t.id('ch1') and g.source = 'manual'
$$;
-- Saves the blocks and checks that exactly the expected rows (paragraphs and marked words) were written.
create function t.expect_written(p_what text, p_blocks jsonb, p_expected uuid[]) returns void language plpgsql as $$
declare v_written uuid[];
begin
  delete from t.seen;
  insert into t.seen select r.id, r.place from t.rows() r;
  perform public.fc_stories_save_chapter_content(t.id('ch1'), p_blocks);
  v_written := array(select r.id from t.rows() r left join t.seen s on s.id = r.id where s.place is distinct from r.place order by r.id);
  if v_written is distinct from array(select e from unnest(p_expected) e order by e) then
    raise exception '%: expected % to be written, got %', p_what, p_expected, v_written;
  end if;
end;
$$;
create function t.blocks(p_text text default 'The sun rose.', p_meaning text default 'sun', p_caption text default 'Sea') returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('id', t.block(1), 'kind', 'text', 'text', p_text, 'marks', '[{"type": "bold", "start": 0, "length": 3}]'::jsonb,
      'terms', jsonb_build_array(jsonb_build_object('id', t.block(11), 'start', 4, 'length', 3, 'meanings', jsonb_build_object('900', p_meaning)))),
    jsonb_build_object('id', t.block(2), 'kind', 'image', 'asset_id', '00000000-0000-4000-8000-0000000000f1', 'caption', p_caption),
    jsonb_build_object('id', t.block(3), 'kind', 'divider'),
    jsonb_build_object('id', t.block(4), 'kind', 'heading', 'text', 'Later'))
$$;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000e1', 'editor@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'editor');
insert into public.languages (id, code, iso639_3, iso639_1, name, native_name, locale, sort_group, importance, text_direction, kind) values
  (900, 'xx-test', null, null, 'Lang 900', 'Lang 900', null, 9, 0, 'ltr', 'language');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);
insert into t.ids values ('story', public.fc_stories_save_story(null, 'Rows', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, '{900}'::smallint[],
  null, false, false, null));
insert into t.ids values ('ch1', public.fc_stories_save_chapter(null, t.id('story'), 'One'));

select t.expect_written('first save', t.blocks(), array[t.block(1), t.block(2), t.block(3), t.block(4), t.block(11)]);
select t.expect_written('same content', t.blocks(), '{}');
select t.expect_written('one text', t.blocks(p_text => 'The sun set.'), array[t.block(1)]);
select t.expect_written('one meaning', t.blocks('The sun set.', 'star'), array[t.block(11)]);
select t.expect_written('one caption', t.blocks('The sun set.', 'star', 'Lake'), array[t.block(2)]);
select t.expect_written('caption cleared', t.blocks('The sun set.', 'star', null), array[t.block(2)]);
select t.expect_written('moved blocks', (select jsonb_build_array(b -> 0, b -> 2, b -> 1, b -> 3) from t.blocks('The sun set.', 'star', null) b), array[t.block(2), t.block(3)]);
select t.expect_written('removed block', t.blocks('The sun set.', 'star', null) - 3, array[t.block(2), t.block(3), t.block(4)]);
select t.expect_written('restored block', t.blocks('The sun set.', 'star', null), array[t.block(4)]);
select t.expect_written('kind changed', jsonb_set(t.blocks('The sun set.', 'star', null), '{3,kind}', '"quote"'), array[t.block(4)]);

do $$
begin
  if (select count(*) from public.story_paragraphs where chapter_id = t.id('ch1') and deleted_at is null) <> 4
    or (select body ->> 'text' from public.story_paragraphs where id = t.block(1)) <> 'The sun set.'
    or (select kind from public.story_paragraphs where id = t.block(4)) <> 'quote'
    or (select meanings from public.story_glossary_terms where id = t.block(11)) <> '{"900": "star"}' then
    raise exception 'the saved chapter does not hold the last content';
  end if;
end;
$$;

rollback;
select 'story-content-unchanged-rows: ok' as result;
