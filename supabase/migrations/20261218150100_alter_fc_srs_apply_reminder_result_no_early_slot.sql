-- M41 (BUG-M41-05, TC01): a reminder slot ahead of now is refused; only 5 seconds of clock difference are allowed (was 1 minute).
-- Rollback plan: re-apply the body of 20261218140100_create_fc_srs_reminder_routines.sql.
CREATE OR REPLACE FUNCTION public.fc_srs_apply_reminder_result(p_user_id uuid, p_lease_id uuid, p_claimed_version bigint, p_next_reminder_at timestamp with time zone, p_reminder jsonb DEFAULT NULL::jsonb) RETURNS TABLE(status text, notification_id uuid)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
#variable_conflict use_column
declare
  v_row public.srs_reminder_schedules;
  v_slot bigint;
  v_trigger bigint;
  v_id uuid;
begin
  select * into v_row from public.srs_reminder_schedules s where s.user_id = p_user_id for update;
  -- A run that lost its lease (it expired and another run claimed the row) must not write anything (design section 3.3.3).
  if not found or v_row.lease_id is null or v_row.lease_id <> p_lease_id then
    return query select 'stale_lease'::text, null::uuid;
    return;
  end if;
  -- The inputs changed while the run computed: drop the result, keep needs_recompute so the next minute recomputes.
  if v_row.input_version <> p_claimed_version then
    update public.srs_reminder_schedules s set lease_id = null, leased_until = null, updated_at = now() where s.user_id = p_user_id;
    return query select 'stale_input'::text, null::uuid;
    return;
  end if;

  if p_reminder is not null then
    begin
      v_trigger := (p_reminder ->> 'trigger_due_at')::bigint;
      v_slot := (p_reminder ->> 'slot_at')::bigint;
    exception when others then
      raise exception 'invalid reminder' using errcode = '22023';
    end;
    -- Never a slot ahead of now: a reminder is written only when it is due (at most one per apply), never early (TC01).
    -- The 5 seconds only absorb the clock difference between the Edge Function and the database.
    if v_slot is null or v_trigger is null or to_timestamp(v_slot / 1000.0) > now() + interval '5 seconds' then
      raise exception 'invalid reminder slot' using errcode = '22023';
    end if;
    v_id := public.fc_srs_create_reminder_notification(p_user_id, v_trigger, v_slot, (p_reminder ->> 'total')::integer, p_reminder -> 'decks', 'server');
  end if;

  update public.srs_reminder_schedules s
     set next_reminder_at = p_next_reminder_at,
         needs_recompute = false,
         lease_id = null,
         leased_until = null,
         last_reminded_at = case when v_slot is null then s.last_reminded_at
                                 else greatest(s.last_reminded_at, to_timestamp(v_slot / 1000.0)) end,
         updated_at = now()
   where s.user_id = p_user_id;
  return query select 'applied'::text, v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_srs_apply_reminder_result(p_user_id uuid, p_lease_id uuid, p_claimed_version bigint, p_next_reminder_at timestamp with time zone, p_reminder jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_srs_apply_reminder_result(p_user_id uuid, p_lease_id uuid, p_claimed_version bigint, p_next_reminder_at timestamp with time zone, p_reminder jsonb) TO service_role;

comment on function public.fc_srs_apply_reminder_result(p_user_id uuid, p_lease_id uuid, p_claimed_version bigint, p_next_reminder_at timestamp with time zone, p_reminder jsonb) is '
domain: srs
primary_entity: reminder_schedule
purpose: Store a run''s result for one leased schedule: stale_lease when the lease is gone, stale_input when the inputs changed (recompute kept), else write the due reminder (if any) and the next slot
reads: srs_reminder_schedules
writes: srs_reminder_schedules, notifications
access: service_role
sync_impact: notifications
';
