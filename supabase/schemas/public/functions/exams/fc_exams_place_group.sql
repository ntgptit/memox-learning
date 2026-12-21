CREATE OR REPLACE FUNCTION public.fc_exams_place_group(p_exam uuid, p_id uuid, p_position integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_count integer;
  v_old integer;
  v_before jsonb;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  perform public.fc_exams_assert_exam_group(p_exam, p_id);
  perform public.fc_exams_lock_exam(p_exam);
  select count(*) into v_count from public.exam_items where exam_id = p_exam;
  if p_position is null or p_position < 1 or p_position > v_count then
    raise exception 'a group is placed between 1 and %', v_count using errcode = '22023';
  end if;
  select position into v_old from public.exam_items where exam_id = p_exam and group_id = p_id;
  if v_old = p_position then
    return;
  end if;
  v_before := public.fc_exams_list_question_numbers(p_exam);
  -- Positions are unique and positive: through a shifted range first.
  update public.exam_items set position = position + 1000000 where exam_id = p_exam;
  update public.exam_items i set position = case when o.n < p_position then o.n else o.n + 1 end
  from (
    select group_id, row_number() over (order by position)::integer as n from public.exam_items where exam_id = p_exam and group_id <> p_id
  ) o
  where i.exam_id = p_exam and i.group_id = o.group_id;
  update public.exam_items set position = p_position where exam_id = p_exam and group_id = p_id;
  perform public.fc_exams_repoint_questions(p_exam, v_before);
  perform public.fc_exams_write_exam_audit(p_exam, 'exam.group_moved', 'question_group', p_id);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_place_group(p_exam uuid, p_id uuid, p_position integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_place_group(p_exam uuid, p_id uuid, p_position integer) TO authenticated;

comment on function public.fc_exams_place_group(p_exam uuid, p_id uuid, p_position integer) is '
domain: exams
primary_entity: group
purpose: Place group
reads: exam_items
writes: exam_items
access: authenticated
sync_impact: none
';
