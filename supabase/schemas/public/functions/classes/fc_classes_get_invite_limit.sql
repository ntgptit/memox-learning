CREATE OR REPLACE FUNCTION public.fc_classes_get_invite_limit(p_key text, p_default integer) RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((select (s.value #>> '{}')::integer from public.app_settings s where s.key = p_key), p_default)
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_invite_limit(p_key text, p_default integer) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_get_invite_limit(p_key text, p_default integer) is '
domain: classes
primary_entity: invite_limit
purpose: Read an e-mail invite limit from app_settings, so an admin changes it without a deploy (E37)
reads: app_settings
writes: none
access: internal
sync_impact: none
';
