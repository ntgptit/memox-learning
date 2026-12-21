CREATE OR REPLACE FUNCTION public.fc_classes_revoke_class_assignment(p_assignment uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_assignment public.class_assignments;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_assignment from public.class_assignments where id = p_assignment for update;
  if not found or not public.fc_classes_check_class_teacher(v_assignment.class_id) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  perform public.fc_classes_get_class_for_write(v_assignment.class_id, 'teach');
  update public.class_assignments set revoked_at = coalesce(revoked_at, now()) where id = p_assignment
  returning * into v_assignment;
  return public.fc_classes_get_assignment_teacher_payload(v_assignment);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_revoke_class_assignment(p_assignment uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_revoke_class_assignment(p_assignment uuid) TO authenticated;

comment on function public.fc_classes_revoke_class_assignment(p_assignment uuid) is '
domain: classes
primary_entity: class_assignment
purpose: Revoke class assignment
reads: class_assignments
writes: class_assignments
access: authenticated
sync_impact: none
';
