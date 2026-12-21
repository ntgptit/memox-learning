-- The content tags and sources as server-paged table sources (TASK-ADMIN-DATA-TABLE). New functions next to the unpaged lists, which still feed the option lists of the deck forms.
-- Definition: supabase/schemas/public/functions/content/fc_content_list_content_tags_page.sql
-- Rollback plan: drop function public.fc_content_list_content_tags_page(text, text, text, text, integer, integer).
CREATE OR REPLACE FUNCTION public.fc_content_list_content_tags_page(p_search text DEFAULT NULL::text, p_kind text DEFAULT NULL::text, p_state text DEFAULT NULL::text, p_sort text DEFAULT 'kind_asc'::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0) RETURNS TABLE(id uuid, kind text, slug text, name text, sort_order integer, archived boolean, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'kind_asc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_content_editor();
  if v_sort not in ('kind_asc', 'kind_desc', 'name_asc', 'name_desc', 'slug_asc', 'slug_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_state is not null and p_state not in ('active', 'archived') then
    raise exception 'unknown state' using errcode = '22023';
  end if;
  return query
  select t.id, t.kind, t.slug, t.name, t.sort_order, t.archived_at is not null, count(*) over ()
  from public.content_tags t
  where (coalesce(p_search, '') = '' or t.name ilike v_like or t.slug ilike v_like)
    and (p_kind is null or t.kind = p_kind)
    and (p_state is null or (p_state = 'archived') = (t.archived_at is not null))
  order by
    case when v_sort = 'kind_asc' then t.kind end asc,
    case when v_sort = 'kind_desc' then t.kind end desc,
    case when v_sort = 'name_asc' then lower(t.name) end asc,
    case when v_sort = 'name_desc' then lower(t.name) end desc,
    case when v_sort = 'slug_asc' then t.slug end asc,
    case when v_sort = 'slug_desc' then t.slug end desc,
    t.kind, t.sort_order, t.name, t.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_list_content_tags_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_list_content_tags_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_content_list_content_tags_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer) is '
domain: content
primary_entity: content_tags
purpose: List content tags a page at a time (search by name or slug, kind and state filters, whitelisted sort), each row with the total of the filtered set
reads: content_tags
writes: none
access: authenticated
sync_impact: none
';
