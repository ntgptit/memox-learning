CREATE OR REPLACE FUNCTION public.fc_accounts_get_my_profile() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object('display_name', p.display_name, 'native_language_id', p.native_language_id, 'learning_goal', p.learning_goal)
  from public.user_profiles p
  where p.user_id = (select auth.uid())
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_get_my_profile() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_get_my_profile() TO authenticated;

comment on function public.fc_accounts_get_my_profile() is '
domain: accounts
primary_entity: my_profile
purpose: Get my profile
reads: user_profiles
writes: none
access: authenticated
sync_impact: none
';
