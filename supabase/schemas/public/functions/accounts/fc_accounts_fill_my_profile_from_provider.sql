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
