CREATE OR REPLACE FUNCTION public.fc_exams_assert_exam_group(p_exam uuid, p_group uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not exists (select 1 from public.exam_items where exam_id = p_exam and group_id = p_group) then
    raise exception 'not a group of this exam' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_exam_group(p_exam uuid, p_group uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_exam_group(p_exam uuid, p_group uuid) is '
domain: exams
primary_entity: exam_group
purpose: Assert exam group
reads: exam_items
writes: none
access: internal
sync_impact: none
';
