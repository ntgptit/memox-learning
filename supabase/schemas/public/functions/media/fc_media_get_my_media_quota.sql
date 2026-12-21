CREATE OR REPLACE FUNCTION public.fc_media_get_my_media_quota() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'used_bytes', coalesce((select q.used_bytes from public.media_quota_usage q where q.owner_user_id = (select auth.uid())), 0),
    'limit_bytes', public.fc_media_get_personal_media_limit_bytes())
$$;

REVOKE ALL ON FUNCTION public.fc_media_get_my_media_quota() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_get_my_media_quota() TO authenticated;

comment on function public.fc_media_get_my_media_quota() is '
domain: media
primary_entity: my_media_quota
purpose: Get my media quota
reads: media_quota_usage
writes: none
access: authenticated
sync_impact: none
';
