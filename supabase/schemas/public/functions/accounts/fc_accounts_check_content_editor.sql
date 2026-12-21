CREATE OR REPLACE FUNCTION public.fc_accounts_check_content_editor() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.user_roles where user_id = (select auth.uid()) and role_code in ('admin', 'super_admin', 'editor')
  )
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_content_editor() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_check_content_editor() TO authenticated;

comment on function public.fc_accounts_check_content_editor() is '
domain: accounts
primary_entity: content_editor
purpose: Check content editor
reads: user_roles
writes: none
access: authenticated
sync_impact: none
';
