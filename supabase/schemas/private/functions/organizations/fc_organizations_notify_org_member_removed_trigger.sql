CREATE OR REPLACE FUNCTION private.fc_organizations_notify_org_member_removed_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_org_name text;
begin
  -- Leaving on their own says nothing; so does a delete that is a cascade from the account or the organisation.
  if (select auth.uid()) is not distinct from old.user_id or not exists (select 1 from auth.users u where u.id = old.user_id) then
    return null;
  end if;
  select o.name into v_org_name from public.organizations o where o.id = old.org_id;
  if not found then
    return null;
  end if;
  perform public.fc_notifications_create_notification(old.user_id, 'org.removed', jsonb_build_object('org_id', old.org_id, 'org_name', v_org_name, 'role', old.role), 'organization', old.org_id);
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_organizations_notify_org_member_removed_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_organizations_notify_org_member_removed_trigger() is '
domain: organizations
primary_entity: org_member_removed
purpose: Trigger: notify org member removed
reads: auth.users, organizations
writes: none
access: trigger
sync_impact: none
';
