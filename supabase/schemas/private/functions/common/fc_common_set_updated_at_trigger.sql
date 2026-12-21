CREATE OR REPLACE FUNCTION private.fc_common_set_updated_at_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  new.updated_at := now();
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_common_set_updated_at_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_common_set_updated_at_trigger() is '
domain: common
primary_entity: updated_at
purpose: Trigger: set updated at
reads: none
writes: none
access: trigger
sync_impact: none
';
