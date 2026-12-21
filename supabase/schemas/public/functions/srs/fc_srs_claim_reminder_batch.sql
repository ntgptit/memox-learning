CREATE OR REPLACE FUNCTION public.fc_srs_claim_reminder_batch(p_limit integer) RETURNS TABLE(user_id uuid, lease_id uuid, claimed_version bigint, time_zone text, previous_reminder_at timestamp with time zone, last_active_at timestamp with time zone, last_reminded_at timestamp with time zone, reminder_enabled jsonb, reminder_windows jsonb, smallest_interval_ms bigint, decks jsonb, web_push_devices jsonb)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
#variable_conflict use_column
begin
  if p_limit is null or p_limit < 1 or p_limit > 200 then
    raise exception 'p_limit must be between 1 and 200' using errcode = '22023';
  end if;
  -- Rows with work, not active, not held by a live run; the oldest slot first (design section 3.3.3). The lease (3 minutes)
  -- outlives the 60-second budget of one run and the 150-second wall clock of the free plan.
  return query
  with picked as (
    select s.user_id from public.srs_reminder_schedules s
     where (s.needs_recompute or s.next_reminder_at <= now())
       and (s.active_until is null or s.active_until <= now())
       and (s.leased_until is null or s.leased_until < now())
     order by coalesce(s.next_reminder_at, s.updated_at), s.user_id
     limit p_limit
     for update skip locked
  ),
  leased as (
    update public.srs_reminder_schedules s
       set lease_id = gen_random_uuid(), leased_until = now() + interval '3 minutes'
      from picked
     where s.user_id = picked.user_id
    returning s.user_id, s.lease_id, s.input_version, s.time_zone, s.next_reminder_at, s.last_active_at, s.last_reminded_at
  )
  select l.user_id, l.lease_id, l.input_version, l.time_zone, l.next_reminder_at, l.last_active_at,
         greatest(l.last_reminded_at,
                  (select to_timestamp(max((n.payload ->> 'slot_at')::bigint) / 1000.0)
                     from public.notifications n
                    where n.recipient_id = l.user_id and n.kind = 'srs.review_reminder' and n.payload ? 'slot_at')),
         (select p.value from public.user_preferences p where p.owner_id = l.user_id and p.key = 'reminder.enabled'),
         (select p.value from public.user_preferences p where p.owner_id = l.user_id and p.key = 'reminder.windows'),
         (select min(b.review_interval_ms) from public.srs_boxes b where b.owner_id = l.user_id and b.position between 1 and 7),
         public.fc_srs_get_reminder_decks(l.user_id),
         (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'endpoint', d.token, 'keys', d.keys) order by d.created_at), '[]'::jsonb)
            from public.push_devices d where d.user_id = l.user_id and d.kind = 'web_push')
    from leased l;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_srs_claim_reminder_batch(p_limit integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_srs_claim_reminder_batch(p_limit integer) TO service_role;

comment on function public.fc_srs_claim_reminder_batch(p_limit integer) is '
domain: srs
primary_entity: reminder_schedule
purpose: Lease up to p_limit reminder schedules that have work (due slot or recomputation, not active, not leased) and return each with the reminder engine''s inputs and its Web Push devices
reads: srs_reminder_schedules, notifications, user_preferences, srs_boxes, decks, cards, card_progress, push_devices
writes: srs_reminder_schedules
access: service_role
sync_impact: none
';
