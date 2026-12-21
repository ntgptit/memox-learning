CREATE OR REPLACE FUNCTION public.fc_accounts_get_user_avatar(p_user uuid) RETURNS uuid
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('users.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return (select ua.asset_id from public.user_avatars ua where ua.user_id = p_user);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_get_user_avatar(p_user uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_get_user_avatar(p_user uuid) TO authenticated;

comment on function public.fc_accounts_get_user_avatar(p_user uuid) is '
domain: accounts
primary_entity: user_avatar
purpose: Get user avatar
reads: user_avatars
writes: none
access: authenticated
sync_impact: none
';
