-- Remove one translation language from a story: its translations and the decks into it go (WBS 25.1; stories-multilingual.md STY-72).

CREATE OR REPLACE FUNCTION private.fc_stories_delete_translation_language(p_story_id uuid, p_language_id smallint) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  -- STY-72: the language's translations are soft-deleted (offline devices drop them) and the decks into it are unlinked.
  update public.story_paragraph_translations t set deleted_at = now()
  from public.story_chapters c
  where c.id = t.chapter_id and c.story_id = p_story_id and t.language_id = p_language_id and t.deleted_at is null;
  delete from public.story_decks sd using public.curated_decks d
  where d.id = sd.curated_deck_id and sd.story_id = p_story_id and d.second_language_id = p_language_id;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_delete_translation_language(p_story_id uuid, p_language_id smallint) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_delete_translation_language(p_story_id uuid, p_language_id smallint) is '
domain: stories
primary_entity: story_paragraph_translation
purpose: Remove one translation language from a story: soft-delete its translations and unlink the decks into it (STY-72)
reads: story_chapters, curated_decks
writes: story_paragraph_translations, story_decks
access: internal (called by fc_stories_save_story)
sync_impact: story_content
';
