CREATE OR REPLACE FUNCTION public.fc_media_public_keys() RETURNS SETOF text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select a.object_path from public.media_assets a where a.status = 'published'
$$;

REVOKE ALL ON FUNCTION public.fc_media_public_keys() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_public_keys() TO service_role;

comment on function public.fc_media_public_keys() is '
domain: media
primary_entity: keys
purpose: Public keys
reads: media_assets
writes: none
access: service_role
sync_impact: none
';
