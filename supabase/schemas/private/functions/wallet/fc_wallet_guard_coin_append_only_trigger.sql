CREATE OR REPLACE FUNCTION private.fc_wallet_guard_coin_append_only_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from auth.users where id = old.user_id) then
    return old;
  end if;
  raise exception '% is append-only', tg_table_name using errcode = '23514';
end;
$$;

REVOKE ALL ON FUNCTION private.fc_wallet_guard_coin_append_only_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_wallet_guard_coin_append_only_trigger() is '
domain: wallet
primary_entity: coin_append_only
purpose: Trigger: guard coin append only
reads: auth.users
writes: none
access: trigger
sync_impact: none
';
