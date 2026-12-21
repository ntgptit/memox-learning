-- M41 (TC04): an Opened receipt (tap on the OS notification) marks the reminder it is attached to read.
-- Rollback plan: re-apply the body of 20261218140100_create_fc_srs_reminder_routines.sql (receipts without marking read).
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

  -- Tapping the notification opens the reminder, so the inbox shows it read on every device (TC04); a repeated tap of a
  -- known receipt still marks it, and a Delivered receipt never does.
  if p_kind = 'opened' then
    update public.notifications set read_at = least(p_at, now()) where id = v_id and read_at is null;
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
purpose: Record that a review reminder reached the signed-in learner''s device (delivered) or was opened, attached to the reminder it covers or to a device-sourced one; an opened receipt also marks that reminder read; receipts are internal only, never shown to learners
reads: notifications
writes: srs_reminder_receipts, notifications
access: authenticated
sync_impact: notifications
';
