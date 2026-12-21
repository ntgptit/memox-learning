CREATE OR REPLACE FUNCTION public.fc_exams_delete_exam(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- A system exam is deleted by an admin; a personal one by its owner (E30: even without the teacher role any more).
  if exists (select 1 from public.exams where id = p_id and (owner_user_id is not null or owner_org_id is not null)) then
    perform public.fc_exams_assert_exam_writable(p_id);
  else
    if not (select public.fc_accounts_check_permission('exams.delete')) then
      raise exception 'admin role required' using errcode = '42501';
    end if;
    if not exists (select 1 from public.exams where id = p_id) then
      raise exception 'unknown exam' using errcode = '22023';
    end if;
  end if;
  if exists (select 1 from public.exams where id = p_id and deleted_at is not null) then
    raise exception 'restore the deleted exam before permanently removing it' using errcode = '23514';
  end if;
  if exists (select 1 from public.exam_versions where exam_id = p_id and not trial) then
    raise exception 'an exam that was published is kept; unpublish it instead' using errcode = '23514';
  end if;
  -- Trial snapshots of the draft go with it (test data, docs/product/features/topik-exam-domain.md TPK-TRY-03).
  perform public.fc_exams_purge_trials(array(select id from public.exam_versions where exam_id = p_id and trial));
  delete from public.exams where id = p_id;
  perform public.fc_admin_write_audit('exam.deleted', 'exam', p_id::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_delete_exam(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_delete_exam(p_id uuid) TO authenticated;

comment on function public.fc_exams_delete_exam(p_id uuid) is '
domain: exams
primary_entity: exam
purpose: Delete exam
reads: exams, exam_versions
writes: exams
access: authenticated
sync_impact: exams
';
