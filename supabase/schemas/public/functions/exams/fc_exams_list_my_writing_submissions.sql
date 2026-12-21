CREATE OR REPLACE FUNCTION public.fc_exams_list_my_writing_submissions(p_prompt_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return coalesce((
    select jsonb_agg(public.fc_exams_get_writing_submission_json(s) order by s.updated_at desc, s.id)
    from public.exam_writing_submissions s
    where s.user_id = (select auth.uid()) and (p_prompt_id is null or s.prompt_id = p_prompt_id)
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_my_writing_submissions(p_prompt_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_my_writing_submissions(p_prompt_id uuid) TO authenticated;

comment on function public.fc_exams_list_my_writing_submissions(p_prompt_id uuid) is '
domain: exams
primary_entity: writing_submission
purpose: List the writing submissions of the signed-in learner, optionally of one prompt
reads: exam_writing_submissions
writes: none
access: authenticated
sync_impact: none
';
