CREATE OR REPLACE FUNCTION private.fc_exams_guard_versions_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if tg_op = 'DELETE' then
    if old.trial then
      return old;
    end if;
    raise exception 'a published exam version is never deleted' using errcode = '23514';
  end if;
  if old.unpublished_at is not null or (to_jsonb(new) - 'unpublished_at') <> (to_jsonb(old) - 'unpublished_at') then
    raise exception 'a published exam version never changes' using errcode = '23514';
  end if;
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_exams_guard_versions_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_exams_guard_versions_trigger() is '
domain: exams
primary_entity: versions
purpose: Trigger: guard versions
reads: none
writes: none
access: trigger
sync_impact: none
';
