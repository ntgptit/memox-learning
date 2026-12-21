CREATE OR REPLACE FUNCTION public.fc_classes_set_class_show_student_list(p_class uuid, p_show boolean) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class public.classes;
begin
  perform public.fc_classes_get_class_for_write(p_class, 'teach');
  update public.classes set show_student_list = coalesce(p_show, false), updated_at = now()
  where id = p_class returning * into v_class;
  return public.fc_classes_get_teacher_payload(v_class);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_set_class_show_student_list(p_class uuid, p_show boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_set_class_show_student_list(p_class uuid, p_show boolean) TO authenticated;

comment on function public.fc_classes_set_class_show_student_list(p_class uuid, p_show boolean) is '
domain: classes
primary_entity: class_show_student_list
purpose: Set class show student list
reads: none
writes: classes
access: authenticated
sync_impact: none
';
