CREATE OR REPLACE FUNCTION private.fc_stories_rebuild_chapter_editions_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- is_visible follows the status and the deletion of the chapter and of its story, so every way a chapter appears to readers or
  -- leaves them (publish, hide, delete, the story's own status) passes here without each routine calling the rebuild.
  perform private.fc_stories_rebuild_chapter_editions(new.id);
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_rebuild_chapter_editions_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_rebuild_chapter_editions_trigger() is '
domain: stories
primary_entity: story_chapter_edition
purpose: Trigger: after a chapter becomes visible to readers or stops being visible, rebuild its editions (ED2, ED4)
reads: stories, story_chapters, story_translation_languages, story_paragraphs, story_paragraph_translations
writes: story_chapter_editions
access: trigger
sync_impact: story_reading
';
