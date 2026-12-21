CREATE OR REPLACE FUNCTION public.fc_exams_purge_trials(p_versions uuid[]) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_ids uuid[] := array(select v.id from public.exam_versions v where v.id = any (coalesce(p_versions, '{}')) and v.trial);
begin
  if cardinality(v_ids) = 0 then
    return;
  end if;
  delete from public.exam_question_marks where version_id = any (v_ids);
  -- Answers and results go with their attempt (on delete cascade).
  delete from public.exam_attempts where version_id = any (v_ids);
  delete from public.exam_version_transcripts where version_id = any (v_ids);
  delete from public.exam_version_index where version_id = any (v_ids);
  delete from public.exam_version_keys where version_id = any (v_ids);
  delete from public.exam_versions where id = any (v_ids);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_purge_trials(p_versions uuid[]) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_purge_trials(p_versions uuid[]) is '
domain: exams
primary_entity: trials
purpose: Purge trials
reads: exam_versions, exam_question_marks, exam_attempts, exam_version_transcripts, exam_version_index, exam_version_keys
writes: exam_question_marks, exam_attempts, exam_version_transcripts, exam_version_index, exam_version_keys, exam_versions
access: internal
sync_impact: exam_question_marks, exam_attempts, exam_version_transcripts, exam_version_index, exam_version_keys, exam_versions
';
