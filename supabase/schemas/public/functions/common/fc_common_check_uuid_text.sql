CREATE OR REPLACE FUNCTION public.fc_common_check_uuid_text(p_value text) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $_$
  select p_value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
$_$;

REVOKE ALL ON FUNCTION public.fc_common_check_uuid_text(p_value text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_common_check_uuid_text(p_value text) is '
domain: common
primary_entity: uuid_text
purpose: Check uuid text
reads: none
writes: none
access: internal
sync_impact: none
';
