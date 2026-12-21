-- Create (p_id null) or update a story and its tags (ST1, STY-05) (docs/product/features/stories.md, WBS 21.1).

CREATE OR REPLACE FUNCTION public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint, p_translation_language_id smallint, p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := p_id;
  v_new boolean := p_id is null;
  v_status text := 'draft';
begin
  perform public.fc_accounts_assert_content_editor();
  if not v_new then
    select s.status into v_status from public.stories s where s.id = p_id and s.deleted_at is null for update;
    if not found then
      raise exception 'unknown story' using errcode = '22023';
    end if;
  end if;
  if p_cover_asset_id is not null then
    -- Learners already see a published story, so its new cover must be published too.
    perform public.fc_stories_assert_story_image(p_cover_asset_id, v_status = 'published');
  end if;
  if v_status = 'published' and p_cover_asset_id is null then
    raise exception 'a published story needs a cover' using errcode = '23514';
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
  if v_new then
    insert into public.stories (title, description, cover_asset_id, text_language_id, translation_language_id, level_tag_id, is_learnable, is_completed, created_by)
    values (btrim(p_title), btrim(coalesce(p_description, '')), p_cover_asset_id, p_text_language_id, p_translation_language_id, p_level_tag_id,
            coalesce(p_is_learnable, false), coalesce(p_is_completed, false), (select auth.uid()))
    returning id into v_id;
  end if;
  if not v_new then
    update public.stories
    set title = btrim(p_title), description = btrim(coalesce(p_description, '')), cover_asset_id = p_cover_asset_id,
        text_language_id = p_text_language_id, translation_language_id = p_translation_language_id, level_tag_id = p_level_tag_id,
        is_learnable = coalesce(p_is_learnable, false), is_completed = coalesce(p_is_completed, false)
    where id = p_id;
  end if;
  delete from public.story_tags where story_id = v_id;
  insert into public.story_tags (story_id, tag_id) select v_id, t from unnest(coalesce(p_tag_ids, '{}'::uuid[])) as t on conflict do nothing;
  perform public.fc_admin_write_audit(case when v_new then 'content.story_created' else 'content.story_updated' end, 'story', v_id::text);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint, p_translation_language_id smallint, p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint, p_translation_language_id smallint, p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) TO authenticated;

comment on function public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint, p_translation_language_id smallint, p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) is '
domain: stories
primary_entity: story
purpose: Create (p_id null) or update a story and its tags (ST1, STY-05)
reads: stories, content_tags, media_assets
writes: stories, story_tags, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue
';
