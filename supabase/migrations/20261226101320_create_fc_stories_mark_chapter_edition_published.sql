-- Record a published chapter edition (docs/product/features/stories-editions.md ED15, section 6.1).
-- Rollback plan: drop function public.fc_stories_mark_chapter_edition_published(uuid, smallint, text).

CREATE OR REPLACE FUNCTION public.fc_stories_mark_chapter_edition_published(p_chapter_id uuid, p_language_id smallint, p_content_hash text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_rows integer;
begin
  -- ED15: compare-and-set. The publisher uploaded the document of p_content_hash; it becomes what readers are served only if it is
  -- still the document the authoring tables give. A chapter saved again meanwhile keeps waiting (its new hash is not this one),
  -- and readers keep the document they had. An edition already published at this hash is not written again.
  update public.story_chapter_editions e
     set published_hash = e.content_hash, published_byte_size = e.byte_size, published_at = now()
   where e.chapter_id = p_chapter_id and e.language_id = p_language_id and e.content_hash = p_content_hash
     and e.published_hash is distinct from e.content_hash;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_mark_chapter_edition_published(p_chapter_id uuid, p_language_id smallint, p_content_hash text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_mark_chapter_edition_published(p_chapter_id uuid, p_language_id smallint, p_content_hash text) TO service_role;

comment on function public.fc_stories_mark_chapter_edition_published(p_chapter_id uuid, p_language_id smallint, p_content_hash text) is '
domain: stories
primary_entity: story_chapter_edition
purpose: Record that the document of p_content_hash is in object storage (ED15): compare-and-set, the edition is published at that hash only while it is still its content hash; returns whether a row was written
reads: story_chapter_editions
writes: story_chapter_editions
access: service_role
sync_impact: story_reading
';
