-- coin_plans_guard lets a plan nobody bought be deleted; a plan with purchases is still refused (coins.md COIN-22; P2 design §5.2).
-- Rollback: re-run the previous body from 20261120102900_create_wallet_functions.sql (every DELETE refused).

CREATE OR REPLACE FUNCTION private.fc_wallet_guard_coin_plans_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if tg_op = 'DELETE' then
    -- A plan someone bought is taken off sale, never deleted (COIN-22); one nobody bought may go.
    if exists (select 1 from public.coin_plan_purchases p where p.plan_id = old.id) then
      raise exception 'a plan is taken off sale, not deleted' using errcode = '23514';
    end if;
    return old;
  end if;
  if new.code is distinct from old.code then
    raise exception 'the code of a plan cannot change' using errcode = '23514';
  end if;
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_wallet_guard_coin_plans_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_wallet_guard_coin_plans_trigger() is '
domain: wallet
primary_entity: coin_plans
purpose: Trigger: refuse deleting a plan with purchases and changing a plan code (COIN-22)
reads: coin_plan_purchases
writes: none
access: trigger
sync_impact: none
';
