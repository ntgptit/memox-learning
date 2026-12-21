-- WBS-NTF-BE-009 (docs/product/features/notifications.md section 4.2, E38): a teacher is told when the owner suspends their teaching in an organization
-- and when it is restored. One notification kind, org.teaching_suspended (mandatory: a teacher cannot switch it off), with change = suspended or restored in the payload.
-- A trigger on org_members, like the other organization notifications, so every way of changing the status is covered (the owner's RPC
-- fc_organizations_set_org_member_status of WBS-EDU-BE-022 is the only one today).
-- Rollback: drop the trigger org_members_notify_teaching_suspended and the function.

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

CREATE TRIGGER org_members_notify_teaching_suspended AFTER UPDATE OF status ON public.org_members FOR EACH ROW EXECUTE FUNCTION private.fc_organizations_notify_org_teaching_suspended_trigger();
