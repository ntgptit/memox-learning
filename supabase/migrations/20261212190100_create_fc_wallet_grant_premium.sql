-- Super admin grants N days or lifetime Premium (coins.md COIN-60..62; P2 design §5.3). Rollback: drop function public.fc_wallet_grant_premium(uuid, integer, boolean, text, text).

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
  if not (select public.fc_accounts_check_super_admin()) then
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
