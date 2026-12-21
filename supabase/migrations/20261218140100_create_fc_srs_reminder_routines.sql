-- Routines of the hybrid SRS reminders (M41, design sections 3.3 and 3.5). Bodies are the files of supabase/schemas/<schema>/functions/srs/.
-- Rollback plan: drop the eight functions (nothing else calls them; the triggers of the next migration go first).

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

CREATE OR REPLACE FUNCTION public.fc_srs_get_reminder_decks(p_user_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  -- Same rows as apps/web/src/features/srs/data/sql/select-reminder-due-cards.sql: learning cards (boxes 1..7, not excluded)
  -- of every root deck, walked to depth 64. The due instant is last_answered_at cut to milliseconds plus review_interval_ms,
  -- as dueAt (features/srs/domain/card-state.ts) computes it from the synced text, so device and server derive the same key.
  with recursive tree(id, root_id, depth) as (
    select d.id, d.id, 0 from public.decks d where d.owner_id = p_user_id and d.parent_id is null
    union all
    select child.id, t.root_id, t.depth + 1
      from public.decks child join tree t on child.parent_id = t.id
     where t.depth < 64
  ),
  tree_decks(id, root_id) as materialized (
    select id, min(root_id::text)::uuid from tree group by id
  ),
  dues as (
    select t.root_id,
           floor(extract(epoch from p.last_answered_at) * 1000)::bigint + b.review_interval_ms as due_ms
      from tree_decks t
      join public.cards c on c.deck_id = t.id
      join public.card_progress p on p.id = c.id
      join public.srs_boxes b on b.id = p.box_id
     where b.position between 1 and 7 and not p.is_excluded
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', root.id, 'first_name', root.first_name, 'second_name', root.second_name, 'due', d.due)
                            order by root.created_at, root.id), '[]'::jsonb)
    from (select root_id, jsonb_agg(due_ms order by due_ms) as due from dues group by root_id) d
    join public.decks root on root.id = d.root_id
$$;

REVOKE ALL ON FUNCTION public.fc_srs_get_reminder_decks(p_user_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_srs_get_reminder_decks(p_user_id uuid) is '
domain: srs
primary_entity: reminder_decks
purpose: Get the due instants (epoch ms) of a learner''s learning cards per root deck, the reminder engine''s input
reads: decks, cards, card_progress, srs_boxes
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_srs_create_reminder_notification(p_user_id uuid, p_trigger_due_at bigint, p_slot_at bigint, p_total integer, p_decks jsonb, p_source text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_info record;
  v_decks jsonb;
  v_id uuid;
  v_at timestamptz;
begin
  if p_user_id is null or p_trigger_due_at is null or p_slot_at is null or p_trigger_due_at <= 0 or p_slot_at <= 0
     or p_source is null or p_source not in ('server', 'device') then
    raise exception 'invalid reminder' using errcode = '22023';
  end if;
  select * into v_info from public.fc_notifications_get_kind_info('srs.review_reminder');
  -- The learner may switch the category off (NTF-09); the reminder kind is not mandatory.
  if exists (
    select 1 from public.user_preferences p
     where p.owner_id = p_user_id and p.key = 'notifications.categories' and p.value -> v_info.category = 'false'::jsonb
  ) then
    return null;
  end if;
  -- At most 10 deck lines, names cut to 80 characters: the payload stays far below its 4 KiB limit.
  select coalesce(jsonb_agg(jsonb_build_object('id', e.value ->> 'id', 'name', left(coalesce(e.value ->> 'name', ''), 80),
                                               'count', greatest(coalesce((e.value ->> 'count')::integer, 0), 0)) order by e.ordinality), '[]'::jsonb)
    into v_decks
    from jsonb_array_elements(case when jsonb_typeof(p_decks) = 'array' then p_decks else '[]'::jsonb end) with ordinality e
   where e.ordinality <= 10 and jsonb_typeof(e.value) = 'object';
  v_at := least(to_timestamp(p_slot_at / 1000.0), now());

  insert into public.notifications (recipient_id, category, kind, actionable, counts_badge, payload, dedupe_key, created_at, updated_at)
  values (p_user_id, v_info.category, 'srs.review_reminder', v_info.actionable, v_info.counts_badge,
          jsonb_build_object('trigger_due_at', p_trigger_due_at, 'slot_at', p_slot_at,
                             'total', greatest(coalesce(p_total, 0), 0),
                             'deck_count', case when jsonb_typeof(p_decks) = 'array' then jsonb_array_length(p_decks) else 0 end,
                             'decks', v_decks, 'source', p_source),
          'srs-reminder:' || p_trigger_due_at, v_at, v_at)
  on conflict do nothing
  returning id into v_id;

  if v_id is not null then
    perform public.fc_notifications_trim_notifications(p_user_id);
  end if;
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_srs_create_reminder_notification(p_user_id uuid, p_trigger_due_at bigint, p_slot_at bigint, p_total integer, p_decks jsonb, p_source text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_srs_create_reminder_notification(p_user_id uuid, p_trigger_due_at bigint, p_slot_at bigint, p_total integer, p_decks jsonb, p_source text) is '
domain: srs
primary_entity: notification
purpose: Write one srs.review_reminder into the learner''s inbox keyed by its trigger due instant (srs-reminder:<ms>); returns null when the key exists or the category is off. Never goes through the push trigger
reads: user_preferences
writes: notifications
access: internal
sync_impact: notifications
';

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
    -- Never a slot ahead of now: a reminder is written only when it is due (at most one per apply).
    if v_slot is null or v_trigger is null or to_timestamp(v_slot / 1000.0) > now() + interval '1 minute' then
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

CREATE OR REPLACE FUNCTION public.fc_srs_record_reminder_receipt(p_kind text, p_at timestamp with time zone, p_owner_id uuid DEFAULT NULL::uuid, p_trigger_due_at bigint DEFAULT NULL::bigint, p_slot_at bigint DEFAULT NULL::bigint, p_notification_id uuid DEFAULT NULL::uuid, p_total integer DEFAULT NULL::integer, p_decks jsonb DEFAULT NULL::jsonb) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  -- A receipt comes from the device's upload queue: a value it cannot use is dropped with a status, never an error that
  -- would hold the queue (design section 3.5).
  if p_kind is null or p_kind not in ('delivered', 'opened') or p_at is null
     or p_at > now() + interval '5 minutes' or p_at < now() - interval '30 days' then
    return 'ignored_invalid';
  end if;

  if p_notification_id is not null then
    -- Web: the reminder is named by its id (/study?reminder=<id>); another account's id is dropped silently.
    select n.id into v_id from public.notifications n
     where n.id = p_notification_id and n.recipient_id = v_user and n.kind = 'srs.review_reminder';
    if v_id is null then
      return 'ignored_owner';
    end if;
  else
    if p_owner_id is null or p_owner_id <> v_user then
      return 'ignored_owner';
    end if;
    if p_trigger_due_at is null or p_slot_at is null or p_trigger_due_at <= 0 or p_slot_at < p_trigger_due_at
       or to_timestamp(p_slot_at / 1000.0) > now() + interval '5 minutes' then
      return 'ignored_invalid';
    end if;
    -- 1. The same event key.
    select n.id into v_id from public.notifications n
     where n.recipient_id = v_user and n.kind = 'srs.review_reminder' and n.dedupe_key = 'srs-reminder:' || p_trigger_due_at;
    -- 2. A reminder whose span [trigger_due_at, slot_at + 1 minute) covers the device's trigger: the engine counted that card
    --    in it. Overlapping spans of two sources: the latest trigger, then the latest slot.
    if v_id is null then
      select n.id into v_id from public.notifications n
       where n.recipient_id = v_user and n.kind = 'srs.review_reminder'
         and (n.payload ->> 'trigger_due_at')::bigint <= p_trigger_due_at
         and p_trigger_due_at < (n.payload ->> 'slot_at')::bigint + 60000
       order by (n.payload ->> 'trigger_due_at')::bigint desc, (n.payload ->> 'slot_at')::bigint desc, n.id
       limit 1;
    end if;
    -- 3. A reminder the server never wrote (device fallback): a device-sourced row with the device's key.
    if v_id is null then
      v_id := public.fc_srs_create_reminder_notification(v_user, p_trigger_due_at, p_slot_at, p_total, p_decks, 'device');
      if v_id is null then
        select n.id into v_id from public.notifications n
         where n.recipient_id = v_user and n.kind = 'srs.review_reminder' and n.dedupe_key = 'srs-reminder:' || p_trigger_due_at;
      end if;
      if v_id is null then
        return 'ignored_category';
      end if;
    end if;
  end if;

  insert into public.srs_reminder_receipts (notification_id, kind, first_at)
  values (v_id, p_kind, least(p_at, now()))
  on conflict (notification_id, kind) do nothing;
  return case when found then 'recorded' else 'duplicate' end;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_srs_record_reminder_receipt(p_kind text, p_at timestamp with time zone, p_owner_id uuid, p_trigger_due_at bigint, p_slot_at bigint, p_notification_id uuid, p_total integer, p_decks jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_srs_record_reminder_receipt(p_kind text, p_at timestamp with time zone, p_owner_id uuid, p_trigger_due_at bigint, p_slot_at bigint, p_notification_id uuid, p_total integer, p_decks jsonb) TO authenticated;

comment on function public.fc_srs_record_reminder_receipt(p_kind text, p_at timestamp with time zone, p_owner_id uuid, p_trigger_due_at bigint, p_slot_at bigint, p_notification_id uuid, p_total integer, p_decks jsonb) is '
domain: srs
primary_entity: reminder_receipt
purpose: Record that a review reminder reached the signed-in learner''s device (delivered) or was opened, attached to the reminder it covers or to a device-sourced one; internal only, never shown to learners
reads: notifications
writes: srs_reminder_receipts, notifications
access: authenticated
sync_impact: notifications
';

CREATE OR REPLACE FUNCTION public.fc_srs_dispatch_reminders() RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_secret text;
  v_url text;
begin
  -- Runs every minute from pg_cron. It reads the two partial indexes only and calls the srs-reminders Edge Function once
  -- when a schedule has work, so the function runs at most once a minute whatever the number of learners (design 3.3.2).
  if not exists (
       select 1 from public.srs_reminder_schedules s
        where s.needs_recompute and (s.active_until is null or s.active_until <= now()) and (s.leased_until is null or s.leased_until < now()))
     and not exists (
       select 1 from public.srs_reminder_schedules s
        where s.next_reminder_at <= now() and (s.active_until is null or s.active_until <= now()) and (s.leased_until is null or s.leased_until < now())) then
    return false;
  end if;
  -- Without pg_net or either Vault secret nothing is sent: a copy of the database never calls another project's function.
  begin
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_secret using 'srs_reminders_webhook_secret';
    if v_secret is null then
      return false;
    end if;
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_url using 'srs_reminders_function_url';
    if v_url is null then
      return false;
    end if;
    execute 'select net.http_post(url := $1, headers := $2, body := $3)'
      using v_url,
            jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
            jsonb_build_object('source', 'cron');
  exception when others then
    raise warning 'srs reminders dispatch failed: %', sqlerrm;
    return false;
  end;
  return true;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_srs_dispatch_reminders() FROM PUBLIC, anon, authenticated;

comment on function public.fc_srs_dispatch_reminders() is '
domain: srs
primary_entity: reminder_schedule
purpose: Cron job (every minute): when a reminder schedule has work, call the srs-reminders Edge Function once (pg_net) with the secret kept in the Vault; else do nothing
reads: srs_reminder_schedules, vault.decrypted_secrets
writes: net.http_request_queue
access: cron
sync_impact: none
';
