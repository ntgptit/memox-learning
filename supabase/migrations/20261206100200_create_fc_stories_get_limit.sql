-- Read a numeric stories setting (STY-06), or the fallback when it is missing or not a number (docs/product/features/stories.md, WBS 21.1).

CREATE OR REPLACE FUNCTION public.fc_stories_get_limit(p_key text, p_fallback integer) RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(
    (select case when jsonb_typeof(s.value) = 'number' then floor((s.value #>> '{}')::numeric)::integer end
       from public.app_settings s where s.key = p_key),
    p_fallback)
$$;

REVOKE ALL ON FUNCTION public.fc_stories_get_limit(p_key text, p_fallback integer) FROM PUBLIC, anon, authenticated;

comment on function public.fc_stories_get_limit(p_key text, p_fallback integer) is '
domain: stories
primary_entity: limit
purpose: Read a numeric stories setting (STY-06), or the fallback when it is missing or not a number
reads: app_settings
writes: none
access: internal
sync_impact: none
';
