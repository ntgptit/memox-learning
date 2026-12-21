-- Copy of supabase/schemas/private/functions/stories/fc_stories_assert_comment_target.sql (WBS 21.12).
-- The story of a chapter (and paragraph) a learner may comment on (STY-31): published chapter of a published story, paragraph of that
-- chapter and not deleted (ST10: a deleted paragraph takes its comments out of sight). Anything else reads as unknown (AC-ST11).
CREATE OR REPLACE FUNCTION private.fc_stories_assert_comment_target(p_chapter_id uuid, p_paragraph_id uuid) RETURNS uuid
    LANGUAGE plpgsql STABLE
    SET search_path TO ''
    AS $$
declare
  v_story uuid;
begin
  select c.story_id into v_story from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_chapter_id and c.status = 'published' and c.deleted_at is null and s.status = 'published' and s.deleted_at is null;
  if v_story is null then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  if p_paragraph_id is not null
     and not exists (select 1 from public.story_paragraphs p where p.id = p_paragraph_id and p.chapter_id = p_chapter_id and p.deleted_at is null) then
    raise exception 'unknown paragraph' using errcode = '22023';
  end if;
  return v_story;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_assert_comment_target(p_chapter_id uuid, p_paragraph_id uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_assert_comment_target(p_chapter_id uuid, p_paragraph_id uuid) is '
domain: stories
primary_entity: comment
purpose: Check that a chapter (and paragraph) is open to comments and return its story (STY-31, ST10)
reads: story_chapters, stories, story_paragraphs
writes: none
access: internal
sync_impact: none
';
