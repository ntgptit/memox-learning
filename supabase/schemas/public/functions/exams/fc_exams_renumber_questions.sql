CREATE OR REPLACE FUNCTION public.fc_exams_renumber_questions(p_group uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  update public.questions set position = position + 1000000 where group_id = p_group;
  update public.questions q set position = r.n
  from (
    select id, row_number() over (order by (status = 'retired'), position) as n from public.questions where group_id = p_group
  ) r
  where q.id = r.id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_renumber_questions(p_group uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_renumber_questions(p_group uuid) is '
domain: exams
primary_entity: questions
purpose: Renumber questions
reads: questions
writes: questions
access: internal
sync_impact: none
';
