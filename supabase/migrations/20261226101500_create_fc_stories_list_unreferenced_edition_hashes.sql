-- The hashes of documents in object storage that no chapter edition names any more (docs/product/features/stories-editions.md,
-- section 6.1): what the sweep of the editions bucket may delete.
-- Rollback plan: drop function public.fc_stories_list_unreferenced_edition_hashes(text[]).

CREATE OR REPLACE FUNCTION public.fc_stories_list_unreferenced_edition_hashes(p_hashes text[]) RETURNS SETOF text
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if cardinality(p_hashes) > 1000 then
    raise exception 'at most 1000 hashes at a time' using errcode = '22023';
  end if;
  -- Section 6.1: an object in the editions bucket is named by the hash of its document. Of the asked hashes, the ones no edition
  -- names any more: neither as the document the authoring tables give now (content_hash, uploaded or about to be) nor as the one
  -- readers are served (published_hash). Only those may be deleted from object storage.
  return query
  select h.hash from unnest(p_hashes) h (hash) where h.hash is not null
  except
  (select e.content_hash from public.story_chapter_editions e
   union all
   select e.published_hash from public.story_chapter_editions e where e.published_hash is not null);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_list_unreferenced_edition_hashes(p_hashes text[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_list_unreferenced_edition_hashes(p_hashes text[]) TO service_role;

comment on function public.fc_stories_list_unreferenced_edition_hashes(p_hashes text[]) is '
domain: stories
primary_entity: story_chapter_edition
purpose: Of the given document hashes (at most 1000), list the ones no chapter edition has as its content hash or its published hash, so the sweep of object storage deletes only documents nobody is or will be served
reads: story_chapter_editions
writes: none
access: service_role
sync_impact: none
';
