CREATE OR REPLACE FUNCTION public.fc_classes_set_class_assignment_targets(p_assignment uuid, p_users uuid[]) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_assignment public.class_assignments;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_assignment from public.class_assignments where id = p_assignment;
  if not found then
    raise exception 'not your class' using errcode = '42501';
  end if;
  perform public.fc_classes_get_class_for_write(v_assignment.class_id, 'teach');
  -- Two teachers changing the targets at once wait for each other.
  select * into v_assignment from public.class_assignments where id = p_assignment for update;
  if v_assignment.scope <> 'targets' then
    raise exception 'this assignment is for the whole class' using errcode = '23514';
  end if;
  if v_assignment.revoked_at is not null then
    raise exception 'the assignment is revoked' using errcode = '23514';
  end if;
  perform public.fc_classes_apply_assignment_targets(v_assignment, p_users);
  return public.fc_classes_get_assignment_teacher_payload(v_assignment);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_set_class_assignment_targets(p_assignment uuid, p_users uuid[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_set_class_assignment_targets(p_assignment uuid, p_users uuid[]) TO authenticated;

comment on function public.fc_classes_set_class_assignment_targets(p_assignment uuid, p_users uuid[]) is '
domain: classes
primary_entity: class_assignment_targets
purpose: Set class assignment targets
reads: class_assignments
writes: none
access: authenticated
sync_impact: none
';
