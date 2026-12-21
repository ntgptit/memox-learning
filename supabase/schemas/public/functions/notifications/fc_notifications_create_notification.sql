CREATE OR REPLACE FUNCTION public.fc_notifications_create_notification(p_recipient uuid, p_kind text, p_payload jsonb DEFAULT '{}'::jsonb, p_ref_kind text DEFAULT NULL::text, p_ref_id uuid DEFAULT NULL::uuid, p_dedupe_key text DEFAULT NULL::text, p_expires_at timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_info record;
  v_key text;
  v_id uuid;
begin
  if p_recipient is null then
    return null;
  end if;
  select * into v_info from public.fc_notifications_get_kind_info(p_kind);
  if not found then
    raise exception 'unknown notification kind %', p_kind using errcode = '22023';
  end if;
  -- A recipient may switch a category off; the mandatory kinds are always created (NTF-09).
  if not v_info.mandatory and exists (
    select 1 from public.user_preferences p
    where p.owner_id = p_recipient and p.key = 'notifications.categories' and p.value -> v_info.category = 'false'::jsonb
  ) then
    return null;
  end if;
  v_key := case when v_info.mergeable then p_dedupe_key end;

  insert into public.notifications (recipient_id, category, kind, actionable, counts_badge, payload, ref_kind, ref_id, dedupe_key, expires_at)
  values (p_recipient, v_info.category, p_kind, v_info.actionable, v_info.counts_badge, coalesce(p_payload, '{}'::jsonb), p_ref_kind, p_ref_id, v_key, p_expires_at)
  on conflict (recipient_id, dedupe_key) where dedupe_key is not null and read_at is null
  do update set count = public.notifications.count + 1, updated_at = now(), payload = excluded.payload
  returning id into v_id;

  perform public.fc_notifications_trim_notifications(p_recipient);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_notifications_create_notification(p_recipient uuid, p_kind text, p_payload jsonb, p_ref_kind text, p_ref_id uuid, p_dedupe_key text, p_expires_at timestamp with time zone) FROM PUBLIC, anon, authenticated;

comment on function public.fc_notifications_create_notification(p_recipient uuid, p_kind text, p_payload jsonb, p_ref_kind text, p_ref_id uuid, p_dedupe_key text, p_expires_at timestamp with time zone) is '
domain: notifications
primary_entity: notification
purpose: Create notification
reads: user_preferences
writes: none
access: internal
sync_impact: none
';
