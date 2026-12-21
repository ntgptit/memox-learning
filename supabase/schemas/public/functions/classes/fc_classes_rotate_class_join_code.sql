CREATE OR REPLACE FUNCTION public.fc_classes_rotate_class_join_code(p_class uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class public.classes;
begin
  perform public.fc_classes_get_class_for_write(p_class, 'teach');
  update public.classes set join_code = public.fc_classes_create_class_join_code(), join_code_enabled = true, updated_at = now()
  where id = p_class returning * into v_class;
  return public.fc_classes_get_teacher_payload(v_class);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_rotate_class_join_code(p_class uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_rotate_class_join_code(p_class uuid) TO authenticated;

comment on function public.fc_classes_rotate_class_join_code(p_class uuid) is '
domain: classes
primary_entity: class_join_code
purpose: Rotate class join code
reads: none
writes: classes
access: authenticated
sync_impact: none
';
