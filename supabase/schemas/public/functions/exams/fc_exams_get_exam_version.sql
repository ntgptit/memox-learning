CREATE OR REPLACE FUNCTION public.fc_exams_get_exam_version(p_version uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_version public.exam_versions;
begin
  perform public.fc_accounts_assert_permission('exams.edit');
  perform public.fc_exams_assert_system_exam((select exam_id from public.exam_versions where id = p_version));
  select * into v_version from public.exam_versions where id = p_version;
  if not found then
    return null;
  end if;
  return public.fc_exams_get_exam_with_answers(v_version.snapshot, (select keys from public.exam_version_keys where version_id = p_version))
    || jsonb_build_object('version', jsonb_build_object('id', v_version.id, 'exam_id', v_version.exam_id, 'version', v_version.version,
      'published_at', v_version.published_at, 'unpublished_at', v_version.unpublished_at));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_exam_version(p_version uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_exam_version(p_version uuid) TO authenticated;

comment on function public.fc_exams_get_exam_version(p_version uuid) is '
domain: exams
primary_entity: exam_version
purpose: Get exam version
reads: exam_versions, exam_version_keys
writes: none
access: authenticated
sync_impact: none
';
