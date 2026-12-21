CREATE OR REPLACE FUNCTION public.fc_exams_renumber_items(p_exam uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  update public.exam_items set position = position + 1000000 where exam_id = p_exam;
  update public.exam_items i set position = r.n
  from (select group_id, row_number() over (order by position) as n from public.exam_items where exam_id = p_exam) r
  where i.exam_id = p_exam and i.group_id = r.group_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_renumber_items(p_exam uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_renumber_items(p_exam uuid) is '
domain: exams
primary_entity: items
purpose: Renumber items
reads: exam_items
writes: exam_items
access: internal
sync_impact: none
';
