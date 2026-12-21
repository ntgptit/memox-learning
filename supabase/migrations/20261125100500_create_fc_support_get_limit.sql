-- Create fc_support_get_limit (docs/product/features/support-chat.md). Definition: supabase/schemas/public/functions/support/fc_support_get_limit.sql.
CREATE OR REPLACE FUNCTION public.fc_support_get_limit(p_key text, p_fallback integer) RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(
    (select case when jsonb_typeof(s.value) = 'number' then floor((s.value #>> '{}')::numeric)::integer end
       from public.app_settings s where s.key = p_key),
    p_fallback)
$$;

REVOKE ALL ON FUNCTION public.fc_support_get_limit(p_key text, p_fallback integer) FROM PUBLIC, anon, authenticated;

comment on function public.fc_support_get_limit(p_key text, p_fallback integer) is '
domain: support
primary_entity: limit
purpose: Read a numeric support setting, or the fallback when it is missing or not a number
reads: app_settings
writes: none
access: internal
sync_impact: none
';
