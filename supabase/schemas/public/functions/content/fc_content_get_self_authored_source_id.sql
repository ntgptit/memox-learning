CREATE OR REPLACE FUNCTION public.fc_content_get_self_authored_source_id() RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select id from public.content_sources where is_self_default
$$;

REVOKE ALL ON FUNCTION public.fc_content_get_self_authored_source_id() FROM PUBLIC, anon, authenticated;

comment on function public.fc_content_get_self_authored_source_id() is '
domain: content
primary_entity: self_authored_source_id
purpose: Get self authored source id
reads: content_sources
writes: none
access: internal
sync_impact: none
';
