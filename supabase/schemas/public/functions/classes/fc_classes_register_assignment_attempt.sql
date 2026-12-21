CREATE OR REPLACE FUNCTION public.fc_classes_register_assignment_attempt(p_attempt uuid, p_assignment uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_registration public.exam_attempt_registrations;
  v_assignment public.class_assignments;
  v_class public.classes;
  v_period public.class_member_periods;
  v_owner uuid;
  v_note text;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_attempt is null or p_assignment is null then
    raise exception 'an attempt id and an assignment id are needed' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(concat_ws(':', 'exam_assignment_slot', p_assignment, v_user), 0));

  select x.user_id into v_owner from public.exam_attempts x where x.id = p_attempt;
  if found then
    if v_owner <> v_user then
      raise exception 'not your attempt' using errcode = '42501';
    end if;
    raise exception 'the attempt was already received' using errcode = '23514';
  end if;

  select * into v_registration from public.exam_attempt_registrations r where r.attempt_id = p_attempt;
  if found then
    if v_registration.user_id <> v_user then
      raise exception 'not your attempt' using errcode = '42501';
    end if;
    if v_registration.assignment_id <> p_assignment then
      raise exception 'the attempt is registered for another assignment' using errcode = '23514';
    end if;
    return jsonb_build_object('attempt_id', v_registration.attempt_id, 'assignment_id', v_registration.assignment_id,
      'registered_at', v_registration.registered_at, 'note', v_registration.note);
  end if;

  -- A revoke, an archive, a leave or a change of the targets either waits for this registration or is seen by it.
  select * into v_assignment from public.class_assignments a where a.id = p_assignment for share;
  if found then
    select * into v_class from public.classes c where c.id = v_assignment.class_id for share;
    select p.* into v_period
    from public.class_member_periods p
    where p.class_id = v_assignment.class_id and p.user_id = v_user and public.fc_classes_get_assignment_period_grants(v_assignment, p)
    order by p.left_at is null desc, p.joined_at desc
    limit 1
    for share;
  end if;
  if v_assignment.id is null or v_period.id is null then
    raise exception 'no such assignment' using errcode = 'P0002';
  end if;

  v_note := case
    when v_assignment.revoked_at is not null then 'revoked'
    when v_class.archived_at is not null then 'class_archived'
    when v_class.owner_org_id is not null and not public.fc_organizations_check_org_active(v_class.owner_org_id) then 'org_suspended'
    when v_period.left_at is not null then 'left_class'
    when not public.fc_classes_check_assignment_target_open(v_assignment, v_user) then 'removed_from_targets'
    when v_assignment.opens_at > clock_timestamp() then 'not_open'
  end;
  insert into public.exam_attempt_registrations (attempt_id, assignment_id, user_id, registered_at, note)
  values (p_attempt, p_assignment, v_user, clock_timestamp(), v_note)
  returning * into v_registration;
  return jsonb_build_object('attempt_id', v_registration.attempt_id, 'assignment_id', v_registration.assignment_id,
    'registered_at', v_registration.registered_at, 'note', v_registration.note);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_register_assignment_attempt(p_attempt uuid, p_assignment uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_register_assignment_attempt(p_attempt uuid, p_assignment uuid) TO authenticated;

comment on function public.fc_classes_register_assignment_attempt(p_attempt uuid, p_assignment uuid) is '
domain: classes
primary_entity: assignment_attempt
purpose: Register assignment attempt
reads: exam_attempts, exam_attempt_registrations, class_assignments, classes, class_member_periods
writes: none
access: authenticated
sync_impact: none
';
