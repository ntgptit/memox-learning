CREATE OR REPLACE FUNCTION public.fc_accounts_list_my_roles() RETURNS text[]
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(array_agg(role_code order by role_code), '{}'::text[])
  from public.user_roles
  where user_id = (select auth.uid())
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_list_my_roles() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_list_my_roles() TO authenticated;

comment on function public.fc_accounts_list_my_roles() is '
domain: accounts
primary_entity: my_roles
purpose: List my roles
reads: user_roles
writes: none
access: authenticated
sync_impact: none
';
