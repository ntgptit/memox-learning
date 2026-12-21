-- Move a chapter to a 1-based position among the chapters that are not deleted (STY-04) (docs/product/features/stories.md, WBS 21.1).

CREATE OR REPLACE FUNCTION public.fc_stories_move_chapter(p_id uuid, p_position integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
  v_count integer;
  v_target integer;
begin
  perform public.fc_accounts_assert_content_editor();
  select * into v_chapter from public.story_chapters c where c.id = p_id and c.deleted_at is null;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  perform 1 from public.stories s where s.id = v_chapter.story_id for update;
  select count(*) into v_count from public.story_chapters c where c.story_id = v_chapter.story_id and c.deleted_at is null;
  v_target := greatest(1, least(coalesce(p_position, v_chapter."position"), v_count));
  if v_target = v_chapter."position" then
    return;
  end if;
  update public.story_chapters c
  set "position" = case
    when c.id = p_id then v_target
    when v_target < v_chapter."position" and c."position" >= v_target and c."position" < v_chapter."position" then c."position" + 1
    when v_target > v_chapter."position" and c."position" <= v_target and c."position" > v_chapter."position" then c."position" - 1
    else c."position" end
  where c.story_id = v_chapter.story_id and c.deleted_at is null;
  perform public.fc_admin_write_audit('content.story_chapter_moved', 'story_chapter', p_id::text,
    jsonb_build_object('position', v_chapter."position"), jsonb_build_object('position', v_target));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_move_chapter(p_id uuid, p_position integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_move_chapter(p_id uuid, p_position integer) TO authenticated;

comment on function public.fc_stories_move_chapter(p_id uuid, p_position integer) is '
domain: stories
primary_entity: story_chapter
purpose: Move a chapter to a 1-based position among the chapters that are not deleted (STY-04)
reads: stories, story_chapters
writes: story_chapters, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue
';
