CREATE OR REPLACE FUNCTION public.fc_exams_unpublish_exam(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_version public.exam_versions;
begin
  perform public.fc_exams_assert_system_exam(p_id);
  if not (select public.fc_accounts_check_permission('exams.publish')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  perform 1 from public.exams where id = p_id for update;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  select * into v_version from public.exam_versions where exam_id = p_id and unpublished_at is null;
  if not found then
    raise exception 'the exam has no live version' using errcode = '23514';
  end if;
  update public.exam_versions set unpublished_at = now() where id = v_version.id;
  update public.exams set status = 'draft', updated_at = now() where id = p_id;
  perform public.fc_admin_write_audit('exam.unpublished', 'exam', p_id::text, null, jsonb_build_object('version', v_version.version));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_unpublish_exam(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_unpublish_exam(p_id uuid) TO authenticated;

comment on function public.fc_exams_unpublish_exam(p_id uuid) is '
domain: exams
primary_entity: exam
purpose: Unpublish exam
reads: exams, exam_versions
writes: exam_versions, exams
access: authenticated
sync_impact: exam_versions, exams
';
