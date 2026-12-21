CREATE OR REPLACE FUNCTION public.fc_exams_reopen_exam(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_status text;
begin
  perform public.fc_exams_assert_system_exam(p_id);
  perform public.fc_accounts_assert_permission('exams.edit');
  select status into v_status from public.exams where id = p_id for update;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  if v_status = 'draft' then
    return;
  end if;
  update public.exams set status = 'draft', updated_at = now() where id = p_id;
  perform public.fc_admin_write_audit('exam.reopened', 'exam', p_id::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_reopen_exam(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_reopen_exam(p_id uuid) TO authenticated;

comment on function public.fc_exams_reopen_exam(p_id uuid) is '
domain: exams
primary_entity: exam
purpose: Reopen exam
reads: exams
writes: exams
access: authenticated
sync_impact: exams
';
