CREATE OR REPLACE FUNCTION public.fc_questions_assert_question_draft(p_question uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_status text;
begin
  select status into v_status from public.questions where id = p_question;
  if not found then
    raise exception 'unknown question' using errcode = '22023';
  end if;
  if v_status <> 'draft' then
    raise exception 'only a draft question can be edited' using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_questions_assert_question_draft(p_question uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_questions_assert_question_draft(p_question uuid) is '
domain: questions
primary_entity: question_draft
purpose: Assert question draft
reads: questions
writes: none
access: internal
sync_impact: none
';
