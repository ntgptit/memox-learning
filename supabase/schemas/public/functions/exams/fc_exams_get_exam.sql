CREATE OR REPLACE FUNCTION public.fc_exams_get_exam(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
begin
  perform public.fc_exams_assert_exam_writable(p_id);
  select * into v_exam from public.exams where id = p_id;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'exam', to_jsonb(v_exam),
    'blueprint', (
      select jsonb_build_object('id', b.id, 'version', b.version, 'status', b.status, 'format_id', f.id, 'format_name', f.name)
      from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id where b.id = v_exam.blueprint_id
    ),
    'check', public.fc_exams_check_exam(p_id),
    'versions', coalesce((
      select jsonb_agg(jsonb_build_object('id', v.id, 'version', v.version, 'blueprint_id', v.blueprint_id,
        'total_questions', v.total_questions, 'total_score', v.total_score, 'total_seconds', v.total_seconds,
        'published_at', v.published_at, 'unpublished_at', v.unpublished_at) order by v.version desc)
      from public.exam_versions v where v.exam_id = p_id and not v.trial
    ), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_exam(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_exam(p_id uuid) TO authenticated;

comment on function public.fc_exams_get_exam(p_id uuid) is '
domain: exams
primary_entity: exam
purpose: Get exam
reads: exams, exam_blueprints, exam_formats, exam_versions
writes: none
access: authenticated
sync_impact: none
';
