-- WBS-EXM-P1-05: learners report a problem with a question of a published exam version (wrong key, typo, audio, image, other).
-- One open report per learner, version and question: reporting again updates the open report. Server-only table (not replicated),
-- written only through fc_exams_report_question_issue; clients have no privilege on it.
-- Rollback plan: drop function public.fc_exams_report_question_issue(uuid, text, text, text); drop table public.exam_question_reports;

CREATE TABLE public.exam_question_reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    version_id uuid NOT NULL REFERENCES public.exam_versions(id) ON DELETE CASCADE,
    question_ref text NOT NULL,
    reason text NOT NULL,
    detail text DEFAULT ''::text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_question_reports_reason_check CHECK (reason = ANY (ARRAY['wrong_key'::text, 'typo'::text, 'audio_issue'::text, 'image_issue'::text, 'other'::text])),
    CONSTRAINT exam_question_reports_detail_check CHECK (char_length(detail) <= 500),
    CONSTRAINT exam_question_reports_status_check CHECK (status = ANY (ARRAY['open'::text, 'resolved'::text, 'dismissed'::text]))
);

CREATE UNIQUE INDEX exam_question_reports_user_open_idx ON public.exam_question_reports USING btree (user_id, version_id, question_ref) WHERE (status = 'open'::text);
CREATE INDEX exam_question_reports_version_idx ON public.exam_question_reports USING btree (version_id, question_ref);
CREATE INDEX exam_question_reports_exam_idx ON public.exam_question_reports USING btree (exam_id);
CREATE INDEX exam_question_reports_user_idx ON public.exam_question_reports USING btree (user_id);

ALTER TABLE public.exam_question_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.exam_question_reports FROM PUBLIC, anon, authenticated;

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
