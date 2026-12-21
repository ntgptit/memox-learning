-- A linked deck may go to any of the story's translation languages (WBS 25.1; stories-multilingual.md STY-77).

CREATE OR REPLACE FUNCTION public.fc_stories_set_story_decks(p_story_id uuid, p_deck_ids uuid[]) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_story public.stories;
  v_ids uuid[] := coalesce(p_deck_ids, '{}');
  v_before jsonb;
  v_chapter uuid;
  v_terms integer := 0;
  v_max_decks integer := public.fc_stories_get_limit('stories.max_decks', 10);
begin
  perform public.fc_accounts_assert_content_editor();
  select * into v_story from public.stories s where s.id = p_story_id and s.deleted_at is null for update;
  if not found then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  if cardinality(v_ids) > 0 and not v_story.is_learnable then
    raise exception 'only a learnable story links decks' using errcode = '23514';
  end if;
  if cardinality(v_ids) > v_max_decks then
    raise exception 'a story can link at most % decks', v_max_decks using errcode = '23514';
  end if;
  if array_position(v_ids, null) is not null or cardinality(v_ids) <> (select count(distinct d) from unnest(v_ids) as d) then
    raise exception 'each deck is linked once' using errcode = '22023';
  end if;
  -- STY-55, STY-77: published decks whose cards go from the story's text language to one of its translation languages.
  if exists (select 1 from unnest(v_ids) as d(id) where not exists (
    select 1 from public.curated_decks cd where cd.id = d.id and cd.status = 'published'
      and cd.first_language_id = v_story.text_language_id
      and cd.second_language_id in (select l.language_id from public.story_translation_languages l where l.story_id = p_story_id))) then
    raise exception 'a linked deck must be published and go from the story''s language to one of its translation languages' using errcode = '23514';
  end if;

  select coalesce(jsonb_agg(sd.curated_deck_id order by sd."position"), '[]'::jsonb) into v_before from public.story_decks sd where sd.story_id = p_story_id;
  delete from public.story_decks sd where sd.story_id = p_story_id and not (sd.curated_deck_id = any (v_ids));
  insert into public.story_decks (story_id, curated_deck_id, "position")
  select p_story_id, d.id, d.ordinality from unnest(v_ids) with ordinality as d(id, ordinality)
  on conflict (story_id, curated_deck_id) do update set "position" = excluded."position"
  where public.story_decks."position" <> excluded."position";
  -- STY-56: the server marks the matches again whenever the linked decks change.
  for v_chapter in select c.id from public.story_chapters c where c.story_id = p_story_id and c.deleted_at is null loop
    v_terms := v_terms + private.fc_stories_match_chapter_terms(v_chapter);
  end loop;
  perform public.fc_admin_write_audit('content.story_decks_changed', 'story', p_story_id::text,
    jsonb_build_object('deck_ids', v_before), jsonb_build_object('deck_ids', to_jsonb(v_ids), 'terms', v_terms));
  return jsonb_build_object('decks', cardinality(v_ids), 'terms', v_terms);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_set_story_decks(p_story_id uuid, p_deck_ids uuid[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_set_story_decks(p_story_id uuid, p_deck_ids uuid[]) TO authenticated;

comment on function public.fc_stories_set_story_decks(p_story_id uuid, p_deck_ids uuid[]) is '
domain: stories
primary_entity: story_deck
purpose: Replace the curated decks linked to a learnable story, in order, and mark their matches in every chapter again; returns the deck and term counts (STY-55, STY-56)
reads: stories, story_translation_languages, curated_decks, curated_cards, story_decks, story_chapters, story_paragraphs, story_glossary_terms, languages, app_settings
writes: story_decks, story_glossary_terms, admin_audit_logs
access: authenticated (content editor)
sync_impact: story_content
';
