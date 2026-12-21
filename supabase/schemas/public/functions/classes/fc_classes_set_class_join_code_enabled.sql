CREATE OR REPLACE FUNCTION public.fc_classes_set_class_join_code_enabled(p_class uuid, p_enabled boolean) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class public.classes;
begin
  perform public.fc_classes_get_class_for_write(p_class, 'teach');
  update public.classes set join_code_enabled = coalesce(p_enabled, false), updated_at = now()
  where id = p_class returning * into v_class;
  return public.fc_classes_get_teacher_payload(v_class);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_set_class_join_code_enabled(p_class uuid, p_enabled boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_set_class_join_code_enabled(p_class uuid, p_enabled boolean) TO authenticated;

comment on function public.fc_classes_set_class_join_code_enabled(p_class uuid, p_enabled boolean) is '
domain: classes
primary_entity: class_join_code_enabled
purpose: Set class join code enabled
reads: none
writes: classes
access: authenticated
sync_impact: none
';
