CREATE OR REPLACE FUNCTION public.fc_content_archive_content_tag(p_id uuid, p_archived boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('taxonomy.manage');
  update public.content_tags set archived_at = case when p_archived then coalesce(archived_at, now()) else null end where id = p_id;
  if not found then
    raise exception 'unknown tag' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit(case when p_archived then 'content.tag_archived' else 'content.tag_restored' end, 'content_tag', p_id::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_archive_content_tag(p_id uuid, p_archived boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_archive_content_tag(p_id uuid, p_archived boolean) TO authenticated;

comment on function public.fc_content_archive_content_tag(p_id uuid, p_archived boolean) is '
domain: content
primary_entity: content_tag
purpose: Archive content tag
reads: none
writes: content_tags
access: authenticated
sync_impact: content_tags
';
