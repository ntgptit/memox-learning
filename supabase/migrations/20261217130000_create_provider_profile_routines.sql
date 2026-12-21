-- Google sign-in: fill the display name and the profile picture only when the account has none (docs/product/features/2026-12-17-google-sign-in-design.md).

CREATE OR REPLACE FUNCTION public.fc_accounts_fill_my_profile_from_provider() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_name text;
  v_filled boolean := false;
begin
  perform public.fc_accounts_assert_signed_in();
  select btrim(left(coalesce(nullif(btrim(i.identity_data->>'full_name'), ''), nullif(btrim(i.identity_data->>'name'), '')), 60))
    into v_name
  from auth.identities i
  where i.user_id = v_user and i.provider = 'google'
  order by i.id
  limit 1;
  if v_name is not null and v_name <> '' then
    insert into public.user_profiles (user_id, display_name) values (v_user, v_name)
    on conflict (user_id) do nothing;
    v_filled := found;
  end if;
  return jsonb_build_object(
    'display_name', (select p.display_name from public.user_profiles p where p.user_id = v_user),
    'filled', v_filled
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_fill_my_profile_from_provider() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_fill_my_profile_from_provider() TO authenticated;

comment on function public.fc_accounts_fill_my_profile_from_provider() is '
domain: accounts
primary_entity: my_profile
purpose: Fill my display name from my Google identity when I have none
reads: auth.identities, user_profiles
writes: user_profiles
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_get_provider_avatar_service(p_actor uuid) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(nullif(btrim(i.identity_data->>'avatar_url'), ''), nullif(btrim(i.identity_data->>'picture'), ''))
  from auth.identities i
  where i.user_id = p_actor
    and i.provider = 'google'
    and not exists (select 1 from public.user_avatars ua where ua.user_id = p_actor)
  order by i.id
  limit 1;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_get_provider_avatar_service(p_actor uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_get_provider_avatar_service(p_actor uuid) TO service_role;

comment on function public.fc_accounts_get_provider_avatar_service(p_actor uuid) is '
domain: accounts
primary_entity: provider_avatar
purpose: Google picture URL of a user who has no profile picture yet
reads: auth.identities, user_avatars
writes: none
access: service_role
sync_impact: none
';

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

