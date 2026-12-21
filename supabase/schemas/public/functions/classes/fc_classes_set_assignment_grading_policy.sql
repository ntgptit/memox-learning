CREATE OR REPLACE FUNCTION public.fc_classes_set_assignment_grading_policy(p_assignment uuid, p_policy text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_assignment public.class_assignments;
  v_before text;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_assignment from public.class_assignments a where a.id = p_assignment for update;
  if not found or not public.fc_classes_check_class_teacher(v_assignment.class_id) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  perform public.fc_classes_get_class_for_write(v_assignment.class_id, 'teach');
  if p_policy is null or p_policy not in ('first', 'highest', 'latest') then
    raise exception 'the grading policy is first, highest or latest' using errcode = '23514';
  end if;
  if v_assignment.grading_policy = p_policy then
    return public.fc_classes_get_assignment_teacher_payload(v_assignment);
  end if;
  v_before := v_assignment.grading_policy;
  update public.class_assignments a set grading_policy = p_policy, grading_policy_changed_at = now()
  where a.id = p_assignment
  returning * into v_assignment;
  perform public.fc_admin_write_audit('assignment.grading_policy_changed', 'class_assignment', p_assignment::text,
    jsonb_build_object('grading_policy', v_before), jsonb_build_object('grading_policy', p_policy));
  return public.fc_classes_get_assignment_teacher_payload(v_assignment);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_set_assignment_grading_policy(p_assignment uuid, p_policy text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_set_assignment_grading_policy(p_assignment uuid, p_policy text) TO authenticated;

comment on function public.fc_classes_set_assignment_grading_policy(p_assignment uuid, p_policy text) is '
domain: classes
primary_entity: assignment_grading_policy
purpose: Set assignment grading policy
reads: class_assignments
writes: class_assignments
access: authenticated
sync_impact: none
';
