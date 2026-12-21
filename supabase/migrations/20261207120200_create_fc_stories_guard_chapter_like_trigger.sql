-- Copy of supabase/schemas/private/functions/stories/fc_stories_guard_chapter_like_trigger.sql, wired to story_chapter_likes (WBS 21.11).
-- Keeps a like on the chapter it was made for (WBS 21.11): the story is the chapter's, and an update changes only whether it is withdrawn.

CREATE OR REPLACE FUNCTION private.fc_stories_guard_chapter_like_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- Definer: the story of the chapter is read whatever the chapter's state now (an unlike of a hidden chapter still uploads).
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    new.chapter_id := old.chapter_id;
    new.story_id := old.story_id;
    new.created_at := old.created_at;
    return new;
  end if;
  new.story_id := (select c.story_id from public.story_chapters c where c.id = new.chapter_id);
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_guard_chapter_like_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_guard_chapter_like_trigger() is '
domain: stories
primary_entity: story_chapter_like
purpose: Trigger: set a like''s story from its chapter on insert and keep its owner, chapter and story on update
reads: story_chapters
writes: story_chapter_likes
access: trigger
sync_impact: user_stories
';

CREATE TRIGGER trg_story_chapter_likes__before_write BEFORE INSERT OR UPDATE ON public.story_chapter_likes
    FOR EACH ROW EXECUTE FUNCTION private.fc_stories_guard_chapter_like_trigger();
