CREATE OR REPLACE FUNCTION public.fc_admin_get_client_log_fingerprint(p_logger text, p_message text, p_details text) RETURNS TABLE(fingerprint text, pattern text)
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  with parts as (
    select array[coalesce(p_message, ''), split_part(coalesce(p_details, ''), E'\n', 1)] as texts
  ),
  masked as (
    select array(
      select left(
        regexp_replace(
          regexp_replace(
            regexp_replace(
              regexp_replace(part, '"[^"\n]{0,200}"|''[^''\n]{0,200}''', '<s>', 'g'),
              '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', '<id>', 'g'),
            '\m(?=[0-9a-fA-F]*[0-9])[0-9a-fA-F]{7,}\M', '<hex>', 'g'),
          '[0-9]+', '<n>', 'g'),
        300)
      from unnest(texts) with ordinality as t(part, position)
      order by position
    ) as texts
    from parts
  )
  select md5(line), line
  from masked, lateral (select coalesce(p_logger, '') || ' · ' || texts[1] || ' · ' || texts[2] as line) as l
$$;

REVOKE ALL ON FUNCTION public.fc_admin_get_client_log_fingerprint(p_logger text, p_message text, p_details text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_admin_get_client_log_fingerprint(p_logger text, p_message text, p_details text) is '
domain: admin
primary_entity: client_log_issue
purpose: Get the fingerprint of a device log line: its logger, message and first line of details with ids, hex, numbers and quoted parts masked
reads: none
writes: none
access: internal
sync_impact: none
';
