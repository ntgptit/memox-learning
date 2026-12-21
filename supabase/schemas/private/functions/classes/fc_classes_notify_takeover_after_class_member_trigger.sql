CREATE OR REPLACE FUNCTION private.fc_classes_notify_takeover_after_class_member_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_organizations_resolve_org_takeover((select c.owner_org_id from public.classes c where c.id = new.class_id));
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_classes_notify_takeover_after_class_member_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_classes_notify_takeover_after_class_member_trigger() is '
domain: classes
primary_entity: takeover_after_class_member
purpose: Trigger: notify takeover after class member
reads: classes
writes: none
access: trigger
sync_impact: none
';
