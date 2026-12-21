CREATE OR REPLACE FUNCTION public.fc_accounts_attach_provider_avatar_service(p_actor uuid, p_asset uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not exists (select 1 from public.media_assets a where a.id = p_asset and a.owner_user_id = p_actor and a.purpose = 'avatar') then
    raise exception 'that file is not one of this user''s uploaded pictures' using errcode = '42501';
  end if;
  insert into public.user_avatars (user_id, asset_id) values (p_actor, p_asset)
  on conflict (user_id) do nothing;
  if found then
    return true;
  end if;
  if not exists (select 1 from public.user_avatars ua where ua.user_id = p_actor and ua.asset_id = p_asset) then
    perform public.fc_media_drop_avatar_asset(p_asset);
  end if;
  return false;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_attach_provider_avatar_service(p_actor uuid, p_asset uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_attach_provider_avatar_service(p_actor uuid, p_asset uuid) TO service_role;

comment on function public.fc_accounts_attach_provider_avatar_service(p_actor uuid, p_asset uuid) is '
domain: accounts
primary_entity: provider_avatar
purpose: Attach an imported Google picture when the user has none; drop it otherwise
reads: media_assets, user_avatars
writes: user_avatars, media_assets, media_cleanup_tasks
access: service_role
sync_impact: none
';
