CREATE OR REPLACE FUNCTION public.fc_accounts_set_my_avatar(p_asset uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_old uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  if not exists (select 1 from public.media_assets a where a.id = p_asset and a.owner_user_id = v_user and a.purpose = 'avatar') then
    raise exception 'that file is not one of your uploaded pictures' using errcode = '42501';
  end if;
  select ua.asset_id into v_old from public.user_avatars ua where ua.user_id = v_user for update;
  if v_old = p_asset then
    return p_asset;
  end if;
  insert into public.user_avatars (user_id, asset_id) values (v_user, p_asset)
  on conflict (user_id) do update set asset_id = excluded.asset_id, updated_at = now();
  if v_old is not null then
    perform public.fc_media_drop_avatar_asset(v_old);
  end if;
  return p_asset;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_set_my_avatar(p_asset uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_set_my_avatar(p_asset uuid) TO authenticated;

comment on function public.fc_accounts_set_my_avatar(p_asset uuid) is '
domain: accounts
primary_entity: my_avatar
purpose: Set my avatar
reads: media_assets, user_avatars
writes: none
access: authenticated
sync_impact: none
';
