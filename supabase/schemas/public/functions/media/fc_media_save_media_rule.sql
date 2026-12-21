CREATE OR REPLACE FUNCTION public.fc_media_save_media_rule(p_mime text, p_kind text, p_extension text, p_max_bytes bigint, p_sniff_format text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before public.media_type_rules;
begin
  if not (select public.fc_accounts_check_permission('catalogue.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_max_bytes is null or p_max_bytes not between 1 and 524288000 then
    raise exception 'the limit is 1 byte to 500 MiB' using errcode = '22023';
  end if;
  select * into v_before from public.media_type_rules where mime_type = p_mime for no key update;
  if found then
    if v_before.kind is distinct from p_kind or v_before.extension is distinct from p_extension or v_before.sniff_format is distinct from p_sniff_format then
      raise exception 'only the limit of an existing type can change' using errcode = '22023';
    end if;
    if v_before.max_bytes = p_max_bytes then
      return;
    end if;
    update public.media_type_rules set max_bytes = p_max_bytes where mime_type = p_mime;
    perform public.fc_admin_write_audit('media.rule_updated', 'media_rule', p_mime, jsonb_build_object('max_bytes', v_before.max_bytes), jsonb_build_object('max_bytes', p_max_bytes));
    return;
  end if;
  if p_mime is null or p_extension is null or p_kind is null or p_sniff_format is null then
    raise exception 'invalid media type rule' using errcode = '22023';
  end if;
  begin
    insert into public.media_type_rules (mime_type, kind, extension, max_bytes, sniff_format) values (p_mime, p_kind, p_extension, p_max_bytes, p_sniff_format);
  exception when check_violation then
    raise exception 'invalid media type rule: the MIME type, kind, extension and checked format do not match' using errcode = '22023';
  end;
  perform public.fc_admin_write_audit('media.rule_created', 'media_rule', p_mime, null, jsonb_build_object('kind', p_kind, 'extension', p_extension, 'max_bytes', p_max_bytes, 'sniff_format', p_sniff_format));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_save_media_rule(p_mime text, p_kind text, p_extension text, p_max_bytes bigint, p_sniff_format text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_save_media_rule(p_mime text, p_kind text, p_extension text, p_max_bytes bigint, p_sniff_format text) TO authenticated;

comment on function public.fc_media_save_media_rule(p_mime text, p_kind text, p_extension text, p_max_bytes bigint, p_sniff_format text) is '
domain: media
primary_entity: media_rule
purpose: Add a media type whose MIME type is one its checked content format really is and whose top-level type is its kind (table check media_type_rules_mime_matches_format), or change the size limit of an existing one; audited (ADM-CAT-06)
reads: media_type_rules
writes: media_type_rules, admin_audit_logs
access: authenticated
sync_impact: none
';
