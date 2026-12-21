CREATE OR REPLACE FUNCTION private.fc_stories_set_chapter_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  new.is_visible := new.status = 'published' and new.deleted_at is null
    and exists (select 1 from public.stories s where s.id = new.story_id and s.status = 'published' and s.deleted_at is null);
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_set_chapter_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_set_chapter_visibility_trigger() is '
domain: stories
primary_entity: story_chapter
purpose: Trigger: compute story_chapters.is_visible (published chapter of a published, not deleted story) before a chapter is written
reads: stories
writes: story_chapters
access: trigger
sync_impact: global_story_catalogue, story_content
';
