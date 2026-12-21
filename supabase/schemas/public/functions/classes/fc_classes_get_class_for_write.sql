CREATE OR REPLACE FUNCTION public.fc_classes_get_class_for_write(p_class uuid, p_need text) RETURNS public.classes
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class public.classes;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_class from public.classes where id = p_class;
  if not found or not (case p_need when 'manage' then public.fc_classes_check_manage_class(p_class) else public.fc_classes_check_class_teacher(p_class) end) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  if v_class.archived_at is not null then
    raise exception 'the class is archived' using errcode = '23514';
  end if;
  if v_class.owner_org_id is not null then
    perform public.fc_organizations_assert_org_active(v_class.owner_org_id);
  end if;
  return v_class;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_class_for_write(p_class uuid, p_need text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_get_class_for_write(p_class uuid, p_need text) is '
domain: classes
primary_entity: class_for_write
purpose: Get class for write
reads: classes
writes: none
access: internal
sync_impact: none
';
