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
