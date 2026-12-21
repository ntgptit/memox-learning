-- fc_exams_delete_group_base: the groups of a template are fixed, none is deleted.
-- Rollback: restore the previous body (20261120102300_create_exams_functions.sql).

CREATE OR REPLACE FUNCTION public.fc_exams_delete_group_base(p_exam uuid, p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  perform public.fc_exams_assert_exam_group(p_exam, p_id);
  if exists (select 1 from public.question_groups where id = p_id and template_group_id is not null) then
    raise exception 'a group of the template cannot be deleted' using errcode = '23514';
  end if;
  delete from public.exam_items where exam_id = p_exam and group_id = p_id;
  if exists (
    select 1 from public.exam_versions v join public.questions q on q.id = any (v.question_ids) where q.group_id = p_id and not v.trial
  ) then
    update public.questions set status = 'retired', updated_at = now() where group_id = p_id;
  else
    perform public.fc_exams_purge_trials(array(
      select distinct v.id from public.exam_versions v join public.questions q on q.id = any (v.question_ids) where q.group_id = p_id and v.trial));
    delete from public.question_groups where id = p_id;
  end if;
  perform public.fc_exams_renumber_items(p_exam);
  perform public.fc_exams_write_exam_audit(p_exam, 'exam.group_deleted', 'question_group', p_id);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_delete_group_base(p_exam uuid, p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_delete_group_base(p_exam uuid, p_id uuid) is '
domain: exams
primary_entity: group_base
purpose: Delete group base
reads: exam_items, exam_versions, questions, question_groups
writes: exam_items, questions, question_groups
access: internal
sync_impact: none
';
