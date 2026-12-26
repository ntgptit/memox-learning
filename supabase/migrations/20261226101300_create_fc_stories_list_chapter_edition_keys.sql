-- Which published document a reader may fetch for each chapter (docs/product/features/stories-editions.md STY-103, section 6).
-- Rollback plan: drop function public.fc_stories_list_chapter_edition_keys(uuid[], smallint).

CREATE OR REPLACE FUNCTION public.fc_stories_list_chapter_edition_keys(p_chapter_ids uuid[], p_language_id smallint) RETURNS TABLE(chapter_id uuid, language_id smallint, published_hash text, published_byte_size integer)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
#variable_conflict use_column
begin
  if (select auth.uid()) is null then
    raise exception 'sign in to read stories' using errcode = '42501';
  end if;
  if cardinality(p_chapter_ids) > 200 then
    raise exception 'at most 200 chapters at a time' using errcode = '22023';
  end if;
  -- STY-103: for each asked chapter the published edition in the asked language, else the published original. A draft, hidden,
  -- deleted or unknown chapter is left out rather than reported: its existence is not revealed (AC-ST11). The rows have the
  -- columns the story_reading stream syncs.
  return query
  select distinct on (e.chapter_id) e.chapter_id, e.language_id, e.published_hash, e.published_byte_size
  from public.story_chapter_editions e join public.story_chapters c on c.id = e.chapter_id join public.stories s on s.id = c.story_id
  where e.chapter_id = any (p_chapter_ids) and c.is_visible and e.published_hash is not null
    and (e.language_id = p_language_id or e.language_id = s.text_language_id)
  order by e.chapter_id, (e.language_id = p_language_id) desc nulls last;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_list_chapter_edition_keys(p_chapter_ids uuid[], p_language_id smallint) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_list_chapter_edition_keys(p_chapter_ids uuid[], p_language_id smallint) TO authenticated;

comment on function public.fc_stories_list_chapter_edition_keys(p_chapter_ids uuid[], p_language_id smallint) is '
domain: stories
primary_entity: story_chapter_edition
purpose: For up to 200 chapters, the hash and size of the published document readers may fetch: the asked language when it is published, else the original (STY-103); chapters readers do not see are left out. Called by the media Edge Function with the reader''s JWT to decide which documents to sign
reads: stories, story_chapters, story_chapter_editions
writes: none
access: authenticated
sync_impact: none
';
