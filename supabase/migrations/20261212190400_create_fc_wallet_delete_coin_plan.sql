-- Admin deletes a Premium plan nobody bought (coins.md COIN-22; P2 design §5.2). Rollback: drop function public.fc_wallet_delete_coin_plan(uuid).

CREATE OR REPLACE FUNCTION public.fc_wallet_delete_coin_plan(p_plan uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_plan public.coin_plans;
begin
  if not (select public.fc_accounts_check_admin()) then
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
