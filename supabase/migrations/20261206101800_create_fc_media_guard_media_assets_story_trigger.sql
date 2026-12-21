-- Keep a media asset published while a published story shows it (stories.md ST4, WBS 21.1).

CREATE OR REPLACE FUNCTION private.fc_media_guard_media_assets_story_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if old.status = 'published' and (tg_op = 'DELETE' or new.status <> 'published') and public.fc_stories_check_media_in_use(old.id) then
    raise exception 'a published story shows this file' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_media_guard_media_assets_story_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_media_guard_media_assets_story_trigger() is '
domain: media
primary_entity: media_assets_story
purpose: Trigger: keep a media asset published while a published story shows it
reads: stories, story_chapters, story_paragraphs
writes: none
access: trigger
sync_impact: none
';

CREATE TRIGGER media_assets_story_guard BEFORE DELETE OR UPDATE OF status ON public.media_assets FOR EACH ROW EXECUTE FUNCTION private.fc_media_guard_media_assets_story_trigger();
