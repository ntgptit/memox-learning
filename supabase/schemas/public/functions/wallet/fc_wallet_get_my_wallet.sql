CREATE OR REPLACE FUNCTION public.fc_wallet_get_my_wallet() RETURNS TABLE(balance integer, premium_until timestamp with time zone, is_lifetime boolean, is_premium boolean)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if (select auth.uid()) is null then
    raise exception 'sign-in required' using errcode = '42501';
  end if;
  return query select * from public.fc_wallet_get_premium_state((select auth.uid()));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_wallet_get_my_wallet() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_wallet_get_my_wallet() TO authenticated;

comment on function public.fc_wallet_get_my_wallet() is '
domain: wallet
primary_entity: my_wallet
purpose: Get my wallet
reads: none
writes: none
access: authenticated
sync_impact: none
';
