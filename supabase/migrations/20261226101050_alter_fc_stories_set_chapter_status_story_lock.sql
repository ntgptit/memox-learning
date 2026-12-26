-- Changing a chapter's status shares the story's row lock, so it cannot overlap a change of the story's languages: the trigger on
-- story_chapters.is_visible rebuilds the chapter's editions and must see the languages as they are
-- (docs/product/features/stories-editions.md ED4).
-- Rollback plan: re-run fc_stories_set_chapter_status from supabase/migrations/20261213141000_alter_fc_stories_permission_gates.sql; no data changes.

CREATE OR REPLACE FUNCTION public.fc_stories_set_chapter_status(p_id uuid, p_status text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
  v_asset uuid;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_status is null or p_status not in ('draft', 'published', 'hidden') then
    raise exception 'unknown status %', p_status using errcode = '22023';
  end if;
  -- The story row is the lock of everything that decides its editions (ED4): fc_stories_save_story holds it while it changes the
  -- languages, a write to a chapter shares it. Without it each side rebuilds the editions without seeing the other. Story first,
  -- then chapter, as fc_stories_delete_chapter and fc_stories_move_chapter do.
  perform 1 from public.stories s join public.story_chapters c on c.story_id = s.id where c.id = p_id for share of s;
  select c.* into v_chapter from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_id and c.deleted_at is null and s.deleted_at is null for update of c;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  if v_chapter.status = p_status then
    return false;
  end if;
  if p_status = 'draft' and v_chapter.first_published_at is not null then
    raise exception 'a chapter learners have seen can be hidden, not turned back into a draft' using errcode = '23514';
  end if;
  if p_status = 'published' then
    if not exists (select 1 from public.story_paragraphs p where p.chapter_id = p_id and p.deleted_at is null) then
      raise exception 'a chapter needs at least one block to be published' using errcode = '23514';
    end if;
    for v_asset in select p.asset_id from public.story_paragraphs p where p.chapter_id = p_id and p.deleted_at is null and p.asset_id is not null loop
      perform public.fc_stories_assert_story_image(v_asset, true);
    end loop;
    -- STY-56: matched again on publish, so cards added to a linked deck since the last save are marked too.
    perform private.fc_stories_match_chapter_terms(p_id);
  end if;
  update public.story_chapters
  set status = p_status, first_published_at = case when p_status = 'published' then coalesce(first_published_at, now()) else first_published_at end
  where id = p_id;
  perform public.fc_admin_write_audit('content.story_chapter_status_changed', 'story_chapter', p_id::text,
    jsonb_build_object('status', v_chapter.status), jsonb_build_object('status', p_status));
  -- True only on the first publish: readers hear about a new chapter only once (STY-02, STY-45).
  if p_status = 'published' and v_chapter.first_published_at is null then
    perform private.fc_stories_notify_new_chapter(p_id);
    return true;
  end if;
  return false;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_set_chapter_status(p_id uuid, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_set_chapter_status(p_id uuid, p_status text) TO authenticated;

comment on function public.fc_stories_set_chapter_status(p_id uuid, p_status text) is '
domain: stories
primary_entity: story_chapter_status
purpose: Publish, hide or (before the first publish) return a chapter to draft; true when this was its first publish, which notifies the readers of the story (ST5, STY-02, STY-45)
reads: stories, story_chapters, story_paragraphs, media_assets, story_decks, curated_decks, curated_cards, languages, story_glossary_terms, user_story_library
writes: story_chapters, story_glossary_terms, story_chapter_editions (by trigger), admin_audit_logs, notifications
access: authenticated (content editor)
sync_impact: global_story_catalogue, story_content, story_reading, user_notifications
';
