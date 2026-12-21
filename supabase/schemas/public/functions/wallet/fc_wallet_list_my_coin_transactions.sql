CREATE OR REPLACE FUNCTION public.fc_wallet_list_my_coin_transactions(p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS TABLE(id bigint, kind text, delta integer, balance_after integer, reason text, duration_days integer, created_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if (select auth.uid()) is null then
    raise exception 'sign-in required' using errcode = '42501';
  end if;
  return query
  select t.id, t.kind, t.delta, t.balance_after, t.reason, p.duration_days, t.created_at
  from public.coin_transactions t
  left join public.coin_plan_purchases p on p.id = t.purchase_id
  where t.user_id = (select auth.uid())
  order by t.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_wallet_list_my_coin_transactions(p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_wallet_list_my_coin_transactions(p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_wallet_list_my_coin_transactions(p_limit integer, p_offset integer) is '
domain: wallet
primary_entity: my_coin_transactions
purpose: List my coin transactions
reads: coin_transactions, coin_plan_purchases
writes: none
access: authenticated
sync_impact: none
';
