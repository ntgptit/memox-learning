CREATE OR REPLACE FUNCTION public.fc_exams_delete_question(p_exam uuid, p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before jsonb;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  perform public.fc_exams_lock_exam(p_exam);
  v_before := public.fc_exams_list_question_numbers(p_exam);
  perform public.fc_exams_delete_question_base(p_exam, p_id);
  perform public.fc_exams_repoint_questions(p_exam, v_before);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_delete_question(p_exam uuid, p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_delete_question(p_exam uuid, p_id uuid) TO authenticated;

comment on function public.fc_exams_delete_question(p_exam uuid, p_id uuid) is '
domain: exams
primary_entity: question
purpose: Delete question
reads: none
writes: none
access: authenticated
sync_impact: none
';
