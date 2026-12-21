-- Delete a story: for good when it was never published, otherwise soft (STY-08) (docs/product/features/stories.md, WBS 21.1).

CREATE OR REPLACE FUNCTION public.fc_stories_delete_story(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_story public.stories;
begin
  perform public.fc_accounts_assert_content_editor();
  select * into v_story from public.stories s where s.id = p_id and s.deleted_at is null for update;
  if not found then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  -- STY-08: a story learners never saw goes for good; one they saw is kept (library rows, comments) and can be restored.
  if v_story.first_published_at is null then
    delete from public.stories where id = p_id;
  end if;
  if v_story.first_published_at is not null then
    update public.stories set status = 'hidden', deleted_at = now() where id = p_id;
  end if;
  perform public.fc_admin_write_audit('content.story_deleted', 'story', p_id::text,
    jsonb_build_object('title', v_story.title, 'status', v_story.status), null);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_delete_story(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_delete_story(p_id uuid) TO authenticated;

comment on function public.fc_stories_delete_story(p_id uuid) is '
domain: stories
primary_entity: story
purpose: Delete a story: for good when it was never published, otherwise soft (STY-08)
reads: stories
writes: stories, story_tags, story_chapters, story_paragraphs, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue, story_content
';
