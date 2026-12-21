CREATE OR REPLACE FUNCTION public.fc_exams_list_exams() RETURNS TABLE(id uuid, code text, title text, status text, format_id uuid, format_name text, blueprint_id uuid, blueprint_version integer, group_count bigint, live_version integer, version_count bigint, updated_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('exams.edit');
  return query
  select e.id, e.code, e.title, e.status, f.id, f.name, b.id, b.version,
    (select count(*) from public.exam_items i where i.exam_id = e.id),
    (select v.version from public.exam_versions v where v.exam_id = e.id and v.unpublished_at is null),
    (select count(*) from public.exam_versions v where v.exam_id = e.id and not v.trial),
    e.updated_at
  from public.exams e
  join public.exam_blueprints b on b.id = e.blueprint_id
  join public.exam_formats f on f.id = b.format_id
  -- System exams only: a teacher's own exams are listed by my_list_exams, to them alone.
  where e.owner_user_id is null and e.owner_org_id is null and e.deleted_at is null
  order by e.updated_at desc, e.id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_exams() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_exams() TO authenticated;

comment on function public.fc_exams_list_exams() is '
domain: exams
primary_entity: exams
purpose: List exams
reads: exam_items, exam_versions, exams, exam_blueprints, exam_formats
writes: none
access: authenticated
sync_impact: none
';
