CREATE OR REPLACE FUNCTION public.fc_classes_set_class_archived(p_class uuid, p_archived boolean) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class public.classes;
  v_org uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  if not public.fc_classes_check_manage_class(p_class) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  select c.owner_org_id into v_org from public.classes c where c.id = p_class;
  if v_org is not null then
    perform public.fc_organizations_assert_org_active(v_org);
  end if;
  update public.classes
  set archived_at = case when p_archived then coalesce(archived_at, now()) end, updated_at = now()
  where id = p_class
  returning * into v_class;
  return public.fc_classes_get_teacher_payload(v_class);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_set_class_archived(p_class uuid, p_archived boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_set_class_archived(p_class uuid, p_archived boolean) TO authenticated;

comment on function public.fc_classes_set_class_archived(p_class uuid, p_archived boolean) is '
domain: classes
primary_entity: class_archived
purpose: Set class archived
reads: none
writes: classes
access: authenticated
sync_impact: none
';
