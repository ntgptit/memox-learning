CREATE OR REPLACE FUNCTION public.fc_classes_get_class(p_class uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class public.classes;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_class from public.classes where id = p_class;
  if not found or not public.fc_classes_check_class_teacher(p_class) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  return public.fc_classes_get_teacher_payload(v_class) || jsonb_build_object('can_manage', public.fc_classes_check_manage_class(p_class));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_class(p_class uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_get_class(p_class uuid) TO authenticated;

comment on function public.fc_classes_get_class(p_class uuid) is '
domain: classes
primary_entity: class
purpose: Get class
reads: classes
writes: none
access: authenticated
sync_impact: none
';
