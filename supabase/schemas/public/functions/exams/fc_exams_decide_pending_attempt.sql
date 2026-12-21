CREATE OR REPLACE FUNCTION public.fc_exams_decide_pending_attempt(p_attempt uuid, p_decision text, p_note text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_attempt public.exam_attempts;
  v_assignment public.class_assignments;
  v_counted integer;
  v_status text;
  v_reason text;
  v_pending_note text;
  v_org uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  -- Who and which assignment first, without a lock, to take the slot lock before the row lock (the order of exam_save_attempt).
  select * into v_attempt from public.exam_attempts x where x.id = p_attempt;
  if found and v_attempt.assignment_id is not null then
    select * into v_assignment from public.class_assignments a where a.id = v_attempt.assignment_id;
  end if;
  if v_assignment.id is null or not public.fc_classes_check_class_teacher(v_assignment.class_id) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  select c.owner_org_id into v_org from public.classes c where c.id = v_assignment.class_id;
  if v_org is not null then
    perform public.fc_organizations_assert_org_active(v_org);
  end if;
  if p_decision is null or p_decision not in ('count', 'personal') then
    raise exception 'the decision is count or personal' using errcode = '22023';
  end if;
  if char_length(v_note) > 500 then
    raise exception 'the note has at most 500 characters' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(concat_ws(':', 'exam_assignment_slot', v_attempt.assignment_id, v_attempt.user_id), 0));
  select * into v_attempt from public.exam_attempts x where x.id = p_attempt for update;
  select * into v_assignment from public.class_assignments a where a.id = v_attempt.assignment_id for share;
  if v_attempt.assignment_status is distinct from 'pending_verification' then
    raise exception 'the attempt does not wait for a decision' using errcode = '23514';
  end if;
  v_pending_note := v_attempt.assignment_note;

  if p_decision = 'personal' then
    v_status := 'personal';
    v_reason := 'teacher_rejected';
  else
    -- "Tính" only while a slot is free; it takes the next one and never displaces a counted attempt (E23).
    select count(*) into v_counted
    from public.exam_attempts x
    where x.assignment_id = v_assignment.id and x.user_id = v_attempt.user_id and x.assignment_status = 'counted';
    if v_assignment.max_attempts is not null and v_counted >= v_assignment.max_attempts then
      v_status := 'personal';
      v_reason := 'no_attempts_left';
    else
      v_status := 'counted';
      v_reason := null;
    end if;
  end if;

  update public.exam_attempts x set
    assignment_status = v_status,
    assignment_note = v_reason,
    verified_by = (select auth.uid()),
    verified_at = now(),
    verification_note = v_note
  where x.id = p_attempt
  returning * into v_attempt;

  perform public.fc_admin_write_audit('assignment.attempt_verified', 'exam_attempt', p_attempt::text,
    jsonb_build_object('assignment_id', v_assignment.id, 'status', 'pending_verification',
      'note', v_pending_note),
    jsonb_build_object('assignment_id', v_assignment.id, 'decision', p_decision, 'status', v_status, 'note', v_reason),
    v_note);

  return jsonb_build_object('id', v_attempt.id, 'assignment_id', v_attempt.assignment_id, 'user_id', v_attempt.user_id,
    'assignment_status', v_attempt.assignment_status, 'assignment_note', v_attempt.assignment_note,
    'verified_by', v_attempt.verified_by, 'verified_at', v_attempt.verified_at, 'verification_note', v_attempt.verification_note);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_decide_pending_attempt(p_attempt uuid, p_decision text, p_note text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_decide_pending_attempt(p_attempt uuid, p_decision text, p_note text) TO authenticated;

comment on function public.fc_exams_decide_pending_attempt(p_attempt uuid, p_decision text, p_note text) is '
domain: exams
primary_entity: pending_attempt
purpose: Decide pending attempt
reads: exam_attempts, class_assignments
writes: exam_attempts
access: authenticated
sync_impact: exam_attempts
';
