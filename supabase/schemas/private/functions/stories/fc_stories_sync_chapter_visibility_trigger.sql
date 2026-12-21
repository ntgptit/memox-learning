CREATE OR REPLACE FUNCTION private.fc_stories_sync_chapter_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- Rewriting status re-runs the BEFORE trigger of each chapter, which recomputes is_visible from the story's new state.
  update public.story_chapters c set status = c.status
  where c.story_id = new.id
    and c.is_visible is distinct from (c.status = 'published' and c.deleted_at is null and new.status = 'published' and new.deleted_at is null);
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_sync_chapter_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_sync_chapter_visibility_trigger() is '
domain: stories
primary_entity: story_chapter
purpose: Trigger: after a story changes status or is deleted, recompute is_visible of its chapters
reads: stories, story_chapters
writes: story_chapters
access: trigger
sync_impact: global_story_catalogue, story_content
';
