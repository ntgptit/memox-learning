-- The editor reads the story's translation languages; decks carry their language and may go to any of them (WBS 25.1; STY-71, STY-77).

CREATE OR REPLACE FUNCTION public.fc_stories_get_story_editor(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_story public.stories;
begin
  perform public.fc_accounts_assert_content_editor();
  select * into v_story from public.stories s where s.id = p_id and s.deleted_at is null;
  if not found then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'story', to_jsonb(v_story) - 'deleted_at' - 'created_by'
      || jsonb_build_object('tag_ids', coalesce((select jsonb_agg(t.tag_id order by t.tag_id) from public.story_tags t where t.story_id = p_id), '[]'::jsonb),
        'translation_language_ids', coalesce((select jsonb_agg(l.language_id order by l."position") from public.story_translation_languages l
          where l.story_id = p_id), '[]'::jsonb)),
    'chapters', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'position', c."position", 'title', c.title, 'status', c.status, 'first_published_at', c.first_published_at,
        'word_count', c.word_count, 'updated_at', c.updated_at
      ) order by c."position") from public.story_chapters c where c.story_id = p_id and c.deleted_at is null), '[]'::jsonb),
    -- STY-55, STY-77: the linked decks in order, and the published decks from the text language to any translation language an editor can link.
    'decks', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'name', coalesce(nullif(d.first_name, ''), d.second_name), 'status', d.status, 'language_id', d.second_language_id,
        'card_count', (select count(*) from public.curated_cards cc where cc.deck_id = d.id)) order by sd."position")
      from public.story_decks sd join public.curated_decks d on d.id = sd.curated_deck_id where sd.story_id = p_id), '[]'::jsonb),
    'deck_options', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'name', coalesce(nullif(d.first_name, ''), d.second_name), 'language_id', d.second_language_id,
        'card_count', (select count(*) from public.curated_cards cc where cc.deck_id = d.id)) order by coalesce(nullif(d.first_name, ''), d.second_name), d.id)
      from public.curated_decks d where d.status = 'published' and d.first_language_id = v_story.text_language_id
        and d.second_language_id in (select l.language_id from public.story_translation_languages l where l.story_id = p_id)), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_get_story_editor(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_get_story_editor(p_id uuid) TO authenticated;

comment on function public.fc_stories_get_story_editor(p_id uuid) is '
domain: stories
primary_entity: story
purpose: A story with its tags, every chapter that is not deleted (drafts included), its linked decks and the decks it can link, for the editor
reads: stories, story_tags, story_translation_languages, story_chapters, story_decks, curated_decks, curated_cards
writes: none
access: authenticated (content editor)
sync_impact: none
';
