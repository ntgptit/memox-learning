CREATE OR REPLACE FUNCTION public.fc_questions_assert_question_group_editable(p_group uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not exists (select 1 from public.question_groups where id = p_group) then
    raise exception 'unknown question group' using errcode = '22023';
  end if;
  if exists (select 1 from public.questions where group_id = p_group and status = 'approved') then
    raise exception 'reopen the approved questions before editing the group' using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_questions_assert_question_group_editable(p_group uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_questions_assert_question_group_editable(p_group uuid) is '
domain: questions
primary_entity: question_group_editable
purpose: Assert question group editable
reads: question_groups, questions
writes: none
access: internal
sync_impact: none
';
