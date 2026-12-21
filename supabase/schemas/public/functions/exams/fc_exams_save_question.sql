CREATE OR REPLACE FUNCTION public.fc_exams_save_question(p_exam uuid, p_group uuid, p_id uuid, p_question jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before jsonb;
  v_id uuid;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  perform public.fc_exams_lock_exam(p_exam);
  v_before := public.fc_exams_list_question_numbers(p_exam);
  v_id := public.fc_exams_save_question_base(p_exam, p_group, p_id, p_question);
  perform public.fc_exams_repoint_questions(p_exam, v_before - v_id::text);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_question(p_exam uuid, p_group uuid, p_id uuid, p_question jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_question(p_exam uuid, p_group uuid, p_id uuid, p_question jsonb) TO authenticated;

comment on function public.fc_exams_save_question(p_exam uuid, p_group uuid, p_id uuid, p_question jsonb) is '
domain: exams
primary_entity: question
purpose: Save question
reads: none
writes: none
access: authenticated
sync_impact: none
';
