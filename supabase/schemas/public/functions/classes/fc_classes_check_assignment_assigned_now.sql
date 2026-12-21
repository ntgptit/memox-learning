CREATE OR REPLACE FUNCTION public.fc_classes_check_assignment_assigned_now(p_assignment uuid, p_user uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1
    from public.class_assignments a
    join public.class_member_periods p on p.class_id = a.class_id and p.user_id = p_user and p.left_at is null
    where a.id = p_assignment and a.revoked_at is null and public.fc_classes_get_assignment_period_grants(a, p)
      and public.fc_classes_check_assignment_target_open(a, p_user)
  )
$$;

REVOKE ALL ON FUNCTION public.fc_classes_check_assignment_assigned_now(p_assignment uuid, p_user uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_check_assignment_assigned_now(p_assignment uuid, p_user uuid) is '
domain: classes
primary_entity: assignment_assigned_now
purpose: Check assignment assigned now
reads: class_assignments, class_member_periods
writes: none
access: internal
sync_impact: none
';
