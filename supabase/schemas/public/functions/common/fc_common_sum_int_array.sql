CREATE OR REPLACE FUNCTION public.fc_common_sum_int_array(p_values integer[]) RETURNS integer
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select coalesce(sum(v), 0)::integer from unnest(p_values) as v
$$;

comment on function public.fc_common_sum_int_array(p_values integer[]) is '
domain: common
primary_entity: int_array
purpose: Sum int array
reads: none
writes: none
access: internal
sync_impact: none
';
