CREATE OR REPLACE FUNCTION public.fc_content_list_content_sources(p_include_archived boolean DEFAULT false) RETURNS SETOF public.content_sources
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  return query
  select s.* from public.content_sources s
  where (p_include_archived or s.archived_at is null) and not s.is_self_default
  order by s.name;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_list_content_sources(p_include_archived boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_list_content_sources(p_include_archived boolean) TO authenticated;

comment on function public.fc_content_list_content_sources(p_include_archived boolean) is '
domain: content
primary_entity: content_sources
purpose: List content sources
reads: content_sources
writes: none
access: authenticated
sync_impact: none
';
