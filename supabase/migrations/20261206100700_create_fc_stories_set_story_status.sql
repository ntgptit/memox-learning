-- Publish, hide or (before the first publish) return a story to draft (STY-01, STY-03) (docs/product/features/stories.md, WBS 21.1).

CREATE OR REPLACE FUNCTION public.fc_stories_set_story_status(p_id uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_story public.stories;
begin
  perform public.fc_accounts_assert_content_editor();
  if p_status is null or p_status not in ('draft', 'published', 'hidden') then
    raise exception 'unknown status %', p_status using errcode = '22023';
  end if;
  select * into v_story from public.stories s where s.id = p_id and s.deleted_at is null for update;
  if not found then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  if v_story.status = p_status then
    return;
  end if;
  if p_status = 'draft' and v_story.first_published_at is not null then
    raise exception 'a story learners have seen can be hidden, not turned back into a draft' using errcode = '23514';
  end if;
  if p_status = 'published' then
    -- STY-01: a cover (published), and at least one published chapter.
    if v_story.cover_asset_id is null then
      raise exception 'a published story needs a cover' using errcode = '23514';
    end if;
    perform public.fc_stories_assert_story_image(v_story.cover_asset_id, true);
    if not exists (select 1 from public.story_chapters c where c.story_id = p_id and c.status = 'published' and c.deleted_at is null) then
      raise exception 'publish at least one chapter before the story' using errcode = '23514';
    end if;
  end if;
  update public.stories
  set status = p_status, first_published_at = case when p_status = 'published' then coalesce(first_published_at, now()) else first_published_at end
  where id = p_id;
  perform public.fc_admin_write_audit('content.story_status_changed', 'story', p_id::text,
    jsonb_build_object('status', v_story.status), jsonb_build_object('status', p_status));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_set_story_status(p_id uuid, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_set_story_status(p_id uuid, p_status text) TO authenticated;

comment on function public.fc_stories_set_story_status(p_id uuid, p_status text) is '
domain: stories
primary_entity: story_status
purpose: Publish, hide or (before the first publish) return a story to draft (STY-01, STY-03)
reads: stories, story_chapters, media_assets
writes: stories, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue, story_content
';
