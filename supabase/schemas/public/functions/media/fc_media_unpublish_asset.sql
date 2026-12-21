CREATE OR REPLACE FUNCTION public.fc_media_unpublish_asset(p_actor uuid, p_id uuid) RETURNS TABLE(task_id bigint, kind text, object_key text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_asset public.media_assets;
begin
  perform public.fc_media_assert_media_actor(p_actor);
  select * into v_asset from public.media_assets a where a.id = p_id for update;
  if not found then
    raise exception 'unknown media' using errcode = '22023';
  end if;
  if v_asset.status <> 'published' then
    return;
  end if;
  if public.fc_exams_check_media_in_use(p_id) then
    raise exception 'a published exam, or an attempt learners review, uses this file' using errcode = '23514';
  end if;
  if public.fc_stories_check_media_in_use(p_id) then
    raise exception 'a published story shows this file' using errcode = '23514';
  end if;
  if public.fc_ebooks_check_media_in_use(p_id) then
    raise exception 'a published ebook, audio track, or revision learners review, uses this file' using errcode = '23514';
  end if;
  update public.media_assets set status = 'draft', published_at = null where id = p_id;
  insert into public.media_cleanup_tasks (kind, object_key) values ('delete_public_object', v_asset.object_path), ('purge_cdn', v_asset.object_path);
  perform public.fc_admin_write_audit_as(p_actor, 'content.media_unpublished', 'media_asset', p_id::text);
  return query select t.id, t.kind, t.object_key from public.media_cleanup_tasks t
    where t.done_at is null and t.object_key = v_asset.object_path;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_unpublish_asset(p_actor uuid, p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_unpublish_asset(p_actor uuid, p_id uuid) TO service_role;

comment on function public.fc_media_unpublish_asset(p_actor uuid, p_id uuid) is '
domain: media
primary_entity: asset
purpose: Unpublish asset
reads: media_assets, media_cleanup_tasks, stories, story_chapters, story_paragraphs, ebook_series, ebooks, ebook_chapters, ebook_chapter_revisions, ebook_audio_tracks, user_ebook_answers
writes: media_assets
access: service_role
sync_impact: none
';
