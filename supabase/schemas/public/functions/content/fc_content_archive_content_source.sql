CREATE OR REPLACE FUNCTION public.fc_content_archive_content_source(p_id uuid, p_archived boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  update public.content_sources set archived_at = case when p_archived then coalesce(archived_at, now()) else null end, updated_at = now() where id = p_id;
  if not found then
    raise exception 'unknown source' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit(case when p_archived then 'content.source_archived' else 'content.source_restored' end, 'content_source', p_id::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_archive_content_source(p_id uuid, p_archived boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_archive_content_source(p_id uuid, p_archived boolean) TO authenticated;

comment on function public.fc_content_archive_content_source(p_id uuid, p_archived boolean) is '
domain: content
primary_entity: content_source
purpose: Archive content source
reads: none
writes: content_sources
access: authenticated
sync_impact: content_sources
';
