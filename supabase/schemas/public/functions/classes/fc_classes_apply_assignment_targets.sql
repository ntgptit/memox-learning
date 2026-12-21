CREATE OR REPLACE FUNCTION public.fc_classes_apply_assignment_targets(p_assignment public.class_assignments, p_users uuid[]) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_users uuid[] := array(select distinct u from unnest(coalesce(p_users, '{}'::uuid[])) u where u is not null);
begin
  if cardinality(v_users) = 0 then
    raise exception 'an assignment to some learners needs at least one learner' using errcode = '23514';
  end if;
  if exists (
    select 1 from unnest(v_users) u
    where not exists (select 1 from public.class_members m where m.class_id = p_assignment.class_id and m.user_id = u and m.role = 'student' and m.left_at is null)
  ) then
    raise exception 'only learners of the class can be targets' using errcode = '23514';
  end if;
  update public.class_assignment_targets set removed_at = now()
  where assignment_id = p_assignment.id and removed_at is null and not (user_id = any (v_users));
  insert into public.class_assignment_targets (assignment_id, user_id, added_by)
  select p_assignment.id, u, (select auth.uid()) from unnest(v_users) u
  where not exists (select 1 from public.class_assignment_targets t where t.assignment_id = p_assignment.id and t.user_id = u and t.removed_at is null);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_apply_assignment_targets(p_assignment public.class_assignments, p_users uuid[]) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_apply_assignment_targets(p_assignment public.class_assignments, p_users uuid[]) is '
domain: classes
primary_entity: assignment_targets
purpose: Apply assignment targets
reads: class_members, class_assignment_targets
writes: class_assignment_targets
access: internal
sync_impact: none
';
