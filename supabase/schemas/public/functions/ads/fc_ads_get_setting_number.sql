CREATE OR REPLACE FUNCTION public.fc_ads_get_setting_number(p_key text, p_fallback numeric) RETURNS numeric
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(
    (select case when jsonb_typeof(s.value) = 'number' then (s.value #>> '{}')::numeric end from public.app_settings s where s.key = p_key),
    p_fallback
  )
$$;

REVOKE ALL ON FUNCTION public.fc_ads_get_setting_number(p_key text, p_fallback numeric) FROM PUBLIC, anon, authenticated;

comment on function public.fc_ads_get_setting_number(p_key text, p_fallback numeric) is '
domain: ads
primary_entity: setting_number
purpose: Get setting number
reads: app_settings
writes: none
access: internal
sync_impact: none
';
