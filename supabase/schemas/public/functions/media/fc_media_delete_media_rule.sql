CREATE OR REPLACE FUNCTION public.fc_media_delete_media_rule(p_mime text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before public.media_type_rules;
begin
  if not (select public.fc_accounts_check_permission('catalogue.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  select * into v_before from public.media_type_rules where mime_type = p_mime for update;
  if not found then
    raise exception 'unknown media type' using errcode = '22023';
  end if;
  if exists (select 1 from public.media_assets where mime_type = p_mime) or exists (select 1 from public.media_uploads where mime_type = p_mime) then
    raise exception 'a file or an upload uses this media type' using errcode = '23503';
  end if;
  delete from public.media_type_rules where mime_type = p_mime;
  perform public.fc_admin_write_audit('media.rule_deleted', 'media_rule', p_mime, to_jsonb(v_before) - 'mime_type', null);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_delete_media_rule(p_mime text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_delete_media_rule(p_mime text) TO authenticated;

comment on function public.fc_media_delete_media_rule(p_mime text) is '
domain: media
primary_entity: media_rule
purpose: Delete a media type no file and no open upload uses; audited (ADM-CAT-06)
reads: media_type_rules, media_assets, media_uploads
writes: media_type_rules, admin_audit_logs
access: authenticated
sync_impact: none
';
