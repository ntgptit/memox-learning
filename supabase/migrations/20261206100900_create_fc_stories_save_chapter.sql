-- Add a draft chapter at the end of a story (p_id null) or rename one (STY-06 chapter limit) (docs/product/features/stories.md, WBS 21.1).

CREATE OR REPLACE FUNCTION public.fc_stories_save_chapter(p_id uuid, p_story_id uuid, p_title text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := p_id;
  v_count integer;
begin
  perform public.fc_accounts_assert_content_editor();
  if p_id is null then
    perform 1 from public.stories s where s.id = p_story_id and s.deleted_at is null for update;
    if not found then
      raise exception 'unknown story' using errcode = '22023';
    end if;
    select count(*) into v_count from public.story_chapters c where c.story_id = p_story_id and c.deleted_at is null;
    if v_count >= public.fc_stories_get_limit('stories.max_chapters', 500) then
      raise exception 'a story can have at most % chapters', public.fc_stories_get_limit('stories.max_chapters', 500) using errcode = '23514';
    end if;
    insert into public.story_chapters (story_id, "position", title) values (p_story_id, v_count + 1, btrim(p_title)) returning id into v_id;
    perform public.fc_admin_write_audit('content.story_chapter_created', 'story_chapter', v_id::text);
    return v_id;
  end if;
  update public.story_chapters c set title = btrim(p_title)
  where c.id = p_id and c.deleted_at is null
    and exists (select 1 from public.stories s where s.id = c.story_id and s.deleted_at is null);
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit('content.story_chapter_updated', 'story_chapter', v_id::text);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_save_chapter(p_id uuid, p_story_id uuid, p_title text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_save_chapter(p_id uuid, p_story_id uuid, p_title text) TO authenticated;

comment on function public.fc_stories_save_chapter(p_id uuid, p_story_id uuid, p_title text) is '
domain: stories
primary_entity: story_chapter
purpose: Add a draft chapter at the end of a story (p_id null) or rename one (STY-06 chapter limit)
reads: stories, story_chapters, app_settings
writes: story_chapters, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue
';
