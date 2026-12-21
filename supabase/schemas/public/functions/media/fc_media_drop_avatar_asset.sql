CREATE OR REPLACE FUNCTION public.fc_media_drop_avatar_asset(p_asset uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_path text;
begin
  delete from public.media_assets where id = p_asset and purpose = 'avatar' returning object_path into v_path;
  if v_path is not null then
    insert into public.media_cleanup_tasks (kind, object_key) values ('delete_private_object', v_path);
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_drop_avatar_asset(p_asset uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_media_drop_avatar_asset(p_asset uuid) is '
domain: media
primary_entity: avatar_asset
purpose: Drop avatar asset
reads: media_assets
writes: media_assets
access: internal
sync_impact: none
';
