CREATE OR REPLACE FUNCTION public.fc_srs_touch_activity(p_time_zone text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_zone text;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  -- An IANA name the database knows; anything else keeps the zone already stored.
  if p_time_zone ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+){0,2}$' and char_length(p_time_zone) <= 64 then
    begin
      perform now() at time zone p_time_zone;
      v_zone := p_time_zone;
    exception when others then
      v_zone := null;
    end;
  end if;

  -- Activity TTL (design section 3.3.5): writes only when the last write is older than 2 minutes, so many tabs or devices
  -- calling together write once. The schedule is recomputed from the end of the activity (no catch-up of deferred slots).
  insert into public.srs_reminder_schedules as s (user_id, time_zone, active_until, last_active_at)
  values (v_user, v_zone, now() + interval '5 minutes', now())
  on conflict (user_id) do update
     set active_until = excluded.active_until,
         last_active_at = excluded.last_active_at,
         time_zone = coalesce(excluded.time_zone, s.time_zone),
         needs_recompute = true,
         input_version = s.input_version + case when s.lease_id is not null then 1 else 0 end,
         updated_at = now()
   where s.active_until is null
      or s.active_until < now() + interval '3 minutes'
      or s.time_zone is distinct from coalesce(excluded.time_zone, s.time_zone);
  return found;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_srs_touch_activity(p_time_zone text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_srs_touch_activity(p_time_zone text) TO authenticated;

comment on function public.fc_srs_touch_activity(p_time_zone text) is '
domain: srs
primary_entity: reminder_schedule
purpose: Record that the signed-in learner is active (TTL 5 minutes, at most one write per 2 minutes) and the device time zone; server reminders wait until the TTL ends
reads: srs_reminder_schedules
writes: srs_reminder_schedules
access: authenticated
sync_impact: none
';
