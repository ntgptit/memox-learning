CREATE OR REPLACE FUNCTION public.fc_classes_get_assignment_period_grants(p_assignment public.class_assignments, p_period public.class_member_periods) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select p_period.class_id = p_assignment.class_id
    and p_period.role = 'student'
    and case p_assignment.scope
      when 'class' then
        (p_period.left_at is null or p_period.left_at > p_assignment.created_at)
        and (p_period.joined_at < p_assignment.created_at or p_assignment.due_at is null or p_period.joined_at <= p_assignment.due_at)
        and (p_assignment.revoked_at is null or p_period.joined_at < p_assignment.revoked_at)
      when 'targets' then exists (
        select 1 from public.class_assignment_targets t
        where t.assignment_id = p_assignment.id and t.user_id = p_period.user_id
          and t.added_at < coalesce(p_period.left_at, 'infinity'::timestamptz)
          and coalesce(t.removed_at, 'infinity'::timestamptz) > p_period.joined_at)
      else false
    end
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_assignment_period_grants(p_assignment public.class_assignments, p_period public.class_member_periods) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_get_assignment_period_grants(p_assignment public.class_assignments, p_period public.class_member_periods) is '
domain: classes
primary_entity: assignment_period_grants
purpose: Get assignment period grants
reads: class_assignment_targets
writes: none
access: internal
sync_impact: none
';
