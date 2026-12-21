CREATE OR REPLACE FUNCTION public.fc_media_get_rules_service() RETURNS SETOF public.media_type_rules
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select r.* from public.media_type_rules r
$$;

REVOKE ALL ON FUNCTION public.fc_media_get_rules_service() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_get_rules_service() TO service_role;

comment on function public.fc_media_get_rules_service() is '
domain: media
primary_entity: rules_service
purpose: Get rules service
reads: media_type_rules
writes: none
access: service_role
sync_impact: none
';
