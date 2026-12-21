CREATE OR REPLACE FUNCTION public.fc_classes_remove_class_member(p_class uuid, p_user uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_classes_get_class_for_write(p_class, 'teach');
  perform public.fc_classes_end_class_membership(p_class, p_user);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_remove_class_member(p_class uuid, p_user uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_remove_class_member(p_class uuid, p_user uuid) TO authenticated;

comment on function public.fc_classes_remove_class_member(p_class uuid, p_user uuid) is '
domain: classes
primary_entity: class_member
purpose: Remove class member
reads: none
writes: none
access: authenticated
sync_impact: none
';
