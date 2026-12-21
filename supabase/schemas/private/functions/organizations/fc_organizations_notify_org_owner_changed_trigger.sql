CREATE OR REPLACE FUNCTION private.fc_organizations_notify_org_owner_changed_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_org_name text;
begin
  if tg_op = 'INSERT' then
    -- The first owner of a new organisation is no change; a new owner next to an existing one is the transfer.
    if new.role <> 'owner' or not exists (select 1 from public.org_members m where m.org_id = new.org_id and m.role = 'owner' and m.user_id <> new.user_id) then
      return null;
    end if;
    select o.name into v_org_name from public.organizations o where o.id = new.org_id;
    perform public.fc_notifications_create_notification(new.user_id, 'org.owner_changed', jsonb_build_object('org_id', new.org_id, 'org_name', v_org_name, 'change', 'new'), 'organization', new.org_id);
    return null;
  end if;
  if old.role is not distinct from new.role then
    return null;
  end if;
  select o.name into v_org_name from public.organizations o where o.id = new.org_id;
  if new.role = 'owner' then
    perform public.fc_notifications_create_notification(new.user_id, 'org.owner_changed', jsonb_build_object('org_id', new.org_id, 'org_name', v_org_name, 'change', 'new'), 'organization', new.org_id);
  elsif old.role = 'owner' then
    perform public.fc_notifications_create_notification(new.user_id, 'org.owner_changed', jsonb_build_object('org_id', new.org_id, 'org_name', v_org_name, 'change', 'former'), 'organization', new.org_id);
  end if;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_organizations_notify_org_owner_changed_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_organizations_notify_org_owner_changed_trigger() is '
domain: organizations
primary_entity: org_owner_changed
purpose: Trigger: notify org owner changed
reads: org_members, organizations
writes: none
access: trigger
sync_impact: none
';
