-- The check that the read model matches the authoring tables (docs/product/features/stories-editions.md ED4, AC-ED01).
-- Rollback plan: drop function private.fc_stories_validate_chapter_editions(uuid).

CREATE OR REPLACE FUNCTION private.fc_stories_validate_chapter_editions(p_story_id uuid DEFAULT NULL::uuid) RETURNS TABLE(chapter_id uuid, language_id smallint, problem text)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  -- Every place where the read model differs from the authoring tables: an edition that should exist and does not (missing),
  -- one that should not exist (extra), one whose hash is not the hash of the document the authoring tables give now (stale).
  -- Whether a document is published yet is not a difference: a row waiting for its publication is exact.
  with expected as (
    select c.id as chapter_id, s.text_language_id as language_id
    from public.story_chapters c join public.stories s on s.id = c.story_id
    where c.is_visible and (p_story_id is null or c.story_id = p_story_id)
    union all
    select c.id, l.language_id
    from public.story_chapters c join public.stories s on s.id = c.story_id
      join public.story_translation_languages l on l.story_id = s.id and l.status = 'published' and l.language_id <> s.text_language_id
    where c.is_visible and (p_story_id is null or c.story_id = p_story_id)
  ), stored as (
    select e.chapter_id, e.language_id, e.content_hash from public.story_chapter_editions e
    where p_story_id is null or e.story_id = p_story_id
  )
  select coalesce(x.chapter_id, e.chapter_id), coalesce(x.language_id, e.language_id),
    case when e.chapter_id is null then 'missing' when x.chapter_id is null then 'extra' else 'stale' end
  from expected x full join stored e on e.chapter_id = x.chapter_id and e.language_id = x.language_id
  where e.chapter_id is null or x.chapter_id is null
    or e.content_hash is distinct from encode(sha256(convert_to(private.fc_stories_get_chapter_edition_document(x.chapter_id, x.language_id)::text, 'UTF8')), 'hex');
$$;

REVOKE ALL ON FUNCTION private.fc_stories_validate_chapter_editions(p_story_id uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_validate_chapter_editions(p_story_id uuid) is '
domain: stories
primary_entity: story_chapter_edition
purpose: List every edition that is missing, extra or stale against the authoring tables, for one story or for all (ED4); no row means the read model is exact. Run by the SQL tests after each write and on production after each migration
reads: stories, story_chapters, story_translation_languages, story_paragraphs, story_paragraph_translations, story_chapter_editions
writes: none
access: internal (tests and operations)
sync_impact: none
';
