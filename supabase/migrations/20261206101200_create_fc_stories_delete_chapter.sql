-- Delete a chapter: for good when it was never published, otherwise soft; renumber the rest (docs/product/features/stories.md, WBS 21.1).

CREATE OR REPLACE FUNCTION public.fc_stories_delete_chapter(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
begin
  perform public.fc_accounts_assert_content_editor();
  select c.* into v_chapter from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_id and c.deleted_at is null and s.deleted_at is null for update of s;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  -- Like a story (STY-08): a chapter learners never saw goes for good; one they saw is kept with its comments and positions.
  if v_chapter.first_published_at is null then
    delete from public.story_chapters where id = p_id;
  end if;
  if v_chapter.first_published_at is not null then
    update public.story_chapters set status = 'hidden', deleted_at = now() where id = p_id;
  end if;
  perform public.fc_stories_renumber_chapters(v_chapter.story_id);
  perform public.fc_admin_write_audit('content.story_chapter_deleted', 'story_chapter', p_id::text,
    jsonb_build_object('title', v_chapter.title, 'status', v_chapter.status), null);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_delete_chapter(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_delete_chapter(p_id uuid) TO authenticated;

comment on function public.fc_stories_delete_chapter(p_id uuid) is '
domain: stories
primary_entity: story_chapter
purpose: Delete a chapter: for good when it was never published, otherwise soft; renumber the rest
reads: stories, story_chapters
writes: story_chapters, story_paragraphs, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue, story_content
';
