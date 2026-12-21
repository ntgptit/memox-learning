CREATE OR REPLACE FUNCTION private.fc_wallet_guard_coin_append_only_truncate_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '23514';
end;
$$;

REVOKE ALL ON FUNCTION private.fc_wallet_guard_coin_append_only_truncate_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_wallet_guard_coin_append_only_truncate_trigger() is '
domain: wallet
primary_entity: coin_append_only_truncate
purpose: Trigger: guard coin append only truncate
reads: none
writes: none
access: trigger
sync_impact: none
';
