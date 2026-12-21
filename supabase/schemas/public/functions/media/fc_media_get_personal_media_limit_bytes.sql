CREATE OR REPLACE FUNCTION public.fc_media_get_personal_media_limit_bytes() RETURNS bigint
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((select (s.value #>> '{}')::bigint from public.app_settings s where s.key = 'limits.personal_media_bytes'), 524288000)
$$;

REVOKE ALL ON FUNCTION public.fc_media_get_personal_media_limit_bytes() FROM PUBLIC, anon, authenticated;

comment on function public.fc_media_get_personal_media_limit_bytes() is '
domain: media
primary_entity: personal_media_limit_bytes
purpose: Get personal media limit bytes
reads: app_settings
writes: none
access: internal
sync_impact: none
';
