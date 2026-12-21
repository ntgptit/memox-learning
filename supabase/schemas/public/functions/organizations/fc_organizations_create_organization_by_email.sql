CREATE OR REPLACE FUNCTION public.fc_organizations_create_organization_by_email(p_name text, p_owner_email text) RETURNS uuid
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.fc_organizations_create_organization(p_name, public.fc_accounts_get_account_by_email(p_owner_email))
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_create_organization_by_email(p_name text, p_owner_email text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_create_organization_by_email(p_name text, p_owner_email text) TO authenticated;

comment on function public.fc_organizations_create_organization_by_email(p_name text, p_owner_email text) is '
domain: organizations
primary_entity: organization_by_email
purpose: Create organization by email
reads: none
writes: none
access: authenticated
sync_impact: none
';
