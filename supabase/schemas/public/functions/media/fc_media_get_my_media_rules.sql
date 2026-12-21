CREATE OR REPLACE FUNCTION public.fc_media_get_my_media_rules() RETURNS TABLE(mime_type text, kind text, extension text, max_bytes bigint, sniff_format text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.fc_media_check_actor_upload_personal((select auth.uid())) then
    raise exception 'teacher role required' using errcode = '42501';
  end if;
  return query select r.mime_type, r.kind, r.extension, r.max_bytes, r.sniff_format from public.media_type_rules r order by r.kind, r.mime_type;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_get_my_media_rules() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_get_my_media_rules() TO authenticated;

comment on function public.fc_media_get_my_media_rules() is '
domain: media
primary_entity: my_media_rules
purpose: Get my media rules
reads: media_type_rules
writes: none
access: authenticated
sync_impact: none
';
