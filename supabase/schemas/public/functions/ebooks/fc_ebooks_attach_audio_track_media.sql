CREATE OR REPLACE FUNCTION public.fc_ebooks_attach_audio_track_media(
  p_ebook_id uuid,
  p_track_key text,
  p_media_asset_id uuid,
  p_duration_ms integer
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_track_key text := btrim(coalesce(p_track_key, ''));
  v_track public.ebook_audio_tracks;
  v_media public.media_assets;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_ebook_id is null or v_track_key = '' then
    raise exception 'ebook_id and track_key are required' using errcode = '22023';
  end if;

  select * into v_track
  from public.ebook_audio_tracks t
  where t.ebook_id = p_ebook_id and t.track_key = v_track_key
  for update;
  if not found then
    raise exception 'unknown audio track slot' using errcode = '22023';
  end if;

  if p_media_asset_id is null then
    update public.ebook_audio_tracks
    set media_asset_id = null,
        duration_ms = null,
        status = 'pending',
        updated_by = (select auth.uid())
    where id = v_track.id;
    return v_track.id;
  end if;

  if p_duration_ms is not null and p_duration_ms <= 0 then
    raise exception 'duration_ms must be positive' using errcode = '22023';
  end if;

  select * into v_media
  from public.media_assets ma
  where ma.id = p_media_asset_id
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
  for share;
  if not found then
    raise exception 'audio media must be a system asset' using errcode = '23514';
  end if;
  if v_media.status::text <> 'published' then
    raise exception 'audio media must be published before attaching' using errcode = '23514';
  end if;
  if v_media.kind::text <> 'audio' and coalesce(v_media.mime_type, '') not like 'audio/%' then
    raise exception 'attached media must be an audio asset' using errcode = '23514';
  end if;

  update public.ebook_audio_tracks
  set media_asset_id = p_media_asset_id,
      duration_ms = p_duration_ms,
      status = 'published',
      updated_by = (select auth.uid())
  where id = v_track.id;

  return v_track.id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_attach_audio_track_media(p_ebook_id uuid, p_track_key text, p_media_asset_id uuid, p_duration_ms integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_attach_audio_track_media(p_ebook_id uuid, p_track_key text, p_media_asset_id uuid, p_duration_ms integer) TO authenticated;

comment on function public.fc_ebooks_attach_audio_track_media(p_ebook_id uuid, p_track_key text, p_media_asset_id uuid, p_duration_ms integer) is '
domain: ebooks
primary_entity: ebook_audio_track
purpose: Plug-and-play attach or detach a published system audio asset to an ebook audio track slot without touching immutable chapter revisions
reads: ebook_audio_tracks, media_assets
writes: ebook_audio_tracks
access: authenticated (content editor)
sync_impact: ebook_content
';
