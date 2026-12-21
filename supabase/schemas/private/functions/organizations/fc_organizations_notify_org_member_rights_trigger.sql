CREATE OR REPLACE FUNCTION private.fc_organizations_notify_org_member_rights_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if new.role <> 'teacher' or (
    old.library_view = new.library_view and old.library_create = new.library_create and old.library_edit = new.library_edit
    and old.library_delete = new.library_delete and old.class_create = new.class_create
  ) then
    return null;
  end if;
  perform public.fc_notifications_create_notification(new.user_id, 'org.rights_changed',
    jsonb_build_object('org_id', new.org_id, 'org_name', (select o.name from public.organizations o where o.id = new.org_id),
      'library_view', new.library_view, 'library_create', new.library_create, 'library_edit', new.library_edit,
      'library_delete', new.library_delete, 'class_create', new.class_create),
    'organization', new.org_id);
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_organizations_notify_org_member_rights_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_organizations_notify_org_member_rights_trigger() is '
domain: organizations
primary_entity: org_member_rights
purpose: Trigger: notify org member rights
reads: organizations
writes: none
access: trigger
sync_impact: none
';
