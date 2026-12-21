-- P5 5a-2: the gates of the wallet routines ask for a permission instead of a role name (docs/plans/2026-12-12-admin-permissions-design.md,
-- inventory docs/plans/2026-12-12-admin-permissions-inventory.md). Each permission goes to exactly the system roles the old check let through,
-- so no account gains or loses anything: supabase/tests/sql/support/permission-matrix.expected (recorded before P5) must match cell for cell.
-- Routines: fc_wallet_adjust_coins, fc_wallet_delete_coin_plan, fc_wallet_get_user_wallet, fc_wallet_grant_premium, fc_wallet_list_coin_plans_admin, fc_wallet_list_coin_transactions, fc_wallet_revoke_premium, fc_wallet_save_coin_plan.
-- Rollback plan: re-run these routines from supabase/schemas at commit 3aba3e05e (before 5a-2); the permission tables and checks stay.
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
  if not (select public.fc_accounts_check_permission('wallet.adjust')) then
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

CREATE OR REPLACE FUNCTION public.fc_wallet_delete_coin_plan(p_plan uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_plan public.coin_plans;
begin
  if not (select public.fc_accounts_check_permission('plans.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  -- The row lock makes a purchase that comes in at the same time either commit first (then it is counted below)
  -- or wait and fail on its foreign key once the plan is gone.
  select * into v_plan from public.coin_plans p where p.id = p_plan for update;
  if not found then
    raise exception 'unknown plan' using errcode = '22023';
  end if;
  if exists (select 1 from public.coin_plan_purchases c where c.plan_id = p_plan) then
    raise exception 'a plan with purchases is taken off sale, not deleted' using errcode = '23503';
  end if;

  delete from public.coin_plans p where p.id = p_plan;
  perform public.fc_admin_write_audit(
    'coin_plan.deleted', 'coin_plan', p_plan::text,
    jsonb_build_object('code', v_plan.code, 'name', v_plan.name, 'price_coins', v_plan.price_coins, 'duration_days', v_plan.duration_days,
                       'is_active', v_plan.is_active, 'sort_order', v_plan.sort_order),
    null
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_wallet_delete_coin_plan(p_plan uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_wallet_delete_coin_plan(p_plan uuid) TO authenticated;

comment on function public.fc_wallet_delete_coin_plan(p_plan uuid) is '
domain: wallet
primary_entity: coin_plan
purpose: Admin deletes a Premium plan nobody bought (COIN-22)
reads: coin_plans, coin_plan_purchases
writes: coin_plans, admin_audit_logs
access: authenticated
sync_impact: none
';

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
  if not (select public.fc_accounts_check_permission('wallet.adjust')) then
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

CREATE OR REPLACE FUNCTION public.fc_wallet_list_coin_transactions(p_user uuid, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS TABLE(id bigint, kind text, delta integer, balance_after integer, reason text, duration_days integer, actor_email text, created_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('wallet.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return query
  select t.id, t.kind, t.delta, t.balance_after, t.reason, p.duration_days, u.email::text, t.created_at
  from public.coin_transactions t
  left join public.coin_plan_purchases p on p.id = t.purchase_id
  left join auth.users u on u.id = t.actor_id
  where t.user_id = p_user
  order by t.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_wallet_list_coin_transactions(p_user uuid, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_wallet_list_coin_transactions(p_user uuid, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_wallet_list_coin_transactions(p_user uuid, p_limit integer, p_offset integer) is '
domain: wallet
primary_entity: coin_transactions
purpose: List coin transactions
reads: coin_transactions, coin_plan_purchases, auth.users
writes: none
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
  if not (select public.fc_accounts_check_permission('wallet.adjust')) then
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

CREATE OR REPLACE FUNCTION public.fc_wallet_save_coin_plan(p_id uuid, p_code text, p_name text, p_price_coins integer, p_duration_days integer, p_is_active boolean, p_sort_order integer) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_active boolean := coalesce(p_is_active, true);
  v_sort integer := coalesce(p_sort_order, 0);
  v_old public.coin_plans;
  v_id uuid;
begin
  if not (select public.fc_accounts_check_permission('plans.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_code is null or p_code !~ '^[a-z0-9_]+$' or char_length(p_code) > 40 then
    raise exception 'the code is lower-case letters, digits and _ (at most 40)' using errcode = '22023';
  end if;
  if char_length(v_name) not between 1 and 80 then
    raise exception 'the name is 1 to 80 characters' using errcode = '22023';
  end if;
  if p_price_coins is null or p_price_coins not between 1 and 1000000 then
    raise exception 'the price is 1 to 1,000,000 coins' using errcode = '22023';
  end if;
  if p_duration_days is not null and p_duration_days not between 1 and 3650 then
    raise exception 'the duration is 1 to 3650 days, or empty for lifetime' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.coin_plans (code, name, price_coins, duration_days, is_active, sort_order, updated_by)
    values (p_code, v_name, p_price_coins, p_duration_days, v_active, v_sort, (select auth.uid()))
    returning id into v_id;
    perform public.fc_admin_write_audit(
      'coin_plan.created', 'coin_plan', v_id::text, null,
      jsonb_build_object('code', p_code, 'price_coins', p_price_coins, 'duration_days', p_duration_days, 'is_active', v_active)
    );
    return v_id;
  end if;

  select * into v_old from public.coin_plans where id = p_id for update;
  if not found then
    raise exception 'unknown plan' using errcode = '23503';
  end if;
  if p_code is distinct from v_old.code then
    raise exception 'the code of a plan cannot change' using errcode = '23514';
  end if;
  if v_name = v_old.name and p_price_coins = v_old.price_coins and p_duration_days is not distinct from v_old.duration_days
     and v_active = v_old.is_active and v_sort = v_old.sort_order then
    return p_id;
  end if;

  update public.coin_plans
    set name = v_name, price_coins = p_price_coins, duration_days = p_duration_days, is_active = v_active,
        sort_order = v_sort, updated_at = now(), updated_by = (select auth.uid())
    where id = p_id;
  perform public.fc_admin_write_audit(
    'coin_plan.updated', 'coin_plan', p_id::text,
    jsonb_build_object('name', v_old.name, 'price_coins', v_old.price_coins, 'duration_days', v_old.duration_days, 'is_active', v_old.is_active, 'sort_order', v_old.sort_order),
    jsonb_build_object('name', v_name, 'price_coins', p_price_coins, 'duration_days', p_duration_days, 'is_active', v_active, 'sort_order', v_sort)
  );
  return p_id;
end;
$_$;

REVOKE ALL ON FUNCTION public.fc_wallet_save_coin_plan(p_id uuid, p_code text, p_name text, p_price_coins integer, p_duration_days integer, p_is_active boolean, p_sort_order integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_wallet_save_coin_plan(p_id uuid, p_code text, p_name text, p_price_coins integer, p_duration_days integer, p_is_active boolean, p_sort_order integer) TO authenticated;

comment on function public.fc_wallet_save_coin_plan(p_id uuid, p_code text, p_name text, p_price_coins integer, p_duration_days integer, p_is_active boolean, p_sort_order integer) is '
domain: wallet
primary_entity: coin_plan
purpose: Save coin plan
reads: coin_plans
writes: coin_plans
access: authenticated
sync_impact: none
';
