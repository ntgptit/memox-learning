CREATE OR REPLACE FUNCTION public.fc_wallet_buy_coin_plan(p_plan_id uuid, p_request_id text) RETURNS TABLE(result text, balance integer, premium_until timestamp with time zone, is_lifetime boolean, is_premium boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_result text;
  v_balance integer;
  v_plan public.coin_plans;
  v_entitlement public.premium_entitlements;
  v_starts timestamptz;
  v_ends timestamptz;
  v_purchase uuid;
begin
  if v_user is null then
    raise exception 'sign-in required' using errcode = '42501';
  end if;
  if p_request_id is null or char_length(p_request_id) not between 1 and 100 then
    raise exception 'the request id must be 1 to 100 characters' using errcode = '22023';
  end if;

  -- Wallet first, then entitlement (the one lock order).
  select w.balance into v_balance from public.coin_wallets w where w.user_id = v_user for update;
  v_balance := coalesce(v_balance, 0);
  select * into v_entitlement from public.premium_entitlements e where e.user_id = v_user for update;

  select * into v_plan from public.coin_plans p where p.id = p_plan_id;

  if exists (select 1 from public.coin_transactions t where t.user_id = v_user and t.request_id = p_request_id) then
    v_result := 'duplicate';
  elsif not found or not v_plan.is_active then
    v_result := 'plan_unavailable';
  elsif coalesce(v_entitlement.is_lifetime, false) then
    v_result := 'already_lifetime';
  elsif v_balance < v_plan.price_coins then
    v_result := 'insufficient_coins';
  else
    v_result := 'purchased';
    -- A plan with a duration starts when the current Premium ends if it is still running (COIN-32); lifetime starts now (COIN-33).
    if v_plan.duration_days is null then
      v_starts := now();
      v_ends := null;
    else
      v_starts := greatest(now(), coalesce(v_entitlement.premium_until, now()));
      v_ends := v_starts + make_interval(hours => 24 * v_plan.duration_days);
    end if;

    insert into public.coin_plan_purchases (user_id, plan_id, price_coins, duration_days, starts_at, ends_at)
    values (v_user, v_plan.id, v_plan.price_coins, v_plan.duration_days, v_starts, v_ends)
    returning id into v_purchase;

    update public.coin_wallets w set balance = w.balance - v_plan.price_coins, updated_at = now() where w.user_id = v_user;

    insert into public.coin_transactions (user_id, request_id, kind, delta, balance_after, purchase_id, actor_id)
    values (v_user, p_request_id, 'plan_purchase', -v_plan.price_coins, v_balance - v_plan.price_coins, v_purchase, v_user);

    insert into public.premium_entitlements (user_id, premium_until, is_lifetime)
    values (v_user, v_ends, v_plan.duration_days is null)
    on conflict (user_id) do update
      set premium_until = excluded.premium_until, is_lifetime = excluded.is_lifetime, updated_at = now();
  end if;

  return query select v_result, s.balance, s.premium_until, s.is_lifetime, s.is_premium from public.fc_wallet_get_premium_state(v_user) s;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_wallet_buy_coin_plan(p_plan_id uuid, p_request_id text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_wallet_buy_coin_plan(p_plan_id uuid, p_request_id text) TO authenticated;

comment on function public.fc_wallet_buy_coin_plan(p_plan_id uuid, p_request_id text) is '
domain: wallet
primary_entity: coin_plan
purpose: Buy coin plan
reads: coin_wallets, premium_entitlements, coin_plans, coin_transactions
writes: coin_wallets
access: authenticated
sync_impact: none
';
