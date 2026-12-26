-- The document of one chapter in one language (docs/product/features/stories-editions.md ED3, section 5.2).
-- Rollback plan: drop function private.fc_stories_get_chapter_edition_document(uuid, smallint) (after its callers).

CREATE OR REPLACE FUNCTION private.fc_stories_get_chapter_edition_document(p_chapter_id uuid, p_language_id smallint) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  -- Format v1 (docs/product/features/stories-editions.md section 5.2). The original edition carries the text and its marks; in a
  -- translation a translated block carries the translation and n (the length of the original text, for converting reading
  -- positions), an untranslated block carries the original text, its marks and src. Empty keys are left out.
  select jsonb_build_object(
    'v', 1,
    'translated', count(*) filter (where b.is_text and (b.is_original or b.translation is not null)),
    'total', count(*) filter (where b.is_text),
    'blocks', coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', b.id, 'pos', b."position", 'kind', b.kind,
      'text', case when b.is_text then coalesce(b.translation, b.source_text) end,
      'marks', case when b.is_text and b.translation is null then nullif(b.marks, '[]'::jsonb) end,
      'n', case when b.translation is not null then char_length(b.source_text) end,
      'src', case when b.is_text and not b.is_original and b.translation is null then true end,
      'asset_id', b.asset_id, 'caption', b.caption)) order by b."position"), '[]'::jsonb))
  from (
    select p.id, p."position", p.kind, p.kind in ('text', 'heading', 'quote') as is_text, p.body ->> 'text' as source_text,
      p.body -> 'marks' as marks, p.asset_id, p.caption, s.text_language_id = p_language_id as is_original, t.body as translation
    from public.story_paragraphs p
      join public.story_chapters c on c.id = p.chapter_id
      join public.stories s on s.id = c.story_id
      left join public.story_paragraph_translations t on t.paragraph_id = p.id and t.language_id = p_language_id
        and t.deleted_at is null and s.text_language_id <> p_language_id
    where p.chapter_id = p_chapter_id and p.deleted_at is null
  ) b;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_get_chapter_edition_document(p_chapter_id uuid, p_language_id smallint) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_get_chapter_edition_document(p_chapter_id uuid, p_language_id smallint) is '
domain: stories
primary_entity: story_chapter_edition
purpose: The whole text of one chapter in one language as one JSON document, format v1 (ED3), the thing published to object storage; shared by the rebuild, the validation and the publish queue so all read the authoring tables the same way
reads: stories, story_chapters, story_paragraphs, story_paragraph_translations
writes: none
access: internal (called by fc_stories_rebuild_chapter_editions, fc_stories_validate_chapter_editions and fc_stories_list_unpublished_chapter_editions)
sync_impact: none
';
