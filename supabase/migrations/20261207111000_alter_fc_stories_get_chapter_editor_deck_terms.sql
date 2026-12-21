-- The chapter editor reads the deck matches to preview and turn off (WBS 21.9, stories.md AC-ST09).

CREATE OR REPLACE FUNCTION public.fc_stories_get_chapter_editor(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
  v_learnable boolean;
begin
  perform public.fc_accounts_assert_content_editor();
  select c.* into v_chapter from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_id and c.deleted_at is null and s.deleted_at is null;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  select s.is_learnable into v_learnable from public.stories s where s.id = v_chapter.story_id;
  return jsonb_build_object(
    'chapter', to_jsonb(v_chapter) - 'deleted_at',
    'is_learnable', v_learnable,
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'kind', p.kind, 'text', p.body ->> 'text', 'marks', coalesce(p.body -> 'marks', '[]'::jsonb),
        'asset_id', p.asset_id, 'caption', p.caption, 'translation', t.body,
        'terms', coalesce((
          select jsonb_agg(jsonb_build_object('id', g.id, 'start', g.start_offset, 'length', g.char_count, 'meaning', g.meaning,
            'transcription', g.transcription, 'part_of_speech_id', g.part_of_speech_id, 'lemma', g.lemma, 'note', g.note,
            'needs_review', g.needs_review) order by g.start_offset)
          from public.story_glossary_terms g where g.paragraph_id = p.id and g.source = 'manual' and g.deleted_at is null), '[]'::jsonb),
        -- AC-ST09: the server's deck matches, turned-off ones included, for the editor to preview and turn off.
        'deck_terms', coalesce((
          select jsonb_agg(jsonb_build_object('id', g.id, 'start', g.start_offset, 'length', g.char_count, 'meaning', g.meaning,
            'transcription', g.transcription, 'card_id', g.card_id, 'is_disabled', g.is_disabled) order by g.start_offset)
          from public.story_glossary_terms g where g.paragraph_id = p.id and g.source = 'deck' and g.deleted_at is null), '[]'::jsonb)
      ) order by p."position") from public.story_paragraphs p
        left join public.story_paragraph_translations t on t.paragraph_id = p.id and t.deleted_at is null where p.chapter_id = p_id and p.deleted_at is null), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_get_chapter_editor(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_get_chapter_editor(p_id uuid) TO authenticated;

comment on function public.fc_stories_get_chapter_editor(p_id uuid) is '
domain: stories
primary_entity: story_chapter
purpose: A chapter (any status), whether its story is learnable, and its blocks with their translations and manual marked words in the shape fc_stories_save_chapter_content takes, plus the deck matches to preview, for the editor
reads: stories, story_chapters, story_paragraphs, story_paragraph_translations, story_glossary_terms
writes: none
access: authenticated (content editor)
sync_impact: none
';
