CREATE OR REPLACE FUNCTION private.fc_organizations_notify_org_status_changed_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_member uuid;
begin
  if new.status is not distinct from old.status then
    return null;
  end if;
  for v_member in select m.user_id from public.org_members m where m.org_id = new.id
  loop
    perform public.fc_notifications_create_notification(v_member, 'org.status_changed', jsonb_build_object('org_id', new.id, 'org_name', new.name, 'status', new.status), 'organization', new.id);
  end loop;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_organizations_notify_org_status_changed_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_organizations_notify_org_status_changed_trigger() is '
domain: organizations
primary_entity: org_status_changed
purpose: Trigger: notify org status changed
reads: org_members
writes: none
access: trigger
sync_impact: none
';
