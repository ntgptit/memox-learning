CREATE OR REPLACE FUNCTION public.fc_questions_assert_system_question(p_question uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if exists (
    select 1 from public.questions q join public.question_groups g on g.id = q.group_id
    where q.id = p_question and (g.owner_user_id is not null or g.owner_org_id is not null)
  ) then
    raise exception 'personal content is not in the system bank' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_questions_assert_system_question(p_question uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_questions_assert_system_question(p_question uuid) is '
domain: questions
primary_entity: system_question
purpose: Assert system question
reads: questions, question_groups
writes: none
access: internal
sync_impact: none
';
