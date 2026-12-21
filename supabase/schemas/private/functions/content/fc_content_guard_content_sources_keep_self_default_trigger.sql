CREATE OR REPLACE FUNCTION private.fc_content_guard_content_sources_keep_self_default_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if old.is_self_default then
    raise exception 'the self-authored source cannot be changed' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_content_guard_content_sources_keep_self_default_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_content_guard_content_sources_keep_self_default_trigger() is '
domain: content
primary_entity: content_sources_keep_self_default
purpose: Trigger: guard content sources keep self default
reads: none
writes: none
access: trigger
sync_impact: none
';
