CREATE OR REPLACE FUNCTION private.fc_organizations_notify_org_member_added_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if new.role <> 'teacher' then
    return null;
  end if;
  perform public.fc_notifications_create_notification(new.user_id, 'org.added',
    jsonb_build_object('org_id', new.org_id, 'org_name', (select o.name from public.organizations o where o.id = new.org_id), 'role', new.role),
    'organization', new.org_id);
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_organizations_notify_org_member_added_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_organizations_notify_org_member_added_trigger() is '
domain: organizations
primary_entity: org_member_added
purpose: Trigger: notify org member added
reads: organizations
writes: none
access: trigger
sync_impact: none
';
