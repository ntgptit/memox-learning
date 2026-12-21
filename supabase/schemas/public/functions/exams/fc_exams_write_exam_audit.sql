CREATE OR REPLACE FUNCTION public.fc_exams_write_exam_audit(p_exam uuid, p_action text, p_target_type text, p_target_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.fc_exams_check_personal(p_exam) then
    perform public.fc_admin_write_audit(p_action, p_target_type, p_target_id::text);
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_write_exam_audit(p_exam uuid, p_action text, p_target_type text, p_target_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_write_exam_audit(p_exam uuid, p_action text, p_target_type text, p_target_id uuid) is '
domain: exams
primary_entity: exam_audit
purpose: Write exam audit
reads: none
writes: none
access: internal
sync_impact: none
';
