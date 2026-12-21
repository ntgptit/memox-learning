-- Keep the positions of the chapters that are not deleted contiguous from 1, in their current order (docs/product/features/stories.md, WBS 21.1).

CREATE OR REPLACE FUNCTION public.fc_stories_renumber_chapters(p_story_id uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  update public.story_chapters c set "position" = n.rn
  from (
    select id, row_number() over (order by "position", created_at, id) as rn
    from public.story_chapters where story_id = p_story_id and deleted_at is null
  ) n
  where c.id = n.id and c."position" <> n.rn
$$;

REVOKE ALL ON FUNCTION public.fc_stories_renumber_chapters(p_story_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_stories_renumber_chapters(p_story_id uuid) is '
domain: stories
primary_entity: story_chapter
purpose: Keep the positions of the chapters that are not deleted contiguous from 1, in their current order
reads: story_chapters
writes: story_chapters
access: internal
sync_impact: global_story_catalogue
';
