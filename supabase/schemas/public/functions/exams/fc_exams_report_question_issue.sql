CREATE OR REPLACE FUNCTION public.fc_exams_report_question_issue(p_version_id uuid, p_question_ref text, p_reason text, p_detail text DEFAULT ''::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_detail text := btrim(coalesce(p_detail, ''));
  v_exam uuid;
  v_id uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_reason is null or p_reason not in ('wrong_key', 'typo', 'audio_issue', 'image_issue', 'other') then
    raise exception 'unknown report reason' using errcode = '22023';
  end if;
  if char_length(v_detail) > 500 then
    raise exception 'the report detail is too long' using errcode = '22023';
  end if;
  select v.exam_id into v_exam from public.exam_versions v where v.id = p_version_id and not v.trial;
  if v_exam is null
     or not exists (select 1 from public.exam_version_index q where q.version_id = p_version_id and q.ref = p_question_ref) then
    raise exception 'unknown question' using errcode = '22023';
  end if;
  insert into public.exam_question_reports (user_id, exam_id, version_id, question_ref, reason, detail)
  values (v_user, v_exam, p_version_id, p_question_ref, p_reason, v_detail)
  on conflict (user_id, version_id, question_ref) where status = 'open'
  do update set reason = excluded.reason, detail = excluded.detail, updated_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_report_question_issue(p_version_id uuid, p_question_ref text, p_reason text, p_detail text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_report_question_issue(p_version_id uuid, p_question_ref text, p_reason text, p_detail text) TO authenticated;

comment on function public.fc_exams_report_question_issue(p_version_id uuid, p_question_ref text, p_reason text, p_detail text) is '
domain: exams
primary_entity: question_issue
purpose: Report question issue
reads: exam_versions, exam_version_index, exam_question_reports
writes: exam_question_reports
access: authenticated
sync_impact: none
';
