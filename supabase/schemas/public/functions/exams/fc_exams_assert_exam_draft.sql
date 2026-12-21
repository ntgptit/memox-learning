CREATE OR REPLACE FUNCTION public.fc_exams_assert_exam_draft(p_id uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_status text;
  v_deleted_at timestamptz;
begin
  select status, deleted_at into v_status, v_deleted_at from public.exams where id = p_id;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  if v_deleted_at is not null then
    raise exception 'restore the deleted exam before editing it' using errcode = '23514';
  end if;
  if v_status <> 'draft' then
    raise exception 'only a draft exam can be edited; reopen it first' using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_exam_draft(p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_exam_draft(p_id uuid) is '
domain: exams
primary_entity: exam_draft
purpose: Assert exam draft
reads: exams
writes: none
access: internal
sync_impact: none
';
