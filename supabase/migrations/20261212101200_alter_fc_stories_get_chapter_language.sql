-- Read a chapter's translations in one language, falling back to the story's main one (WBS 25.1; stories-multilingual.md STY-73). The signature changes: no alias.
-- Rollback plan: drop this signature and re-create fc_stories_get_chapter(p_id uuid) as in 20261207111100_alter_fc_stories_get_chapter_disabled_terms.sql.
drop function public.fc_stories_get_chapter(uuid);

CREATE OR REPLACE FUNCTION public.fc_stories_get_chapter(p_id uuid, p_language_id smallint DEFAULT NULL::smallint) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
  v_language smallint;
begin
  if (select auth.uid()) is null then
    raise exception 'sign in to read stories' using errcode = '42501';
  end if;
  select c.* into v_chapter from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_id and c.status = 'published' and c.deleted_at is null and s.status = 'published' and s.deleted_at is null;
  -- A draft, hidden or deleted chapter reads as unknown: its existence is not revealed (AC-ST11).
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  -- STY-73: the asked language when the story has it, else the story's main language (position 1).
  select l.language_id into v_language from public.story_translation_languages l
  where l.story_id = v_chapter.story_id order by (l.language_id = p_language_id) desc nulls last, l."position" limit 1;
  return jsonb_build_object(
    'chapter', jsonb_build_object('id', v_chapter.id, 'story_id', v_chapter.story_id, 'position', v_chapter."position",
      'title', v_chapter.title, 'word_count', v_chapter.word_count, 'first_published_at', v_chapter.first_published_at,
      'updated_at', v_chapter.updated_at),
    'paragraphs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'chapter_id', p.chapter_id, 'position', p."position", 'kind', p.kind, 'body', p.body,
        'asset_id', p.asset_id, 'caption', p.caption, 'translation', t.body,
        'terms', coalesce((
          select jsonb_agg(jsonb_build_object('id', g.id, 'start', g.start_offset, 'length', g.char_count, 'source', g.source,
            'card_id', g.card_id, 'meaning', g.meaning, 'transcription', g.transcription, 'part_of_speech', pos.abbreviation,
            'lemma', g.lemma) order by g.start_offset)
          from public.story_glossary_terms g left join public.parts_of_speech pos on pos.id = g.part_of_speech_id
          where g.paragraph_id = p.id and g.deleted_at is null and not g.needs_review and not g.is_disabled), '[]'::jsonb)
      ) order by p."position") from public.story_paragraphs p
        left join public.story_paragraph_translations t on t.paragraph_id = p.id and t.language_id = v_language and t.deleted_at is null where p.chapter_id = p_id and p.deleted_at is null), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_get_chapter(p_id uuid, p_language_id smallint) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_get_chapter(p_id uuid, p_language_id smallint) TO authenticated;

comment on function public.fc_stories_get_chapter(p_id uuid, p_language_id smallint) is '
domain: stories
primary_entity: story_chapter
purpose: A published chapter with its paragraphs, their translations in one language (STY-51, STY-73) and reviewed marked words (STY-65), for reading online a story that is not in the library (ST8, STY-14)
reads: stories, story_translation_languages, story_chapters, story_paragraphs, story_paragraph_translations, story_glossary_terms, parts_of_speech
writes: none
access: authenticated
sync_impact: none
';
