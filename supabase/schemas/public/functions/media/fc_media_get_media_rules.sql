CREATE OR REPLACE FUNCTION public.fc_media_get_media_rules() RETURNS SETOF public.media_type_rules
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('media.manage');
  return query select r.* from public.media_type_rules r order by r.kind, r.mime_type;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_get_media_rules() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_get_media_rules() TO authenticated;

comment on function public.fc_media_get_media_rules() is '
domain: media
primary_entity: media_rules
purpose: Get media rules
reads: media_type_rules
writes: none
access: authenticated
sync_impact: none
';
