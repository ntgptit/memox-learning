CREATE OR REPLACE FUNCTION public.fc_wallet_list_coin_plans() RETURNS TABLE(id uuid, code text, price_coins integer, duration_days integer, sort_order integer)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if (select auth.uid()) is null then
    raise exception 'sign-in required' using errcode = '42501';
  end if;
  return query
  select p.id, p.code, p.price_coins, p.duration_days, p.sort_order
  from public.coin_plans p
  where p.is_active
  order by p.sort_order, p.code;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_wallet_list_coin_plans() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_wallet_list_coin_plans() TO authenticated;

comment on function public.fc_wallet_list_coin_plans() is '
domain: wallet
primary_entity: coin_plans
purpose: List coin plans
reads: coin_plans
writes: none
access: authenticated
sync_impact: none
';
