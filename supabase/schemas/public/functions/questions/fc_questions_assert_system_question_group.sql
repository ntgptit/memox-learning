CREATE OR REPLACE FUNCTION public.fc_questions_assert_system_question_group(p_group uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if exists (select 1 from public.question_groups where id = p_group and (owner_user_id is not null or owner_org_id is not null)) then
    raise exception 'personal content is not in the system bank' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_questions_assert_system_question_group(p_group uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_questions_assert_system_question_group(p_group uuid) is '
domain: questions
primary_entity: system_question_group
purpose: Assert system question group
reads: question_groups
writes: none
access: internal
sync_impact: none
';
