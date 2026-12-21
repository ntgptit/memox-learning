CREATE OR REPLACE FUNCTION public.fc_exams_archive_my_exam(p_id uuid, p_archived boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not exists (select 1 from public.exams where id = p_id and owner_user_id = (select auth.uid())) then
    raise exception 'not your exam' using errcode = '42501';
  end if;
  update public.exams set archived_at = case when p_archived then coalesce(archived_at, now()) else null end, updated_at = now() where id = p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_archive_my_exam(p_id uuid, p_archived boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_archive_my_exam(p_id uuid, p_archived boolean) TO authenticated;

comment on function public.fc_exams_archive_my_exam(p_id uuid, p_archived boolean) is '
domain: exams
primary_entity: my_exam
purpose: Archive my exam
reads: exams
writes: exams
access: authenticated
sync_impact: exams
';
