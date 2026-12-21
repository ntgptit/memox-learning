CREATE OR REPLACE FUNCTION private.fc_classes_notify_takeover_after_class_archived_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if new.archived_at is not null and old.archived_at is null then
    perform public.fc_organizations_resolve_org_takeover(new.owner_org_id);
  end if;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_classes_notify_takeover_after_class_archived_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_classes_notify_takeover_after_class_archived_trigger() is '
domain: classes
primary_entity: takeover_after_class_archived
purpose: Trigger: notify takeover after class archived
reads: none
writes: none
access: trigger
sync_impact: none
';
