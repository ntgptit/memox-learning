-- The media library as a server-paged table source (TASK-ADMIN-DATA-TABLE), next to the unpaged list.
-- Definition: supabase/schemas/public/functions/media/fc_media_list_media_page.sql
-- Rollback plan: drop function public.fc_media_list_media_page(text, text, text, text, integer, integer).
CREATE OR REPLACE FUNCTION public.fc_media_list_media_page(p_search text DEFAULT NULL::text, p_kind text DEFAULT NULL::text, p_state text DEFAULT NULL::text, p_sort text DEFAULT 'created_desc'::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0) RETURNS TABLE(id uuid, object_path text, kind text, mime_type text, size_bytes bigint, original_name text, status text, created_at timestamp with time zone, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'created_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_content_editor();
  if v_sort not in ('created_asc', 'created_desc', 'name_asc', 'name_desc', 'size_asc', 'size_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_state is not null and p_state not in ('draft', 'published') then
    raise exception 'unknown state' using errcode = '22023';
  end if;
  return query
  select a.id, a.object_path, a.kind::text, a.mime_type, a.size_bytes::bigint, a.original_name, a.status::text, a.created_at, count(*) over ()
  from public.media_assets a
  where a.owner_user_id is null and a.owner_org_id is null
    and (coalesce(p_search, '') = '' or a.original_name ilike v_like)
    and (p_kind is null or a.kind::text = p_kind)
    and (p_state is null or a.status::text = p_state)
  order by
    case when v_sort = 'created_asc' then a.created_at end asc,
    case when v_sort = 'name_asc' then lower(a.original_name) end asc,
    case when v_sort = 'name_desc' then lower(a.original_name) end desc,
    case when v_sort = 'size_asc' then a.size_bytes end asc,
    case when v_sort = 'size_desc' then a.size_bytes end desc,
    a.created_at desc, a.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_list_media_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_list_media_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_media_list_media_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer) is '
domain: media
primary_entity: media
purpose: List the library files a page at a time (search by file name, kind and state filters, whitelisted sort), each row with the total of the filtered set
reads: media_assets
writes: none
access: authenticated
sync_impact: none
';
