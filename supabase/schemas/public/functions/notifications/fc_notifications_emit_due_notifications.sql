CREATE OR REPLACE FUNCTION public.fc_notifications_emit_due_notifications(p_now timestamp with time zone DEFAULT now()) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_hours numeric := coalesce((select (s.value #>> '{}')::numeric from public.app_settings s where s.key = 'notifications.assignment_due_hours' and jsonb_typeof(s.value) = 'number'), 24);
  v_window interval := make_interval(secs => greatest(v_hours, 0) * 3600);
  v_premium_window interval := make_interval(days => greatest(coalesce((select (s.value #>> '{}')::integer from public.app_settings s where s.key = 'notifications.premium_days' and jsonb_typeof(s.value) = 'number'), 3), 0));
  v_row record;
  v_assignment public.class_assignments;
  v_key text;
  v_created integer := 0;
begin
  for v_row in
    select a.id as assignment_id, p.user_id,
           case when a.due_at > p_now then 'soon' else 'overdue' end as phase
    from public.class_assignments a
    join public.classes c on c.id = a.class_id and c.archived_at is null
    join public.class_member_periods p on p.class_id = a.class_id and p.role = 'student' and p.left_at is null
    where a.revoked_at is null and a.due_at is not null
      and (a.opens_at is null or a.opens_at <= p_now)
      and a.due_at > p_now - v_window and a.due_at <= p_now + v_window
      and public.fc_classes_get_assignment_period_grants(a, p)
      and public.fc_classes_check_assignment_target_open(a, p.user_id)
      and not exists (
        select 1 from public.exam_attempts x
        where x.assignment_id = a.id and x.user_id = p.user_id and x.assignment_status in ('counted', 'pending_verification')
      )
  loop
    v_key := 'assignment_due:' || v_row.phase || ':' || v_row.assignment_id::text;
    if exists (select 1 from public.notifications n where n.recipient_id = v_row.user_id and n.dedupe_key = v_key) then
      continue;
    end if;
    select * into v_assignment from public.class_assignments where id = v_row.assignment_id;
    if public.fc_notifications_create_notification(v_row.user_id, 'class.assignment_due',
         public.fc_notifications_get_assignment_payload(v_assignment) || jsonb_build_object('phase', v_row.phase),
         'class_assignment', v_row.assignment_id, v_key) is not null then
      v_created := v_created + 1;
    end if;
  end loop;
  -- Premium (coins.md): a lifetime entitlement never ends. 'soon' within notifications.premium_days before premium_until, 'ended' within the same
  -- number of days after it. The key carries the end time, so a renewal starts a new cycle of notices.
  for v_row in
    select e.user_id, e.premium_until,
           case when e.premium_until > p_now then 'soon' else 'ended' end as phase
    from public.premium_entitlements e
    where not e.is_lifetime and e.premium_until is not null
      and e.premium_until > p_now - v_premium_window and e.premium_until <= p_now + v_premium_window
  loop
    v_key := 'premium:' || v_row.phase || ':' || to_char(v_row.premium_until at time zone 'utc', 'YYYYMMDD"T"HH24MISS');
    if exists (select 1 from public.notifications n where n.recipient_id = v_row.user_id and n.dedupe_key = v_key) then
      continue;
    end if;
    -- Nothing to say once the person has bought a plan that runs past this end.
    if exists (select 1 from public.premium_entitlements x where x.user_id = v_row.user_id and (x.is_lifetime or x.premium_until > v_row.premium_until)) then
      continue;
    end if;
    if public.fc_notifications_create_notification(v_row.user_id, 'wallet.premium_expiring', jsonb_build_object('phase', v_row.phase), null, null, v_key) is not null then
      v_created := v_created + 1;
    end if;
  end loop;
  return v_created;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_notifications_emit_due_notifications(p_now timestamp with time zone) FROM PUBLIC, anon, authenticated;

comment on function public.fc_notifications_emit_due_notifications(p_now timestamp with time zone) is '
domain: notifications
primary_entity: due_notifications
purpose: Emit due notifications
reads: app_settings, class_assignments, classes, class_member_periods, exam_attempts, notifications, premium_entitlements
writes: none
access: internal
sync_impact: none
';
