CREATE OR REPLACE FUNCTION public.fc_exams_soft_delete_exams(p_ids uuid[]) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
  v_count integer := 0;
begin
  if not (select public.fc_accounts_check_permission('exams.delete')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_ids), 0) not between 1 and 100 then
    raise exception 'between 1 and 100 exams at a time' using errcode = '22023';
  end if;
  -- Soft delete (TASK exam table): the row and its versions stay; an exam with a live version is skipped (unpublish it first), as is one already deleted.
  -- Rows are locked in id order so two bulk calls cannot deadlock; a row that does not qualify is skipped, and the count says how many changed.
  for v_id in
    select e.id from public.exams e
    where e.id = any(p_ids) and e.owner_user_id is null and e.owner_org_id is null and e.deleted_at is null
      and not exists (select 1 from public.exam_versions v where v.exam_id = e.id and not v.trial and v.unpublished_at is null)
    order by e.id for update
  loop
    update public.exams set deleted_at = now(), updated_at = now() where id = v_id;
    perform public.fc_admin_write_audit('exam.soft_deleted', 'exam', v_id::text);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_soft_delete_exams(p_ids uuid[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_soft_delete_exams(p_ids uuid[]) TO authenticated;

comment on function public.fc_exams_soft_delete_exams(p_ids uuid[]) is '
domain: exams
primary_entity: exams
purpose: Soft delete system exams in bulk (skips live and already deleted ones), returning how many were deleted
reads: exams, exam_versions
writes: exams
access: authenticated
sync_impact: none
';
