-- Saving a chapter rebuilds its editions in the same transaction and shares the story's row lock, so it cannot overlap a change of
-- the story's languages; manual marked words carry the text language
-- (docs/product/features/stories-editions.md ED4, ED5, ED10).
-- Rollback plan: re-run the function from supabase/migrations/20261223090000_alter_fc_stories_save_chapter_content_changed_rows.sql
-- (only after story_glossary_terms.language_id is nullable again or dropped); no data changes.

CREATE OR REPLACE FUNCTION public.fc_stories_save_chapter_content(p_chapter_id uuid, p_blocks jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
  v_text_language smallint;
  v_block jsonb;
  v_position bigint;
  v_id uuid;
  v_kind text;
  v_text text;
  v_marks jsonb;
  v_mark jsonb;
  v_asset uuid;
  v_caption text;
  v_ids uuid[] := '{}';
  v_translation text;
  v_translations jsonb;
  v_language text;
  v_value jsonb;
  v_languages text[];
  v_translated text[] := '{}';
  v_term jsonb;
  v_term_id uuid;
  v_term_ids uuid[] := '{}';
  v_start integer;
  v_length integer;
  v_ranges int4range[];
  v_range int4range;
  v_meaning text;
  v_meanings jsonb;
  v_images integer := 0;
  v_words integer := 0;
  v_deck_terms integer;
  v_max_chars integer := public.fc_stories_get_limit('stories.max_paragraph_chars', 5000);
  v_max_images integer := public.fc_stories_get_limit('stories.max_images', 30);
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  -- The story row is the lock of everything that decides its editions (ED4): fc_stories_save_story holds it while it changes the
  -- languages, a write to a chapter shares it. Without it each side rebuilds the editions without seeing the other. Story first,
  -- then chapter, as fc_stories_delete_chapter and fc_stories_move_chapter do.
  perform 1 from public.stories s join public.story_chapters c on c.story_id = s.id where c.id = p_chapter_id for share of s;
  select c.* into v_chapter from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_chapter_id and c.deleted_at is null and s.deleted_at is null for update of c;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  v_languages := array(select l.language_id::text from public.story_translation_languages l where l.story_id = v_chapter.story_id);
  select s.text_language_id into v_text_language from public.stories s where s.id = v_chapter.story_id;
  if jsonb_typeof(p_blocks) is distinct from 'array' then
    raise exception 'blocks must be a JSON array' using errcode = '22023';
  end if;
  if v_chapter.status = 'published' and jsonb_array_length(p_blocks) = 0 then
    raise exception 'a published chapter needs at least one block' using errcode = '23514';
  end if;

  for v_block, v_position in select e.value, e.ordinality from jsonb_array_elements(p_blocks) with ordinality as e loop
    v_id := nullif(v_block ->> 'id', '')::uuid;
    v_kind := v_block ->> 'kind';
    if v_id is null or v_id = any (v_ids) then
      raise exception 'block % needs its own id', v_position using errcode = '22023';
    end if;
    v_ids := v_ids || v_id;
    if exists (select 1 from public.story_paragraphs p where p.id = v_id and p.chapter_id <> p_chapter_id) then
      raise exception 'block % belongs to another chapter', v_position using errcode = '22023';
    end if;
    if v_kind is null or v_kind not in ('text', 'heading', 'quote', 'image', 'divider') then
      raise exception 'block % has an unknown kind', v_position using errcode = '22023';
    end if;

    if v_kind in ('text', 'heading', 'quote') then
      v_text := v_block ->> 'text';
      v_marks := coalesce(v_block -> 'marks', '[]'::jsonb);
      if v_text is null or char_length(btrim(v_text)) = 0 or char_length(v_text) > v_max_chars then
        raise exception 'block % needs 1 to % characters of text', v_position, v_max_chars using errcode = '22023';
      end if;
      if jsonb_typeof(v_marks) <> 'array' then
        raise exception 'block % has marks that are not a list', v_position using errcode = '22023';
      end if;
      for v_mark in select m.value from jsonb_array_elements(v_marks) as m loop
        if (v_mark ->> 'type') is null or (v_mark ->> 'type') not in ('bold', 'italic')
          or jsonb_typeof(v_mark -> 'start') <> 'number' or jsonb_typeof(v_mark -> 'length') <> 'number'
          or (v_mark ->> 'start')::numeric < 0 or (v_mark ->> 'length')::numeric < 1
          or (v_mark ->> 'start')::numeric + (v_mark ->> 'length')::numeric > char_length(v_text) then
          raise exception 'block % has a mark outside its text', v_position using errcode = '22023';
        end if;
      end loop;
      v_words := v_words + coalesce(array_length(regexp_split_to_array(btrim(v_text), '\s+'), 1), 0);
      -- Only a changed row is written: every written row is downloaded again by the devices that have the story.
      insert into public.story_paragraphs (id, chapter_id, "position", kind, body, asset_id, caption, deleted_at)
      values (v_id, p_chapter_id, v_position, v_kind, jsonb_build_object('text', v_text, 'marks', v_marks), null, null, null)
      on conflict (id) do update set "position" = excluded."position", kind = excluded.kind, body = excluded.body,
        asset_id = null, caption = null, deleted_at = null
      where (story_paragraphs."position", story_paragraphs.kind, story_paragraphs.body, story_paragraphs.asset_id, story_paragraphs.caption, story_paragraphs.deleted_at)
        is distinct from (excluded."position", excluded.kind, excluded.body, excluded.asset_id, excluded.caption, null::timestamptz);
      -- STY-50, STY-73: optional plain-text translations keyed by the story's language ids; an empty or missing one clears it.
      -- The old single "translation" key is refused, so an editor tab from before the change cannot clear translations by mistake.
      if v_block ? 'translation' then
        raise exception 'block % uses the old translation key', v_position using errcode = '22023';
      end if;
      v_translations := coalesce(v_block -> 'translations', '{}'::jsonb);
      if jsonb_typeof(v_translations) <> 'object' then
        raise exception 'block % has translations that are not an object', v_position using errcode = '22023';
      end if;
      for v_language, v_value in select e.key, e.value from jsonb_each(v_translations) as e loop
        if not (v_language = any (v_languages)) or jsonb_typeof(v_value) <> 'string' then
          raise exception 'block % has a translation in a language the story does not have', v_position using errcode = '22023';
        end if;
        v_translation := nullif(btrim(v_value #>> '{}'), '');
        continue when v_translation is null;
        if char_length(v_translation) > v_max_chars then
          raise exception 'block % has a translation longer than % characters', v_position, v_max_chars using errcode = '22023';
        end if;
        insert into public.story_paragraph_translations (paragraph_id, chapter_id, language_id, body, deleted_at)
        values (v_id, p_chapter_id, v_language::smallint, v_translation, null)
        on conflict (paragraph_id, language_id) do update set chapter_id = excluded.chapter_id, body = excluded.body, deleted_at = null
        where public.story_paragraph_translations.body is distinct from excluded.body
          or public.story_paragraph_translations.deleted_at is not null;
        v_translated := v_translated || (v_id::text || ':' || v_language);
      end loop;
      -- STY-60: the block's manual marked words; ranges inside the text, not overlapping, each with a meaning. The editor shifts them as
      -- the text changes and flags those an edit touched (STY-61, needs_review).
      if jsonb_typeof(coalesce(v_block -> 'terms', '[]'::jsonb)) <> 'array' then
        raise exception 'block % has terms that are not a list', v_position using errcode = '22023';
      end if;
      v_ranges := '{}';
      for v_term in select e.value from jsonb_array_elements(coalesce(v_block -> 'terms', '[]'::jsonb)) as e loop
        v_term_id := nullif(v_term ->> 'id', '')::uuid;
        if v_term_id is null or v_term_id = any (v_term_ids)
          or exists (select 1 from public.story_glossary_terms g where g.id = v_term_id and (g.paragraph_id <> v_id or g.source <> 'manual')) then
          raise exception 'block % has a term without its own id', v_position using errcode = '22023';
        end if;
        if jsonb_typeof(v_term -> 'start') <> 'number' or jsonb_typeof(v_term -> 'length') <> 'number' then
          raise exception 'block % has a term without a range', v_position using errcode = '22023';
        end if;
        v_start := (v_term ->> 'start')::integer;
        v_length := (v_term ->> 'length')::integer;
        if v_start < 0 or v_length < 1 or v_start + v_length > char_length(v_text) then
          raise exception 'block % has a term outside its text', v_position using errcode = '22023';
        end if;
        v_range := int4range(v_start, v_start + v_length);
        if v_range && any (v_ranges) then
          raise exception 'block % has overlapping terms', v_position using errcode = '22023';
        end if;
        v_ranges := v_ranges || v_range;
        -- STY-76: one meaning per story language, 1 to 500 characters, at least one; the old single "meaning" key is refused.
        if v_term ? 'meaning' or jsonb_typeof(coalesce(v_term -> 'meanings', 'null'::jsonb)) <> 'object' then
          raise exception 'block % has a term without meanings', v_position using errcode = '22023';
        end if;
        v_meanings := '{}'::jsonb;
        for v_language, v_value in select e.key, e.value from jsonb_each(v_term -> 'meanings') as e loop
          if not (v_language = any (v_languages)) or jsonb_typeof(v_value) <> 'string' then
            raise exception 'block % has a term meaning in a language the story does not have', v_position using errcode = '22023';
          end if;
          v_meaning := btrim(v_value #>> '{}');
          continue when v_meaning = '';
          if char_length(v_meaning) > 500 then
            raise exception 'block % has a term meaning longer than 500 characters', v_position using errcode = '22023';
          end if;
          v_meanings := v_meanings || jsonb_build_object(v_language, v_meaning);
        end loop;
        if v_meanings = '{}'::jsonb then
          raise exception 'block % has a term without a meaning', v_position using errcode = '22023';
        end if;
        v_term_ids := v_term_ids || v_term_id;
        insert into public.story_glossary_terms (id, paragraph_id, chapter_id, language_id, start_offset, char_count, source, meanings, transcription,
          part_of_speech_id, lemma, note, needs_review, deleted_at)
        values (v_term_id, v_id, p_chapter_id, v_text_language, v_start, v_length, 'manual', v_meanings, nullif(btrim(coalesce(v_term ->> 'transcription', '')), ''),
          nullif(v_term ->> 'part_of_speech_id', '')::smallint, nullif(btrim(coalesce(v_term ->> 'lemma', '')), ''),
          nullif(btrim(coalesce(v_term ->> 'note', '')), ''), coalesce((v_term ->> 'needs_review')::boolean, false), null)
        on conflict (id) do update set start_offset = excluded.start_offset, char_count = excluded.char_count, meanings = excluded.meanings,
          transcription = excluded.transcription, part_of_speech_id = excluded.part_of_speech_id, lemma = excluded.lemma, note = excluded.note,
          needs_review = excluded.needs_review, deleted_at = null
        where (story_glossary_terms.start_offset, story_glossary_terms.char_count, story_glossary_terms.meanings, story_glossary_terms.transcription,
          story_glossary_terms.part_of_speech_id, story_glossary_terms.lemma, story_glossary_terms.note, story_glossary_terms.needs_review, story_glossary_terms.deleted_at)
          is distinct from (excluded.start_offset, excluded.char_count, excluded.meanings, excluded.transcription,
          excluded.part_of_speech_id, excluded.lemma, excluded.note, excluded.needs_review, null::timestamptz);
      end loop;
      continue;
    end if;

    if v_kind = 'image' then
      v_asset := nullif(v_block ->> 'asset_id', '')::uuid;
      v_caption := nullif(btrim(coalesce(v_block ->> 'caption', '')), '');
      if v_asset is null then
        raise exception 'block % needs an image', v_position using errcode = '22023';
      end if;
      perform public.fc_stories_assert_story_image(v_asset, v_chapter.status = 'published');
      v_images := v_images + 1;
      if v_images > v_max_images then
        raise exception 'a chapter can have at most % images', v_max_images using errcode = '23514';
      end if;
      if char_length(coalesce(v_caption, '')) > 300 then
        raise exception 'block % has a caption longer than 300 characters', v_position using errcode = '22023';
      end if;
      insert into public.story_paragraphs (id, chapter_id, "position", kind, body, asset_id, caption, deleted_at)
      values (v_id, p_chapter_id, v_position, 'image', null, v_asset, v_caption, null)
      on conflict (id) do update set "position" = excluded."position", kind = excluded.kind, body = null,
        asset_id = excluded.asset_id, caption = excluded.caption, deleted_at = null
      where (story_paragraphs."position", story_paragraphs.kind, story_paragraphs.body, story_paragraphs.asset_id, story_paragraphs.caption, story_paragraphs.deleted_at)
        is distinct from (excluded."position", excluded.kind, excluded.body, excluded.asset_id, excluded.caption, null::timestamptz);
      continue;
    end if;

    insert into public.story_paragraphs (id, chapter_id, "position", kind, body, asset_id, caption, deleted_at)
    values (v_id, p_chapter_id, v_position, 'divider', null, null, null, null)
    on conflict (id) do update set "position" = excluded."position", kind = excluded.kind, body = null,
      asset_id = null, caption = null, deleted_at = null
    where (story_paragraphs."position", story_paragraphs.kind, story_paragraphs.body, story_paragraphs.asset_id, story_paragraphs.caption, story_paragraphs.deleted_at)
      is distinct from (excluded."position", excluded.kind, excluded.body, excluded.asset_id, excluded.caption, null::timestamptz);
  end loop;

  -- ST10: blocks left out are soft-deleted, so the comments and reading positions anchored to them survive.
  update public.story_paragraphs p set deleted_at = now()
  where p.chapter_id = p_chapter_id and p.deleted_at is null and not (p.id = any (v_ids));
  update public.story_paragraph_translations t set deleted_at = now()
  where t.chapter_id = p_chapter_id and t.deleted_at is null and not ((t.paragraph_id::text || ':' || t.language_id::text) = any (v_translated));
  update public.story_glossary_terms g set deleted_at = now()
  where g.chapter_id = p_chapter_id and g.source = 'manual' and g.deleted_at is null and not (g.id = any (v_term_ids));
  update public.story_chapters set word_count = v_words, updated_at = now() where id = p_chapter_id;
  -- STY-56: the new text is matched against the linked decks at once, so the editor previews the result before publishing (AC-ST09).
  v_deck_terms := private.fc_stories_match_chapter_terms(p_chapter_id);
  -- ED4, ED5: the read model follows in the same transaction; an edition whose document did not change is not written.
  perform private.fc_stories_rebuild_chapter_editions(p_chapter_id);
  perform public.fc_admin_write_audit('content.story_chapter_content_saved', 'story_chapter', p_chapter_id::text,
    null, jsonb_build_object('blocks', cardinality(v_ids), 'words', v_words, 'translated', cardinality(v_translated), 'terms', cardinality(v_term_ids),
      'deck_terms', v_deck_terms));
  return jsonb_build_object('blocks', cardinality(v_ids), 'words', v_words, 'translated', cardinality(v_translated), 'terms', cardinality(v_term_ids),
    'deck_terms', v_deck_terms);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_save_chapter_content(p_chapter_id uuid, p_blocks jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_save_chapter_content(p_chapter_id uuid, p_blocks jsonb) TO authenticated;

comment on function public.fc_stories_save_chapter_content(p_chapter_id uuid, p_blocks jsonb) is '
domain: stories
primary_entity: story_paragraph
purpose: Replace the blocks of a chapter with their translations and manual marked words, keeping ids stable, writing only the rows that changed and soft-deleting the blocks left out, then match the linked decks again and rebuild the chapter''s editions (ST9, ST10, STY-06, STY-50, STY-56, STY-60, STY-61, STY-73, STY-76, ED4)
reads: story_translation_languages, stories, story_chapters, story_paragraphs, story_paragraph_translations, story_glossary_terms, story_decks, curated_decks, curated_cards, languages, media_assets, app_settings
writes: story_paragraphs, story_paragraph_translations, story_glossary_terms, story_chapters, story_chapter_editions, admin_audit_logs
access: authenticated (content editor)
sync_impact: story_content, story_reading
';
