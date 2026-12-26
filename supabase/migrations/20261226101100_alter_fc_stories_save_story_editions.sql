-- Saving a story rebuilds its editions when its languages or its text language change; a new translation language is written as
-- published, so readers see it at once as before (docs/product/features/stories-editions.md ED4, ED7, ED10).
-- Rollback plan: re-run fc_stories_save_story from supabase/migrations/20261213141000_alter_fc_stories_permission_gates.sql; no data changes.

CREATE OR REPLACE FUNCTION public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint, p_translation_language_ids smallint[], p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := p_id;
  v_new boolean := p_id is null;
  v_status text := 'draft';
  v_languages smallint[] := coalesce(p_translation_language_ids, '{}');
  v_before smallint[] := '{}';
  v_text_before smallint;
  v_removed smallint[];
  v_language smallint;
  v_chapter uuid;
  v_max_languages integer := public.fc_stories_get_limit('stories.max_translation_languages', 3);
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if not v_new then
    select s.status, s.text_language_id into v_status, v_text_before from public.stories s where s.id = p_id and s.deleted_at is null for update;
    if not found then
      raise exception 'unknown story' using errcode = '22023';
    end if;
  end if;
  if p_cover_asset_id is not null then
    -- Learners already see a published story, so its new cover must be published too.
    perform public.fc_stories_assert_story_image(p_cover_asset_id, v_status = 'published');
  end if;
  if p_level_tag_id is not null and not exists (
    select 1 from public.content_tags t where t.id = p_level_tag_id and t.kind = 'level' and t.archived_at is null
  ) then
    raise exception 'unknown or archived level tag' using errcode = '23503';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_tag_ids, '{}'::uuid[])) as x(tag_id)
    where not exists (select 1 from public.content_tags t where t.id = x.tag_id and t.archived_at is null)
  ) then
    raise exception 'unknown or archived tag' using errcode = '23503';
  end if;
  -- STY-70: an ordered list of distinct languages, none the text language, at most the limit; a learnable story needs one.
  if array_position(v_languages, null) is not null or cardinality(v_languages) <> (select count(distinct l) from unnest(v_languages) as l) then
    raise exception 'each translation language is listed once' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_languages) as x(id) where not exists (select 1 from public.languages l where l.id = x.id)) then
    raise exception 'unknown translation language' using errcode = '23503';
  end if;
  if p_text_language_id = any (v_languages) then
    raise exception 'a translation language differs from the text language' using errcode = '23514';
  end if;
  if cardinality(v_languages) > v_max_languages then
    raise exception 'a story has at most % translation languages', v_max_languages using errcode = '23514';
  end if;
  if coalesce(p_is_learnable, false) and cardinality(v_languages) = 0 then
    raise exception 'a learnable story needs a translation language' using errcode = '23514';
  end if;
  if not v_new then
    select coalesce(array_agg(l.language_id order by l."position"), '{}') into v_before from public.story_translation_languages l where l.story_id = p_id;
  end if;
  if v_new then
    insert into public.stories (title, description, cover_asset_id, text_language_id, level_tag_id, is_learnable, is_completed, created_by)
    values (btrim(p_title), btrim(coalesce(p_description, '')), p_cover_asset_id, p_text_language_id, p_level_tag_id,
            coalesce(p_is_learnable, false), coalesce(p_is_completed, false), (select auth.uid()))
    returning id into v_id;
  end if;
  if not v_new then
    update public.stories
    set title = btrim(p_title), description = btrim(coalesce(p_description, '')), cover_asset_id = p_cover_asset_id,
        text_language_id = p_text_language_id, level_tag_id = p_level_tag_id,
        is_learnable = coalesce(p_is_learnable, false), is_completed = coalesce(p_is_completed, false)
    where id = p_id;
  end if;
  delete from public.story_tags where story_id = v_id;
  insert into public.story_tags (story_id, tag_id) select v_id, t from unnest(coalesce(p_tag_ids, '{}'::uuid[])) as t on conflict do nothing;
  -- STY-72: a removed language takes its translations and its decks with it.
  v_removed := array(select unnest(v_before) except select unnest(v_languages));
  foreach v_language in array v_removed loop
    perform private.fc_stories_delete_translation_language(v_id, v_language);
  end loop;
  if v_before is distinct from v_languages then
    -- Move the kept rows out of the way first, so a reorder does not hit story_translation_languages_story_id_position_key.
    update public.story_translation_languages set "position" = "position" + 1000 where story_id = v_id;
    delete from public.story_translation_languages where story_id = v_id and not (language_id = any (v_languages));
    -- A new language is shown to readers at once, as before editions; the draft state of STY-91 comes with its editor control.
    insert into public.story_translation_languages (story_id, language_id, "position", status)
    select v_id, x.id, x.ordinality, 'published' from unnest(v_languages) with ordinality as x(id, ordinality)
    on conflict (story_id, language_id) do update set "position" = excluded."position";
  end if;
  if cardinality(v_removed) > 0 then
    for v_chapter in select c.id from public.story_chapters c where c.story_id = v_id and c.deleted_at is null loop
      perform private.fc_stories_match_chapter_terms(v_chapter);
    end loop;
  end if;
  if not v_new and v_text_before is distinct from p_text_language_id then
    -- ED10: the marked words sit on the original text, so they follow its language.
    update public.story_glossary_terms g set language_id = p_text_language_id
    from public.story_chapters c
    where c.id = g.chapter_id and c.story_id = v_id and g.language_id = v_text_before;
  end if;
  -- ED4: the editions exist per language, so a change of the languages or of the text language rebuilds the story's read model.
  if not v_new and (v_before is distinct from v_languages or v_text_before is distinct from p_text_language_id) then
    perform private.fc_stories_rebuild_story_editions(v_id);
  end if;
  perform public.fc_admin_write_audit(case when v_new then 'content.story_created' else 'content.story_updated' end, 'story', v_id::text,
    case when v_new then null else jsonb_build_object('translation_language_ids', to_jsonb(v_before)) end,
    jsonb_build_object('translation_language_ids', to_jsonb(v_languages)));
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint, p_translation_language_ids smallint[], p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint, p_translation_language_ids smallint[], p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) TO authenticated;

comment on function public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint, p_translation_language_ids smallint[], p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) is '
domain: stories
primary_entity: story
purpose: Create (p_id null) or update a story, its tags and its ordered translation languages, and rebuild its editions when the languages change (ST1, STY-05, STY-70..STY-72, ED4)
reads: stories, content_tags, media_assets, languages, story_translation_languages, story_chapters
writes: stories, story_tags, story_translation_languages, story_paragraph_translations, story_decks, story_glossary_terms, story_chapter_editions, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue, story_reading
';
