-- Copy of supabase/schemas/public/functions/stories/fc_stories_count_chapter_comments.sql (WBS 21.12).
-- How many comments each paragraph of a chapter shows (STY-40): counted on the server, hidden and deleted ones left out, paragraphs that
-- were deleted left out (ST10). paragraph_id null is the whole-chapter thread.
CREATE OR REPLACE FUNCTION public.fc_stories_count_chapter_comments(p_chapter_id uuid) RETURNS TABLE(paragraph_id uuid, comment_count integer)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if (select auth.uid()) is null then
    raise exception 'sign in to read comments' using errcode = '42501';
  end if;
  perform private.fc_stories_assert_comment_target(p_chapter_id, null);
  return query
    select c.paragraph_id, count(*)::integer
    from public.story_comments c
    left join public.story_paragraphs p on p.id = c.paragraph_id
    where c.chapter_id = p_chapter_id and c.status = 'visible' and (c.paragraph_id is null or p.deleted_at is null)
    group by c.paragraph_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_count_chapter_comments(p_chapter_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_count_chapter_comments(p_chapter_id uuid) TO authenticated;

comment on function public.fc_stories_count_chapter_comments(p_chapter_id uuid) is '
domain: stories
primary_entity: comment
purpose: Count the visible comments of each paragraph of a published chapter (STY-40)
reads: story_comments, story_paragraphs, story_chapters, stories
writes: none
access: authenticated
sync_impact: none
';
