-- M41 (BUG-M41-04): a srs-reminders run out of time frees the leases of the learners it did not reach.
-- Rollback plan: drop function public.fc_srs_release_reminder_lease(uuid, uuid); the run then leaves them to the 3-minute lease.
CREATE OR REPLACE FUNCTION public.fc_srs_release_reminder_lease(p_user_id uuid, p_lease_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- Only the run that holds the lease frees it; the schedule keeps its slot and recompute flag, so the next minute claims it.
  update public.srs_reminder_schedules
     set lease_id = null, leased_until = null
   where user_id = p_user_id and lease_id = p_lease_id;
  return found;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_srs_release_reminder_lease(p_user_id uuid, p_lease_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_srs_release_reminder_lease(p_user_id uuid, p_lease_id uuid) TO service_role;

comment on function public.fc_srs_release_reminder_lease(p_user_id uuid, p_lease_id uuid) is '
domain: srs
primary_entity: reminder_schedule
purpose: Free the lease of a claimed reminder schedule that the run did not reach before its time budget ran out, so the next run claims it at once
reads: srs_reminder_schedules
writes: srs_reminder_schedules
access: service_role
sync_impact: none
';
