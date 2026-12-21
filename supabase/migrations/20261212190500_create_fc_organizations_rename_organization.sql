-- Rename an organization: the admin any (also suspended), the owner their own while it is active (edu-platform.md ORG-05; P2 design §5.1).
-- Rollback: drop function public.fc_organizations_rename_organization(uuid, text).

CREATE OR REPLACE FUNCTION public.fc_organizations_rename_organization(p_org uuid, p_name text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_admin boolean := (select public.fc_accounts_check_admin());
  v_name text := btrim(coalesce(p_name, ''));
  v_old text;
begin
  -- The admin renames any organization; anyone else must be its owner (ORG-05, ADM-ORG-01).
  if not v_admin and public.fc_organizations_get_org_role(p_org) is distinct from 'owner' then
    raise exception 'admin or owner of the organization required' using errcode = '42501';
  end if;
  if char_length(v_name) not between 1 and 120 then
    raise exception 'the name is 1 to 120 characters' using errcode = '22023';
  end if;
  select o.name into v_old from public.organizations o where o.id = p_org for update;
  if not found then
    raise exception 'unknown organization' using errcode = '22023';
  end if;
  -- The owner writes only while the organization is active (E24); the admin also renames a suspended one.
  if not v_admin then
    perform public.fc_organizations_assert_org_active(p_org);
  end if;
  if v_old = v_name then
    return;
  end if;

  update public.organizations o set name = v_name, updated_at = now() where o.id = p_org;
  perform public.fc_admin_write_audit('org.renamed', 'organization', p_org::text, jsonb_build_object('name', v_old), jsonb_build_object('name', v_name));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_rename_organization(p_org uuid, p_name text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_rename_organization(p_org uuid, p_name text) TO authenticated;

comment on function public.fc_organizations_rename_organization(p_org uuid, p_name text) is '
domain: organizations
primary_entity: organization
purpose: Rename an organization: the admin any, the owner their own while it is active (ORG-05)
reads: organizations, org_members
writes: organizations, admin_audit_logs
access: authenticated
sync_impact: none
';
