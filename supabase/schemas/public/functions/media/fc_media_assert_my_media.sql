CREATE OR REPLACE FUNCTION public.fc_media_assert_my_media(p_media_id uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if p_media_id is not null and not exists (select 1 from public.media_assets where id = p_media_id and owner_user_id = (select auth.uid())) then
    raise exception 'unknown media' using errcode = '23503';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_assert_my_media(p_media_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_media_assert_my_media(p_media_id uuid) is '
domain: media
primary_entity: my_media
purpose: Assert my media
reads: media_assets
writes: none
access: internal
sync_impact: none
';
