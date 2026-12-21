CREATE OR REPLACE FUNCTION public.fc_common_build_ilike_contains_pattern(search text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select '%' || replace(replace(replace(search, '\', '\\'), '%', '\%'), '_', '\_') || '%'
$$;

REVOKE ALL ON FUNCTION public.fc_common_build_ilike_contains_pattern(search text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_common_build_ilike_contains_pattern(search text) is '
domain: common
primary_entity: ilike_contains_pattern
purpose: Build ilike contains pattern
reads: none
writes: none
access: internal
sync_impact: none
';
