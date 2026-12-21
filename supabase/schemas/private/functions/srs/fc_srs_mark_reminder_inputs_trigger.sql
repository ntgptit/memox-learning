CREATE OR REPLACE FUNCTION private.fc_srs_mark_reminder_inputs_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- Statement-level: one upsert per statement, whatever the number of rows (design 2026-12-18 section 3.3.1).
  -- Already marked and not held by a run: the conflict update matches nothing and writes nothing.
  -- Held by a run: the version always moves, so that run's result is known to be stale.
  -- A user who is being deleted is skipped (the cascade of auth.users already removed the schedule).
  if tg_table_name = 'user_preferences' then
    insert into public.srs_reminder_schedules as s (user_id)
    select distinct c.owner_id from changed_rows c
     where c.key like 'reminder.%' and exists (select 1 from auth.users u where u.id = c.owner_id)
    on conflict (user_id) do update set needs_recompute = true, input_version = s.input_version + 1, updated_at = now()
     where not s.needs_recompute or s.lease_id is not null;
  else
    insert into public.srs_reminder_schedules as s (user_id)
    select distinct c.owner_id from changed_rows c
     where exists (select 1 from auth.users u where u.id = c.owner_id)
    on conflict (user_id) do update set needs_recompute = true, input_version = s.input_version + 1, updated_at = now()
     where not s.needs_recompute or s.lease_id is not null;
  end if;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_srs_mark_reminder_inputs_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_srs_mark_reminder_inputs_trigger() is '
domain: srs
primary_entity: reminder_schedule
purpose: Trigger (statement level): after cards, decks, progress, boxes or reminder.* preferences change, mark the owners'' reminder schedules for recomputation; bump input_version when a run holds the row
reads: auth.users
writes: srs_reminder_schedules
access: trigger
sync_impact: none
';
