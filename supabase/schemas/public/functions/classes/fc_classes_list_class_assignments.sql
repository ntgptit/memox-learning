CREATE OR REPLACE FUNCTION public.fc_classes_list_class_assignments(p_class uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  if not public.fc_classes_check_class_teacher(p_class) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(public.fc_classes_get_assignment_teacher_payload(a) order by a.revoked_at nulls first, a.created_at desc, a.id)
    from public.class_assignments a
    where a.class_id = p_class
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_list_class_assignments(p_class uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_list_class_assignments(p_class uuid) TO authenticated;

comment on function public.fc_classes_list_class_assignments(p_class uuid) is '
domain: classes
primary_entity: class_assignments
purpose: List class assignments
reads: class_assignments
writes: none
access: authenticated
sync_impact: none
';
