CREATE OR REPLACE FUNCTION public.fc_accounts_assert_signed_in() RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if (select auth.uid()) is null then
    raise exception 'sign in required' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_assert_signed_in() FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_assert_signed_in() is '
domain: accounts
primary_entity: signed_in
purpose: Assert signed in
reads: none
writes: none
access: internal
sync_impact: none
';
