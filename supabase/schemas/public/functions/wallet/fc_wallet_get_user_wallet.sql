CREATE OR REPLACE FUNCTION public.fc_wallet_get_user_wallet(p_user uuid) RETURNS TABLE(balance integer, premium_until timestamp with time zone, is_lifetime boolean, is_premium boolean)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('wallet.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return query select * from public.fc_wallet_get_premium_state(p_user);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_wallet_get_user_wallet(p_user uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_wallet_get_user_wallet(p_user uuid) TO authenticated;

comment on function public.fc_wallet_get_user_wallet(p_user uuid) is '
domain: wallet
primary_entity: user_wallet
purpose: Get user wallet
reads: none
writes: none
access: authenticated
sync_impact: none
';
