CREATE OR REPLACE FUNCTION public.fc_classes_update_class(p_class uuid, p_name text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class public.classes;
begin
  perform public.fc_classes_get_class_for_write(p_class, 'manage');
  update public.classes set name = btrim(coalesce(p_name, '')), updated_at = now() where id = p_class returning * into v_class;
  return public.fc_classes_get_teacher_payload(v_class);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_update_class(p_class uuid, p_name text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_update_class(p_class uuid, p_name text) TO authenticated;

comment on function public.fc_classes_update_class(p_class uuid, p_name text) is '
domain: classes
primary_entity: class
purpose: Update class
reads: none
writes: classes
access: authenticated
sync_impact: none
';
