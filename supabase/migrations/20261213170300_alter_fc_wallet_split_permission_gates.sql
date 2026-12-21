-- Wallet gates of the Q7 split (P5 design section 12): coins move to wallet.coins.adjust, Premium to premium.grant (both super only).
-- Rollback plan: re-run the bodies of the previous migrations of these routines with wallet.adjust.

CREATE OR REPLACE FUNCTION public.fc_wallet_adjust_coins(p_user uuid, p_delta integer, p_reason text, p_request_id text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_actor uuid := (select auth.uid());
  v_reason text := btrim(coalesce(p_reason, ''));
  v_before integer;
  v_after integer;
begin
  if not (select public.fc_accounts_check_permission('wallet.coins.adjust')) then
    raise exception 'super admin role required' using errcode = '42501';
  end if;
  if p_user = v_actor then
    raise exception 'a super admin cannot adjust their own coins' using errcode = '42501';
  end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 1000000 then
    raise exception 'the amount must be non-zero and at most 1,000,000 in size' using errcode = '22023';
  end if;
  if char_length(v_reason) not between 1 and 300 then
    raise exception 'a reason of 1 to 300 characters is required' using errcode = '22023';
  end if;
  if p_request_id is null or char_length(p_request_id) not between 1 and 100 then
    raise exception 'the request id must be 1 to 100 characters' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'unknown user' using errcode = '23503';
  end if;

  insert into public.coin_wallets (user_id) values (p_user) on conflict do nothing;
  select w.balance into v_before from public.coin_wallets w where w.user_id = p_user for update;

  -- The same request again: nothing applied, the current balance is the answer (COIN-05).
  if exists (select 1 from public.coin_transactions t where t.user_id = p_user and t.request_id = p_request_id) then
    return v_before;
  end if;

  v_after := v_before + p_delta;
  if v_after < 0 then
    raise exception 'the balance cannot go below zero' using errcode = '23514';
  end if;

  update public.coin_wallets set balance = v_after, updated_at = now() where user_id = p_user;
  insert into public.coin_transactions (user_id, request_id, kind, delta, balance_after, reason, actor_id)
  values (p_user, p_request_id, case when p_delta > 0 then 'admin_credit' else 'admin_debit' end, p_delta, v_after, v_reason, v_actor);

  perform public.fc_admin_write_audit(
    'coins.adjusted', 'user', p_user::text,
    jsonb_build_object('balance', v_before),
    jsonb_build_object('balance', v_after, 'delta', p_delta),
    v_reason
  );
  return v_after;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_wallet_adjust_coins(p_user uuid, p_delta integer, p_reason text, p_request_id text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_wallet_adjust_coins(p_user uuid, p_delta integer, p_reason text, p_request_id text) TO authenticated;

comment on function public.fc_wallet_adjust_coins(p_user uuid, p_delta integer, p_reason text, p_request_id text) is '
domain: wallet
primary_entity: coins
purpose: Adjust coins
reads: auth.users, coin_wallets, coin_transactions
writes: coin_wallets
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_wallet_grant_premium(p_user uuid, p_days integer, p_lifetime boolean, p_reason text, p_request_id text) RETURNS TABLE(balance integer, premium_until timestamp with time zone, is_lifetime boolean, is_premium boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_actor uuid := (select auth.uid());
  v_reason text := btrim(coalesce(p_reason, ''));
  v_lifetime boolean := coalesce(p_lifetime, false);
  v_entitlement public.premium_entitlements;
  v_before_until timestamptz;
  v_before_lifetime boolean;
  v_after_until timestamptz;
begin
  if not (select public.fc_accounts_check_permission('premium.grant')) then
    raise exception 'super admin role required' using errcode = '42501';
  end if;
  if p_user = v_actor then
    raise exception 'a super admin cannot grant Premium to their own account' using errcode = '42501';
  end if;
  if v_lifetime = (p_days is not null) then
    raise exception 'give either a number of days or lifetime' using errcode = '22023';
  end if;
  if p_days is not null and p_days not between 1 and 3650 then
    raise exception 'the number of days is 1 to 3650' using errcode = '22023';
  end if;
  if char_length(v_reason) not between 1 and 300 then
    raise exception 'a reason of 1 to 300 characters is required' using errcode = '22023';
  end if;
  if p_request_id is null or char_length(p_request_id) not between 1 and 100 then
    raise exception 'the request id must be 1 to 100 characters' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_user) then
    raise exception 'unknown user' using errcode = '23503';
  end if;

  -- Wallet first, then entitlement: the lock order of fc_wallet_buy_coin_plan, so a purchase and a grant queue up.
  insert into public.coin_wallets (user_id) values (p_user) on conflict do nothing;
  perform 1 from public.coin_wallets w where w.user_id = p_user for update;
  select * into v_entitlement from public.premium_entitlements e where e.user_id = p_user for update;

  -- The same request again: nothing applied, the current state is the answer (COIN-62).
  if exists (select 1 from public.premium_adjustments a where a.user_id = p_user and a.request_id = p_request_id) then
    return query select * from public.fc_wallet_get_premium_state(p_user);
    return;
  end if;

  v_before_until := v_entitlement.premium_until;
  v_before_lifetime := coalesce(v_entitlement.is_lifetime, false);
  if v_before_lifetime then
    raise exception 'the account already has lifetime Premium' using errcode = '23514';
  end if;

  -- N days chain like a purchase (COIN-61, COIN-32): from the current end while it runs, else from now.
  if v_lifetime then
    v_after_until := null;
  else
    v_after_until := greatest(now(), coalesce(v_before_until, now())) + make_interval(hours => 24 * p_days);
  end if;

  insert into public.premium_entitlements (user_id, premium_until, is_lifetime)
  values (p_user, v_after_until, v_lifetime)
  on conflict (user_id) do update
    set premium_until = excluded.premium_until, is_lifetime = excluded.is_lifetime, updated_at = now();

  insert into public.premium_adjustments (user_id, request_id, kind, days, before_until, before_lifetime, after_until, after_lifetime, reason, actor_id)
  values (p_user, p_request_id, 'grant', p_days, v_before_until, v_before_lifetime, v_after_until, v_lifetime, v_reason, v_actor);

  perform public.fc_admin_write_audit(
    'premium.granted', 'user', p_user::text,
    jsonb_build_object('premium_until', v_before_until, 'is_lifetime', v_before_lifetime),
    jsonb_build_object('premium_until', v_after_until, 'is_lifetime', v_lifetime, 'days', p_days),
    v_reason
  );
  return query select * from public.fc_wallet_get_premium_state(p_user);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_wallet_grant_premium(p_user uuid, p_days integer, p_lifetime boolean, p_reason text, p_request_id text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_wallet_grant_premium(p_user uuid, p_days integer, p_lifetime boolean, p_reason text, p_request_id text) TO authenticated;

comment on function public.fc_wallet_grant_premium(p_user uuid, p_days integer, p_lifetime boolean, p_reason text, p_request_id text) is '
domain: wallet
primary_entity: premium
purpose: Super admin grants N days or lifetime Premium to an account (COIN-60..62)
reads: auth.users, coin_wallets, premium_entitlements, premium_adjustments
writes: coin_wallets, premium_entitlements, premium_adjustments, admin_audit_logs
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_wallet_revoke_premium(p_user uuid, p_reason text, p_request_id text) RETURNS TABLE(balance integer, premium_until timestamp with time zone, is_lifetime boolean, is_premium boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_actor uuid := (select auth.uid());
  v_reason text := btrim(coalesce(p_reason, ''));
  v_entitlement public.premium_entitlements;
  v_before_until timestamptz;
  v_before_lifetime boolean;
  v_ended timestamptz := now();
begin
  if not (select public.fc_accounts_check_permission('premium.grant')) then
    raise exception 'super admin role required' using errcode = '42501';
  end if;
  if p_user = v_actor then
    raise exception 'a super admin cannot revoke their own Premium' using errcode = '42501';
  end if;
  if char_length(v_reason) not between 1 and 300 then
    raise exception 'a reason of 1 to 300 characters is required' using errcode = '22023';
  end if;
  if p_request_id is null or char_length(p_request_id) not between 1 and 100 then
    raise exception 'the request id must be 1 to 100 characters' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_user) then
    raise exception 'unknown user' using errcode = '23503';
  end if;

  -- Wallet first, then entitlement (the one lock order, see fc_wallet_buy_coin_plan).
  insert into public.coin_wallets (user_id) values (p_user) on conflict do nothing;
  perform 1 from public.coin_wallets w where w.user_id = p_user for update;
  select * into v_entitlement from public.premium_entitlements e where e.user_id = p_user for update;

  if exists (select 1 from public.premium_adjustments a where a.user_id = p_user and a.request_id = p_request_id) then
    return query select * from public.fc_wallet_get_premium_state(p_user);
    return;
  end if;

  v_before_until := v_entitlement.premium_until;
  v_before_lifetime := coalesce(v_entitlement.is_lifetime, false);
  -- Only an active Premium is revoked (COIN-63, COIN-34).
  if not (v_before_lifetime or coalesce(v_before_until > now(), false)) then
    raise exception 'the account has no active Premium' using errcode = '23514';
  end if;

  -- The wallet and the purchases stay as they are: no coin is refunded (COIN-36).
  update public.premium_entitlements e set premium_until = v_ended, is_lifetime = false, updated_at = now() where e.user_id = p_user;

  insert into public.premium_adjustments (user_id, request_id, kind, days, before_until, before_lifetime, after_until, after_lifetime, reason, actor_id)
  values (p_user, p_request_id, 'revoke', null, v_before_until, v_before_lifetime, v_ended, false, v_reason, v_actor);

  perform public.fc_admin_write_audit(
    'premium.revoked', 'user', p_user::text,
    jsonb_build_object('premium_until', v_before_until, 'is_lifetime', v_before_lifetime),
    jsonb_build_object('premium_until', v_ended, 'is_lifetime', false),
    v_reason
  );
  return query select * from public.fc_wallet_get_premium_state(p_user);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_wallet_revoke_premium(p_user uuid, p_reason text, p_request_id text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_wallet_revoke_premium(p_user uuid, p_reason text, p_request_id text) TO authenticated;

comment on function public.fc_wallet_revoke_premium(p_user uuid, p_reason text, p_request_id text) is '
domain: wallet
primary_entity: premium
purpose: Super admin ends an active Premium now, bought or granted, with no coin refund (COIN-63)
reads: auth.users, coin_wallets, premium_entitlements, premium_adjustments
writes: coin_wallets, premium_entitlements, premium_adjustments, admin_audit_logs
access: authenticated
sync_impact: none
';

