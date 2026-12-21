CREATE OR REPLACE FUNCTION public.fc_content_list_content_tags(p_kind text DEFAULT NULL::text, p_include_archived boolean DEFAULT false) RETURNS SETOF public.content_tags
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  return query
  select t.* from public.content_tags t
  where (p_kind is null or t.kind = p_kind) and (p_include_archived or t.archived_at is null)
  order by t.kind, t.sort_order, t.name;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_list_content_tags(p_kind text, p_include_archived boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_list_content_tags(p_kind text, p_include_archived boolean) TO authenticated;

comment on function public.fc_content_list_content_tags(p_kind text, p_include_archived boolean) is '
domain: content
primary_entity: content_tags
purpose: List content tags
reads: content_tags
writes: none
access: authenticated
sync_impact: none
';
