-- fc_exams_delete_question_base: the questions of a template group stay (the author edits them, never removes one).
-- Rollback: restore the previous body (20261120102300_create_exams_functions.sql).

CREATE OR REPLACE FUNCTION public.fc_exams_delete_question_base(p_exam uuid, p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_group uuid;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  select group_id into v_group from public.questions where id = p_id and status <> 'retired';
  if v_group is null then
    raise exception 'not a question of this exam' using errcode = '42501';
  end if;
  perform public.fc_exams_assert_exam_group(p_exam, v_group);
  if exists (select 1 from public.question_groups where id = v_group and template_group_id is not null) then
    raise exception 'a question of a template group cannot be deleted' using errcode = '23514';
  end if;
  if exists (select 1 from public.exam_versions where p_id = any (question_ids) and not trial) then
    update public.questions set status = 'retired', updated_at = now() where id = p_id;
  else
    perform public.fc_exams_purge_trials(array(select id from public.exam_versions where p_id = any (question_ids) and trial));
    delete from public.questions where id = p_id;
  end if;
  perform public.fc_exams_renumber_questions(v_group);
  perform public.fc_exams_write_exam_audit(p_exam, 'exam.question_deleted', 'question', p_id);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_delete_question_base(p_exam uuid, p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_delete_question_base(p_exam uuid, p_id uuid) is '
domain: exams
primary_entity: question_base
purpose: Delete question base
reads: questions, exam_versions
writes: questions
access: internal
sync_impact: none
';
