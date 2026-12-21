CREATE OR REPLACE FUNCTION private.fc_accounts_handle_new_auth_user_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_initialize_account(new.id);
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_accounts_handle_new_auth_user_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_accounts_handle_new_auth_user_trigger() is '
domain: accounts
primary_entity: new_auth_user
purpose: Trigger: handle new auth user
reads: none
writes: none
access: trigger
sync_impact: none
';
