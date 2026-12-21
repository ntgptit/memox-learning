CREATE OR REPLACE FUNCTION public.fc_accounts_get_my_avatar() RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select ua.asset_id from public.user_avatars ua where ua.user_id = (select auth.uid())
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_get_my_avatar() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_get_my_avatar() TO authenticated;

comment on function public.fc_accounts_get_my_avatar() is '
domain: accounts
primary_entity: my_avatar
purpose: Get my avatar
reads: user_avatars
writes: none
access: authenticated
sync_impact: none
';
