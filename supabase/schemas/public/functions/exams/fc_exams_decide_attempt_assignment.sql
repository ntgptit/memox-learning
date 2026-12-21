CREATE OR REPLACE FUNCTION public.fc_exams_decide_attempt_assignment(p_assignment uuid, p_user uuid, p_version uuid, p_mode text, p_received timestamp with time zone, p_registered_at timestamp with time zone, p_registered_note text, OUT status text, OUT note text, OUT assignment_id uuid) RETURNS record
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_assignment public.class_assignments;
  v_period public.class_member_periods;
  v_archived_at timestamptz;
  v_org uuid;
  v_counted integer;
begin
  status := 'personal';
  select * into v_assignment from public.class_assignments a where a.id = p_assignment for share;
  if not found then
    note := 'assignment_not_found';
    return;
  end if;
  assignment_id := v_assignment.id;
  if v_assignment.version_id <> p_version then
    note := 'version_mismatch';
    return;
  end if;
  if v_assignment.mode <> p_mode then
    note := 'mode_mismatch';
    return;
  end if;
  select p.* into v_period
  from public.class_member_periods p
  where p.class_id = v_assignment.class_id and p.user_id = p_user and public.fc_classes_get_assignment_period_grants(v_assignment, p)
  order by p.left_at is null desc, p.joined_at desc
  limit 1;
  if not found then
    note := 'not_assigned';
    return;
  end if;
  if v_assignment.opens_at > p_received then
    note := 'not_open';
    return;
  end if;
  if v_assignment.max_attempts is not null then
    select count(*) into v_counted
    from public.exam_attempts x
    where x.assignment_id = v_assignment.id and x.user_id = p_user and x.assignment_status = 'counted';
    if v_counted >= v_assignment.max_attempts then
      note := 'no_attempts_left';
      return;
    end if;
  end if;
  if p_registered_at is not null then
    if p_registered_note is not null then
      note := p_registered_note;
      return;
    end if;
    status := 'counted';
    return;
  end if;
  select c.archived_at, c.owner_org_id into v_archived_at, v_org from public.classes c where c.id = v_assignment.class_id;
  note := case
    when v_assignment.revoked_at is not null then 'revoked'
    when v_archived_at is not null then 'class_archived'
    when v_org is not null and not public.fc_organizations_check_org_active(v_org) then 'org_suspended'
    when v_period.left_at is not null then 'left_class'
    when not public.fc_classes_check_assignment_target_open(v_assignment, p_user) then 'removed_from_targets'
    when v_assignment.scope = 'targets' and exists (
      select 1 from public.class_assignment_targets t where t.assignment_id = v_assignment.id and t.user_id = p_user and t.removed_at is not null
    ) then 'targets_changed'
    when v_assignment.opens_at > greatest(v_period.joined_at, v_assignment.created_at) then 'opened_after_assigned'
  end;
  if note is not null then
    status := 'pending_verification';
    return;
  end if;
  status := 'counted';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_decide_attempt_assignment(p_assignment uuid, p_user uuid, p_version uuid, p_mode text, p_received timestamp with time zone, p_registered_at timestamp with time zone, p_registered_note text, OUT status text, OUT note text, OUT assignment_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_decide_attempt_assignment(p_assignment uuid, p_user uuid, p_version uuid, p_mode text, p_received timestamp with time zone, p_registered_at timestamp with time zone, p_registered_note text, OUT status text, OUT note text, OUT assignment_id uuid) is '
domain: exams
primary_entity: attempt_assignment
purpose: Decide attempt assignment
reads: class_assignments, class_member_periods, exam_attempts, classes, class_assignment_targets
writes: none
access: internal
sync_impact: none
';
