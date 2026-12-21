CREATE OR REPLACE FUNCTION public.fc_exams_teacher_grade_writing(p_submission_id uuid, p_score integer, p_feedback text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_row public.exam_writing_submissions;
  v_class uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_row from public.exam_writing_submissions s where s.id = p_submission_id for update;
  if not found then
    raise exception 'unknown writing submission' using errcode = '22023';
  end if;
  select a.class_id into v_class from public.class_assignments a where a.id = v_row.assignment_id;
  if not (public.fc_accounts_check_permission('exams.edit') or (v_class is not null and public.fc_classes_check_class_teacher(v_class))) then
    raise exception 'not allowed to grade this writing' using errcode = '42501';
  end if;
  if v_row.status = 'draft' then
    raise exception 'a draft cannot be graded' using errcode = '55000';
  end if;
  if p_score is null or p_score not between 0 and 50 then
    raise exception 'the score is 0 to 50' using errcode = '22023';
  end if;
  if char_length(coalesce(p_feedback, '')) > 2000 then
    raise exception 'the feedback holds at most 2000 characters' using errcode = '22023';
  end if;
  update public.exam_writing_submissions s set
    teacher_score = p_score, teacher_feedback = nullif(btrim(coalesce(p_feedback, '')), ''), teacher_id = (select auth.uid()),
    status = 'graded', graded_at = now(), updated_at = now()
  where s.id = v_row.id
  returning * into v_row;
  return public.fc_exams_get_writing_submission_json(v_row);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_teacher_grade_writing(p_submission_id uuid, p_score integer, p_feedback text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_teacher_grade_writing(p_submission_id uuid, p_score integer, p_feedback text) TO authenticated;

comment on function public.fc_exams_teacher_grade_writing(p_submission_id uuid, p_score integer, p_feedback text) is '
domain: exams
primary_entity: writing_submission
purpose: Grade a submitted writing as the teacher of its assignment class or an exam editor (teacher override of the AI rubric)
reads: exam_writing_submissions, class_assignments, classes, class_members, org_members, permissions, user_roles, role_permissions
writes: exam_writing_submissions
access: authenticated
sync_impact: none
';
