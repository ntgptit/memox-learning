-- Denormalised visibility of a chapter for the sync streams (stories.md section 7, WBS 21.2): a stream query may use one subquery, so
-- story_content filters paragraphs by chapters that are visible instead of joining chapters and stories.
-- Rollback plan: drop trigger trg_stories__after_update_visibility on public.stories; drop trigger trg_story_chapters__before_write_visibility on public.story_chapters;
-- drop function private.fc_stories_sync_chapter_visibility_trigger(); drop function private.fc_stories_set_chapter_visibility_trigger(); alter table public.story_chapters drop column is_visible.

ALTER TABLE public.story_chapters ADD COLUMN is_visible boolean DEFAULT false NOT NULL;
COMMENT ON COLUMN public.story_chapters.is_visible IS 'True while learners can read the chapter: published, not deleted, in a published story that is not deleted. Kept by triggers; read by the sync streams.';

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

CREATE TRIGGER trg_story_chapters__before_write_visibility BEFORE INSERT OR UPDATE ON public.story_chapters
    FOR EACH ROW EXECUTE FUNCTION private.fc_stories_set_chapter_visibility_trigger();
CREATE TRIGGER trg_stories__after_update_visibility AFTER UPDATE OF status, deleted_at ON public.stories
    FOR EACH ROW EXECUTE FUNCTION private.fc_stories_sync_chapter_visibility_trigger();
CREATE INDEX idx_story_chapters__story_id_visible ON public.story_chapters USING btree (story_id) WHERE is_visible;

UPDATE public.story_chapters SET status = status;
