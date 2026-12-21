CREATE OR REPLACE FUNCTION public.fc_exams_list_my_marks(p_exam uuid) RETURNS TABLE(version_id uuid, version integer, question_ref text, number integer, skill text, prompt text, bookmarked boolean, note text, updated_at timestamp with time zone, review_attempt_id uuid)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return query
  select v.id, v.version, m.question_ref, q.number, q.skill,
    (
      select left(x.question ->> 'prompt', 160)
      from jsonb_array_elements(v.snapshot -> 'groups') as g(item)
      cross join lateral jsonb_array_elements(g.item -> 'questions') as x(question)
      where x.question ->> 'ref' = m.question_ref limit 1
    ),
    m.bookmarked, m.note, m.updated_at, public.fc_exams_review_attempt(v.id, q.skill)
  from public.exam_question_marks m
  join public.exam_versions v on v.id = m.version_id
  join public.exam_version_index q on q.version_id = m.version_id and q.ref = m.question_ref
  where m.user_id = (select auth.uid()) and v.exam_id = p_exam and not v.trial
  order by v.version desc, q.number;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_my_marks(p_exam uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_my_marks(p_exam uuid) TO authenticated;

comment on function public.fc_exams_list_my_marks(p_exam uuid) is '
domain: exams
primary_entity: my_marks
purpose: List my marks
reads: exam_question_marks, exam_versions, exam_version_index
writes: none
access: authenticated
sync_impact: none
';
