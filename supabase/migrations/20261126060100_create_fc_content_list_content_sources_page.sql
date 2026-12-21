-- The content sources as a server-paged table source (TASK-ADMIN-DATA-TABLE), next to the unpaged list that feeds the deck forms.
-- Definition: supabase/schemas/public/functions/content/fc_content_list_content_sources_page.sql
-- Rollback plan: drop function public.fc_content_list_content_sources_page(text, text, text, text, integer, integer).
CREATE OR REPLACE FUNCTION public.fc_content_list_content_sources_page(p_search text DEFAULT NULL::text, p_license text DEFAULT NULL::text, p_state text DEFAULT NULL::text, p_sort text DEFAULT 'name_asc'::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0) RETURNS TABLE(id uuid, name text, author text, url text, license text, license_note text, archived boolean, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'name_asc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_content_editor();
  if v_sort not in ('name_asc', 'name_desc', 'author_asc', 'author_desc', 'license_asc', 'license_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_state is not null and p_state not in ('active', 'archived') then
    raise exception 'unknown state' using errcode = '22023';
  end if;
  return query
  select s.id, s.name, s.author, s.url, s.license, s.license_note, s.archived_at is not null, count(*) over ()
  from public.content_sources s
  where not s.is_self_default
    and (coalesce(p_search, '') = '' or s.name ilike v_like or s.author ilike v_like)
    and (p_license is null or s.license = p_license)
    and (p_state is null or (p_state = 'archived') = (s.archived_at is not null))
  order by
    case when v_sort = 'name_asc' then lower(s.name) end asc,
    case when v_sort = 'name_desc' then lower(s.name) end desc,
    case when v_sort = 'author_asc' then lower(s.author) end asc nulls last,
    case when v_sort = 'author_desc' then lower(s.author) end desc nulls last,
    case when v_sort = 'license_asc' then s.license end asc,
    case when v_sort = 'license_desc' then s.license end desc,
    lower(s.name), s.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_list_content_sources_page(p_search text, p_license text, p_state text, p_sort text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_list_content_sources_page(p_search text, p_license text, p_state text, p_sort text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_content_list_content_sources_page(p_search text, p_license text, p_state text, p_sort text, p_limit integer, p_offset integer) is '
domain: content
primary_entity: content_sources
purpose: List content sources a page at a time (search by name or author, license and state filters, whitelisted sort), each row with the total of the filtered set
reads: content_sources
writes: none
access: authenticated
sync_impact: none
';
