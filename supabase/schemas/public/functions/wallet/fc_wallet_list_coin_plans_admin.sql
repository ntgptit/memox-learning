CREATE OR REPLACE FUNCTION public.fc_wallet_list_coin_plans_admin() RETURNS TABLE(id uuid, code text, name text, price_coins integer, duration_days integer, is_active boolean, sort_order integer, purchase_count bigint, updated_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('plans.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return query
  select p.id, p.code, p.name, p.price_coins, p.duration_days, p.is_active, p.sort_order,
         (select count(*) from public.coin_plan_purchases b where b.plan_id = p.id), p.updated_at
  from public.coin_plans p
  order by p.sort_order, p.code;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_wallet_list_coin_plans_admin() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_wallet_list_coin_plans_admin() TO authenticated;

comment on function public.fc_wallet_list_coin_plans_admin() is '
domain: wallet
primary_entity: coin_plans_admin
purpose: List coin plans admin
reads: coin_plan_purchases, coin_plans
writes: none
access: authenticated
sync_impact: none
';
