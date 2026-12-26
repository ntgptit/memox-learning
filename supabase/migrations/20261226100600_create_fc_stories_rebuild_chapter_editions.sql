-- The only writer of story_chapter_editions (docs/product/features/stories-editions.md ED2, ED4).
-- Rollback plan: drop function private.fc_stories_rebuild_chapter_editions(uuid) (after its callers).

CREATE OR REPLACE FUNCTION private.fc_stories_rebuild_chapter_editions(p_chapter_id uuid) RETURNS integer
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  v_story uuid;
  v_text_language smallint;
  v_languages smallint[] := '{}';
  v_written integer := 0;
  v_removed integer := 0;
begin
  -- ED2: a chapter has editions only while readers see it, in the text language and in each published translation language.
  select c.story_id, s.text_language_id into v_story, v_text_language
  from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_chapter_id and c.is_visible;
  if found then
    v_languages := array[v_text_language] || array(
      select l.language_id from public.story_translation_languages l
      where l.story_id = v_story and l.status = 'published' and l.language_id <> v_text_language order by l."position");
    -- Only a changed document is written: a written row waits to be published again, and its document is then fetched again by the
    -- devices that read the story in that language. The published_* columns are left alone: readers keep the document they have
    -- until the new one is recorded (ED15).
    insert into public.story_chapter_editions (chapter_id, language_id, story_id, content_hash, byte_size)
    select p_chapter_id, d.language_id, v_story, encode(sha256(convert_to(d.body, 'UTF8')), 'hex'), octet_length(d.body)
    from (select l.language_id, private.fc_stories_get_chapter_edition_document(p_chapter_id, l.language_id)::text as body
          from unnest(v_languages) as l(language_id)) d
    on conflict (chapter_id, language_id) do update set story_id = excluded.story_id, content_hash = excluded.content_hash,
      byte_size = excluded.byte_size
    where (story_chapter_editions.story_id, story_chapter_editions.content_hash) is distinct from (excluded.story_id, excluded.content_hash);
    get diagnostics v_written = row_count;
  end if;
  delete from public.story_chapter_editions e where e.chapter_id = p_chapter_id and not (e.language_id = any (v_languages));
  get diagnostics v_removed = row_count;
  return v_written + v_removed;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_rebuild_chapter_editions(p_chapter_id uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_rebuild_chapter_editions(p_chapter_id uuid) is '
domain: stories
primary_entity: story_chapter_edition
purpose: Bring the index rows of one chapter in line with the authoring tables: write the hash and size of each document that changed, remove the editions of a chapter or language readers no longer see (ED2, ED4); never touches the published_* columns; returns the rows written or removed
reads: stories, story_chapters, story_translation_languages, story_paragraphs, story_paragraph_translations
writes: story_chapter_editions
access: internal (called by fc_stories_save_chapter_content, fc_stories_rebuild_story_editions and fc_stories_rebuild_chapter_editions_trigger)
sync_impact: story_reading
';
