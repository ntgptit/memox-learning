CREATE OR REPLACE FUNCTION public.fc_media_purge_avatar_media(p_user uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_path text;
begin
  delete from public.user_avatars where user_id = p_user;
  for v_path in delete from public.media_assets where owner_user_id = p_user and purpose = 'avatar' returning object_path loop
    insert into public.media_cleanup_tasks (kind, object_key) values ('delete_private_object', v_path);
  end loop;
  delete from public.media_uploads where owner_user_id = p_user and purpose = 'avatar';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_purge_avatar_media(p_user uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_media_purge_avatar_media(p_user uuid) is '
domain: media
primary_entity: avatar_media
purpose: Purge avatar media
reads: user_avatars, media_assets, media_uploads
writes: user_avatars, media_assets, media_uploads
access: internal
sync_impact: none
';
