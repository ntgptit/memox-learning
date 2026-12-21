CREATE OR REPLACE FUNCTION public.fc_accounts_initialize_my_account() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'initialize_my_account requires an authenticated user' using errcode = '42501';
  end if;
  perform public.fc_accounts_initialize_account(current_user_id);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_initialize_my_account() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_initialize_my_account() TO authenticated;

comment on function public.fc_accounts_initialize_my_account() is '
domain: accounts
primary_entity: my_account
purpose: Initialize my account
reads: none
writes: none
access: authenticated
sync_impact: none
';
