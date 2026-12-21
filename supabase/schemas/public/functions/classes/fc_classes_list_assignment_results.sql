CREATE OR REPLACE FUNCTION public.fc_classes_list_assignment_results(p_assignment uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  select a.class_id into v_class from public.class_assignments a where a.id = p_assignment;
  if not found or not public.fc_classes_check_class_teacher(v_class) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  return public.fc_classes_get_assignment_results(p_assignment);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_list_assignment_results(p_assignment uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_list_assignment_results(p_assignment uuid) TO authenticated;

comment on function public.fc_classes_list_assignment_results(p_assignment uuid) is '
domain: classes
primary_entity: assignment_results
purpose: List assignment results
reads: class_assignments
writes: none
access: authenticated
sync_impact: none
';
