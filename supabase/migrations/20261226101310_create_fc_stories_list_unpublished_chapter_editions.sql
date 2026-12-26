-- The publish queue of chapter editions (docs/product/features/stories-editions.md ED15, section 6.1).
-- Rollback plan: drop function public.fc_stories_list_unpublished_chapter_editions(integer).

CREATE OR REPLACE FUNCTION public.fc_stories_list_unpublished_chapter_editions(p_limit integer) RETURNS TABLE(chapter_id uuid, language_id smallint, content_hash text, byte_size integer, body text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
#variable_conflict use_column
begin
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception 'p_limit must be between 1 and 50' using errcode = '22023';
  end if;
  -- ED15: the editions whose document readers do not have yet, oldest first. The document is built now and returned as the text
  -- to upload, with the hash and size of that very text; the publisher records the hash, and the record is compare-and-set, so a
  -- chapter saved between this call and the record simply stays in the queue. No lease: uploading a document under its own hash
  -- twice is harmless.
  return query
  with waiting as materialized (
    select e.chapter_id, e.language_id from public.story_chapter_editions e
    where e.published_hash is distinct from e.content_hash
    order by e.updated_at, e.chapter_id, e.language_id
    limit p_limit
  ), built as materialized (
    select w.chapter_id, w.language_id, private.fc_stories_get_chapter_edition_document(w.chapter_id, w.language_id)::text as body
    from waiting w
  )
  select b.chapter_id, b.language_id, encode(sha256(convert_to(b.body, 'UTF8')), 'hex'), octet_length(b.body), b.body
  from built b order by b.chapter_id, b.language_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_list_unpublished_chapter_editions(p_limit integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_list_unpublished_chapter_editions(p_limit integer) TO service_role;

comment on function public.fc_stories_list_unpublished_chapter_editions(p_limit integer) is '
domain: stories
primary_entity: story_chapter_edition
purpose: The publish queue (ED15): up to p_limit editions whose published hash is not their content hash, oldest first, each with its document built now as text and the SHA-256 and size of that text, for the media Edge Function to upload
reads: stories, story_chapters, story_paragraphs, story_paragraph_translations, story_chapter_editions
writes: none
access: service_role
sync_impact: none
';
