-- Rebuild the editions of every chapter of a story (docs/product/features/stories-editions.md ED4).
-- Rollback plan: drop function private.fc_stories_rebuild_story_editions(uuid) (after fc_stories_save_story stops calling it).

CREATE OR REPLACE FUNCTION private.fc_stories_rebuild_story_editions(p_story_id uuid) RETURNS integer
    LANGUAGE sql
    SET search_path TO ''
    AS $$
  select coalesce(sum(private.fc_stories_rebuild_chapter_editions(c.id)), 0)::integer
  from public.story_chapters c where c.story_id = p_story_id;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_rebuild_story_editions(p_story_id uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_rebuild_story_editions(p_story_id uuid) is '
domain: stories
primary_entity: story_chapter_edition
purpose: Rebuild the editions of every chapter of a story, after its languages change (ED4); returns the rows written or removed
reads: story_chapters
writes: story_chapter_editions
access: internal (called by fc_stories_save_story)
sync_impact: story_reading
';
