CREATE OR REPLACE FUNCTION public.fc_admin_get_public_settings() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from public.app_settings where is_public
$$;

REVOKE ALL ON FUNCTION public.fc_admin_get_public_settings() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_get_public_settings() TO authenticated;

comment on function public.fc_admin_get_public_settings() is '
domain: admin
primary_entity: public_settings
purpose: Get public settings
reads: app_settings
writes: none
access: authenticated
sync_impact: none
';
