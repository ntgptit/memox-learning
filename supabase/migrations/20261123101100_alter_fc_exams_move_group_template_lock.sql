-- fc_exams_move_group: the groups of a template keep their order.
-- Rollback: restore the previous body (20261120102300_create_exams_functions.sql).

CREATE OR REPLACE FUNCTION public.fc_exams_move_group(p_exam uuid, p_id uuid, p_delta integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_position integer;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  perform public.fc_exams_assert_exam_group(p_exam, p_id);
  if exists (select 1 from public.question_groups where id = p_id and template_group_id is not null) then
    raise exception 'a group of the template cannot be moved' using errcode = '23514';
  end if;
  if p_delta not in (-1, 1) then
    raise exception 'a group moves one place at a time' using errcode = '22023';
  end if;
  select position into v_position from public.exam_items where exam_id = p_exam and group_id = p_id;
  if v_position + p_delta < 1 or v_position + p_delta > (select count(*) from public.exam_items where exam_id = p_exam) then
    return;
  end if;
  perform public.fc_exams_place_group(p_exam, p_id, v_position + p_delta);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_move_group(p_exam uuid, p_id uuid, p_delta integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_move_group(p_exam uuid, p_id uuid, p_delta integer) TO authenticated;

comment on function public.fc_exams_move_group(p_exam uuid, p_id uuid, p_delta integer) is '
domain: exams
primary_entity: group
purpose: Move group
reads: exam_items
writes: none
access: authenticated
sync_impact: none
';
