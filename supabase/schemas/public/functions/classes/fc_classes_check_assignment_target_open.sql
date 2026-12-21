CREATE OR REPLACE FUNCTION public.fc_classes_check_assignment_target_open(p_assignment public.class_assignments, p_user uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select p_assignment.scope = 'class'
    or exists (select 1 from public.class_assignment_targets t where t.assignment_id = p_assignment.id and t.user_id = p_user and t.removed_at is null)
$$;

REVOKE ALL ON FUNCTION public.fc_classes_check_assignment_target_open(p_assignment public.class_assignments, p_user uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_check_assignment_target_open(p_assignment public.class_assignments, p_user uuid) is '
domain: classes
primary_entity: assignment_target_open
purpose: Check assignment target open
reads: class_assignment_targets
writes: none
access: internal
sync_impact: none
';
