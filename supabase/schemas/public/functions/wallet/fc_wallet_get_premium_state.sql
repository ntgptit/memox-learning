CREATE OR REPLACE FUNCTION public.fc_wallet_get_premium_state(p_user uuid) RETURNS TABLE(balance integer, premium_until timestamp with time zone, is_lifetime boolean, is_premium boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select
    coalesce(w.balance, 0),
    e.premium_until,
    coalesce(e.is_lifetime, false),
    coalesce(e.is_lifetime, false) or coalesce(e.premium_until > now(), false)
  from (select 1) as one
  left join public.coin_wallets w on w.user_id = p_user
  left join public.premium_entitlements e on e.user_id = p_user
$$;

REVOKE ALL ON FUNCTION public.fc_wallet_get_premium_state(p_user uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_wallet_get_premium_state(p_user uuid) is '
domain: wallet
primary_entity: premium_state
purpose: Get premium state
reads: coin_wallets, premium_entitlements
writes: none
access: internal
sync_impact: none
';
