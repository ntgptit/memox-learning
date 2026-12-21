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
