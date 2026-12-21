CREATE OR REPLACE FUNCTION public.fc_classes_create_class_assignment(p_class uuid, p_version uuid, p_mode text, p_settings jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_settings jsonb := coalesce(p_settings, '{}'::jsonb);
  v_scope text;
  v_opens timestamptz;
  v_due timestamptz;
  v_max integer;
  v_policy text;
  v_assignment public.class_assignments;
  v_exam uuid;
begin
  perform public.fc_classes_get_class_for_write(p_class, 'teach');
  if p_mode is null or p_mode not in ('practice', 'mock') then
    raise exception 'the mode is practice or mock' using errcode = '23514';
  end if;
  if jsonb_typeof(v_settings) <> 'object' then
    raise exception 'the settings are an object' using errcode = '23514';
  end if;
  v_scope := coalesce(v_settings ->> 'scope', 'class');
  if v_scope not in ('class', 'targets') then
    raise exception 'the scope is class or targets' using errcode = '23514';
  end if;
  if v_scope = 'targets' and jsonb_typeof(v_settings -> 'targets') is distinct from 'array' then
    raise exception 'an assignment to some learners lists them in targets' using errcode = '23514';
  end if;
  select exam_id into v_exam from public.exam_versions where id = p_version for share;
  if not found then
    raise exception 'no such exam version' using errcode = 'P0002';
  end if;
  if not public.fc_classes_check_assign_exam(p_version, p_class) then
    raise exception 'only a published system exam version can be assigned' using errcode = '23514';
  end if;
  -- TPK-KIND-04: the assignment's mode is the exam's kind.
  perform public.fc_exams_assert_attempt_mode(v_exam, p_mode);

  v_opens := (v_settings ->> 'opens_at')::timestamptz;
  v_due := (v_settings ->> 'due_at')::timestamptz;
  v_max := case when v_settings ? 'max_attempts' then (v_settings ->> 'max_attempts')::integer
                when p_mode = 'mock' then 1 end;
  v_policy := coalesce(v_settings ->> 'grading_policy', case p_mode when 'mock' then 'first' else 'highest' end);
  if v_due is not null and v_due <= now() then
    raise exception 'the due date is in the past' using errcode = '23514';
  end if;
  if v_max is not null and v_max < 1 then
    raise exception 'max_attempts is at least 1, or null for unlimited' using errcode = '23514';
  end if;

  insert into public.class_assignments (class_id, version_id, mode, scope, opens_at, due_at, max_attempts, grading_policy, created_by)
  values (p_class, p_version, p_mode, v_scope, v_opens, v_due, v_max, v_policy, (select auth.uid()))
  returning * into v_assignment;
  if v_scope = 'targets' then
    perform public.fc_classes_apply_assignment_targets(v_assignment,
      array(select (x #>> '{}')::uuid from jsonb_array_elements(v_settings -> 'targets') x));
  end if;
  return public.fc_classes_get_assignment_teacher_payload(v_assignment);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_create_class_assignment(p_class uuid, p_version uuid, p_mode text, p_settings jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_create_class_assignment(p_class uuid, p_version uuid, p_mode text, p_settings jsonb) TO authenticated;

comment on function public.fc_classes_create_class_assignment(p_class uuid, p_version uuid, p_mode text, p_settings jsonb) is '
domain: classes
primary_entity: class_assignment
purpose: Create class assignment
reads: exam_versions, exams
writes: none
access: authenticated
sync_impact: none
';
