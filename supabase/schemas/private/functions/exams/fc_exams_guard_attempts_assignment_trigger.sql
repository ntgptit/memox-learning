CREATE OR REPLACE FUNCTION private.fc_exams_guard_attempts_assignment_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if tg_op = 'INSERT' then
    new.received_at := clock_timestamp();
    return new;
  end if;
  if new.received_at is distinct from old.received_at or new.registered_at is distinct from old.registered_at then
    raise exception 'received_at and registered_at are set by the server once' using errcode = '23514';
  end if;
  if new.assignment_id is distinct from old.assignment_id
     and not (new.assignment_id is null and not exists (select 1 from public.class_assignments a where a.id = old.assignment_id)) then
    raise exception 'the assignment of an attempt is set when it is created and never changes' using errcode = '23514';
  end if;
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_exams_guard_attempts_assignment_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_exams_guard_attempts_assignment_trigger() is '
domain: exams
primary_entity: attempts_assignment
purpose: Trigger: guard attempts assignment
reads: class_assignments
writes: none
access: trigger
sync_impact: none
';
