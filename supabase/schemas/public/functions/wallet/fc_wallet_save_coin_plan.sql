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
