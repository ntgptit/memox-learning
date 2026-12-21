CREATE OR REPLACE FUNCTION public.fc_exams_assert_exam_authoring(p_exam uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_exams_assert_exam_writable(p_exam);
  perform public.fc_exams_assert_exam_draft(p_exam);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_exam_authoring(p_exam uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_exam_authoring(p_exam uuid) is '
domain: exams
primary_entity: exam_authoring
purpose: Assert exam authoring
reads: none
writes: none
access: internal
sync_impact: none
';
