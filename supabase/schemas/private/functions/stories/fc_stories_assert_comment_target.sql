-- The story of a story, chapter, or paragraph a learner may comment on (STY-31): published story, published chapter when given,
-- and live paragraph when given (ST10). Anything else reads as unknown (AC-ST11).
CREATE OR REPLACE FUNCTION private.fc_stories_assert_comment_target(p_story_id uuid, p_chapter_id uuid, p_paragraph_id uuid) RETURNS uuid
    LANGUAGE plpgsql STABLE
    SET search_path TO ''
    AS $$
declare
  v_story uuid;
begin
  if p_chapter_id is null then
    if p_paragraph_id is not null then
      raise exception 'unknown paragraph' using errcode = '22023';
    end if;
    select s.id into v_story from public.stories s
    where s.id = p_story_id and s.status = 'published' and s.deleted_at is null;
    if v_story is null then
      raise exception 'unknown story' using errcode = '22023';
    end if;
    return v_story;
  end if;

  select c.story_id into v_story from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_chapter_id and c.status = 'published' and c.deleted_at is null and s.status = 'published' and s.deleted_at is null;
  if v_story is null or (p_story_id is not null and v_story <> p_story_id) then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  if p_paragraph_id is not null
     and not exists (select 1 from public.story_paragraphs p where p.id = p_paragraph_id and p.chapter_id = p_chapter_id and p.deleted_at is null) then
    raise exception 'unknown paragraph' using errcode = '22023';
  end if;
  return v_story;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_assert_comment_target(p_story_id uuid, p_chapter_id uuid, p_paragraph_id uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_assert_comment_target(p_story_id uuid, p_chapter_id uuid, p_paragraph_id uuid) is '
domain: stories
primary_entity: comment
purpose: Check that a published story, chapter, or paragraph is open to comments and return its story id (STY-31, ST10)
reads: story_chapters, stories, story_paragraphs
writes: none
access: internal
sync_impact: none
';
