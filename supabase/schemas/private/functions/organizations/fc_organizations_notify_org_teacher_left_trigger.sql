CREATE OR REPLACE FUNCTION private.fc_organizations_notify_org_teacher_left_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_org_name text;
  v_classes integer;
  v_owner uuid;
begin
  if old.role <> 'teacher' or (select auth.uid()) is distinct from old.user_id or not exists (select 1 from auth.users u where u.id = old.user_id) then
    return null;
  end if;
  select o.name into v_org_name from public.organizations o where o.id = old.org_id;
  if not found then
    return null;
  end if;
  -- The classes that only this teacher teaches: the ones that now need someone.
  select count(*)::integer into v_classes from public.classes c
  where c.owner_org_id = old.org_id and c.archived_at is null
    and exists (select 1 from public.class_members m where m.class_id = c.id and m.user_id = old.user_id and m.role = 'teacher' and m.left_at is null)
    and not exists (select 1 from public.class_members m where m.class_id = c.id and m.user_id <> old.user_id and m.role = 'teacher' and m.left_at is null);
  if v_classes = 0 then
    return null;
  end if;
  for v_owner in select m.user_id from public.org_members m where m.org_id = old.org_id and m.role = 'owner'
  loop
    perform public.fc_notifications_create_notification(v_owner, 'org.teacher_left',
      jsonb_build_object('org_id', old.org_id, 'org_name', v_org_name, 'classes', public.fc_organizations_list_org_classes_without_teacher(old.org_id) + v_classes),
      'organization_takeover', old.org_id, 'teacher_left:' || old.org_id::text);
  end loop;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_organizations_notify_org_teacher_left_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_organizations_notify_org_teacher_left_trigger() is '
domain: organizations
primary_entity: org_teacher_left
purpose: Trigger: notify org teacher left
reads: auth.users, organizations, classes, class_members, org_members
writes: none
access: trigger
sync_impact: none
';
