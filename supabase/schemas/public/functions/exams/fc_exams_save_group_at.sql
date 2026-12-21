CREATE OR REPLACE FUNCTION public.fc_exams_save_group_at(p_exam uuid, p_position integer, p_group jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  perform public.fc_exams_lock_exam(p_exam);
  v_id := public.fc_exams_save_group(p_exam, null, p_group);
  perform public.fc_exams_place_group(p_exam, v_id, p_position);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_group_at(p_exam uuid, p_position integer, p_group jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_group_at(p_exam uuid, p_position integer, p_group jsonb) TO authenticated;

comment on function public.fc_exams_save_group_at(p_exam uuid, p_position integer, p_group jsonb) is '
domain: exams
primary_entity: group_at
purpose: Save group at
reads: none
writes: none
access: authenticated
sync_impact: none
';
