CREATE OR REPLACE FUNCTION public.fc_media_private_keys() RETURNS SETOF text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select a.object_path from public.media_assets a
  union
  select u.final_key from public.media_uploads u where u.status = 'pending'
$$;

REVOKE ALL ON FUNCTION public.fc_media_private_keys() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_private_keys() TO service_role;

comment on function public.fc_media_private_keys() is '
domain: media
primary_entity: keys
purpose: Private keys
reads: media_assets, media_uploads
writes: none
access: service_role
sync_impact: none
';
