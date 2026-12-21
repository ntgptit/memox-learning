CREATE OR REPLACE FUNCTION public.fc_common_check_non_negative_integer(p_value jsonb) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  -- CASE guarantees the cast only runs on JSON numbers (AND does not short-circuit).
  select case
    when jsonb_typeof(p_value) is distinct from 'number' then false
    else (p_value::text)::numeric >= 0 and (p_value::text)::numeric = trunc((p_value::text)::numeric)
  end
$$;

REVOKE ALL ON FUNCTION public.fc_common_check_non_negative_integer(p_value jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_common_check_non_negative_integer(p_value jsonb) is '
domain: common
primary_entity: non_negative_integer
purpose: Check non negative integer
reads: none
writes: none
access: internal
sync_impact: none
';
