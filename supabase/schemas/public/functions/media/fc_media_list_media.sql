CREATE OR REPLACE FUNCTION public.fc_media_list_media() RETURNS SETOF public.media_assets
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('media.manage');
  return query select a.* from public.media_assets a where a.owner_user_id is null and a.owner_org_id is null order by a.created_at desc, a.id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_list_media() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_list_media() TO authenticated;

comment on function public.fc_media_list_media() is '
domain: media
primary_entity: media
purpose: List media
reads: media_assets
writes: none
access: authenticated
sync_impact: none
';
