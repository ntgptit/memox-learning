CREATE OR REPLACE FUNCTION public.fc_exams_preview_exam(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_built jsonb;
begin
  perform public.fc_exams_assert_exam_writable(p_id);
  v_built := public.fc_exams_build_snapshot(p_id);
  return public.fc_exams_get_exam_with_answers(v_built -> 'snapshot', v_built -> 'keys');
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_preview_exam(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_preview_exam(p_id uuid) TO authenticated;

comment on function public.fc_exams_preview_exam(p_id uuid) is '
domain: exams
primary_entity: exam
purpose: Preview exam
reads: none
writes: none
access: authenticated
sync_impact: none
';
