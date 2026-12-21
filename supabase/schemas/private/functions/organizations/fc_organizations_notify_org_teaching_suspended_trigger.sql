CREATE OR REPLACE FUNCTION private.fc_organizations_notify_org_teaching_suspended_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- Only a teacher's teaching is suspended (E38); the owner's row never changes status.
  if new.role <> 'teacher' or new.status is not distinct from old.status then
    return null;
  end if;
  perform public.fc_notifications_create_notification(new.user_id, 'org.teaching_suspended',
    jsonb_build_object('org_id', new.org_id, 'org_name', (select o.name from public.organizations o where o.id = new.org_id),
      'change', case new.status when 'suspended' then 'suspended' else 'restored' end),
    'organization', new.org_id);
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_organizations_notify_org_teaching_suspended_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_organizations_notify_org_teaching_suspended_trigger() is '
domain: organizations
primary_entity: org_teaching_suspended
purpose: Tell a teacher their teaching in an organization was suspended or restored (E38, NTF org.teaching_suspended, mandatory)
reads: organizations
writes: notifications
access: internal
sync_impact: notifications
';
