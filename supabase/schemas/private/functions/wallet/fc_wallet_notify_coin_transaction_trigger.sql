CREATE OR REPLACE FUNCTION private.fc_wallet_notify_coin_transaction_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if new.kind in ('admin_credit', 'admin_debit') then
    perform public.fc_notifications_create_notification(new.user_id, 'wallet.adjusted',
      jsonb_build_object('change', case when new.kind = 'admin_credit' then 'credit' else 'debit' end, 'amount', abs(new.delta)));
    return null;
  end if;
  perform public.fc_notifications_create_notification(new.user_id, 'wallet.plan_bought',
    jsonb_build_object('days', (select p.duration_days from public.coin_plan_purchases p where p.id = new.purchase_id),
      'lifetime', case when (select p.duration_days from public.coin_plan_purchases p where p.id = new.purchase_id) is null then 'yes' else 'no' end));
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_wallet_notify_coin_transaction_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_wallet_notify_coin_transaction_trigger() is '
domain: wallet
primary_entity: coin_transaction
purpose: Trigger: notify coin transaction
reads: coin_plan_purchases
writes: none
access: trigger
sync_impact: none
';
