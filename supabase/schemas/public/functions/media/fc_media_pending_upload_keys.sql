CREATE OR REPLACE FUNCTION public.fc_media_pending_upload_keys() RETURNS SETOF text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select u.upload_key from public.media_uploads u where u.status = 'pending'
$$;

REVOKE ALL ON FUNCTION public.fc_media_pending_upload_keys() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_pending_upload_keys() TO service_role;

comment on function public.fc_media_pending_upload_keys() is '
domain: media
primary_entity: upload_keys
purpose: Pending upload keys
reads: media_uploads
writes: none
access: service_role
sync_impact: none
';
