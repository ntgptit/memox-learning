-- Publish every draft chapter of a story in one call, from the admin story table (owner 2026-12-12).

CREATE OR REPLACE FUNCTION public.fc_stories_publish_draft_chapters(p_story_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter uuid;
  v_published integer := 0;
  v_skipped integer := 0;
begin
  perform public.fc_accounts_assert_content_editor();
  if not exists (select 1 from public.stories s where s.id = p_story_id and s.deleted_at is null) then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  -- Hidden chapters stay hidden; a draft the chapter rules refuse (no block, an unpublished image) is counted and left a draft.
  for v_chapter in
    select c.id from public.story_chapters c where c.story_id = p_story_id and c.status = 'draft' and c.deleted_at is null order by c.position
  loop
    begin
      perform public.fc_stories_set_chapter_status(v_chapter, 'published');
      v_published := v_published + 1;
    exception when check_violation then
      v_skipped := v_skipped + 1;
    end;
  end loop;
  return jsonb_build_object('published', v_published, 'skipped', v_skipped);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_publish_draft_chapters(p_story_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_publish_draft_chapters(p_story_id uuid) TO authenticated;

comment on function public.fc_stories_publish_draft_chapters(p_story_id uuid) is '
domain: stories
primary_entity: story_chapter_status
purpose: Publish every draft chapter of a story in one call; drafts the chapter rules refuse are skipped and counted (STY-02, owner 2026-12-12)
reads: stories, story_chapters, story_paragraphs, media_assets, story_decks, curated_decks, curated_cards, languages, story_glossary_terms, user_story_library
writes: story_chapters, story_glossary_terms, admin_audit_logs, notifications
access: authenticated (content editor)
sync_impact: global_story_catalogue, story_content, user_notifications
';
