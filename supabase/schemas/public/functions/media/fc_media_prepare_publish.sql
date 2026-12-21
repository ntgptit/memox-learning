CREATE OR REPLACE FUNCTION public.fc_media_prepare_publish(p_actor uuid, p_id uuid) RETURNS TABLE(object_path text, mime_type text, already_published boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_asset public.media_assets;
begin
  perform public.fc_media_assert_media_actor(p_actor);
  select * into v_asset from public.media_assets a where a.id = p_id;
  if not found then
    raise exception 'unknown media' using errcode = '22023';
  end if;
  if v_asset.owner_user_id is not null or v_asset.owner_org_id is not null then
    raise exception 'a personal file cannot be published' using errcode = '42501';
  end if;
  return query select v_asset.object_path, v_asset.mime_type, v_asset.status = 'published';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_prepare_publish(p_actor uuid, p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_prepare_publish(p_actor uuid, p_id uuid) TO service_role;

comment on function public.fc_media_prepare_publish(p_actor uuid, p_id uuid) is '
domain: media
primary_entity: publish
purpose: Prepare publish
reads: media_assets
writes: none
access: service_role
sync_impact: none
';
