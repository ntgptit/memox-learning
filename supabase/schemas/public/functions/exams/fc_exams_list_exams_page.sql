CREATE OR REPLACE FUNCTION public.fc_exams_list_exams_page(p_search text DEFAULT NULL::text, p_state text DEFAULT NULL::text, p_sort text DEFAULT 'updated_desc'::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0, p_kind text DEFAULT NULL::text) RETURNS TABLE(id uuid, code text, title text, status text, kind text, format_name text, blueprint_id uuid, blueprint_version integer, group_count bigint, live_version integer, version_count bigint, updated_at timestamp with time zone, deleted_at timestamp with time zone, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'updated_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_permission('exams.edit');
  if v_sort not in ('updated_asc', 'updated_desc', 'title_asc', 'title_desc', 'groups_asc', 'groups_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_state is not null and p_state not in ('draft', 'live', 'deleted') then
    raise exception 'unknown state' using errcode = '22023';
  end if;
  if p_kind is not null and p_kind not in ('test', 'practice') then
    raise exception 'unknown kind' using errcode = '22023';
  end if;
  return query
  with rows as (
    select e.id, e.code, e.title, e.status, e.kind, f.name as format_name, b.id as blueprint_id, b.version as blueprint_version,
      (select count(*) from public.exam_items i where i.exam_id = e.id) as group_count,
      (select v.version from public.exam_versions v where v.exam_id = e.id and v.unpublished_at is null) as live_version,
      (select count(*) from public.exam_versions v where v.exam_id = e.id and not v.trial) as version_count,
      e.updated_at, e.deleted_at
    from public.exams e
    join public.exam_blueprints b on b.id = e.blueprint_id
    join public.exam_formats f on f.id = b.format_id
    -- System exams only: a teacher's own exams are listed by my_list_exams, to them alone.
    where e.owner_user_id is null and e.owner_org_id is null
  )
  select r.id, r.code, r.title, r.status, r.kind, r.format_name, r.blueprint_id, r.blueprint_version, r.group_count, r.live_version, r.version_count, r.updated_at, r.deleted_at, count(*) over ()
  from rows r
  where (coalesce(p_search, '') = '' or r.title ilike v_like or r.code ilike v_like)
    -- A deleted exam (soft delete) is listed only under the "deleted" state; the other states never show it.
    and ((coalesce(p_state, '') = 'deleted') = (r.deleted_at is not null))
    and (p_state is null or p_state = 'deleted' or (p_state = 'live') = (r.live_version is not null))
    and (p_kind is null or r.kind = p_kind)
  order by
    case when v_sort = 'updated_asc' then r.updated_at end asc,
    case when v_sort = 'title_asc' then lower(r.title) end asc,
    case when v_sort = 'title_desc' then lower(r.title) end desc,
    case when v_sort = 'groups_asc' then r.group_count end asc,
    case when v_sort = 'groups_desc' then r.group_count end desc,
    r.updated_at desc, r.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_exams_page(p_search text, p_state text, p_sort text, p_limit integer, p_offset integer, p_kind text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_exams_page(p_search text, p_state text, p_sort text, p_limit integer, p_offset integer, p_kind text) TO authenticated;

comment on function public.fc_exams_list_exams_page(p_search text, p_state text, p_sort text, p_limit integer, p_offset integer, p_kind text) is '
domain: exams
primary_entity: exams
purpose: List the system exams a page at a time (search by title or code, draft, live or deleted filter, test or practice filter, whitelisted sort), each row with the total of the filtered set
reads: exam_items, exam_versions, exams, exam_blueprints, exam_formats
writes: none
access: authenticated
sync_impact: none
';
